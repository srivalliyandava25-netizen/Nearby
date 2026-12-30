import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export default function SearchableSelect({
  id,
  label,
  value,
  onChange,
  options = [],
  placeholder = "Type to search…",
  disabled = false,
  allowCustom = false,
  error,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || "");
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapperRef = useRef(null);

  useEffect(() => {
    setQuery(value || "");
  }, [value]);

  useEffect(() => {
    function handleOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Matches starting with query first, then matches containing query
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 50);

    const starts = [];
    const contains = [];

    for (const opt of options) {
      const lower = opt.toLowerCase();
      if (lower.startsWith(q)) {
        starts.push(opt);
      } else if (lower.includes(q)) {
        contains.push(opt);
      }
    }
    return [...starts, ...contains].slice(0, 50);
  }, [options, query]);

  function selectOption(opt) {
    setQuery(opt);
    onChange(opt);
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(e) {
    if (disabled) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) =>
        prev < filtered.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) =>
        prev > 0 ? prev - 1 : filtered.length - 1
      );
    } else if (e.key === "Enter") {
      if (open && activeIndex >= 0 && filtered[activeIndex]) {
        e.preventDefault();
        selectOption(filtered[activeIndex]);
      } else if (allowCustom && query.trim()) {
        onChange(query.trim());
        setOpen(false);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  return (
    <div ref={wrapperRef} className="relative space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-[#0F172A]"
        >
          {label}
        </label>
      )}

      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          disabled={disabled}
          value={query}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            setOpen(true);
            setActiveIndex(-1);
            if (allowCustom) {
              onChange(next);
            } else if (!next) {
              onChange("");
            }
          }}
          onKeyDown={handleKeyDown}
          className={`h-12 w-full rounded-xl border bg-white pl-4 pr-10 text-base text-[#0F172A] placeholder:text-slate-400 outline-none transition-shadow focus:ring-2 focus:ring-[#4F46E5] focus:border-[#4F46E5] disabled:bg-slate-50 disabled:text-slate-400 ${
            error ? "border-red-400" : "border-slate-200"
          }`}
        />
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
      </div>

      {open && !disabled && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
        >
          {filtered.length > 0 ? (
            filtered.map((opt, idx) => (
              <li
                key={opt}
                role="option"
                aria-selected={idx === activeIndex || opt === value}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectOption(opt);
                }}
                className={`cursor-pointer px-4 py-2.5 text-sm transition-colors ${
                  idx === activeIndex
                    ? "bg-indigo-50 text-[#4F46E5] font-semibold"
                    : "text-[#0F172A] hover:bg-slate-50"
                }`}
              >
                {opt}
              </li>
            ))
          ) : (
            <li className="px-4 py-2.5 text-sm text-slate-500">
              {allowCustom
                ? "No matches. Keep typing to use your entry."
                : "No matches found."}
            </li>
          )}
        </ul>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
