import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { searchVenuesInCity } from "../utils/osm.js";

const router = Router();

const searchLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many location searches. Please wait a minute and try again.",
});

router.use(requireAuth);
router.use(searchLimiter);

// POST /api/geocode
router.post("/", async (req, res) => {
  try {
    const state = String(req.body.state || "").trim();
    const district = String(req.body.district || "").trim();
    const city = String(req.body.city || "").trim();
    const venueAddress = String(req.body.venueAddress || "").trim();

    const fieldErrors = {};
    if (venueAddress.length < 3) {
      fieldErrors.venueAddress = "Please enter a venue name or address.";
    }
    if (!city && !district && !state) {
      fieldErrors.city = "Please enter at least a city, district, or state.";
    }
    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        error: "Please fix the highlighted fields.",
        fieldErrors,
      });
    }

    const { results, approximate, fallbackReason } =
      await searchVenuesInCity(city, venueAddress, { district, state });

    if (!results.length) {
      return res.status(404).json({
        error:
          "No matching venues found. Try adding a landmark, area, or PIN code — or pick the location directly on the map.",
      });
    }

    return res.json({ results, approximate, fallbackReason });
  } catch (err) {
    console.error("[Geocode] Failed:", {
      message: err.message,
      status: err.status || "network_error",
      url: err.url || "unknown",
    });
    return res.status(502).json({
      error:
        "Location search service is temporarily unavailable. Please try again in a moment.",
    });
  }
});

export default router;
