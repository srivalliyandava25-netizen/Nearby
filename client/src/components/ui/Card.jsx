export default function Card({
  className = "",
  padding = "p-6",
  children,
  ...props
}) {
  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200 shadow-[0_2px_10px_rgba(15,23,42,0.04)] ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
