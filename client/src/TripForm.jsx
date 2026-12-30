import { apiFetch } from "./api.js";
import { useEffect, useState } from "react";
import {
  Briefcase,
  GraduationCap,
  Stethoscope,
  Building2,
  Compass,
  MoreHorizontal,
  MapPin,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Upload,
  FileText,
} from "lucide-react";
import Button from "./components/ui/Button.jsx";
import Input from "./components/ui/Input.jsx";
import Card from "./components/ui/Card.jsx";
import SearchableSelect from "./components/ui/SearchableSelect.jsx";
import VenueMap from "./components/VenueMap.jsx";
import indiaLocations from "./data/indiaLocations.json";

const PURPOSE_OPTIONS = [
  { id: "Interview", label: "Interview", icon: Briefcase },
  { id: "Exam", label: "Exam", icon: GraduationCap },
  { id: "Medical", label: "Medical", icon: Stethoscope },
  { id: "Work", label: "Work", icon: Building2 },
  { id: "Tourism", label: "Tourism", icon: Compass },
  { id: "Other", label: "Other", icon: MoreHorizontal },
];

const FOOD_PREFERENCES = [
  "Vegetarian",
  "Non-Vegetarian",
  "Vegan",
  "No preference",
];

const INTERESTS = [
  { id: "temples", label: "Temples" },
  { id: "beaches", label: "Beaches" },
  { id: "nature", label: "Nature" },
  { id: "shopping", label: "Shopping" },
  { id: "history", label: "History" },
];

const STEP_TITLES = {
  1: "Why are you visiting?",
  2: "Where do you need to go?",
  3: "When and budget",
};

const STEP3_HEADINGS = {
  Tourism: "Plan your sightseeing",
  Interview: "Plan your appointment",
  Exam: "Plan your exam visit",
  Medical: "Plan your medical visit",
  Work: "Plan your work visit",
  Other: "Plan your visit",
};

