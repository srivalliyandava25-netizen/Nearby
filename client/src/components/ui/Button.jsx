export default function Button({
  variant = "primary",
  className = "",
  type = "button",
  children,
  ...props
}) {
  const base =
    "inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed";

  const variants = {
    primary: "bg-[#4F46E5] text-white shadow-sm hover:bg-indigo-700",
    secondary:
      "bg-white text-[#0F172A] border border-slate-200 hover:bg-slate-50",
    ghost: "bg-transparent text-[#0F172A] hover:bg-slate-100",
  };

  return (
    <button
      type={type}
      className={`${base} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
