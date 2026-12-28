// The moment between the last blow and the words "Victory" or "Defeat": the beaten creature sinks down and the team that
// won jumps (docs/design/art-rig.md §4). Without it the end of a fight covers both.
import { useEffect, useState } from "react";

/** In milliseconds: every winner has jumped and landed. Once in a fight, and a press on the stage skips it. */
export const LAST_LOOK_MS = 1000;

const wantsStillness = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Only a fight that was fought to its end has something to look at. Running away and giving up have not. */
export const hasLastLook = (creatures: readonly { side: string; defeated: boolean }[]): boolean =>
  ["player", "wild"].some((side) => {
    const team = creatures.filter((creature) => creature.side === side);
    return team.length > 0 && team.every(({ defeated }) => defeated);
  });

/** `isOver` is true once the last move has been played. A fight that was over when the page opened ends at once. */
export function useLastLook(fightId: string | null, isOver: boolean, creatures: readonly { side: string; defeated: boolean }[]) {
  const [seenId, setSeenId] = useState(isOver ? fightId : null);
  const waits = isOver && seenId !== fightId && hasLastLook(creatures) && !wantsStillness();
  useEffect(() => {
    if (!waits) return;
    const timer = setTimeout(() => setSeenId(fightId), LAST_LOOK_MS);
    return () => clearTimeout(timer);
  }, [waits, fightId]);
  return { looked: isOver && !waits, endNow: () => setSeenId(fightId) };
}
