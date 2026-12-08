import express from "express";
import mongoose from "mongoose";
import { Expense } from "../models/Expense.js";
import { Settlement } from "../models/Settlement.js";
import { Group } from "../models/Group.js";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.use(requireAuth);

router.post("/", async (req, res, next) => {
  try {
    const currentUserId = req.user._id;
    const {
      description,
      amount,
      category,
      date,
      paidByUserId,
      splitType,
      splits,
      groupId,
    } = req.body;

    if (!description || !String(description).trim()) {
      return res.status(400).json({ error: "Description is required" });
    }
    if (typeof amount !== "number" || amount <= 0) {
      return res.status(400).json({ error: "Amount must be positive" });
    }
    if (!Array.isArray(splits) || splits.length === 0) {
      return res.status(400).json({ error: "Splits are required" });
    }

    if (groupId) {
      if (!mongoose.Types.ObjectId.isValid(groupId)) {
        return res.status(404).json({ error: "Group not found" });
      }
      const group = await Group.findById(groupId);
      if (!group) {
        return res.status(404).json({ error: "Group not found" });
      }
      const isMember = group.members.some(
        (member) => String(member.userId) === currentUserId
      );
      if (!isMember) {
        return res
          .status(403)
          .json({ error: "You are not a member of this group" });
      }
    }

    const totalSplitAmount = splits.reduce((sum, s) => sum + s.amount, 0);
    const tolerance = 0.01;
    if (Math.abs(totalSplitAmount - amount) > tolerance) {
      return res.status(400).json({
        error: "Split amounts must add up to the total expense amount",
      });
    }

    const expense = await Expense.create({
      description: String(description).trim(),
      amount,
      category: category || "Other",
      date: date || Date.now(),
      paidByUserId,
      splitType,
      splits,
      groupId: groupId || null,
      createdBy: currentUserId,
    });

    return res.status(201).json({ id: String(expense._id) });
  } catch (err) {
    next(err);
  }
});

router.get("/person/:userId", async (req, res, next) => {
  try {
    const meId = req.user._id;
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(404).json({ error: "User not found" });
    }
    if (meId === userId) {
      return res.status(400).json({ error: "Cannot query yourself" });
    }

    const otherDoc = await User.findById(userId);
    if (!otherDoc) {
      return res.status(404).json({ error: "User not found" });
    }
    const other = otherDoc.toJSON();

    const candidateExpenseDocs = await Expense.find({
      groupId: null,
      paidByUserId: { $in: [meId, userId] },
    }).sort({ date: -1 });

    const expenses = candidateExpenseDocs
      .map((doc) => doc.toJSON())
      .filter((e) => {
        const meInSplits = e.splits.some((s) => s.userId === meId);
        const themInSplits = e.splits.some((s) => s.userId === userId);
        const meInvolved = e.paidByUserId === meId || meInSplits;
        const themInvolved = e.paidByUserId === userId || themInSplits;
        return meInvolved && themInvolved;
      });

    const settlementDocs = await Settlement.find({
      groupId: null,
      $or: [
        { paidByUserId: meId, receivedByUserId: userId },
        { paidByUserId: userId, receivedByUserId: meId },
      ],
    }).sort({ date: -1 });

    const settlements = settlementDocs.map((doc) => doc.toJSON());

    let balance = 0;

    for (const e of expenses) {
      if (e.paidByUserId === meId) {
        const split = e.splits.find((s) => s.userId === userId && !s.paid);
        if (split) balance += split.amount;
      } else {
        const split = e.splits.find((s) => s.userId === meId && !s.paid);
        if (split) balance -= split.amount;
      }
    }

    for (const s of settlements) {
      if (s.paidByUserId === meId) {
        balance += s.amount;
      } else {
        balance -= s.amount;
      }
    }

    return res.json({
      expenses,
      settlements,
      otherUser: {
        id: other._id,
        name: other.name,
        email: other.email,
        imageUrl: other.imageUrl,
      },
      balance,
    });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const currentUserId = req.user._id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: "Expense not found" });
    }

    const expenseDoc = await Expense.findById(id);
    if (!expenseDoc) {
      return res.status(404).json({ error: "Expense not found" });
    }
    const expense = expenseDoc.toJSON();

    if (
      expense.createdBy !== currentUserId &&
      expense.paidByUserId !== currentUserId
    ) {
      return res.status(403).json({
        error: "You don't have permission to delete this expense",
      });
    }

    const relatedSettlements = await Settlement.find({
      relatedExpenseIds: id,
    });

    for (const settlement of relatedSettlements) {
      const updatedRelatedExpenseIds = (
        settlement.relatedExpenseIds || []
      ).filter((expId) => String(expId) !== id);

      if (updatedRelatedExpenseIds.length === 0) {
        await Settlement.deleteOne({ _id: settlement._id });
      } else {
        settlement.relatedExpenseIds = updatedRelatedExpenseIds;
        await settlement.save();
      }
    }

    await Expense.deleteOne({ _id: id });

    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
