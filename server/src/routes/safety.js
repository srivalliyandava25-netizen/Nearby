import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { fetchSafetyPlaces } from "../utils/osm.js";

const router = Router();

router.use(requireAuth);

// GET /api/safety?lat=...&lng=...
router.get("/", async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res
        .status(400)
        .json({ error: "Valid venue coordinates (lat, lng) are required." });
    }

    const places = await fetchSafetyPlaces(lat, lng);
    return res.json(places);
  } catch (err) {
    console.error("[Safety] Failed:", err.message);
    return res.status(502).json({
      error: "Could not load nearby emergency services right now.",
    });
  }
});

export default router;
