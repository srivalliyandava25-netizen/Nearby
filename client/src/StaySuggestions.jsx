import { apiFetch } from "./api.js";
import { useEffect, useState } from "react";
import { Building2, MapPin } from "lucide-react";
import Card from "./components/ui/Card.jsx";

function StaysSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2" aria-label="Loading stays">
      {[1, 2, 3, 4].map((i) => (
        <Card key={i} className="animate-pulse space-y-4">
          <div className="space-y-2">
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="h-3 w-28 rounded bg-slate-100" />
          </div>
          <div className="pt-3 border-t border-slate-100 flex justify-between">
            <div className="h-3 w-24 rounded bg-slate-100" />
            <div className="h-5 w-28 rounded bg-slate-200" />
          </div>
        </Card>
      ))}
    </div>
  );
}

export default function StaySuggestions({ token, trip }) {
  const [stays, setStays] = useState([]);
  const [searchRadiusKm, setSearchRadiusKm] = useState(3);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!trip || !token || trip.venueLat == null || trip.venueLng == null) {
      setStays([]);
      return;
    }

    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      lat: String(trip.venueLat),
      lng: String(trip.venueLng),
    });

    apiFetch(`/api/stays?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        setStays(data.stays || []);
        setSearchRadiusKm(data.searchRadiusKm || 3);
      })
      .catch(() => setError("Could not load nearby stays from OpenStreetMap."))
      .finally(() => setLoading(false));
  }, [trip, token]);

  if (!trip) return null;

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
            Nearby hotels &amp; hostels in {trip.city}
          </h2>
          <span className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700">
            Not verified by HelloCity
          </span>
        </div>
        <p className="text-sm text-slate-500">
          Please confirm availability and prices by phone before paying. Data ©{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-[#4F46E5]"
          >
            OpenStreetMap
          </a>{" "}
          contributors.
        </p>
      </div>

      {loading && <StaysSkeleton />}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {!loading && !error && searchRadiusKm > 3 && stays.length > 0 && (
        <p className="text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 inline-block">
          Expanded search radius to {searchRadiusKm} km because fewer than 3
          stays were found within 3 km.
        </p>
      )}

      {!loading && !error && stays.length === 0 && (
        <Card className="text-center space-y-2 py-10">
          <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#0F172A]">
            No hotels, hostels, or guest houses found within 10 km
          </p>
          <p className="text-sm text-slate-500 max-w-sm mx-auto">
            Try correcting the venue pin on the map, or search with a nearby
            landmark, area, or PIN code.
          </p>
        </Card>
      )}

      {!loading && !error && stays.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {stays.map((stay, index) => (
            <Card
              key={stay.id}
              className="flex flex-col justify-between gap-4 hover:border-indigo-300 transition-colors"
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-bold text-[#0F172A]">
                  {index + 1}
                </span>
                <div className="space-y-0.5 min-w-0">
                  <p className="font-semibold text-[#0F172A] leading-snug">
                    {stay.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {stay.type}
                    {stay.address ? ` · ${stay.address}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {stay.distanceKm} km from venue (straight line)
                </p>
                <div className="text-right">
                  {stay.price != null ? (
                    <>
                      <span className="text-base font-bold text-[#4F46E5]">
                        ₹{stay.price}
                      </span>
                      <span className="text-xs text-slate-500 ml-1">
                        / night
                      </span>
                    </>
                  ) : (
                    <span className="inline-block rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                      Price not available
                    </span>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
