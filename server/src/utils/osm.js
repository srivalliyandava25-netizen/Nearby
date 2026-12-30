const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

const venueCache = new Map();
let lastNominatimRequest = 0;
let nominatimBlocked = false;
let loggedUserAgent = false;

function getUserAgent() {
  const email = (process.env.CONTACT_EMAIL || "contact@example.com").trim();
  return `HelloCity-student-project/1.0 (${email})`;
}

async function waitForNominatimSlot() {
  const now = Date.now();
  const elapsed = now - lastNominatimRequest;
  if (elapsed < 1000) {
    await new Promise((resolve) => setTimeout(resolve, 1000 - elapsed));
  }
  lastNominatimRequest = Date.now();
}

function cleanAddressQuery(address) {
  return String(address || "")
    .replace(/\b(near|opp\.?|opposite|behind|beside|next to)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Single Nominatim request — max 1 req/sec, proper User-Agent, NO automatic retries.
// If Nominatim returns 403, stop calling it and let the user pick the venue on the map.
async function nominatimSearch(params) {
  if (nominatimBlocked) {
    const err = new Error(
      "Venue search is temporarily unavailable. Please pick your venue on the map."
    );
    err.status = 403;
    throw err;
  }

  await waitForNominatimSlot();
  const url = `${NOMINATIM_URL}?${params.toString()}`;
  const userAgent = getUserAgent();

  const res = await fetch(url, {
    headers: {
      "User-Agent": userAgent,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!loggedUserAgent) {
    console.log(
      `[Nominatim] First request User-Agent: "${userAgent}" | Status: ${res.status}`
    );
    loggedUserAgent = true;
  }

  if (res.status === 403) {
    nominatimBlocked = true;
    const bodyPreview = await res.text().catch(() => "");
    console.error(
      `[Nominatim] HTTP 403 Access denied for ${url}. Disabling further Nominatim calls.`,
      bodyPreview.slice(0, 200)
    );
    const err = new Error(
      "Venue search was blocked (HTTP 403). Please pick your venue on the map."
    );
    err.status = 403;
    err.url = url;
    throw err;
  }

  if (!res.ok) {
    const bodyPreview = await res.text().catch(() => "");
    console.error(
      `[Nominatim] HTTP ${res.status} for ${url}`,
      bodyPreview.slice(0, 200)
    );
    const err = new Error(`Nominatim returned HTTP ${res.status}`);
    err.status = res.status;
    err.url = url;
    throw err;
  }

  const data = await res.json();
  console.log(
    `[Nominatim] HTTP ${res.status} (${Array.isArray(data) ? data.length : 0} results) for ${url}`
  );
  return data;
}

export async function searchVenuesInCity(
  city,
  venueAddress,
  { district = "", state = "" } = {}
) {
  const cleanedVenue = cleanAddressQuery(venueAddress);
  const queryText = [cleanedVenue, city, district, state]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");

  const key = queryText.toLowerCase();
  if (venueCache.has(key)) return venueCache.get(key);

  const params = new URLSearchParams({
    q: queryText,
    countrycodes: "in",
    format: "jsonv2",
    limit: "5",
  });

  const raw = await nominatimSearch(params);
  const results = (Array.isArray(raw) ? raw : []).slice(0, 5).map((item) => ({
    placeId: String(item.place_id),
    displayName: item.display_name,
    lat: Number(item.lat),
    lng: Number(item.lon),
  }));

  const payload = { results, approximate: false, fallbackReason: "" };
  venueCache.set(key, payload);
  return payload;
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function formatStayType(tourism) {
  if (tourism === "hostel") return "Hostel";
  if (tourism === "guest_house") return "Guest house";
  return "Hotel";
}

async function queryOverpassStays(lat, lng, radiusMeters) {
  const query = `
    [out:json][timeout:15];
    (
      node["tourism"~"^(hotel|hostel|guest_house)$"](around:${radiusMeters},${lat},${lng});
      way["tourism"~"^(hotel|hostel|guest_house)$"](around:${radiusMeters},${lat},${lng});
    );
    out center 40;
  `;

  const res = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: {
      "User-Agent": getUserAgent(),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Overpass returned HTTP ${res.status}`);
  }

  const data = await res.json();
  const elements = Array.isArray(data.elements) ? data.elements : [];

  const seen = new Set();
  const stays = [];

  for (const el of elements) {
    const name = el.tags?.name?.trim();
    const stayLat = el.lat ?? el.center?.lat;
    const stayLng = el.lon ?? el.center?.lon;
    if (!name || stayLat == null || stayLng == null) continue;

    const dedupeKey = `${name.toLowerCase()}||${el.tags?.tourism || ""}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    stays.push({
      id: `${el.type}-${el.id}`,
      name,
      type: formatStayType(el.tags?.tourism),
      address:
        el.tags?.["addr:full"] ||
        [el.tags?.["addr:street"], el.tags?.["addr:city"]]
          .filter(Boolean)
          .join(", ") ||
        null,
      lat: Number(stayLat),
      lng: Number(stayLng),
      distanceKm: haversineKm(lat, lng, Number(stayLat), Number(stayLng)),
      price: null,
      availability: null,
    });
  }

  return stays.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 10);
}

export async function fetchNearbyStays(lat, lng) {
  const radiiKm = [3, 5, 10];
  let stays = [];
  let searchRadiusKm = 3;

  for (const radius of radiiKm) {
    searchRadiusKm = radius;
    stays = await queryOverpassStays(lat, lng, radius * 1000);
    if (stays.length >= 3) break;
  }

  return { stays, searchRadiusKm };
}

export async function fetchSafetyPlaces(lat, lng, radiusMeters = 5000) {
  const query = `
    [out:json][timeout:15];
    (
      node["amenity"="police"](around:${radiusMeters},${lat},${lng});
      way["amenity"="police"](around:${radiusMeters},${lat},${lng});
      node["amenity"="hospital"](around:${radiusMeters},${lat},${lng});
      way["amenity"="hospital"](around:${radiusMeters},${lat},${lng});
    );
    out center 30;
  `;

  const res = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: {
      "User-Agent": getUserAgent(),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Overpass returned HTTP ${res.status}`);
  }

  const data = await res.json();
  const elements = Array.isArray(data.elements) ? data.elements : [];

  const seen = new Set();
  const police = [];
  const hospitals = [];

  for (const el of elements) {
    const name = el.tags?.name?.trim();
    const pLat = el.lat ?? el.center?.lat;
    const pLng = el.lon ?? el.center?.lon;
    const amenity = el.tags?.amenity;
    if (!name || pLat == null || pLng == null || !amenity) continue;

    const key = `${amenity}||${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const entry = {
      id: `${el.type}-${el.id}`,
      name,
      distanceKm: haversineKm(lat, lng, Number(pLat), Number(pLng)),
    };

    if (amenity === "police") police.push(entry);
    else if (amenity === "hospital") hospitals.push(entry);
  }

  police.sort((a, b) => a.distanceKm - b.distanceKm);
  hospitals.sort((a, b) => a.distanceKm - b.distanceKm);

  return {
    police: police.slice(0, 5),
    hospitals: hospitals.slice(0, 5),
  };
}

// Query Overpass directly using state and district administrative areas (no Nominatim)
export async function fetchTownsForDistrict(state, district) {
  const safeState = String(state || "").replace(/"/g, "").trim();
  const safeDistrict = String(district || "").replace(/"/g, "").trim();

  const overpassQuery = safeState
    ? `
      [out:json][timeout:15];
      area["name"="${safeState}"]["admin_level"="4"]->.stateArea;
      area["name"="${safeDistrict}"]["admin_level"~"^(5|6)$"](area.stateArea)->.distArea;
      node["place"~"^(city|town|village)$"](area.distArea);
      out tags;
    `
    : `
      [out:json][timeout:15];
      area["name"="${safeDistrict}"]["admin_level"~"^(5|6)$"]->.distArea;
      node["place"~"^(city|town|village)$"](area.distArea);
      out tags;
    `;

  const res = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: {
      "User-Agent": getUserAgent(),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ data: overpassQuery }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Overpass returned HTTP ${res.status}`);
  }

  const overpassData = await res.json();
  const elements = Array.isArray(overpassData.elements)
    ? overpassData.elements
    : [];

  const unique = new Map();
  for (const el of elements) {
    const rawName = (el.tags?.["name:en"] || el.tags?.name || "").trim();
    if (!rawName) continue;
    const lower = rawName.toLowerCase();
    if (!unique.has(lower)) {
      unique.set(lower, rawName);
    }
  }

  return Array.from(unique.values()).sort((a, b) =>
    a.localeCompare(b, "en", { sensitivity: "base" })
  );
}

const DESTINATION_PURPOSES = new Set([
  "Tourism",
  "Exam",
  "Medical",
  "Interview",
  "Work",
]);

function escapeOverpassValue(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .trim();
}

function destinationType(tags, purpose) {
  if (purpose === "Tourism") {
    if (tags?.amenity === "place_of_worship") return "Temple / place of worship";
    if (tags?.tourism === "museum") return "Museum";
    if (tags?.tourism === "attraction") return "Attraction";
    if (tags?.tourism === "viewpoint") return "Viewpoint";
    if (tags?.natural === "beach") return "Beach";
    if (tags?.leisure === "park") return "Park";
  }
  if (purpose === "Exam") {
    if (tags?.amenity === "university") return "University";
    if (tags?.amenity === "college") return "College";
    if (tags?.amenity === "school") return "School";
  }
  if (purpose === "Medical") {
    if (tags?.amenity === "hospital") return "Hospital";
    if (tags?.amenity === "clinic") return "Clinic";
  }
  if (purpose === "Interview" || purpose === "Work") {
    if (tags?.amenity === "university") return "College / university";
    if (tags?.amenity === "college") return "College";
    if (tags?.office === "it") return "IT office";
    if (tags?.office) return "Office";
    if (tags?.landuse === "industrial") return "IT park / business area";
  }
  return "Place";
}

function destinationClauses(purpose, searchArea) {
  if (purpose === "Tourism") {
    return [
      `nwr["tourism"~"^(attraction|museum|viewpoint)$"](${searchArea});`,
      `nwr["amenity"="place_of_worship"](${searchArea});`,
      `nwr["leisure"="park"](${searchArea});`,
      `nwr["natural"="beach"](${searchArea});`,
    ];
  }
  if (purpose === "Exam") {
    return [`nwr["amenity"~"^(college|school|university)$"](${searchArea});`];
  }
  if (purpose === "Medical") {
    return [`nwr["amenity"~"^(hospital|clinic)$"](${searchArea});`];
  }
  return [
    `nwr["amenity"~"^(college|university)$"](${searchArea});`,
    `nwr["office"](${searchArea});`,
    `nwr["landuse"="industrial"](${searchArea});`,
  ];
}

export async function fetchDestinationPlaces(
  state,
  district,
  city,
  purpose
) {
  if (!DESTINATION_PURPOSES.has(purpose)) return [];

  const safeState = escapeOverpassValue(state);
  const safeDistrict = escapeOverpassValue(district);
  const safeCity = escapeOverpassValue(city);
  const clauses = destinationClauses(purpose, "around.cityPlace:10000").join(
    "\n      "
  );
  const query = `
    [out:json][timeout:20];
    area["name"="${safeState}"]["boundary"="administrative"]["admin_level"="4"]->.stateArea;
    area["name"="${safeDistrict}"]["boundary"="administrative"]["admin_level"~"^(5|6)$"](area.stateArea)->.districtArea;
    nwr["place"~"^(city|town|village)$"]["name"="${safeCity}"](area.districtArea)->.cityPlace;
    (
      ${clauses}
    );
    out center;
  `;

  const url = OVERPASS_URL;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "User-Agent": getUserAgent(),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(25000),
  });

  if (!res.ok) {
    const bodyPreview = await res.text().catch(() => "");
    const error = new Error(`Overpass returned HTTP ${res.status}`);
    error.status = res.status;
    error.url = url;
    console.error("[Destinations] Overpass error", {
      status: res.status,
      purpose,
      state: safeState,
      district: safeDistrict,
      city: safeCity,
      body: bodyPreview.slice(0, 200),
    });
    throw error;
  }

  const data = await res.json();
  const unique = new Map();
  for (const element of Array.isArray(data.elements) ? data.elements : []) {
    const tags = element.tags || {};
    const name = String(tags["name:en"] || tags.name || "").trim();
    const lat = Number(element.lat ?? element.center?.lat);
    const lng = Number(element.lon ?? element.center?.lon);
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const normalizedName = name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const dedupeKey = `${normalizedName}|${lat.toFixed(5)}|${lng.toFixed(5)}`;
    if (unique.has(dedupeKey)) continue;

    unique.set(dedupeKey, {
      placeId: `${element.type}-${element.id}`,
      name,
      type: destinationType(tags, purpose),
      area:
        tags["addr:suburb"] ||
        tags["addr:neighbourhood"] ||
        tags["addr:city"] ||
        tags["addr:district"] ||
        "",
      lat,
      lng,
    });
  }

  return Array.from(unique.values()).sort((a, b) =>
    a.name.localeCompare(b.name, "en", { sensitivity: "base" })
  );
}

export async function fetchSightseeingPlaces(
  lat,
  lng,
  interests = [],
  radiusMeters = 8000
) {
  const interestSet = new Set(interests.map((i) => String(i).toLowerCase()));
  const clauses = [];

  if (interestSet.size === 0 || interestSet.has("temples")) {
    clauses.push(`node["amenity"="place_of_worship"](around:${radiusMeters},${lat},${lng});`);
  }
  if (interestSet.size === 0 || interestSet.has("beaches")) {
    clauses.push(`node["natural"="beach"](around:${radiusMeters},${lat},${lng});`);
  }
  if (interestSet.size === 0 || interestSet.has("nature")) {
    clauses.push(`node["leisure"="park"](around:${radiusMeters},${lat},${lng});`);
  }
  if (interestSet.size === 0 || interestSet.has("shopping")) {
    clauses.push(`node["shop"="mall"](around:${radiusMeters},${lat},${lng});`);
  }
  if (interestSet.size === 0 || interestSet.has("history")) {
    clauses.push(`node["historic"](around:${radiusMeters},${lat},${lng});`);
    clauses.push(`node["tourism"="attraction"](around:${radiusMeters},${lat},${lng});`);
  }

  const query = `
    [out:json][timeout:15];
    (
      ${clauses.join("\n      ")}
    );
    out 25;
  `;

  const res = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: {
      "User-Agent": getUserAgent(),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Overpass returned HTTP ${res.status}`);
  }

  const data = await res.json();
  const elements = Array.isArray(data.elements) ? data.elements : [];
  const seen = new Set();
  const places = [];

  for (const el of elements) {
    const name = (el.tags?.["name:en"] || el.tags?.name || "").trim();
    if (!name || el.lat == null || el.lon == null) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    places.push({
      id: `${el.type}-${el.id}`,
      name,
      category:
        el.tags?.historic ||
        el.tags?.natural ||
        el.tags?.tourism ||
        el.tags?.leisure ||
        el.tags?.amenity ||
        el.tags?.shop ||
        "place",
      distanceKm: haversineKm(lat, lng, Number(el.lat), Number(el.lon)),
    });
  }

  return places.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 12);
}
