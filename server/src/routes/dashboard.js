import express from "express";
import { Expense } from "../models/Expense.js";
import { Settlement } from "../models/Settlement.js";
import { Group } from "../models/Group.js";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.use(requireAuth);

router.get("/balances", async (req, res, next) => {
  try {
    const currentUserId = req.user._id;

    const expenseDocs = await Expense.find({
      groupId: null,
      $or: [
        { paidByUserId: currentUserId },
        { "splits.userId": currentUserId },
      ],
    });

    let youOwe = 0;
    let youAreOwed = 0;
    const balanceByUser = {};

    for (const doc of expenseDocs) {
      const e = doc.toJSON();
      const isPayer = e.paidByUserId === currentUserId;
      const mySplit = e.splits.find((s) => s.userId === currentUserId);

      if (isPayer) {
        for (const s of e.splits) {
          if (s.userId === currentUserId || s.paid) continue;
          youAreOwed += s.amount;
          (balanceByUser[s.userId] ??= { owed: 0, owing: 0 }).owed += s.amount;
        }
      } else if (mySplit && !mySplit.paid) {
        youOwe += mySplit.amount;
        (balanceByUser[e.paidByUserId] ??= { owed: 0, owing: 0 }).owing +=
          mySplit.amount;
      }
    }

    const settlementDocs = await Settlement.find({
      groupId: null,
      $or: [
        { paidByUserId: currentUserId },
        { receivedByUserId: currentUserId },
      ],
    });

    for (const doc of settlementDocs) {
      const s = doc.toJSON();
      if (s.paidByUserId === currentUserId) {
        youOwe -= s.amount;
        (balanceByUser[s.receivedByUserId] ??= { owed: 0, owing: 0 }).owing -=
          s.amount;
      } else {
        youAreOwed -= s.amount;
        (balanceByUser[s.paidByUserId] ??= { owed: 0, owing: 0 }).owed -=
          s.amount;
      }
    }

    const counterpartIds = Object.keys(balanceByUser);
    const counterparts = await User.find({ _id: { $in: counterpartIds } });
    const counterpartMap = Object.fromEntries(
      counterparts.map((u) => {
        const json = u.toJSON();
        return [json._id, json];
      })
    );

    const youOweList = [];
    const youAreOwedByList = [];
    for (const [uid, { owed, owing }] of Object.entries(balanceByUser)) {
      const net = owed - owing;
      if (net === 0) continue;
      const counterpart = counterpartMap[uid];
      const base = {
        userId: uid,
        name: counterpart?.name ?? "Unknown",
        imageUrl: counterpart?.imageUrl,
        amount: Math.abs(net),
      };
      if (net > 0) {
        youAreOwedByList.push(base);
      } else {
        youOweList.push(base);
      }
    }

    youOweList.sort((a, b) => b.amount - a.amount);
    youAreOwedByList.sort((a, b) => b.amount - a.amount);

    return res.json({
      youOwe,
      youAreOwed,
      totalBalance: youAreOwed - youOwe,
      oweDetails: { youOwe: youOweList, youAreOwedBy: youAreOwedByList },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/total-spent", async (req, res, next) => {
  try {
    const currentUserId = req.user._id;
    const currentYear = new Date().getFullYear();
    const startOfYear = new Date(currentYear, 0, 1).getTime();

    const expenseDocs = await Expense.find({
      date: { $gte: startOfYear },
      $or: [
        { paidByUserId: currentUserId },
        { "splits.userId": currentUserId },
      ],
    });

    let totalSpent = 0;
    for (const doc of expenseDocs) {
      const expense = doc.toJSON();
      const userSplit = expense.splits.find(
        (split) => split.userId === currentUserId
      );
      if (userSplit) {
        totalSpent += userSplit.amount;
      }
    }

    return res.json({ totalSpent });
  } catch (err) {
    next(err);
  }
});

router.get("/monthly-spending", async (req, res, next) => {
  try {
    const currentUserId = req.user._id;
    const currentYear = new Date().getFullYear();
    const startOfYear = new Date(currentYear, 0, 1).getTime();

    const expenseDocs = await Expense.find({
      date: { $gte: startOfYear },
      $or: [
        { paidByUserId: currentUserId },
        { "splits.userId": currentUserId },
      ],
    });

    const monthlyTotals = {};
    for (let i = 0; i < 12; i++) {
      const monthDate = new Date(currentYear, i, 1);
      monthlyTotals[monthDate.getTime()] = 0;
    }

    for (const doc of expenseDocs) {
      const expense = doc.toJSON();
      const date = new Date(expense.date);
      const monthStart = new Date(
        date.getFullYear(),
        date.getMonth(),
        1
      ).getTime();

      const userSplit = expense.splits.find(
        (split) => split.userId === currentUserId
      );
      if (userSplit) {
        monthlyTotals[monthStart] =
          (monthlyTotals[monthStart] || 0) + userSplit.amount;
      }
    }

    const result = Object.entries(monthlyTotals)
      .map(([month, total]) => ({
        month: parseInt(month, 10),
        total,
      }))
      .sort((a, b) => a.month - b.month);

    return res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get("/groups", async (req, res, next) => {
  try {
    const currentUserId = req.user._id;
    const groupDocs = await Group.find({ "members.userId": currentUserId });

    const enhancedGroups = await Promise.all(
      groupDocs.map(async (doc) => {
        const group = doc.toJSON();

        const expenseDocs = await Expense.find({ groupId: group._id });
        let balance = 0;

        for (const expDoc of expenseDocs) {
          const expense = expDoc.toJSON();
          if (expense.paidByUserId === currentUserId) {
            expense.splits.forEach((split) => {
              if (split.userId !== currentUserId && !split.paid) {
                balance += split.amount;
              }
            });
          } else {
            const userSplit = expense.splits.find(
              (split) => split.userId === currentUserId
            );
            if (userSplit && !userSplit.paid) {
              balance -= userSplit.amount;
            }
          }
        }

        const settlementDocs = await Settlement.find({
          groupId: group._id,
          $or: [
            { paidByUserId: currentUserId },
            { receivedByUserId: currentUserId },
          ],
        });

        for (const stDoc of settlementDocs) {
          const settlement = stDoc.toJSON();
          if (settlement.paidByUserId === currentUserId) {
            balance += settlement.amount;
          } else {
            balance -= settlement.amount;
          }
        }

        return {
          ...group,
          id: group._id,
          balance,
        };
      })
    );

    return res.json(enhancedGroups);
  } catch (err) {
    next(err);
  }
});

export default router;
