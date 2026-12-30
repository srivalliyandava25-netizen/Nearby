import { Router } from "express";
import { Trip } from "../models/Trip.js";
import { Plan } from "../models/Plan.js";
import { fetchNearbyStays } from "../utils/osm.js";
import { requireAuth } from "../middleware/auth.js";
import {
  GeminiBusyError,
  generateGeminiContent,
} from "../utils/gemini.js";

const router = Router();
router.use(requireAuth);

function validatePlanJson(raw, allowedStayNames, allowedSightseeingNames = []) {
  if (!raw || typeof raw !== "object") return "Plan is not a valid object.";
  if (!Array.isArray(raw.days) || raw.days.length === 0) {
    return "Plan must include at least one day.";
  }
  if (
    raw.selectedStay != null &&
    (typeof raw.selectedStay !== "string" ||
      !allowedStayNames.some((name) =>
        raw.selectedStay.toLowerCase().includes(name.toLowerCase())
      ))
  ) {
    return `Plan selected an unknown stay: "${raw.selectedStay}".`;
  }

  for (const day of raw.days) {
    if (!day || typeof day.date !== "string" || !Array.isArray(day.items)) {
      return "Each day must include a date and an items array.";
    }
    for (const item of day.items) {
      if (
        !item ||
        typeof item.time !== "string" ||
        typeof item.title !== "string" ||
        typeof item.estimatedCost !== "number" ||
        !Number.isFinite(item.estimatedCost) ||
        item.estimatedCost < 0
      ) {
        return "Each timeline item must have time, title, and a valid non-negative estimatedCost.";
      }
      if (
        item.type === "stay" &&
        !allowedStayNames.some((n) =>
          item.title.toLowerCase().includes(n.toLowerCase())
        )
      ) {
        return `Plan referenced an unknown stay: "${item.title}".`;
      }
      if (
        item.type === "sightseeing" &&
        !allowedSightseeingNames.some((name) =>
          item.title.toLowerCase().includes(name.toLowerCase())
        )
      ) {
        return `Plan referenced an unknown sightseeing place: "${item.title}".`;
      }
    }
  }

  return null;
}

