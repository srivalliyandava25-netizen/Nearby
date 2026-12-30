import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { TownCache } from "../models/TownCache.js";
import { fetchTownsForDistrict } from "../utils/osm.js";

const router = Router();

router.use(requireAuth);

// GET /api/towns?state=...&district=...
router.get("/", async (req, res) => {
  const state = String(req.query.state || "").trim();
  const district = String(req.query.district || "").trim();

  if (!district) {
    return res.status(400).json({ error: "district is required." });
  }

  const key = `${state.toLowerCase()}||${district.toLowerCase()}`;

  try {
    const cached = await TownCache.findOne({ key });
    if (cached) {
      return res.json({ towns: cached.towns, cached: true });
    }

    const towns = await fetchTownsForDistrict(state, district);
    await TownCache.findOneAndUpdate(
      { key },
      { key, state, district, towns, createdAt: new Date() },
      { upsert: true }
    );

    return res.json({ towns, cached: false });
  } catch (err) {
    console.error("[Towns] Failed for", { state, district, error: err.message });
    return res.status(502).json({
      error: "Could not load towns right now. You can type your city or town manually.",
      towns: [],
    });
  }
});

export default router;
