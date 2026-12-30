import { Router } from "express";
import { DestinationCache } from "../models/DestinationCache.js";
import { requireAuth } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { fetchDestinationPlaces } from "../utils/osm.js";

const router = Router();
const PAGE_SIZE = 20;
const supportedPurposes = new Set([
  "Tourism",
  "Exam",
  "Medical",
  "Interview",
  "Work",
]);

router.use(requireAuth);
router.use(
  createRateLimiter({
    windowMs: 60 * 1000,
    max: 20,
    message: "Too many destination searches. Please wait a minute and try again.",
  })
);

router.get("/", async (req, res) => {
  const state = String(req.query.state || "").trim();
  const district = String(req.query.district || "").trim();
  const city = String(req.query.city || "").trim();
  const purpose = String(req.query.purpose || "").trim();
  const search = String(req.query.search || "").trim().toLowerCase();
  const offset = Math.max(0, Number.parseInt(req.query.offset || "0", 10) || 0);

  if (!state || !district || !city || !supportedPurposes.has(purpose)) {
    return res.json({ destinations: [], hasMore: false, total: 0 });
  }

  const key = [state, district, city, purpose]
    .map((part) => part.toLowerCase())
    .join("|");

  try {
    let cache = await DestinationCache.findOne({ key });
    if (!cache) {
      const destinations = await fetchDestinationPlaces(
        state,
        district,
        city,
        purpose
      );
      cache = await DestinationCache.create({
        key,
        state,
        district,
        city,
        purpose,
        destinations,
      });
    }

    const filtered = search
      ? cache.destinations.filter((place) =>
          `${place.name} ${place.type} ${place.area}`.toLowerCase().includes(search)
        )
      : cache.destinations;
    const destinations = filtered.slice(offset, offset + PAGE_SIZE);
    return res.json({
      destinations,
      hasMore: offset + destinations.length < filtered.length,
      total: filtered.length,
    });
  } catch (err) {
    console.error("[Destinations] Request failed", {
      message: err.message,
      status: err.status || "network_error",
      purpose,
      state,
      district,
      city,
    });
    return res.status(502).json({
      error:
        "Could not load destinations from OpenStreetMap. You can type the address or pick it on the map.",
    });
  }
});

export default router;
