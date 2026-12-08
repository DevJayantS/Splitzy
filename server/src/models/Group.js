import mongoose from "mongoose";

const groupMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: ["admin", "member"],
      required: true,
      default: "member",
    },
    joinedAt: {
      type: Number,
      required: true,
      default: () => Date.now(),
    },
  },
  { _id: false }
);

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    members: {
      type: [groupMemberSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret._id = String(ret._id);
        ret.id = ret._id;
        ret.createdBy = String(ret.createdBy);
        if (Array.isArray(ret.members)) {
          ret.members = ret.members.map((m) => ({
            ...m,
            userId: String(m.userId),
          }));
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

groupSchema.index({ "members.userId": 1 });

export const Group = mongoose.model("Group", groupSchema);
