import mongoose from "mongoose";

export const VISIT_PURPOSES = [
  "Interview",
  "Exam",
  "Medical",
  "Work",
  "Tourism",
  "Other",
];

export const FOOD_PREFERENCES = [
  "Vegetarian",
  "Non-Vegetarian",
  "Vegan",
  "No preference",
];

const tripSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    purpose: {
      type: String,
      enum: VISIT_PURPOSES,
      default: "Interview",
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    venueAddress: {
      type: String,
      required: true,
      trim: true,
    },
    venueDisplayName: {
      type: String,
      required: true,
      trim: true,
    },
    venueLat: {
      type: Number,
      required: true,
    },
    venueLng: {
      type: Number,
      required: true,
    },
    interviewDate: {
      type: String,
      default: "",
    },
    interviewTime: {
      type: String,
      default: "",
    },
    arrivalTime: {
      type: String,
      required: true,
    },
    departureTime: {
      type: String,
      required: true,
    },
    budget: {
      type: Number,
      required: true,
      min: 500,
    },
    travellers: {
      type: Number,
      default: 1,
      min: 1,
      max: 20,
    },
    attendants: {
      type: Number,
      default: 0,
      min: 0,
      max: 20,
    },
    interests: {
      type: [String],
      default: [],
    },
    selectedPlaces: {
      type: [
        {
          placeId: { type: String, required: true },
          name: { type: String, required: true },
          type: { type: String, required: true },
          area: { type: String, default: "" },
          lat: { type: Number, required: true },
          lng: { type: Number, required: true },
        },
      ],
      default: [],
    },
    foodPreference: {
      type: String,
      enum: FOOD_PREFERENCES,
      required: true,
    },
  },
  { timestamps: true }
);

export const Trip = mongoose.model("Trip", tripSchema);
