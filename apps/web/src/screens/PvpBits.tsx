import { useQuery } from "convex/react";
import type { CSSProperties, ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { countdownPercent } from "./pvpLooks";
import { hasPassed, secondsLeft } from "./pvpWords";

/** A player as a round crest with their first letter. */
export function Crest({ name, big, foe }: { name: string; big?: boolean; foe?: boolean }) {
  return (
    <span className={cx("anc-pv-crest", big && "anc-pv-crest--big", foe && "anc-pv-crest--foe")} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** The player's own crest, with the letter they have on every other page. */
export function YourCrest({ big }: { big?: boolean }) {
  return <Crest name={useQuery(api.players.me)?.displayName ?? "You"} big={big} />;
}

/** The time that is left as a ring that runs out. What it means is said in words beside it. */
export function Ring({ until, seconds, now }: { until: number; seconds: number; now: number }) {
  const left = secondsLeft(until, now);
  return (
    <span className="anc-pv-ring" data-urgent={(!hasPassed(until, now) && left <= 10) || undefined} style={{ "--anc-left": `${countdownPercent(until, seconds, now)}%` } as CSSProperties} aria-hidden="true">
      {left}
    </span>
  );
}

/** Energy as a number with its icon. */
export const Bolt = ({ children }: { children: ReactNode }) => (
  <span className="anc-pv-bolt">
    <PixelIcon name="energy" scale={1} />
    {children}
  </span>
);

/** Equal buttons of which one is chosen. */
export function Pills<T extends string | number>({ label, options, chosen, say, onChoose }: { label: string; options: readonly T[]; chosen: T; say: (option: T) => ReactNode; onChoose: (option: T) => void }) {
  return (
    <div className="anc-tabs" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option} type="button" aria-pressed={option === chosen} onClick={() => onChoose(option)}>
          {say(option)}
        </button>
      ))}
    </div>
  );
}

const STEP = 5;

/** A wager to type, or to change in steps of five with a button on each side. */
export function WagerField({ id, label, value, highest, onChange }: { id: string; label: string; value: string; highest: number | undefined; onChange: (value: string) => void }) {
  const now = Number(value) || 0;
  const most = highest ?? Infinity;
  const go = (to: number) => onChange(String(Math.max(0, Math.min(most, to))));
  return (
    <div className="anc-pv-wager">
      <button type="button" className="anc-round" aria-label="Less" disabled={now <= 0} onClick={() => go(now - STEP)}>
        <span aria-hidden="true">−</span>
      </button>
      <label htmlFor={id}>
        <span className="anc-sr-only">{label}</span>
        <PixelIcon name="energy" scale={2} />
      </label>
      <input id={id} type="number" min={0} max={highest} step={1} value={value} onChange={(event) => onChange(event.target.value)} />
      <button type="button" className="anc-round" aria-label="More" disabled={now >= most} onClick={() => go(now + STEP)}>
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
