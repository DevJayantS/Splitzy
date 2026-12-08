import express from "express";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.use(requireAuth);

router.get("/me", (req, res) => {
  return res.json(req.user);
});

router.get("/search", async (req, res, next) => {
  try {
    const query = String(req.query.query || "").trim();
    if (query.length < 2) {
      return res.json([]);
    }

    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");

    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [{ name: regex }, { email: regex }],
    }).limit(20);

    return res.json(
      users.map((user) => {
        const u = user.toJSON();
        return {
          id: u._id,
          name: u.name,
          email: u.email,
          imageUrl: u.imageUrl,
        };
      })
    );
  } catch (err) {
    next(err);
  }
});

export default router;
