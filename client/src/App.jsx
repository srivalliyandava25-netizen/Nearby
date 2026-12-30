import { apiFetch } from "./api.js";
import { useEffect, useState } from "react";
import { MapPin, Clock, Menu, X } from "lucide-react";
import Button from "./components/ui/Button.jsx";
import Card from "./components/ui/Card.jsx";
import HomePage from "./components/HomePage.jsx";
import AuthModal from "./components/AuthModal.jsx";
import TripForm from "./TripForm.jsx";
import StaySuggestions from "./StaySuggestions.jsx";
import SafetyPanel from "./components/SafetyPanel.jsx";
import DayPlan from "./DayPlan.jsx";

const TOKEN_KEY = "hellocity_token";

function Logo({ light = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white">
        <MapPin className="h-4 w-4" aria-hidden="true" />
        <Clock
          className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-white p-0.5 text-[#F97316]"
          aria-hidden="true"
        />
      </span>
      <span
        className={`text-lg font-bold tracking-tight ${
          light ? "text-white" : "text-[#0F172A]"
        }`}
      >
        Hello
        <span className={light ? "text-indigo-200" : "text-[#4F46E5]"}>
          City
        </span>
      </span>
    </span>
  );
}

export default function App() {
  const [view, setView] = useState("home"); // "home" | "planner"
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState("login");
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [trips, setTrips] = useState([]);
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [tripsLoading, setTripsLoading] = useState(false);
  const [tripsError, setTripsError] = useState("");
  const [plannerRunKey, setPlannerRunKey] = useState(0);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 40);
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    function handleBrowserNavigation() {
      const wantsPlanner = window.location.pathname === "/planner";
      if (wantsPlanner && user) {
        setView("planner");
      } else if (!wantsPlanner) {
        setView("home");
      }
    }

    window.addEventListener("popstate", handleBrowserNavigation);
    return () => window.removeEventListener("popstate", handleBrowserNavigation);
  }, [user]);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    const wantsPlanner = window.location.pathname === "/planner";

    if (!token) {
      setAuthLoading(false);
      if (wantsPlanner) {
        setView("home");
        setAuthModalTab("login");
        setAuthModalOpen(true);
      }
      return;
    }

    apiFetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        setUser(data.user);
        if (wantsPlanner) setView("planner");
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setUser(null);
        setView("home");
        setAuthModalTab("login");
        setAuthModalOpen(true);
      })
      .finally(() => setAuthLoading(false));
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!user || !token) {
      setTrips([]);
      return;
    }

    setTripsLoading(true);
    setTripsError("");
    apiFetch("/api/trips", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => setTrips(data.trips || []))
      .catch(() => setTripsError("Could not load your saved trips."))
      .finally(() => setTripsLoading(false));
  }, [user]);

  function navigate(nextView) {
    setView(nextView);
    setMenuOpen(false);
    const nextPath = nextView === "planner" ? "/planner" : "/";
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
  }

  function openAuthModal(tab = "login") {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
    setMenuOpen(false);
  }

  function handlePlanClick() {
    if (user) {
      setPlannerRunKey((prev) => prev + 1);
      navigate("planner");
    } else {
      openAuthModal("login");
    }
  }

  function handleAuthSuccess(token, loggedInUser) {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(loggedInUser);
    setPlannerRunKey((prev) => prev + 1);
    setAuthModalOpen(false);
    navigate("planner");
  }

  async function handleLogout() {
    const token = localStorage.getItem(TOKEN_KEY);
    try {
      await apiFetch("/api/auth/logout", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch {
      // Clear local session regardless.
    }
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    navigate("home");
  }

  const activeTrip =
    trips.find((t) => t._id === selectedTripId) || trips[0] || null;
  const transparentNav = view === "home" && !scrolled && !menuOpen;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Sticky Navbar */}
      <header
        className={`fixed top-0 inset-x-0 z-30 transition-colors duration-200 ${
          transparentNav
            ? "bg-transparent border-b border-transparent"
            : "bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm"
        }`}
      >
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate("home")}
            className="focus:outline-none focus:ring-2 focus:ring-[#4F46E5] rounded-xl"
          >
            <Logo light={transparentNav} />
          </button>

          {/* Desktop nav */}
          <nav className="hidden sm:flex items-center gap-6">
            {view === "home" && (
              <>
                <a
                  href="#features"
                  className={`text-sm font-medium transition-colors ${
                    transparentNav
                      ? "text-white/90 hover:text-white"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  Features
                </a>
                <a
                  href="#how-it-works"
                  className={`text-sm font-medium transition-colors ${
                    transparentNav
                      ? "text-white/90 hover:text-white"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  How it works
                </a>
              </>
            )}

            {authLoading ? (
              <span
                className={`text-xs ${
                  transparentNav ? "text-white/70" : "text-slate-400"
                }`}
              >
                Checking session…
              </span>
            ) : user ? (
              <div className="flex items-center gap-2">
                <Button
                  variant={transparentNav ? "secondary" : "ghost"}
                  onClick={() => navigate("planner")}
                >
                  Planner
                </Button>
                <Button variant="secondary" onClick={handleLogout}>
                  Log out
                </Button>
              </div>
            ) : (
              <Button variant="secondary" onClick={() => openAuthModal("login")}>
                Log in
              </Button>
            )}
          </nav>

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            className={`sm:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
              transparentNav
                ? "border-white/30 bg-white/10 text-white"
                : "border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50"
            }`}
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mobile menu drawer */}
        {menuOpen && (
          <div className="sm:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-sm">
            {view === "home" && (
              <>
                <a
                  href="#features"
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Features
                </a>
                <a
                  href="#how-it-works"
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  How it works
                </a>
              </>
            )}
            {authLoading ? (
              <p className="text-sm text-slate-400 px-4 py-2">
                Checking session…
              </p>
            ) : user ? (
              <div className="space-y-2 pt-2">
                <Button
                  variant="ghost"
                  className="w-full justify-start"
                  onClick={() => navigate("planner")}
                >
                  Planner
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={handleLogout}
                >
                  Log out
                </Button>
              </div>
            ) : (
              <div className="pt-2">
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => openAuthModal("login")}
                >
                  Log in
                </Button>
              </div>
            )}
          </div>
        )}
      </header>

      <main>
        {view === "home" && <HomePage onPlanClick={handlePlanClick} />}

        {view === "planner" && user && (
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6 pt-24 pb-16 space-y-8">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#4F46E5]">
                Trip Planner
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
                Hi, {user.name}
              </h1>
              <p className="text-sm sm:text-base text-slate-600">
                Plan your visit and keep everything on schedule.
              </p>
            </div>

            <TripForm
              key={plannerRunKey}
              token={localStorage.getItem(TOKEN_KEY)}
              onBackToHome={() => navigate("home")}
              onTripCreated={(newTrip) => {
                setTrips((prev) => [newTrip, ...prev]);
                setSelectedTripId(newTrip._id);
              }}
            />

            <StaySuggestions
              token={localStorage.getItem(TOKEN_KEY)}
              trip={activeTrip}
            />

            <SafetyPanel
              token={localStorage.getItem(TOKEN_KEY)}
              trip={activeTrip}
            />

            <DayPlan
              token={localStorage.getItem(TOKEN_KEY)}
              trip={activeTrip}
              onTripUpdated={(updatedTrip) =>
                setTrips((prev) =>
                  prev.map((t) =>
                    t._id === updatedTrip._id ? updatedTrip : t
                  )
                )
              }
            />

            <section className="space-y-3">
              <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
                Your saved trips
              </h2>

              {tripsLoading && (
                <div className="grid gap-3">
                  {[1, 2].map((i) => (
                    <Card key={i} className="animate-pulse">
                      <div className="h-4 w-32 rounded bg-slate-200 mb-2" />
                      <div className="h-3 w-48 rounded bg-slate-100" />
                    </Card>
                  ))}
                </div>
              )}

              {!tripsLoading && tripsError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-medium text-red-700"
                >
                  {tripsError}
                </div>
              )}

              {!tripsLoading && !tripsError && trips.length === 0 && (
                <Card className="text-center py-8 text-sm text-slate-500">
                  No trips saved yet. Use the form above to add your visit.
                </Card>
              )}

              {!tripsLoading && !tripsError && trips.length > 0 && (
                <div className="grid gap-3">
                  {trips.map((trip) => {
                    const isSelected = trip._id === activeTrip?._id;
                    return (
                      <button
                        key={trip._id}
                        type="button"
                        onClick={() => setSelectedTripId(trip._id)}
                        className={`text-left w-full bg-white rounded-2xl border p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 transition-all ${
                          isSelected
                            ? "border-[#4F46E5] ring-1 ring-[#4F46E5]"
                            : "border-slate-200 hover:border-indigo-300"
                        }`}
                      >
                        <div className="space-y-1">
                          <p className="font-semibold text-[#0F172A]">
                            {trip.city}
                          </p>
                          <p className="text-xs text-slate-500">
                            {trip.venueAddress}
                          </p>
                          <p className="text-sm text-slate-600">
                            Interview: {trip.interviewDate} at{" "}
                            {trip.interviewTime}
                          </p>
                        </div>
                        <div className="text-sm sm:text-right">
                          <p className="font-bold text-[#4F46E5]">
                            ₹{trip.budget}
                          </p>
                          <p className="text-slate-500">
                            {trip.foodPreference}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <AuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />
    </div>
  );
}
