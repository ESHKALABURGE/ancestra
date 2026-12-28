// How rare a skill is, the same way everywhere a skill shows: a metal border with one more gem for each level.
import { cx } from "./cx";

const NAMES = ["common", "uncommon", "rare"] as const;

/**
 * The level of a rarity: 1 common, 2 uncommon, 3 rare, and on from there if the game ever gets more. Null when nobody
 * said: a skill that is only known not to be rare is never called common, because it can be uncommon as well.
 */
export function rarityLevel(rarity: string | number | null | undefined, rare?: boolean | null): number | null {
  if (typeof rarity === "number") return rarity >= 1 ? Math.floor(rarity) : null;
  const named = NAMES.findIndex((name) => name === rarity?.trim().toLowerCase());
  return named >= 0 ? named + 1 : rare ? 3 : null;
}

/** The level in a word, for screen readers and for a label. */
export const rarityName = (level: number | null): string | null => (level === null ? null : (NAMES[level - 1] ?? `rarity ${level}`));

/**
 * Lies over a card or a picture that is `position: relative` and has round corners: the border and the gems. The count
 * of the gems says it as well as the color does. Say `rarityName` in the label of what it lies on.
 */
export function Rarity({ level, className }: { level: number | null; className?: string }) {
  return (
    <span className={cx("anc-rarity", className)} data-level={level === null ? "0" : Math.min(level, 4)} aria-hidden="true">
      {level !== null && (
        <span>
          {Array.from({ length: level }, (_, gem) => (
            <i key={gem} />
          ))}
        </span>
      )}
    </span>
  );
}
