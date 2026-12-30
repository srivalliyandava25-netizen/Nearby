export default function Input({
  id,
  label,
  error,
  className = "",
  ...props
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-[#0F172A]"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`h-12 w-full rounded-xl border bg-white px-4 text-base text-[#0F172A] placeholder:text-slate-400 outline-none transition-shadow focus:ring-2 focus:ring-[#4F46E5] focus:border-[#4F46E5] ${
          error ? "border-red-400 focus:ring-red-400" : "border-slate-200"
        } ${className}`}
        {...props}
      />
      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
