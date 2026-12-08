import express from "express";
import mongoose from "mongoose";
import { Settlement } from "../models/Settlement.js";
import { Expense } from "../models/Expense.js";
import { Group } from "../models/Group.js";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.use(requireAuth);

router.post("/", async (req, res, next) => {
  try {
    const callerId = req.user._id;
    const {
      amount,
      note,
      paidByUserId,
      receivedByUserId,
      groupId,
      relatedExpenseIds,
    } = req.body;

    if (typeof amount !== "number" || amount <= 0) {
      return res.status(400).json({ error: "Amount must be positive" });
    }
    if (paidByUserId === receivedByUserId) {
      return res
        .status(400)
        .json({ error: "Payer and receiver cannot be the same user" });
    }
    if (callerId !== paidByUserId && callerId !== receivedByUserId) {
      return res.status(403).json({
        error: "You must be either the payer or the receiver",
      });
    }

    if (groupId) {
      if (!mongoose.Types.ObjectId.isValid(groupId)) {
        return res.status(404).json({ error: "Group not found" });
      }
      const group = await Group.findById(groupId);
      if (!group) {
        return res.status(404).json({ error: "Group not found" });
      }
      const isMember = (uid) =>
        group.members.some((m) => String(m.userId) === uid);
      if (!isMember(paidByUserId) || !isMember(receivedByUserId)) {
        return res.status(403).json({
          error: "Both parties must be members of the group",
        });
      }
    }

    const settlement = await Settlement.create({
      amount,
      note: note || "",
      date: Date.now(),
      paidByUserId,
      receivedByUserId,
      groupId: groupId || null,
      relatedExpenseIds: relatedExpenseIds?.length
        ? relatedExpenseIds
        : undefined,
      createdBy: callerId,
    });

    return res.status(201).json({ id: String(settlement._id) });
  } catch (err) {
    next(err);
  }
});

router.get("/:entityType/:entityId", async (req, res, next) => {
  try {
    const meId = req.user._id;
    const { entityType, entityId } = req.params;

    if (entityType === "user") {
      if (!mongoose.Types.ObjectId.isValid(entityId)) {
        return res.status(404).json({ error: "User not found" });
      }
      const otherDoc = await User.findById(entityId);
      if (!otherDoc) {
        return res.status(404).json({ error: "User not found" });
      }
      const other = otherDoc.toJSON();

      const expenseDocs = await Expense.find({
        groupId: null,
        paidByUserId: { $in: [meId, other._id] },
      });

      let owed = 0;
      let owing = 0;

      for (const doc of expenseDocs) {
        const exp = doc.toJSON();
        const involvesMe =
          exp.paidByUserId === meId ||
          exp.splits.some((s) => s.userId === meId);
        const involvesThem =
          exp.paidByUserId === other._id ||
          exp.splits.some((s) => s.userId === other._id);
        if (!involvesMe || !involvesThem) continue;

        if (exp.paidByUserId === meId) {
          const split = exp.splits.find(
            (s) => s.userId === other._id && !s.paid
          );
          if (split) owed += split.amount;
        }
        if (exp.paidByUserId === other._id) {
          const split = exp.splits.find((s) => s.userId === meId && !s.paid);
          if (split) owing += split.amount;
        }
      }

      const settlementDocs = await Settlement.find({
        groupId: null,
        $or: [
          { paidByUserId: meId, receivedByUserId: other._id },
          { paidByUserId: other._id, receivedByUserId: meId },
        ],
      });

      for (const doc of settlementDocs) {
        const st = doc.toJSON();
        if (st.paidByUserId === meId) {
          owing = Math.max(0, owing - st.amount);
        } else {
          owed = Math.max(0, owed - st.amount);
        }
      }

      return res.json({
        type: "user",
        counterpart: {
          userId: other._id,
          name: other.name,
          email: other.email,
          imageUrl: other.imageUrl,
        },
        youAreOwed: owed,
        youOwe: owing,
        netBalance: owed - owing,
      });
    } else if (entityType === "group") {
      if (!mongoose.Types.ObjectId.isValid(entityId)) {
        return res.status(404).json({ error: "Group not found" });
      }
      const groupDoc = await Group.findById(entityId);
      if (!groupDoc) {
        return res.status(404).json({ error: "Group not found" });
      }
      const group = groupDoc.toJSON();

      const isMember = group.members.some((m) => m.userId === meId);
      if (!isMember) {
        return res
          .status(403)
          .json({ error: "You are not a member of this group" });
      }

      const expenseDocs = await Expense.find({ groupId: group._id });
      const balances = {};
      group.members.forEach((m) => {
        if (m.userId !== meId) balances[m.userId] = { owed: 0, owing: 0 };
      });

      for (const doc of expenseDocs) {
        const exp = doc.toJSON();
        if (exp.paidByUserId === meId) {
          exp.splits.forEach((split) => {
            if (
              split.userId !== meId &&
              !split.paid &&
              balances[split.userId]
            ) {
              balances[split.userId].owed += split.amount;
            }
          });
        } else if (balances[exp.paidByUserId]) {
          const split = exp.splits.find((s) => s.userId === meId && !s.paid);
          if (split) balances[exp.paidByUserId].owing += split.amount;
        }
      }

      const settlementDocs = await Settlement.find({ groupId: group._id });
      for (const doc of settlementDocs) {
        const st = doc.toJSON();
        if (st.paidByUserId === meId && balances[st.receivedByUserId]) {
          balances[st.receivedByUserId].owing = Math.max(
            0,
            balances[st.receivedByUserId].owing - st.amount
          );
        }
        if (st.receivedByUserId === meId && balances[st.paidByUserId]) {
          balances[st.paidByUserId].owed = Math.max(
            0,
            balances[st.paidByUserId].owed - st.amount
          );
        }
      }

      const memberIds = Object.keys(balances);
      const members = await User.find({ _id: { $in: memberIds } });
      const memberMap = Object.fromEntries(
        members.map((m) => {
          const json = m.toJSON();
          return [json._id, json];
        })
      );

      const list = memberIds.map((uid) => {
        const m = memberMap[uid];
        const { owed, owing } = balances[uid];
        return {
          userId: uid,
          name: m?.name || "Unknown",
          imageUrl: m?.imageUrl,
          youAreOwed: owed,
          youOwe: owing,
          netBalance: owed - owing,
        };
      });

      return res.json({
        type: "group",
        group: {
          id: group._id,
          name: group.name,
          description: group.description,
        },
        balances: list,
      });
    }

    return res
      .status(400)
      .json({ error: "Invalid entityType; expected 'user' or 'group'" });
  } catch (err) {
    next(err);
  }
});

export default router;
