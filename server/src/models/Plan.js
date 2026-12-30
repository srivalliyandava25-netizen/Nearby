import mongoose from "mongoose";

const planItemSchema = new mongoose.Schema(
  {
    time: { type: String, required: true },
    title: { type: String, required: true },
    type: { type: String, default: "buffer" },
    estimatedCost: { type: Number, required: true, min: 0 },
    notes: { type: String, default: "" },
  },
  { _id: false }
);

const planDaySchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    items: { type: [planItemSchema], default: [] },
  },
  { _id: false }
);

const planSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    trip: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      required: true,
      unique: true,
    },
    summary: { type: String, default: "" },
    selectedStay: { type: String, default: null },
    totalEstimatedCost: { type: Number, default: 0 },
    days: { type: [planDaySchema], default: [] },
  },
  { timestamps: true }
);

export const Plan = mongoose.model("Plan", planSchema);
