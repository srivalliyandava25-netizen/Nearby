import { apiFetch } from "../api.js";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Button from "./ui/Button.jsx";
import Input from "./ui/Input.jsx";

export default function AuthModal({
  isOpen,
  initialTab = "login",
  onClose,
  onAuthSuccess,
}) {
  const [tab, setTab] = useState(initialTab);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setError("");
      setFieldErrors({});
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isRegister = tab === "register";

  function validateClient() {
    const errors = {};
    if (isRegister && name.trim().length < 2) {
      errors.name = "Please enter your name (at least 2 characters).";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Please enter a valid email address.";
    }
    if (isRegister && password.length < 6) {
      errors.password = "Password must be at least 6 characters long.";
    } else if (!isRegister && !password) {
      errors.password = "Please enter your password.";
    }
    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const body = isRegister
        ? { name: name.trim(), email: email.trim(), password }
        : { email: email.trim(), password };

      const res = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed. Please try again.");
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        return;
      }

      onAuthSuccess(data.token, data.user);
    } catch {
      setError("Could not reach the server. Please check your connection.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl bg-white p-6 sm:p-8 shadow-xl border border-slate-200 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="space-y-1">
          <h2
            id="auth-modal-title"
            className="text-2xl font-bold tracking-tight text-[#0F172A]"
          >
            {isRegister ? "Create account" : "Log in"}
          </h2>
          <p className="text-sm text-slate-500">
            {isRegister
              ? "Save your trips and day plans."
              : "Access your trip planner."}
          </p>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError("");
              setFieldErrors({});
            }}
            className={`rounded-lg py-2.5 text-sm font-semibold transition-colors ${
              !isRegister
                ? "bg-white text-[#0F172A] shadow-sm"
                : "text-slate-600 hover:text-[#0F172A]"
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError("");
              setFieldErrors({});
            }}
            className={`rounded-lg py-2.5 text-sm font-semibold transition-colors ${
              isRegister
                ? "bg-white text-[#0F172A] shadow-sm"
                : "text-slate-600 hover:text-[#0F172A]"
            }`}
          >
            Create account
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {isRegister && (
            <Input
              id="auth-name"
              label="Full name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              error={fieldErrors.name}
            />
          )}

          <Input
            id="auth-email"
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            error={fieldErrors.email}
          />

          <Input
            id="auth-password"
            label="Password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isRegister ? "At least 6 characters" : "Your password"}
            error={fieldErrors.password}
          />

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting
              ? isRegister
                ? "Creating account…"
                : "Logging in…"
              : isRegister
              ? "Create account"
              : "Log in"}
          </Button>
        </form>
      </div>
    </div>
  );
}
