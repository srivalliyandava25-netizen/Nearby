export const VENUE_COORDS = {
  Whitefield: { lat: 12.9698, lng: 77.7500 },
  "Electronic City": { lat: 12.8452, lng: 77.6602 },
  Koramangala: { lat: 12.9352, lng: 77.6245 },
};

export const DEMO_STAYS = [
  {
    id: "stay-1",
    name: "Whitefield Comfort Inn",
    area: "Whitefield",
    price: 1800,
    lat: 12.9716,
    lng: 77.7445,
  },
  {
    id: "stay-2",
    name: "ITPL Metro Rooms",
    area: "Whitefield",
    price: 1400,
    lat: 12.9854,
    lng: 77.7361,
  },
  {
    id: "stay-3",
    name: "Brookefield Nest",
    area: "Whitefield",
    price: 2600,
    lat: 12.9652,
    lng: 77.7178,
  },
  {
    id: "stay-4",
    name: "EC Phase 1 Lodge",
    area: "Electronic City",
    price: 1200,
    lat: 12.8489,
    lng: 77.6641,
  },
  {
    id: "stay-5",
    name: "Infosys Gate Stay",
    area: "Electronic City",
    price: 2100,
    lat: 12.8415,
    lng: 77.6552,
  },
  {
    id: "stay-6",
    name: "Neeladri Road Suites",
    area: "Electronic City",
    price: 2900,
    lat: 12.8394,
    lng: 77.6486,
  },
  {
    id: "stay-7",
    name: "Koramangala 4th Block PG",
    area: "Koramangala",
    price: 1300,
    lat: 12.9334,
    lng: 77.6271,
  },
  {
    id: "stay-8",
    name: "Sony World Residency",
    area: "Koramangala",
    price: 2400,
    lat: 12.9378,
    lng: 77.6295,
  },
  {
    id: "stay-9",
    name: "Forum Mall Boutique Stay",
    area: "Koramangala",
    price: 3200,
    lat: 12.9345,
    lng: 77.6114,
  },
  {
    id: "stay-10",
    name: "HSR Layout Transit Rooms",
    area: "HSR Layout",
    price: 1600,
    lat: 12.9121,
    lng: 77.6446,
  },
];

// Straight-line distance in kilometers (Haversine formula)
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
