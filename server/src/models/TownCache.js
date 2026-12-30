import mongoose from "mongoose";

const townCacheSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
  },
  state: {
    type: String,
    required: true,
  },
  district: {
    type: String,
    required: true,
  },
  towns: {
    type: [String],
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
    // Auto-expire cached entries after 30 days
    expires: 60 * 60 * 24 * 30,
  },
});

export const TownCache = mongoose.model("TownCache", townCacheSchema);
