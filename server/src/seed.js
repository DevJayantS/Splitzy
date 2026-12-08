import "dotenv/config";
import bcrypt from "bcryptjs";
import { connectDB, disconnectDB } from "./config/db.js";
import { User } from "./models/User.js";
import { Group } from "./models/Group.js";
import { Expense } from "./models/Expense.js";
import { Settlement } from "./models/Settlement.js";

export async function seedIfEmpty() {
  const existingExpenses = await Expense.countDocuments();
  if (existingExpenses > 0) {
    return { skipped: true };
  }

  let users = await User.find().limit(3);
  if (users.length < 3) {
    const passwordHash = await bcrypt.hash("password123", 10);
    const demoUsers = [
      {
        name: "Babu Rao",
        email: "babu@splitzy.demo",
        passwordHash,
        imageUrl: "/testimonials/babubhaiya.png",
      },
      {
        name: "Raju",
        email: "raju@splitzy.demo",
        passwordHash,
        imageUrl: "/testimonials/raju.jpg",
      },
      {
        name: "Shyam",
        email: "shyam@splitzy.demo",
        passwordHash,
        imageUrl: "/testimonials/shyam.png",
      },
    ];

    for (const demo of demoUsers) {
      const exists = await User.findOne({ email: demo.email });
      if (!exists) {
        await User.create(demo);
      }
    }
    users = await User.find().limit(3);
  }

  const [user1, user2, user3] = users;
  const now = Date.now();
  const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const twoWeeksAgo = now - 14 * 24 * 60 * 60 * 1000;
  const oneMonthAgo = now - 30 * 24 * 60 * 60 * 1000;

  const groups = await Group.insertMany([
    {
      name: "Weekend Trip",
      description: "Expenses for our weekend getaway",
      createdBy: user1._id,
      members: [
        { userId: user1._id, role: "admin", joinedAt: now },
        { userId: user2._id, role: "member", joinedAt: now },
        { userId: user3._id, role: "member", joinedAt: now },
      ],
    },
    {
      name: "Office Expenses",
      description: "Shared expenses for our office",
      createdBy: user2._id,
      members: [
        { userId: user2._id, role: "admin", joinedAt: now },
        { userId: user3._id, role: "member", joinedAt: now },
      ],
    },
    {
      name: "Project Alpha",
      description: "Expenses for our project",
      createdBy: user3._id,
      members: [
        { userId: user3._id, role: "admin", joinedAt: now },
        { userId: user1._id, role: "member", joinedAt: now },
        { userId: user2._id, role: "member", joinedAt: now },
      ],
    },
  ]);

  const oneOnOneExpenses = await Expense.insertMany([
    {
      description: "Dinner at Indian Restaurant",
      amount: 1250.0,
      category: "foodDrink",
      date: twoWeeksAgo,
      paidByUserId: user1._id,
      splitType: "equal",
      splits: [
        { userId: user1._id, amount: 625.0, paid: true },
        { userId: user2._id, amount: 625.0, paid: false },
      ],
      createdBy: user1._id,
    },
    {
      description: "Cab ride to airport",
      amount: 450.0,
      category: "transportation",
      date: oneWeekAgo,
      paidByUserId: user2._id,
      splitType: "equal",
      splits: [
        { userId: user1._id, amount: 225.0, paid: false },
        { userId: user2._id, amount: 225.0, paid: true },
      ],
      createdBy: user2._id,
    },
    {
      description: "Movie tickets",
      amount: 500.0,
      category: "entertainment",
      date: oneWeekAgo + 2 * 24 * 60 * 60 * 1000,
      paidByUserId: user3._id,
      splitType: "equal",
      splits: [
        { userId: user2._id, amount: 250.0, paid: false },
        { userId: user3._id, amount: 250.0, paid: true },
      ],
      createdBy: user3._id,
    },
    {
      description: "Groceries",
      amount: 1875.5,
      category: "groceries",
      date: oneMonthAgo,
      paidByUserId: user1._id,
      splitType: "percentage",
      splits: [
        { userId: user1._id, amount: 1312.85, paid: true },
        { userId: user3._id, amount: 562.65, paid: false },
      ],
      createdBy: user1._id,
    },
    {
      description: "Internet bill",
      amount: 1200.0,
      category: "utilities",
      date: now - 3 * 24 * 60 * 60 * 1000,
      paidByUserId: user2._id,
      splitType: "equal",
      splits: [
        { userId: user2._id, amount: 600.0, paid: true },
        { userId: user3._id, amount: 600.0, paid: false },
      ],
      createdBy: user2._id,
    },
  ]);

  const groupExpenses = await Expense.insertMany([
    {
      description: "Hotel reservation",
      amount: 9500.0,
      category: "housing",
      date: twoWeeksAgo,
      paidByUserId: user1._id,
      splitType: "equal",
      splits: [
        { userId: user1._id, amount: 3166.67, paid: true },
        { userId: user2._id, amount: 3166.67, paid: false },
        { userId: user3._id, amount: 3166.66, paid: false },
      ],
      groupId: groups[0]._id,
      createdBy: user1._id,
    },
    {
      description: "Groceries for weekend",
      amount: 2450.75,
      category: "groceries",
      date: twoWeeksAgo + 1 * 24 * 60 * 60 * 1000,
      paidByUserId: user2._id,
      splitType: "equal",
      splits: [
        { userId: user1._id, amount: 816.92, paid: false },
        { userId: user2._id, amount: 816.92, paid: true },
        { userId: user3._id, amount: 816.91, paid: false },
      ],
      groupId: groups[0]._id,
      createdBy: user2._id,
    },
    {
      description: "Sight-seeing tour",
      amount: 4500.0,
      category: "entertainment",
      date: twoWeeksAgo + 2 * 24 * 60 * 60 * 1000,
      paidByUserId: user3._id,
      splitType: "equal",
      splits: [
        { userId: user1._id, amount: 1500.0, paid: false },
        { userId: user2._id, amount: 1500.0, paid: false },
        { userId: user3._id, amount: 1500.0, paid: true },
      ],
      groupId: groups[0]._id,
      createdBy: user3._id,
    },
    {
      description: "Coffee and snacks",
      amount: 850.0,
      category: "coffee",
      date: oneWeekAgo,
      paidByUserId: user2._id,
      splitType: "equal",
      splits: [
        { userId: user2._id, amount: 425.0, paid: true },
        { userId: user3._id, amount: 425.0, paid: false },
      ],
      groupId: groups[1]._id,
      createdBy: user2._id,
    },
    {
      description: "Office supplies",
      amount: 1250.4,
      category: "shopping",
      date: oneWeekAgo + 2 * 24 * 60 * 60 * 1000,
      paidByUserId: user3._id,
      splitType: "equal",
      splits: [
        { userId: user2._id, amount: 625.2, paid: false },
        { userId: user3._id, amount: 625.2, paid: true },
      ],
      groupId: groups[1]._id,
      createdBy: user3._id,
    },
    {
      description: "Domain purchase",
      amount: 1200.0,
      category: "technology",
      date: now - 5 * 24 * 60 * 60 * 1000,
      paidByUserId: user3._id,
      splitType: "equal",
      splits: [
        { userId: user1._id, amount: 400.0, paid: false },
        { userId: user2._id, amount: 400.0, paid: false },
        { userId: user3._id, amount: 400.0, paid: true },
      ],
      groupId: groups[2]._id,
      createdBy: user3._id,
    },
    {
      description: "Server hosting",
      amount: 3600.0,
      category: "bills",
      date: now - 4 * 24 * 60 * 60 * 1000,
      paidByUserId: user1._id,
      splitType: "equal",
      splits: [
        { userId: user1._id, amount: 1200.0, paid: true },
        { userId: user2._id, amount: 1200.0, paid: false },
        { userId: user3._id, amount: 1200.0, paid: false },
      ],
      groupId: groups[2]._id,
      createdBy: user1._id,
    },
    {
      description: "Project dinner",
      amount: 4800.6,
      category: "foodDrink",
      date: now - 2 * 24 * 60 * 60 * 1000,
      paidByUserId: user2._id,
      splitType: "percentage",
      splits: [
        { userId: user1._id, amount: 1600.2, paid: false },
        { userId: user2._id, amount: 1600.2, paid: true },
        { userId: user3._id, amount: 1600.2, paid: false },
      ],
      groupId: groups[2]._id,
      createdBy: user2._id,
    },
  ]);

  const cabExpense = oneOnOneExpenses.find(
    (e) => e.description === "Cab ride to airport"
  );
  const hotelExpense = groupExpenses.find(
    (e) => e.description === "Hotel reservation"
  );
  const coffeeExpense = groupExpenses.find(
    (e) => e.description === "Coffee and snacks"
  );

  await Settlement.insertMany([
    {
      amount: 225.0,
      note: "For cab ride",
      date: now - 5 * 24 * 60 * 60 * 1000,
      paidByUserId: user1._id,
      receivedByUserId: user2._id,
      relatedExpenseIds: cabExpense ? [cabExpense._id] : undefined,
      createdBy: user1._id,
    },
    {
      amount: 3166.67,
      note: "Hotel payment",
      date: now - 3 * 24 * 60 * 60 * 1000,
      paidByUserId: user2._id,
      receivedByUserId: user1._id,
      groupId: groups[0]._id,
      relatedExpenseIds: hotelExpense ? [hotelExpense._id] : undefined,
      createdBy: user2._id,
    },
    {
      amount: 425.0,
      note: "Office coffee",
      date: now - 1 * 24 * 60 * 60 * 1000,
      paidByUserId: user3._id,
      receivedByUserId: user2._id,
      groupId: groups[1]._id,
      relatedExpenseIds: coffeeExpense ? [coffeeExpense._id] : undefined,
      createdBy: user3._id,
    },
  ]);

  console.log("Seeded demo data (babu@splitzy.demo, raju@splitzy.demo, shyam@splitzy.demo / password123)");
  return { seeded: true };
}

const isDirectRun =
  process.argv[1] && process.argv[1].endsWith("seed.js");

if (isDirectRun) {
  connectDB()
    .then(() => seedIfEmpty())
    .then(() => disconnectDB())
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    });
}
