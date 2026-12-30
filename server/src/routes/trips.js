import { Router } from "express";
import {
  Trip,
  VISIT_PURPOSES,
  FOOD_PREFERENCES,
} from "../models/Trip.js";
import { requireAuth } from "../middleware/auth.js";
import { generateAndSavePlan } from "./plan.js";

const router = Router();

router.use(requireAuth);

// GET /api/trips
router.get("/", async (req, res) => {
  try {
    const trips = await Trip.find({ user: req.userId }).sort({ createdAt: -1 });
    return res.json({ trips });
  } catch (err) {
    console.error("Get trips error:", err.message);
    return res.status(500).json({ error: "Could not load your trips." });
  }
});

// POST /api/trips
router.post("/", async (req, res) => {
  try {
    const purpose = VISIT_PURPOSES.includes(req.body.purpose)
      ? req.body.purpose
      : "Interview";
    const isTourism = purpose === "Tourism";
    const isOther = purpose === "Other";
    const isMedical = purpose === "Medical";
    const appointmentRequired = !isTourism && !isOther;
    const city = String(req.body.city || "").trim();
    const venueAddress = String(req.body.venueAddress || "").trim();
    const venueDisplayName = String(req.body.venueDisplayName || "").trim();
    const venueLat = Number(req.body.venueLat);
    const venueLng = Number(req.body.venueLng);
    const interviewDate = isTourism
      ? ""
      : String(req.body.interviewDate || "").trim();
    const interviewTime = isTourism
      ? ""
      : String(req.body.interviewTime || "").trim();
    const arrivalTime = String(req.body.arrivalTime || "").trim();
    const departureTime = String(req.body.departureTime || "").trim();
    const budget = Number(req.body.budget);
    const travellers = Number(req.body.travellers || 1);
    const attendants = Number(req.body.attendants || 0);
    const interests = Array.isArray(req.body.interests)
      ? req.body.interests.map((i) => String(i).trim()).filter(Boolean)
      : [];
    const foodPreference = String(req.body.foodPreference || "").trim();
    const selectedPlaces = Array.isArray(req.body.selectedPlaces)
      ? req.body.selectedPlaces
          .map((place) => ({
            placeId: String(place?.placeId || "").trim(),
            name: String(place?.name || "").trim(),
            type: String(place?.type || "").trim(),
            area: String(place?.area || "").trim(),
            lat: Number(place?.lat),
            lng: Number(place?.lng),
          }))
          .filter(
            (place) =>
              place.placeId &&
              place.name &&
              place.type &&
              Number.isFinite(place.lat) &&
              Number.isFinite(place.lng)
          )
      : [];

    const fieldErrors = {};

    if (city.length < 2) {
      fieldErrors.city = "Please enter a city name.";
    }
    if (venueAddress.length < 3) {
      fieldErrors.venueAddress = "Please enter a venue address.";
    }
    if (
      !venueDisplayName ||
      !Number.isFinite(venueLat) ||
      !Number.isFinite(venueLng)
    ) {
      fieldErrors.venueAddress =
        "Please find and confirm the venue location first.";
    }
    const hasAppointmentDate = Boolean(interviewDate);
    const hasAppointmentTime = Boolean(interviewTime);

    if (appointmentRequired && !hasAppointmentDate) {
      fieldErrors.interviewDate = "Please select your appointment date.";
    }
    if (appointmentRequired && !hasAppointmentTime) {
      fieldErrors.interviewTime = "Please select your appointment time.";
    }
    if (isOther && hasAppointmentDate !== hasAppointmentTime) {
      fieldErrors.interviewDate =
        "Please provide both the date and time, or leave both empty.";
    }

    const appointment =
      hasAppointmentDate && hasAppointmentTime
        ? new Date(`${interviewDate}T${interviewTime}`)
        : null;
    if (appointment && isNaN(appointment.getTime())) {
      fieldErrors.interviewDate = "Please enter a valid appointment date and time.";
    }
    if (!arrivalTime) {
      fieldErrors.arrivalTime = "Please enter your arrival date and time.";
    }
    if (!departureTime) {
      fieldErrors.departureTime = "Please enter your departure date and time.";
    }
    const arrival = arrivalTime ? new Date(arrivalTime) : null;
    const departure = departureTime ? new Date(departureTime) : null;
    if (arrivalTime && isNaN(arrival.getTime())) {
      fieldErrors.arrivalTime = "Please enter a valid arrival date and time.";
    }
    if (departureTime && isNaN(departure.getTime())) {
      fieldErrors.departureTime = "Please enter a valid departure date and time.";
    }
    if (arrival && departure && !isNaN(arrival.getTime()) && !isNaN(departure.getTime())) {
      if (
        departure <= arrival
      ) {
        fieldErrors.departureTime = "Departure must be after arrival.";
      }
      // Appointment must fall between arrival and departure
      if (
        appointment &&
        !isNaN(appointment.getTime())
      ) {
        if (appointment < arrival || appointment > departure) {
          fieldErrors.interviewDate =
            "Appointment must fall between arrival and departure.";
        }
      }
    }
    if (!Number.isFinite(budget) || budget < 500) {
      fieldErrors.budget = "Please enter a budget of at least ₹500.";
    }
    if (isTourism && (!Number.isInteger(travellers) || travellers < 1 || travellers > 20)) {
      fieldErrors.travellers = "Travellers must be between 1 and 20.";
    }
    if (isMedical && (!Number.isInteger(attendants) || attendants < 1 || attendants > 20)) {
      fieldErrors.attendants = "Attendants must be between 1 and 20.";
    }
    if (!FOOD_PREFERENCES.includes(foodPreference)) {
      fieldErrors.foodPreference = "Please select a food preference.";
    }

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        error: "Please fix the highlighted fields.",
        fieldErrors,
      });
    }

    const trip = await Trip.create({
      user: req.userId,
      purpose,
      city,
      venueAddress,
      venueDisplayName,
      venueLat,
      venueLng,
      interviewDate,
      interviewTime,
      arrivalTime,
      departureTime,
      budget,
      travellers: isTourism ? travellers : 1,
      attendants: isMedical ? attendants : 0,
      interests: isTourism ? interests : [],
      selectedPlaces: isTourism ? selectedPlaces : [],
      foodPreference,
    });

    return res.status(201).json({ trip });
  } catch (err) {
    console.error("Create trip error:", err.message);
    return res
      .status(500)
      .json({ error: "Could not save your trip. Please try again." });
  }
});

