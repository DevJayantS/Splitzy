import mongoose from "mongoose";

const settlementSchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: true,
    },
    note: {
      type: String,
      default: "",
      trim: true,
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
    receivedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      default: null,
    },
    relatedExpenseIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "Expense",
      default: undefined,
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
        ret.receivedByUserId = String(ret.receivedByUserId);
        ret.createdBy = String(ret.createdBy);
        ret.groupId = ret.groupId ? String(ret.groupId) : undefined;
        if (Array.isArray(ret.relatedExpenseIds)) {
          ret.relatedExpenseIds = ret.relatedExpenseIds.map(String);
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

settlementSchema.index({ groupId: 1 });
settlementSchema.index({ paidByUserId: 1, groupId: 1 });
settlementSchema.index({ receivedByUserId: 1, groupId: 1 });
settlementSchema.index({ date: 1 });

export const Settlement = mongoose.model("Settlement", settlementSchema);
