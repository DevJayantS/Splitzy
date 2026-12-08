import express from "express";
import mongoose from "mongoose";
import { Expense } from "../models/Expense.js";
import { Group } from "../models/Group.js";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const currentUserId = req.user._id;

    // 1-to-1 personal expenses where currentUser is payer or in splits
    const personalExpenses = await Expense.find({
      groupId: null,
      $or: [
        { paidByUserId: currentUserId },
        { "splits.userId": currentUserId },
      ],
    });

    const contactIds = new Set();
    personalExpenses.forEach((doc) => {
      const exp = doc.toJSON();
      if (exp.paidByUserId !== currentUserId) {
        contactIds.add(exp.paidByUserId);
      }
      exp.splits.forEach((s) => {
        if (s.userId !== currentUserId) {
          contactIds.add(s.userId);
        }
      });
    });

    const contactUserDocs = await User.find({
      _id: { $in: [...contactIds] },
    });

    const contactUsers = contactUserDocs
      .map((doc) => {
        const u = doc.toJSON();
        return {
          id: u._id,
          name: u.name,
          email: u.email,
          imageUrl: u.imageUrl,
          type: "user",
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const userGroupDocs = await Group.find({
      "members.userId": currentUserId,
    });

    const userGroups = userGroupDocs
      .map((doc) => {
        const g = doc.toJSON();
        return {
          id: g._id,
          name: g.name,
          description: g.description,
          memberCount: g.members.length,
          type: "group",
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    return res.json({ users: contactUsers, groups: userGroups });
  } catch (err) {
    next(err);
  }
});

router.post("/groups", async (req, res, next) => {
  try {
    const currentUserId = req.user._id;
    const { name, description, members = [] } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: "Group name cannot be empty" });
    }

    const uniqueMembers = new Set(members.map(String));
    uniqueMembers.add(currentUserId);

    for (const id of uniqueMembers) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: `Invalid user ID ${id}` });
      }
      const userExists = await User.exists({ _id: id });
      if (!userExists) {
        return res.status(404).json({ error: `User with ID ${id} not found` });
      }
    }

    const now = Date.now();
    const group = await Group.create({
      name: String(name).trim(),
      description: description ? String(description).trim() : "",
      createdBy: currentUserId,
      members: [...uniqueMembers].map((id) => ({
        userId: id,
        role: id === currentUserId ? "admin" : "member",
        joinedAt: now,
      })),
    });

    return res.status(201).json({ id: String(group._id) });
  } catch (err) {
    next(err);
  }
});

export default router;
