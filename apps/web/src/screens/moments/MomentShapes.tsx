// What a moment draws itself: an egg, the two halves it breaks into, and a crown. Only paths and light. The same egg lies
// in the nests and stands in the family records.
import { useId, type ReactNode } from "react";

const SHELL = "M50 4C72 4 90 38 90 66C90 92 72 108 50 108C28 108 10 92 10 66C10 38 28 4 50 4Z";
/** Where it breaks in two. */
const EDGE = "L78 58L66 68L56 54L44 67L33 55L22 66L8 57";
const PIECES = { whole: "M0 0H100V112H0Z", top: `M0 0H100V60H92${EDGE}H0Z`, bottom: `M0 112H100V60H92${EDGE}H0Z` } as const;

/** Where the shell cracks, first to last. */
export const CRACKS = ["M89 60L78 58L66 68L56 54", "M56 54L44 67L33 55L22 66L12 58", "M56 54L60 38L52 28M44 67L48 82L40 92M66 68L74 82"];

/** An egg of old stone with golden signs, or one half of it. */
export function Shell({ piece, className = `anc-mo__shell anc-mo__shell--${piece}`, children }: { piece: keyof typeof PIECES; className?: string; children?: ReactNode }) {
  const id = useId();
  const url = (name: string) => `url(#${id}${name})`;
  return (
    <svg className={className} viewBox="0 0 100 112" aria-hidden="true">
      <defs>
        <clipPath id={`${id}piece`}>
          <path d={PIECES[piece]} />
        </clipPath>
        <clipPath id={`${id}egg`}>
          <path d={SHELL} />
        </clipPath>
        <radialGradient id={`${id}skin`} cx="0.36" cy="0.26" r="0.86">
          <stop offset="0" stopColor="var(--anc-color-parchment-light)" />
          <stop offset="0.3" stopColor="var(--anc-color-parchment-deep)" />
          <stop offset="0.68" stopColor="var(--anc-color-timber-light)" />
          <stop offset="1" stopColor="var(--anc-rim-dark)" />
        </radialGradient>
        <linearGradient id={`${id}gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--anc-color-gold-bright)" />
          <stop offset="0.5" stopColor="var(--anc-color-sunlight-deep)" />
          <stop offset="1" stopColor="var(--anc-color-sunlight)" />
        </linearGradient>
        {/* The grain of the stone. */}
        <filter id={`${id}grain`} x="0" y="0" width="1" height="1">
          <feTurbulence type="fractalNoise" baseFrequency="0.09 0.13" numOctaves="4" seed="5" />
          <feColorMatrix values="0 0 0 0 0.16  0 0 0 0 0.09  0 0 0 0 0.05  0 0 0 2.6 -1.15" />
        </filter>
      </defs>
      <g clipPath={url("piece")}>
        <g clipPath={url("egg")}>
          <rect width="100" height="112" fill={url("skin")} />
          <rect width="100" height="112" filter={url("grain")} opacity="0.55" />
          <g fill="none" stroke="var(--anc-rim-dark)" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.5">
            <use href={`#${id}signs`} />
          </g>
          <g id={`${id}signs`} fill="none" stroke={url("gold")} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 80C30 91 70 91 92 80M10 86C30 97 70 97 90 86M16 40C36 48 64 48 84 40" />
            <path d="M50 15L59 27L50 39L41 27ZM50 22L54 27L50 32L46 27ZM28 36L33 26M72 36L67 26" />
          </g>
          {/* A rim of light from behind, and the shadow it stands in. */}
          <path d={SHELL} fill="none" stroke="var(--anc-color-gold-bright)" strokeWidth="1.6" opacity="0.7" />
        </g>
      </g>
      {children}
    </svg>
  );
}
/** A whole egg. `cracked` is one that is ready: something shines through. */
export const Egg = ({ className = "anc-egg", cracked = false }: { className?: string; cracked?: boolean }) => (
  <Shell piece="whole" className={className}>
    {cracked && (
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        <path d={CRACKS.join("")} stroke="var(--anc-rim-dark)" strokeWidth="9" />
        <path d={CRACKS.join("")} stroke="var(--anc-color-gold-bright)" strokeWidth="4.5" />
      </g>
    )}
  </Shell>
);

export function Crown() {
  const id = useId();
  return (
    <svg className="anc-mo__crown" viewBox="0 0 120 84" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--anc-color-gold-bright)" />
          <stop offset="0.45" stopColor="var(--anc-color-sunlight)" />
          <stop offset="0.75" stopColor="var(--anc-color-gold-border)" />
          <stop offset="1" stopColor="var(--anc-color-sunlight)" />
        </linearGradient>
        <radialGradient id={`${id}gem`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="var(--anc-color-white)" />
          <stop offset="0.35" stopColor="var(--anc-color-ember)" />
          <stop offset="1" stopColor="var(--anc-rim-dark)" />
        </radialGradient>
      </defs>
      <g fill={`url(#${id}gold)`} stroke="var(--anc-rim-dark)" strokeWidth="1.1" strokeLinejoin="round">
        <path d="M16 62L7 22C16 34 25 38 32 36C35 27 36 19 34 11C44 25 52 28 60 6C68 28 76 25 86 11C84 19 85 27 88 36C95 38 104 34 113 22L104 62C76 55 44 55 16 62Z" />
        <path d="M14 63C44 55 76 55 106 63L104 78C76 71 44 71 16 78Z" />
        <circle cx="7" cy="19" r="4.4" />
        <circle cx="34" cy="9" r="4.4" />
        <circle cx="60" cy="5" r="4.8" />
        <circle cx="86" cy="9" r="4.4" />
        <circle cx="113" cy="19" r="4.4" />
      </g>
      <g fill={`url(#${id}gem)`} stroke="var(--anc-rim-dark)" strokeWidth="0.9">
        <path d="M60 32L67 42L60 51L53 42Z" />
        <circle cx="33" cy="67.5" r="3.6" />
        <circle cx="60" cy="65" r="4" />
        <circle cx="87" cy="67.5" r="3.6" />
      </g>
      <path d="M20 58C46 51 74 51 100 58" fill="none" stroke="var(--anc-color-white)" strokeWidth="1.4" opacity="0.55" />
    </svg>
  );
}