// PATCH /api/trips/:id (edit interviewTime or budget, then regenerate & replace plan)
router.patch("/:id", async (req, res) => {
  try {
    const trip = await Trip.findOne({ _id: req.params.id, user: req.userId });
    if (!trip) {
      return res.status(404).json({ error: "Trip not found." });
    }

    const fieldErrors = {};
    if (req.body.interviewTime !== undefined) {
      const nextTime = String(req.body.interviewTime).trim();
      if (!nextTime) {
        fieldErrors.interviewTime = "Please select a valid interview time.";
      } else {
        trip.interviewTime = nextTime;
      }
    }

    if (req.body.budget !== undefined) {
      const nextBudget = Number(req.body.budget);
      if (!Number.isFinite(nextBudget) || nextBudget < 500) {
        fieldErrors.budget = "Please enter a budget of at least ₹500.";
      } else {
        trip.budget = nextBudget;
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        error: "Please fix the highlighted fields.",
        fieldErrors,
      });
    }

    await trip.save();

    let plan = null;
    let planError = "";
    try {
      plan = await generateAndSavePlan(trip, req.userId);
    } catch (err) {
      planError = err.message || "Could not regenerate plan.";
    }

    return res.json({ trip, plan, planError });
  } catch (err) {
    console.error("Update trip error:", err.message);
    return res.status(500).json({ error: "Could not update trip." });
  }
});

// DELETE /api/trips/:id (users can only delete their own trips)
router.delete("/:id", async (req, res) => {
  try {
    const trip = await Trip.findOneAndDelete({
      _id: req.params.id,
      user: req.userId,
    });
    if (!trip) {
      return res.status(404).json({ error: "Trip not found." });
    }
    return res.json({ message: "Trip deleted." });
  } catch (err) {
    console.error("Delete trip error:", err.message);
    return res.status(500).json({ error: "Could not delete trip." });
  }
});

export default router;
