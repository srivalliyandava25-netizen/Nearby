import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { fetchNearbyStays } from "../utils/osm.js";

const router = Router();

router.use(requireAuth);

// GET /api/stays?lat=...&lng=...
router.get("/", async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res
        .status(400)
        .json({ error: "Valid venue coordinates (lat, lng) are required." });
    }

    const { stays, searchRadiusKm } = await fetchNearbyStays(lat, lng);
    return res.json({
      source: "OpenStreetMap Overpass",
      searchRadiusKm,
      stays,
    });
  } catch (err) {
    console.error("Stays error:", err.message);
    return res.status(502).json({
      error: "Could not fetch nearby stays right now. Please try again.",
    });
  }
});

export default router;
