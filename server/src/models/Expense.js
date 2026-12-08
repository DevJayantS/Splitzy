import mongoose from "mongoose";

const expenseSplitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    paid: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    category: {
      type: String,
      default: "Other",
    },
    date: {
      type: Number,
      required: true,
    },
    paidByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    splitType: {
      type: String,
      enum: ["equal", "percentage", "exact"],
      required: true,
    },
    splits: {
      type: [expenseSplitSchema],
      required: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret._id = String(ret._id);
        ret.paidByUserId = String(ret.paidByUserId);
        ret.createdBy = String(ret.createdBy);
        ret.groupId = ret.groupId ? String(ret.groupId) : undefined;
        if (Array.isArray(ret.splits)) {
          ret.splits = ret.splits.map((s) => ({
            ...s,
            userId: String(s.userId),
          }));
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

expenseSchema.index({ groupId: 1 });
expenseSchema.index({ paidByUserId: 1, groupId: 1 });
expenseSchema.index({ date: 1 });

export const Expense = mongoose.model("Expense", expenseSchema);
