import mongoose from "mongoose";

const destinationSchema = new mongoose.Schema(
  {
    placeId: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: String, required: true },
    area: { type: String, default: "" },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  { _id: false }
);

const destinationCacheSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  state: { type: String, required: true },
  district: { type: String, required: true },
  city: { type: String, required: true },
  purpose: { type: String, required: true },
  destinations: { type: [destinationSchema], default: [] },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 60 * 60 * 24 * 7,
  },
});

export const DestinationCache = mongoose.model(
  "DestinationCache",
  destinationCacheSchema
);
