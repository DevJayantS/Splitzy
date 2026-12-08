import express from "express";
import mongoose from "mongoose";
import { Group } from "../models/Group.js";
import { Expense } from "../models/Expense.js";
import { Settlement } from "../models/Settlement.js";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.use(requireAuth);

async function handleGetGroupOrMembers(req, res, next) {
  try {
    const currentUserId = req.user._id;
    const { groupId } = req.params;

    const userGroupDocs = await Group.find({
      "members.userId": currentUserId,
    });
    const userGroups = userGroupDocs.map((g) => g.toJSON());

    if (groupId) {
      if (!mongoose.Types.ObjectId.isValid(groupId)) {
        return res.status(404).json({ error: "Group not found" });
      }
      const selectedGroup = userGroups.find((g) => g._id === groupId);
      if (!selectedGroup) {
        return res
          .status(404)
          .json({ error: "Group not found or you're not a member" });
      }

      const memberIds = selectedGroup.members.map((m) => m.userId);
      const userDocs = await User.find({ _id: { $in: memberIds } });
      const userMap = Object.fromEntries(
        userDocs.map((u) => {
          const json = u.toJSON();
          return [json._id, json];
        })
      );

      const validMembers = selectedGroup.members
        .map((member) => {
          const user = userMap[member.userId];
          if (!user) return null;
          return {
            id: user._id,
            name: user.name,
            email: user.email,
            imageUrl: user.imageUrl,
            role: member.role,
          };
        })
        .filter(Boolean);

      return res.json({
        selectedGroup: {
          id: selectedGroup._id,
          name: selectedGroup.name,
          description: selectedGroup.description,
          createdBy: selectedGroup.createdBy,
          members: validMembers,
        },
        groups: userGroups.map((group) => ({
          id: group._id,
          name: group.name,
          description: group.description,
          memberCount: group.members.length,
        })),
      });
    }

    return res.json({
      selectedGroup: null,
      groups: userGroups.map((group) => ({
        id: group._id,
        name: group.name,
        description: group.description,
        memberCount: group.members.length,
      })),
    });
  } catch (err) {
    next(err);
  }
}

router.get("/", handleGetGroupOrMembers);
router.get("/:groupId", handleGetGroupOrMembers);

router.get("/:groupId/expenses", async (req, res, next) => {
  try {
    const currentUserId = req.user._id;
    const { groupId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(groupId)) {
      return res.status(404).json({ error: "Group not found" });
    }

    const groupDoc = await Group.findById(groupId);
    if (!groupDoc) {
      return res.status(404).json({ error: "Group not found" });
    }
    const group = groupDoc.toJSON();

    if (!group.members.some((m) => m.userId === currentUserId)) {
      return res
        .status(403)
        .json({ error: "You are not a member of this group" });
    }

    const expenseDocs = await Expense.find({ groupId }).sort({ date: -1 });
    const expenses = expenseDocs.map((e) => e.toJSON());

    const settlementDocs = await Settlement.find({ groupId }).sort({
      date: -1,
    });
    const settlements = settlementDocs.map((s) => s.toJSON());

    const memberIds = group.members.map((m) => m.userId);
    const userDocs = await User.find({ _id: { $in: memberIds } });
    const userMap = Object.fromEntries(
      userDocs.map((u) => {
        const json = u.toJSON();
        return [json._id, json];
      })
    );

    const memberDetails = group.members
      .map((m) => {
        const u = userMap[m.userId];
        if (!u) return null;
        return {
          id: u._id,
          name: u.name,
          imageUrl: u.imageUrl,
          role: m.role,
        };
      })
      .filter(Boolean);

    const ids = memberDetails.map((m) => m.id);
    const totals = Object.fromEntries(ids.map((id) => [id, 0]));
    const ledger = {};
    ids.forEach((a) => {
      ledger[a] = {};
      ids.forEach((b) => {
        if (a !== b) ledger[a][b] = 0;
      });
    });

    for (const exp of expenses) {
      const payer = exp.paidByUserId;
      for (const split of exp.splits) {
        if (split.userId === payer || split.paid) continue;
        const debtor = split.userId;
        const amt = split.amount;

        if (totals[payer] !== undefined) totals[payer] += amt;
        if (totals[debtor] !== undefined) totals[debtor] -= amt;
        if (ledger[debtor]?.[payer] !== undefined) {
          ledger[debtor][payer] += amt;
        }
      }
    }

    for (const s of settlements) {
      if (totals[s.paidByUserId] !== undefined) {
        totals[s.paidByUserId] += s.amount;
      }
      if (totals[s.receivedByUserId] !== undefined) {
        totals[s.receivedByUserId] -= s.amount;
      }
      if (ledger[s.paidByUserId]?.[s.receivedByUserId] !== undefined) {
        ledger[s.paidByUserId][s.receivedByUserId] -= s.amount;
      }
    }

    ids.forEach((a) => {
      ids.forEach((b) => {
        if (a >= b) return;
        const diff = ledger[a][b] - ledger[b][a];
        if (diff > 0) {
          ledger[a][b] = diff;
          ledger[b][a] = 0;
        } else if (diff < 0) {
          ledger[b][a] = -diff;
          ledger[a][b] = 0;
        } else {
          ledger[a][b] = ledger[b][a] = 0;
        }
      });
    });

    const balances = memberDetails.map((m) => ({
      ...m,
      totalBalance: totals[m.id],
      owes: Object.entries(ledger[m.id])
        .filter(([, v]) => v > 0)
        .map(([to, amount]) => ({ to, amount })),
      owedBy: ids
        .filter((other) => ledger[other][m.id] > 0)
        .map((other) => ({ from: other, amount: ledger[other][m.id] })),
    }));

    const userLookupMap = {};
    memberDetails.forEach((member) => {
      userLookupMap[member.id] = member;
    });

    return res.json({
      group: {
        id: group._id,
        name: group.name,
        description: group.description,
      },
      members: memberDetails,
      expenses,
      settlements,
      balances,
      userLookupMap,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
