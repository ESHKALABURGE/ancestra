/** A plain arrow for back, previous and next. The button around it says what it does. */
export function Chevron({ to }: { to: "left" | "right" }) {
  return (
    <svg className="anc-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={to === "left" ? "m15 4-8 8 8 8" : "m9 4 8 8-8 8"} />
    </svg>
  );
}