export async function generateAndSavePlan(trip, userId) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  const { stays: nearbyStays } = await fetchNearbyStays(
    trip.venueLat,
    trip.venueLng
  );
  const allowedStayNames = nearbyStays.map((s) => s.name);

  const purpose = trip.purpose || "Interview";
  const isTourism = purpose === "Tourism";
  const hasTime = Boolean(trip.interviewTime);

  const sightseeingPlaces = isTourism ? trip.selectedPlaces || [] : [];
  const allowedSightseeingNames = sightseeingPlaces.map((place) => place.name);

  const prompt = isTourism
    ? `You are HelloCity, a trip planner for any city.
Create a relaxed sightseeing day-wise timeline in JSON using ONLY the provided OpenStreetMap places and stays. Every sightseeing stop must use an exact place name from the sightseeing list and have type "sightseeing". If the list is empty, do not invent or suggest sightseeing places:
${JSON.stringify(
  {
    purpose,
    city: trip.city,
    baseArea: trip.venueDisplayName || trip.venueAddress,
    arrivalTime: trip.arrivalTime,
    departureTime: trip.departureTime,
    travellers: trip.travellers || 1,
    budget: trip.budget,
    foodPreference: trip.foodPreference,
    interests: trip.interests || [],
  },
  null,
  2
)}

Nearby hotels/hostels from OpenStreetMap (prices NOT provided):
${JSON.stringify(nearbyStays, null, 2)}

Selected destinations from OpenStreetMap (ONLY use places from this exact list):
${JSON.stringify(sightseeingPlaces, null, 2)}

Strict rules:
1. Return ONLY valid JSON with { summary, selectedStay, totalEstimatedCost, days: [{ date, items: [{ time, title, type, estimatedCost, notes }] }] }.
2. NEVER invent place names, hotel names, restaurant names, prices, or availability. Use a sightseeing title only when it contains an exact name from the provided sightseeing list.
3. For stay items, set estimatedCost to 0 and note "Price not available" in notes.
4. For food items, describe generically (e.g. "${trip.foodPreference} meal").`
    : `You are HelloCity, a trip planner for any city.
Create a realistic day-wise timeline in JSON for this ${purpose} visit, built around the scheduled appointment so the traveller arrives at the venue 45 minutes early:
${JSON.stringify(
  {
    purpose,
    city: trip.city,
    venueAddress: trip.venueDisplayName || trip.venueAddress,
    visitDate: trip.interviewDate,
    appointmentTime: trip.interviewTime || "flexible",
    arrivalTime: trip.arrivalTime,
    departureTime: trip.departureTime,
    travellers: trip.travellers || 1,
    attendants: trip.attendants || 0,
    budget: trip.budget,
    foodPreference: trip.foodPreference,
  },
  null,
  2
)}

Nearby hotels and hostels from OpenStreetMap (ONLY use stays from this exact list; prices and availability are NOT provided by OpenStreetMap):
${JSON.stringify(nearbyStays, null, 2)}

Strict rules:
1. Return ONLY valid JSON matching this schema:
{
  "summary": "short string",
  "selectedStay": "exact stay name from the list, or null if list is empty",
  "totalEstimatedCost": number,
  "days": [
    {
      "date": "YYYY-MM-DD",
      "items": [
        {
          "time": "HH:MM",
          "title": "string",
          "type": "travel" | "stay" | "food" | "interview" | "buffer",
          "estimatedCost": number,
          "notes": "string"
        }
      ]
    }
  ]
}
2. Use ONLY the provided OpenStreetMap stays above. NEVER invent hotel, hostel, restaurant, or place names.
3. NEVER invent stay prices or availability. For stay items, set estimatedCost to 0 and note "Price not available" in notes.
4. For food items, describe generically (e.g., "${trip.foodPreference} meal near venue") without inventing restaurant names.
5. ${
    hasTime
      ? `Schedule leaving early enough to reach the venue EXACTLY 45 minutes before ${trip.interviewTime}.`
      : `Plan a relaxed, realistic schedule for this ${purpose} visit.`
  }
`;

  const response = await generateGeminiContent({
    apiKey,
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.2,
    },
  });

  if (!response.ok) {
    throw new Error("Failed to generate day plan from AI service.");
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    console.error("Invalid JSON from Gemini:", rawText);
    throw new Error("AI returned invalid JSON. Please try again.");
  }

  const validationError = validatePlanJson(
    parsed,
    allowedStayNames,
    isTourism ? allowedSightseeingNames : []
  );
  if (validationError) {
    console.error("Plan validation failed:", validationError);
    throw new Error("AI plan did not pass validation. Please try again.");
  }

  const savedPlan = await Plan.findOneAndUpdate(
    { trip: trip._id, user: userId },
    {
      user: userId,
      trip: trip._id,
      summary: parsed.summary || "",
      selectedStay: parsed.selectedStay || null,
      totalEstimatedCost: Number(parsed.totalEstimatedCost) || 0,
      days: parsed.days,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return savedPlan;
}

// GET /api/plan/:tripId
router.get("/:tripId", async (req, res) => {
  try {
    const plan = await Plan.findOne({
      trip: req.params.tripId,
      user: req.userId,
    });
    return res.json({ plan: plan || null });
  } catch (err) {
    console.error("Get plan error:", err.message);
    return res.status(500).json({ error: "Could not load saved plan." });
  }
});

// POST /api/plan
router.post("/", async (req, res) => {
  try {
    const { tripId } = req.body;
    if (!tripId) {
      return res.status(400).json({ error: "tripId is required." });
    }

    const trip = await Trip.findOne({ _id: tripId, user: req.userId });
    if (!trip) {
      return res.status(404).json({ error: "Trip not found." });
    }

    const plan = await generateAndSavePlan(trip, req.userId);
    return res.json({ plan });
  } catch (err) {
    console.error("Plan route error:", err.message);
    return res.status(err instanceof GeminiBusyError ? 503 : 502).json({
      error: err.message || "Something went wrong while generating your plan.",
    });
  }
});

export default router;
