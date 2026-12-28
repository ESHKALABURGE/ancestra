import economy from "../../../content/economy.json";

// Jasper's level curve (D-60). Every number of it lives in content/economy.json.
const TO_NEXT = economy.levelCurve.levels.map((row) => row.xpToNext);
export const MAX_LEVEL = TO_NEXT.length;

/** XP needed to go from this level to the next. There is nothing after the last level. */
export function xpToNext(level: number): number {
  const xp = TO_NEXT[level - 1];
  if (typeof xp !== "number") throw new Error(`Level ${level} has no next level.`);
  return xp;
}

/** Turns saved XP into a level and how far along it is. */
export function levelFromXp(xp: number): { level: number; xpIntoLevel: number; xpForNextLevel: number | null } {
  let level = 1;
  let left = Math.max(0, xp);
  while (level < MAX_LEVEL && left >= xpToNext(level)) {
    left -= xpToNext(level);
    level += 1;
  }
  return { level, xpIntoLevel: left, xpForNextLevel: level < MAX_LEVEL ? xpToNext(level) : null };
}

/** A player's total level: the levels of every life skill added up. A skill with no XP yet is level 1. */
export const totalLevel = (skillXp: number[], skillCount: number): number =>
  skillXp.reduce((sum, xp) => sum + levelFromXp(xp).level, skillCount - skillXp.length);
