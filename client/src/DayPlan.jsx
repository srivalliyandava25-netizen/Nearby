import { apiFetch } from "./api.js";
import { useEffect, useState } from "react";
import {
  CalendarClock,
  SlidersHorizontal,
  RefreshCw,
  Copy,
  Check,
} from "lucide-react";
import Button from "./components/ui/Button.jsx";
import Input from "./components/ui/Input.jsx";
import Card from "./components/ui/Card.jsx";

function PlanSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading day plan">
      <Card className="animate-pulse">
        <div className="flex justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="h-4 w-48 rounded bg-slate-200" />
            <div className="h-3 w-32 rounded bg-slate-100" />
          </div>
          <div className="h-7 w-20 rounded bg-slate-200" />
        </div>
      </Card>
      <Card className="animate-pulse space-y-4">
        <div className="h-4 w-28 rounded bg-indigo-100" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-1.5 pl-5 border-l border-slate-200">
            <div className="h-4 w-56 max-w-full rounded bg-slate-200" />
            <div className="h-3 w-40 rounded bg-slate-100" />
          </div>
        ))}
      </Card>
    </div>
  );
}

export default function DayPlan({ token, trip, onTripUpdated }) {
  const [plan, setPlan] = useState(null);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [editTime, setEditTime] = useState("");
  const [editBudget, setEditBudget] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!trip?._id || !token) {
      setPlan(null);
      return;
    }

    setEditTime(trip.interviewTime);
    setEditBudget(String(trip.budget));
    setError("");
    setLoadingSaved(true);

    apiFetch(`/api/plan/${trip._id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => setPlan(data.plan || null))
      .catch(() => setPlan(null))
      .finally(() => setLoadingSaved(false));
  }, [trip?._id, token]);

  if (!trip) return null;

  async function generatePlan() {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ tripId: trip._id }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate your day plan.");
        return;
      }

      setPlan(data.plan);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveAndReplan(e) {
    e.preventDefault();
    setError("");

    const budgetNum = Number(editBudget);
    if (!editTime) {
      setError("Please select a valid interview time.");
      return;
    }
    if (!Number.isFinite(budgetNum) || budgetNum < 500) {
      setError("Please enter a budget of at least ₹500.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch(`/api/trips/${trip._id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          interviewTime: editTime,
          budget: budgetNum,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update trip.");
        return;
      }

      if (data.trip && onTripUpdated) {
        onTripUpdated(data.trip);
      }
      if (data.plan) {
        setPlan(data.plan);
      }
      if (data.planError) {
        setError(data.planError);
      }
      setEditing(false);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const remainingBudget = plan
    ? trip.budget - (plan.totalEstimatedCost || 0)
    : 0;
  const overBudget = remainingBudget < 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
            AI day plan
          </h2>
          <p className="text-sm text-slate-500">
            Reaches your {trip.city} venue 45 minutes early, saved to your
            account.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {plan && (
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                const lines = [
                  `HelloCity Plan — ${trip.purpose || "Visit"} in ${trip.city}`,
                  `Venue: ${trip.venueDisplayName || trip.venueAddress}`,
                  `Date: ${trip.interviewDate}${trip.interviewTime ? ` at ${trip.interviewTime}` : ""}`,
                  `Estimated total: ₹${plan.totalEstimatedCost} (Budget: ₹${trip.budget})`,
                  "",
                  ...plan.days.flatMap((d) => [
                    d.date,
                    ...d.items.map(
                      (i) =>
                        `  ${i.time} - ${i.title}${i.estimatedCost > 0 ? ` (₹${i.estimatedCost})` : ""}`
                    ),
                    "",
                  ]),
                ];
                try {
                  await navigator.clipboard.writeText(lines.join("\n"));
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                } catch {
                  // Ignore clipboard errors gracefully
                }
              }}
            >
              {copied ? (
                <Check className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copied ? "Copied!" : "Copy my plan"}
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setEditTime(trip.interviewTime);
              setEditBudget(String(trip.budget));
              setEditing((prev) => !prev);
            }}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            {editing ? "Cancel" : "Edit & re-plan"}
          </Button>

          <Button type="button" onClick={generatePlan} disabled={loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {loading
              ? "Re-planning…"
              : plan
              ? "Regenerate"
              : "Generate day plan"}
          </Button>
        </div>
      </div>

      {editing && (
        <Card className="border-indigo-200 space-y-4">
          <p className="text-sm font-semibold text-[#0F172A]">
            Update interview time or budget to auto re-plan
          </p>
          <form onSubmit={handleSaveAndReplan} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="editTime"
                label="Interview / exam time"
                type="time"
                value={editTime}
                onChange={(e) => setEditTime(e.target.value)}
              />
              <Input
                id="editBudget"
                label="Budget (₹)"
                type="number"
                min="500"
                step="100"
                value={editBudget}
                onChange={(e) => setEditBudget(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={loading} className="w-full sm:w-auto">
              {loading ? "Saving & re-planning…" : "Save & re-plan"}
            </Button>
          </form>
        </Card>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {(loadingSaved || loading) && <PlanSkeleton />}

      {!loadingSaved && !loading && !error && !plan && (
        <Card className="text-center space-y-2 py-10">
          <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
            <CalendarClock className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#0F172A]">
            No saved plan yet
          </p>
          <p className="text-sm text-slate-500 max-w-sm mx-auto">
            Tap &ldquo;Generate day plan&rdquo; to create a day-wise schedule
            that gets you to your {trip.city} venue 45 minutes early.
          </p>
        </Card>
      )}

      {!loadingSaved && !loading && plan && (
        <div className="space-y-4">
          {/* Budget Summary Card */}
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#4F46E5]">
                  Budget summary
                </p>
                <p className="text-sm text-slate-600">{plan.summary}</p>
                {plan.selectedStay && (
                  <p className="text-xs text-slate-500">
                    Selected stay:{" "}
                    <span className="font-semibold text-[#0F172A]">
                      {plan.selectedStay}
                    </span>
                  </p>
                )}
              </div>
              <span
                className={`shrink-0 self-start rounded-full border px-3 py-1 text-xs font-semibold ${
                  overBudget
                    ? "border-orange-200 bg-orange-50 text-orange-700"
                    : "border-indigo-200 bg-indigo-50 text-[#4F46E5]"
                }`}
              >
                {overBudget
                  ? `₹${Math.abs(remainingBudget)} over`
                  : `₹${remainingBudget} left`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Estimated total</p>
                <p className="text-xl font-bold text-[#4F46E5]">
                  ₹{plan.totalEstimatedCost}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Your budget</p>
                <p className="text-xl font-bold text-[#0F172A]">
                  ₹{trip.budget}
                </p>
              </div>
            </div>
          </Card>

          {/* Vertical Timeline */}
          {plan.days.map((day) => (
            <Card key={day.date} className="space-y-5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#4F46E5]">
                {day.date}
              </h3>

              <ol className="space-y-5 border-l border-slate-200 pl-5 ml-1.5">
                {day.items.map((item, idx) => (
                  <li key={`${day.date}-${idx}`} className="relative space-y-1">
                    <span
                      className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${
                        item.type === "interview"
                          ? "bg-[#F97316]"
                          : "bg-[#4F46E5]"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm sm:text-base font-semibold text-[#0F172A]">
                        <span className="mr-2 font-bold text-[#4F46E5]">
                          {item.time}
                        </span>
                        {item.title}
                      </p>
                      <span className="text-xs font-semibold text-slate-500">
                        {item.estimatedCost > 0
                          ? `₹${item.estimatedCost}`
                          : "Free"}
                      </span>
                    </div>
                    {item.notes && (
                      <p className="text-sm text-slate-500 leading-relaxed">
                        {item.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
