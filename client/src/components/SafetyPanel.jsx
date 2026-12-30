import { apiFetch } from "../api.js";
import { useEffect, useState } from "react";
import { Shield, Hospital, PhoneCall } from "lucide-react";
import Card from "./ui/Card.jsx";

export default function SafetyPanel({ token, trip }) {
  const [police, setPolice] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!trip || !token || trip.venueLat == null || trip.venueLng == null) {
      setPolice([]);
      setHospitals([]);
      return;
    }

    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      lat: String(trip.venueLat),
      lng: String(trip.venueLng),
    });

    apiFetch(`/api/safety?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        setPolice(data.police || []);
        setHospitals(data.hospitals || []);
      })
      .catch(() => setError("Could not load nearby emergency services."))
      .finally(() => setLoading(false));
  }, [trip, token]);

  if (!trip) return null;

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
          Safety &amp; emergency info
        </h2>
        <p className="text-sm text-slate-500">
          Nearby police stations and hospitals within 5 km (OpenStreetMap).
        </p>
      </div>

      {/* India 112 Emergency Card */}
      <Card className="border-orange-200 bg-orange-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F97316] text-white">
            <PhoneCall className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-[#0F172A]">
              National Emergency Helpline (India)
            </p>
            <p className="text-xs text-slate-600">
              Single number for police, ambulance, and fire services.
            </p>
          </div>
        </div>
        <a
          href="tel:112"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#F97316] px-5 text-sm font-bold text-white hover:bg-orange-600 transition-colors"
        >
          Call 112
        </a>
      </Card>

      {loading && (
        <p className="text-sm text-slate-500">Loading nearby services…</p>
      )}

      {!loading && error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {!loading && !error && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
              <h3 className="text-sm font-bold text-[#0F172A]">
                Police stations
              </h3>
            </div>
            {police.length === 0 ? (
              <p className="text-xs text-slate-500">
                None listed within 5 km on OpenStreetMap.
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {police.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-baseline justify-between gap-2"
                  >
                    <span className="text-[#0F172A]">{item.name}</span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {item.distanceKm} km
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <Hospital className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
              <h3 className="text-sm font-bold text-[#0F172A]">Hospitals</h3>
            </div>
            {hospitals.length === 0 ? (
              <p className="text-xs text-slate-500">
                None listed within 5 km on OpenStreetMap.
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {hospitals.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-baseline justify-between gap-2"
                  >
                    <span className="text-[#0F172A]">{item.name}</span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {item.distanceKm} km
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </section>
  );
}