export default function TripForm({
  token,
  onTripCreated,
  initialValues,
  onBackToHome,
}) {
  const [step, setStep] = useState(1);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [extracted, setExtracted] = useState(null);
  const [form, setForm] = useState({
    purpose: "",
    state: "",
    district: "",
    city: initialValues?.city || "",
    venueAddress: initialValues?.venueAddress || "",
    interviewDate: initialValues?.interviewDate || "",
    interviewTime: "",
    arrivalTime: "",
    departureTime: "",
    travellers: "1",
    budget: initialValues?.budget || "",
    foodPreference: "",
    interests: [],
    attendants: "",
    selectedPlaces: [],
  });
  const [candidates, setCandidates] = useState([]);
  const [approximateNote, setApproximateNote] = useState("");
  const [matchedLocation, setMatchedLocation] = useState(null);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [townsList, setTownsList] = useState([]);
  const [townsLoading, setTownsLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [destinations, setDestinations] = useState([]);
  const [destinationSearch, setDestinationSearch] = useState("");
  const [destinationOffset, setDestinationOffset] = useState(0);
  const [destinationHasMore, setDestinationHasMore] = useState(false);
  const [destinationsLoading, setDestinationsLoading] = useState(false);
  const [destinationError, setDestinationError] = useState("");

  const statesList = (indiaLocations.states || []).map((s) => s.name);
  const selectedStateObj = (indiaLocations.states || []).find(
    (s) => s.name === form.state
  );
  const districtsList = (selectedStateObj?.districts || []).map((d) => d.name);

  const isTourism = form.purpose === "Tourism";
  const isInterviewOrExam =
    form.purpose === "Interview" || form.purpose === "Exam";
  const isMedical = form.purpose === "Medical";
  const isWork = form.purpose === "Work";
  const appointmentRequired = isInterviewOrExam || isMedical || isWork;
  const locationStep = isInterviewOrExam ? 3 : 2;
  const detailsStep = isInterviewOrExam ? 4 : 3;
  const totalSteps = isInterviewOrExam ? 4 : 3;
  const hasDestinationContext = Boolean(
    form.state.trim() && form.district.trim() && form.city.trim()
  );
  const supportsDestinations = Boolean(form.purpose && form.purpose !== "Other");
  const stepTitles = {
    1: STEP_TITLES[1],
    2: isInterviewOrExam ? "Upload call letter (optional)" : STEP_TITLES[2],
    3: STEP_TITLES[2],
    4: STEP_TITLES[3],
  };

  useEffect(() => {
    const currentState = window.history.state || {};
    window.history.replaceState(
      { ...currentState, plannerStep: 1 },
      "",
      window.location.href
    );
    function handleStepBack(event) {
      if (event.state?.plannerStep) {
        setStep(event.state.plannerStep);
      } else {
        setStep(1);
      }
    }

    window.addEventListener("popstate", handleStepBack);
    return () => window.removeEventListener("popstate", handleStepBack);
  }, []);

  function goToStep(nextStep, { replace = false } = {}) {
    setStep(nextStep);
    const nextState = { ...(window.history.state || {}), plannerStep: nextStep };
    if (replace) {
      window.history.replaceState(nextState, "", window.location.href);
    } else {
      window.history.pushState(nextState, "", window.location.href);
    }
  }

  useEffect(() => {
    const district = form.district.trim();
    if (!district || !token) {
      setTownsList([]);
      return;
    }

    let cancelled = false;
    setTownsLoading(true);
    const params = new URLSearchParams({
      state: form.state.trim(),
      district,
    });

    apiFetch(`/api/towns?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled) setTownsList(Array.isArray(data.towns) ? data.towns : []);
      })
      .catch(() => {
        if (!cancelled) setTownsList([]);
      })
      .finally(() => {
        if (!cancelled) setTownsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [form.state, form.district, token]);

  async function loadDestinations(offset = 0, append = false) {
    if (!hasDestinationContext || !supportsDestinations || !token) return;
    setDestinationsLoading(true);
    setDestinationError("");
    try {
      const params = new URLSearchParams({
        state: form.state.trim(),
        district: form.district.trim(),
        city: form.city.trim(),
        purpose: form.purpose,
        search: destinationSearch.trim(),
        offset: String(offset),
      });
      const res = await apiFetch(`/api/destinations?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load destinations.");
      const nextDestinations = data.destinations || [];
      setDestinations((prev) =>
        append ? [...prev, ...nextDestinations] : nextDestinations
      );
      setDestinationOffset(offset + nextDestinations.length);
      setDestinationHasMore(Boolean(data.hasMore));
    } catch (err) {
      setDestinationError(err.message || "Could not load destinations.");
      if (!append) setDestinations([]);
    } finally {
      setDestinationsLoading(false);
    }
  }

  useEffect(() => {
    setDestinations([]);
    setDestinationOffset(0);
    setDestinationHasMore(false);
    setDestinationError("");
    if (!hasDestinationContext || !supportsDestinations || !token) return;

    const timer = window.setTimeout(() => loadDestinations(0), 250);
    return () => window.clearTimeout(timer);
  }, [
    form.state,
    form.district,
    form.city,
    form.purpose,
    destinationSearch,
    token,
  ]);

  function updateField(name, value) {
    if (
      name === "purpose" &&
      value !== "Interview" &&
      value !== "Exam"
    ) {
      setUploadFile(null);
      setExtracted(null);
      setUploadError("");
    }

    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "state") {
        next.district = "";
        next.city = "";
        next.venueAddress = "";
        next.selectedPlaces = [];
      } else if (name === "district") {
        next.city = "";
        next.venueAddress = "";
        next.selectedPlaces = [];
      } else if (name === "city") {
        next.venueAddress = "";
        next.selectedPlaces = [];
      } else if (name === "venueAddress") {
        next.selectedPlaces = [];
      } else if (name === "purpose") {
        if (value === "Tourism") {
          next.interviewDate = "";
          next.interviewTime = "";
        } else if (prev.purpose === "Tourism") {
          next.travellers = "1";
          next.interests = [];
        }
        if (value !== "Tourism" && prev.purpose === "Tourism") {
          next.travellers = "1";
          next.interests = [];
        }
        if (value !== "Medical") {
          next.attendants = "";
        }
        if (value !== "Tourism") {
          next.selectedPlaces = [];
        }
      }
      return next;
    });
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    if (
      name === "state" ||
      name === "district" ||
      name === "city" ||
      name === "venueAddress"
    ) {
      setCandidates([]);
      setApproximateNote("");
      setMatchedLocation(null);
      setLocationConfirmed(false);
    }
  }

  function handleUploadChange(event) {
    const file = event.target.files?.[0] || null;
    setUploadError("");
    setExtracted(null);
    if (!file) {
      setUploadFile(null);
      return;
    }
    const allowedTypes = ["application/pdf", "image/jpeg", "image/png"];
    if (!allowedTypes.includes(file.type)) {
      setUploadFile(null);
      setUploadError("Upload a PDF, JPG, or PNG file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadFile(null);
      setUploadError("The file is too large. Maximum size is 5 MB.");
      return;
    }
    setUploadFile(file);
  }

  async function handleExtractDocument() {
    if (!uploadFile) {
      setUploadError("Choose a PDF, JPG, or PNG file first.");
      return;
    }
    setUploadError("");
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", uploadFile);
      const res = await apiFetch("/api/trip-documents/extract", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || "Could not read this document.");
        return;
      }
      setExtracted(data.extracted);
    } catch {
      setUploadError("Could not reach the server. You can enter details manually.");
    } finally {
      setUploading(false);
    }
  }

  function useExtractedDetails() {
    setForm((prev) => ({
      ...prev,
      purpose: prev.purpose || extracted?.purpose,
      interviewDate: extracted?.date || prev.interviewDate,
      interviewTime: extracted?.reportingTime || prev.interviewTime,
      venueAddress: extracted?.venueAddress || prev.venueAddress,
    }));
    goToStep(3);
    setFieldErrors({});
    setUploadError("");
  }

  async function handleFindVenue() {
    setError("");
    const errors = {};
    if (!form.city.trim() && !form.district.trim() && !form.state.trim()) {
      errors.city = "Please enter at least a city, district, or state.";
    }
    if (form.venueAddress.trim().length < 3) {
      errors.venueAddress = "Please enter a venue name or address.";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setGeocoding(true);
    setCandidates([]);
    setApproximateNote("");
    setMatchedLocation(null);
    setLocationConfirmed(false);

    try {
      const res = await apiFetch("/api/geocode", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          state: form.state.trim(),
          district: form.district.trim(),
          city: form.city.trim(),
          venueAddress: form.venueAddress.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            "No matching venues found. Try adding a landmark, area, or PIN code."
        );
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        return;
      }

      setCandidates(data.results || []);
      setApproximateNote(
        data.approximate
          ? data.fallbackReason ||
              "Approximate location — drag the pin to adjust."
          : ""
      );
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setGeocoding(false);
    }
  }

  function validateStep2() {
    const errors = {};
    if (form.city.trim().length < 2) {
      errors.city = "Please enter a city or town.";
    }
    if (form.venueAddress.trim().length < 3) {
      errors.venueAddress = "Please enter a venue name or address.";
    }
    if (!matchedLocation || !locationConfirmed) {
      errors.venueAddress =
        "Please find and confirm the venue location (or pick it on the map).";
    }
    return errors;
  }

  function handleDestinationSelect(place) {
    const nextPlaces = isTourism
      ? form.selectedPlaces.some((item) => item.placeId === place.placeId)
        ? form.selectedPlaces.filter((item) => item.placeId !== place.placeId)
        : [...form.selectedPlaces, place]
      : [place];

    setForm((prev) => ({
      ...prev,
      selectedPlaces: nextPlaces,
      venueAddress: nextPlaces.map((item) => item.name).join(", "),
    }));
    setFieldErrors((prev) => ({ ...prev, venueAddress: "" }));
    setCandidates([]);
    setApproximateNote("");

    if (nextPlaces.length > 0) {
      const primary = nextPlaces[0];
      setMatchedLocation({
        placeId: primary.placeId,
        displayName: primary.name,
        lat: primary.lat,
        lng: primary.lng,
      });
      setLocationConfirmed(true);
    } else {
      setMatchedLocation(null);
      setLocationConfirmed(false);
    }
  }

  function validateStep3() {
    const errors = {};
    const appointmentRequired = isInterviewOrExam || isMedical || isWork;

    // Visit / appointment date & time (purpose-dependent)
    if (isTourism) {
      // Tourism hides visit date and appointment time
    } else if (appointmentRequired) {
      if (!form.interviewDate) {
        errors.interviewDate = "Please select your appointment date.";
      }
      if (!form.interviewTime) {
        errors.interviewTime = "Please select your appointment time.";
      }
    } else if (form.purpose === "Other") {
      if (Boolean(form.interviewDate) !== Boolean(form.interviewTime)) {
        errors.interviewDate =
          "Please provide both the date and time, or leave both empty.";
      }
    }

    // Arrival and departure are always collected; departure must be after arrival.
    if (!form.arrivalTime) {
      errors.arrivalTime = "Please enter your arrival date and time.";
    }
    if (!form.departureTime) {
      errors.departureTime = "Please enter your departure date and time.";
    }
    if (form.arrivalTime && form.departureTime) {
      const arrival = new Date(form.arrivalTime);
      const departure = new Date(form.departureTime);
      if (isNaN(arrival.getTime())) {
        errors.arrivalTime = "Please enter a valid arrival date and time.";
      }
      if (isNaN(departure.getTime())) {
        errors.departureTime = "Please enter a valid departure date and time.";
      }
      if (
        !isNaN(arrival.getTime()) &&
        !isNaN(departure.getTime()) &&
        departure <= arrival
      ) {
        errors.departureTime = "Departure must be after arrival.";
      }
      // Appointment must fall between arrival and departure
      if (
        !isNaN(arrival.getTime()) &&
        !isNaN(departure.getTime()) &&
        form.interviewDate &&
        form.interviewTime
      ) {
        const appt = new Date(`${form.interviewDate}T${form.interviewTime}`);
        if (isNaN(appt.getTime())) {
          errors.interviewDate = "Please enter a valid appointment date and time.";
        }
        if (
          !isNaN(appt.getTime()) &&
          (appt < arrival || appt > departure)
        ) {
          errors.interviewDate =
            "Appointment must fall between arrival and departure.";
        }
      }
    }

    // Travellers only apply to Tourism
    if (isTourism) {
      const travellersNum = Number(form.travellers);
      if (!Number.isInteger(travellersNum) || travellersNum < 1 || travellersNum > 20) {
        errors.travellers = "Enter between 1 and 20 travellers.";
      }
    }

    // Number of attendants only applies to Medical
    if (isMedical) {
      const attendantsNum = Number(form.attendants);
      if (!Number.isInteger(attendantsNum) || attendantsNum < 1 || attendantsNum > 20) {
        errors.attendants = "Enter between 1 and 20 attendants.";
      }
    }

    const budgetNum = Number(form.budget);
    if (!form.budget || !Number.isFinite(budgetNum) || budgetNum < 500) {
      errors.budget = "Please enter a budget of at least ₹500.";
    }
    if (!FOOD_PREFERENCES.includes(form.foodPreference)) {
      errors.foodPreference = "Please select a food preference.";
    }
    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const errors = validateStep3();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await apiFetch("/api/trips", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          purpose: form.purpose,
          city: form.city.trim(),
          venueAddress: form.venueAddress.trim(),
          venueDisplayName: matchedLocation.displayName,
          venueLat: matchedLocation.lat,
          venueLng: matchedLocation.lng,
          // Tourism hides visit date and appointment time
          interviewDate: isTourism ? "" : form.interviewDate,
          interviewTime: isTourism ? "" : form.interviewTime,
          arrivalTime: form.arrivalTime,
          departureTime: form.departureTime,
          travellers: isTourism ? Number(form.travellers) : 1,
          budget: Number(form.budget),
          attendants: isMedical ? Number(form.attendants) : 0,
          interests: isTourism ? form.interests : [],
          selectedPlaces: isTourism ? form.selectedPlaces : [],
          foodPreference: form.foodPreference,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save your trip.");
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        return;
      }

      onTripCreated(data.trip);
      setForm({
        purpose: "",
        state: "",
        district: "",
        city: "",
        venueAddress: "",
        interviewDate: "",
        interviewTime: "",
        arrivalTime: "",
        departureTime: "",
        travellers: "1",
        budget: "",
        foodPreference: "",
        interests: [],
        attendants: "",
        selectedPlaces: [],
      });
      setCandidates([]);
      setApproximateNote("");
      setMatchedLocation(null);
      setLocationConfirmed(false);
      setUploadFile(null);
      setExtracted(null);
      goToStep(1, { replace: true });
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card padding="p-6 sm:p-8" className="space-y-6">
      {step === 2 && isInterviewOrExam && (
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#4F46E5]">
              Optional shortcut
            </p>
            <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
              Upload call letter or hall ticket
            </h2>
            <p className="text-sm text-slate-600">
              We can read the purpose, event date, reporting time and venue address. You will review everything before planning.
            </p>
          </div>

          <label
            htmlFor="trip-document"
            className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 px-6 py-10 text-center hover:border-[#4F46E5]"
          >
            {uploadFile ? (
              <FileText className="h-8 w-8 text-[#4F46E5]" aria-hidden="true" />
            ) : (
              <Upload className="h-8 w-8 text-[#4F46E5]" aria-hidden="true" />
            )}
            <span className="text-sm font-semibold text-[#0F172A]">
              {uploadFile ? uploadFile.name : "Choose a document"}
            </span>
            <span className="text-xs text-slate-500">PDF, JPG or PNG · maximum 5 MB</span>
            <input
              id="trip-document"
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="sr-only"
              onChange={handleUploadChange}
            />
          </label>

          {uploadError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {uploadError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="secondary"
              onClick={() => goToStep(1)}
              className="w-full sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </Button>
            <Button
              type="button"
              onClick={handleExtractDocument}
              disabled={!uploadFile || uploading}
              className="w-full sm:flex-1"
            >
              {uploading ? "Reading document…" : "Extract details"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => goToStep(3)}
              className="w-full sm:flex-1"
            >
              Fill manually
            </Button>
          </div>

          {extracted && (
            <div className="space-y-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 sm:p-5">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">Review extracted details</p>
                <p className="mt-1 text-xs text-slate-600">Edit anything before using these details. Empty fields were not clear in the document.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="extracted-purpose" className="block text-sm font-medium text-[#0F172A]">Purpose</label>
                  <select
                    id="extracted-purpose"
                    value={extracted.purpose}
                    onChange={(e) => setExtracted((prev) => ({ ...prev, purpose: e.target.value }))}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-base text-[#0F172A] outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]"
                  >
                    <option value="">Not clear</option>
                    {PURPOSE_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                  </select>
                </div>
                <Input id="extracted-date" label="Date" type="date" value={extracted.date} onChange={(e) => setExtracted((prev) => ({ ...prev, date: e.target.value }))} />
                <Input id="extracted-time" label="Reporting time" type="time" value={extracted.reportingTime} onChange={(e) => setExtracted((prev) => ({ ...prev, reportingTime: e.target.value }))} />
                <Input id="extracted-venue" label="Venue address" type="text" value={extracted.venueAddress} onChange={(e) => setExtracted((prev) => ({ ...prev, venueAddress: e.target.value }))} />
              </div>
              <Button type="button" onClick={useExtractedDetails} className="w-full">
                Use these details and continue
              </Button>
            </div>
          )}
        </div>
      )}

      {step > 0 && !(step === 2 && isInterviewOrExam) && <>
      {/* Progress bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-[#4F46E5] uppercase tracking-wide">
            Step {step} of {totalSteps}
          </span>
          <span className="text-slate-500">{stepTitles[step]}</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#4F46E5] transition-all duration-300"
            style={{ width: `${(step / totalSteps) * 100}%` }}
          />
        </div>
      </div>

      <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
        {step === detailsStep
          ? STEP3_HEADINGS[form.purpose] || STEP3_HEADINGS.Other
          : stepTitles[step]}
      </h2>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* Step 1: Only large purpose cards */}
        {step === 1 && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {PURPOSE_OPTIONS.map(({ id, label, icon: Icon }) => {
                const selected = form.purpose === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => updateField("purpose", id)}
                    className={`flex flex-col items-center justify-center gap-3 rounded-2xl border p-6 text-center transition-all ${
                      selected
                        ? "border-[#4F46E5] bg-indigo-50 text-[#4F46E5] ring-1 ring-[#4F46E5]"
                        : "border-slate-200 bg-white text-[#0F172A] hover:border-indigo-300 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${
                        selected
                          ? "bg-[#4F46E5] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="text-sm sm:text-base font-semibold">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                onClick={onBackToHome}
                className="w-full sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button
                type="button"
                disabled={!form.purpose}
                onClick={() => goToStep(2)}
                className="w-full flex-1"
              >
                Next
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </>
        )}

        {/* Step 2: Where do you need to go? */}
        {step === locationStep && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <SearchableSelect
                id="state"
                label="State / UT"
                value={form.state}
                onChange={(val) => updateField("state", val)}
                options={statesList}
                placeholder="Search state…"
                allowCustom
              />
              <SearchableSelect
                id="district"
                label="District"
                value={form.district}
                onChange={(val) => updateField("district", val)}
                options={districtsList}
                placeholder={
                  form.state ? "Search district…" : "Select state first"
                }
                disabled={!form.state && statesList.length > 0}
                allowCustom
              />
              {townsLoading ? (
                <Input
                  id="city"
                  label="City / Town"
                  type="text"
                  disabled
                  value=""
                  placeholder="Loading towns…"
                />
              ) : townsList.length > 0 ? (
                <SearchableSelect
                  id="city"
                  label="City / Town"
                  value={form.city}
                  onChange={(val) => updateField("city", val)}
                  options={townsList}
                  placeholder="Enter your city, town or village"
                  allowCustom
                  error={fieldErrors.city}
                />
              ) : (
                <Input
                  id="city"
                  label="City / Town"
                  type="text"
                  value={form.city}
                  onChange={(e) => updateField("city", e.target.value)}
                  placeholder="Enter your city, town or village"
                  error={fieldErrors.city}
                />
              )}
            </div>

            {supportsDestinations && hasDestinationContext && (
              <div className="space-y-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    Choose your destination
                  </p>
                  <p className="text-xs text-slate-600">
                    {isTourism
                      ? "Select one or more places from OpenStreetMap."
                      : "Select a place from OpenStreetMap for this visit."}
                  </p>
                </div>
                <Input
                  id="destinationSearch"
                  label="Search destinations"
                  type="search"
                  value={destinationSearch}
                  onChange={(e) => setDestinationSearch(e.target.value)}
                  placeholder="Search by name, type or area"
                />
                {destinationsLoading && destinations.length === 0 && (
                  <p className="text-sm text-slate-500">Loading destinations…</p>
                )}
                {destinationError && (
                  <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                    {destinationError}
                  </div>
                )}
                {!destinationsLoading && !destinationError && destinations.length === 0 && (
                  <p className="text-sm text-slate-500">
                    No listed destinations found. You can enter an address below.
                  </p>
                )}
                {destinations.length > 0 && (
                  <div className="grid gap-2">
                    {destinations.map((place) => {
                      const selected = form.selectedPlaces.some(
                        (item) => item.placeId === place.placeId
                      );
                      return (
                        <button
                          key={place.placeId}
                          type="button"
                          onClick={() => handleDestinationSelect(place)}
                          className={`w-full rounded-xl border p-3 text-left transition-colors ${
                            selected
                              ? "border-[#4F46E5] bg-white ring-1 ring-[#4F46E5]"
                              : "border-slate-200 bg-white hover:border-indigo-300"
                          }`}
                        >
                          <span className="flex items-start justify-between gap-3">
                            <span>
                              <span className="block text-sm font-semibold text-[#0F172A]">
                                {place.name}
                              </span>
                              <span className="mt-1 block text-xs text-slate-500">
                                {place.type}{place.area ? ` · ${place.area}` : ""}
                              </span>
                            </span>
                            {selected && (
                              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#4F46E5]" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {destinationHasMore && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => loadDestinations(destinationOffset, true)}
                    disabled={destinationsLoading}
                    className="w-full"
                  >
                    {destinationsLoading ? "Loading…" : "Load 20 more"}
                  </Button>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Input
                id="venueAddress"
                label="Venue address or landmark"
                type="text"
                placeholder="e.g. landmark, area, or PIN code"
                value={form.venueAddress}
                onChange={(e) => updateField("venueAddress", e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleFindVenue();
                  }
                }}
                error={fieldErrors.venueAddress}
              />
              <p className="text-xs font-medium text-slate-600">
                Not listed? Type the address or pick on map.
              </p>
              <p className="text-xs text-slate-500">
                Privacy: your address is used only to look up coordinates via
                OpenStreetMap and find nearby stays and safety services.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={handleFindVenue}
                disabled={geocoding}
                className="w-full sm:w-auto"
              >
                <MapPin className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
                {geocoding ? "Looking up location…" : "Find venue location"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setError("");
                  setFieldErrors((prev) => ({ ...prev, venueAddress: "" }));
                  const fallbackLabel = [
                    form.venueAddress.trim(),
                    form.city.trim(),
                    form.district.trim(),
                    form.state.trim(),
                  ]
                    .filter(Boolean)
                    .join(", ");
                  setMatchedLocation(
                    (prev) =>
                      prev || {
                        placeId: "manual-pin",
                        displayName:
                          fallbackLabel || "Pinned location (India)",
                        lat: 20.5937,
                        lng: 78.9629,
                      }
                  );
                  setLocationConfirmed(true);
                }}
                className="w-full sm:w-auto"
              >
                Pick location on map
              </Button>
            </div>

            {approximateNote && (
              <div className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-xs font-medium text-orange-800">
                {approximateNote}
              </div>
            )}

            {candidates.length > 0 && !locationConfirmed && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Select the matching venue ({candidates.length} found)
                </p>
                <div className="space-y-2">
                  {candidates.map((item) => {
                    const isPicked = matchedLocation?.placeId === item.placeId;
                    return (
                      <button
                        key={item.placeId}
                        type="button"
                        onClick={() => {
                          setMatchedLocation(item);
                          setFieldErrors((prev) => ({
                            ...prev,
                            venueAddress: "",
                          }));
                        }}
                        className={`w-full text-left rounded-xl border p-3.5 text-sm transition-colors ${
                          isPicked
                            ? "border-[#4F46E5] bg-indigo-50/50 text-[#0F172A] ring-1 ring-[#4F46E5]"
                            : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                        }`}
                      >
                        {item.displayName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {matchedLocation && (
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  locationConfirmed
                    ? "border-indigo-200 bg-indigo-50/40"
                    : "border-slate-200 bg-[#F8FAFC]"
                }`}
              >
                <div className="flex items-start gap-3">
                  {locationConfirmed ? (
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-[#4F46E5] mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <MapPin
                      className="h-5 w-5 shrink-0 text-[#F97316] mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {locationConfirmed
                        ? "Confirmed location"
                        : "Confirm selected location"}
                    </p>
                    <p className="text-sm font-medium text-[#0F172A]">
                      {matchedLocation.displayName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {matchedLocation.lat.toFixed(5)},{" "}
                      {matchedLocation.lng.toFixed(5)}
                    </p>
                  </div>
                </div>

                {!locationConfirmed ? (
                  <Button
                    type="button"
                    onClick={() => {
                      setLocationConfirmed(true);
                      setFieldErrors((prev) => ({ ...prev, venueAddress: "" }));
                    }}
                  >
                    Confirm location
                  </Button>
                ) : (
                  <VenueMap
                    lat={matchedLocation.lat}
                    lng={matchedLocation.lng}
                    onPositionChange={({ lat, lng }) =>
                      setMatchedLocation((prev) =>
                        prev ? { ...prev, lat, lng } : prev
                      )
                    }
                  />
                )}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setError("");
                  setFieldErrors({});
                  goToStep(isInterviewOrExam ? 2 : 1);
                }}
                className="w-full sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setError("");
                  const errs = validateStep2();
                  if (Object.keys(errs).length > 0) {
                    setFieldErrors(errs);
                    return;
                  }
                  setFieldErrors({});
                  goToStep(detailsStep);
                }}
                className="w-full flex-1"
              >
                Next
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </>
        )}

        {/* Step 3: purpose-driven date, budget and preference fields */}
        {step === detailsStep && (
          <>
            {/* Appointment / work-start date & time (not for Tourism).
                Optional for "Other", required otherwise. */}
            {!isTourism && form.purpose !== "Other" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="interviewDate"
                  label={isWork ? "Work start date" : "Appointment date"}
                  type="date"
                  value={form.interviewDate}
                  onChange={(e) => updateField("interviewDate", e.target.value)}
                  error={fieldErrors.interviewDate}
                  required={appointmentRequired}
                />
                <Input
                  id="interviewTime"
                  label={isWork ? "Work start time" : "Appointment time"}
                  type="time"
                  value={form.interviewTime}
                  onChange={(e) => updateField("interviewTime", e.target.value)}
                  error={fieldErrors.interviewTime}
                  required={appointmentRequired}
                />
              </div>
            )}

            {/* Other: date & time are optional */}
            {form.purpose === "Other" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="interviewDate"
                  label="Date (optional)"
                  type="date"
                  value={form.interviewDate}
                  onChange={(e) => updateField("interviewDate", e.target.value)}
                  error={fieldErrors.interviewDate}
                />
                <Input
                  id="interviewTime"
                  label="Time (optional)"
                  type="time"
                  value={form.interviewTime}
                  onChange={(e) => updateField("interviewTime", e.target.value)}
                  error={fieldErrors.interviewTime}
                />
              </div>
            )}

            {/* Arrival and departure are always collected */}
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="arrivalTime"
                label="Arrival date & time"
                type="datetime-local"
                value={form.arrivalTime}
                onChange={(e) => updateField("arrivalTime", e.target.value)}
                error={fieldErrors.arrivalTime}
              />
              <Input
                id="departureTime"
                label="Departure date & time"
                type="datetime-local"
                value={form.departureTime}
                onChange={(e) => updateField("departureTime", e.target.value)}
                error={fieldErrors.departureTime}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {isTourism && (
                <Input
                  id="travellers"
                  label="Travellers"
                  type="number"
                  min="1"
                  max="20"
                  value={form.travellers}
                  onChange={(e) => updateField("travellers", e.target.value)}
                  error={fieldErrors.travellers}
                />
              )}
              <Input
                id="budget"
                label="Budget (₹)"
                type="number"
                min="500"
                step="100"
                placeholder="3000"
                value={form.budget}
                onChange={(e) => updateField("budget", e.target.value)}
                error={fieldErrors.budget}
              />
              <div className="space-y-1.5">
                <label
                  htmlFor="foodPreference"
                  className="block text-sm font-medium text-[#0F172A]"
                >
                  Food preference
                </label>
                <select
                  id="foodPreference"
                  value={form.foodPreference}
                  onChange={(e) => updateField("foodPreference", e.target.value)}
                  className={`h-12 w-full rounded-xl border bg-white px-4 text-base text-[#0F172A] outline-none transition-shadow focus:ring-2 focus:ring-[#4F46E5] focus:border-[#4F46E5] ${
                    fieldErrors.foodPreference
                      ? "border-red-400"
                      : "border-slate-200"
                  }`}
                >
                  <option value="">Select preference</option>
                  {FOOD_PREFERENCES.map((pref) => (
                    <option key={pref} value={pref}>
                      {pref}
                    </option>
                  ))}
                </select>
                {fieldErrors.foodPreference && (
                  <p role="alert" className="text-xs font-medium text-red-600">
                    {fieldErrors.foodPreference}
                  </p>
                )}
              </div>
            </div>

            {isMedical && (
              <Input
                id="attendants"
                label="Number of attendants"
                type="number"
                min="1"
                max="20"
                value={form.attendants}
                onChange={(e) => updateField("attendants", e.target.value)}
                error={fieldErrors.attendants}
              />
            )}

            {/* Tourism interests — used to fetch OpenStreetMap sightseeing places */}
            {isTourism && (
              <div className="space-y-1.5">
                <label
                  htmlFor="interests"
                  className="block text-sm font-medium text-[#0F172A]"
                >
                  Interests
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {INTERESTS.map((interest) => {
                    const selected = form.interests.includes(interest.id);
                    return (
                      <button
                        key={interest.id}
                        type="button"
                        role="checkbox"
                        aria-checked={selected}
                        onClick={() =>
                          updateField(
                            "interests",
                            selected
                              ? form.interests.filter(
                                  (id) => id !== interest.id
                                )
                              : [...form.interests, interest.id]
                          )
                        }
                        className={`h-12 rounded-xl border px-3 text-sm font-medium transition-colors ${
                          selected
                            ? "border-[#4F46E5] bg-indigo-50 text-[#4F46E5]"
                            : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                        }`}
                      >
                        {interest.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setError("");
                  setFieldErrors({});
                  goToStep(locationStep);
                }}
                className="w-full sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="w-full flex-1"
              >
                {submitting ? "Creating plan…" : "Create my plan"}
              </Button>
            </div>
          </>
        )}
      </form>
      </>}
    </Card>
  );
}
