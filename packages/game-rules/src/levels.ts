// Jasper's level curve (D-60, docs/design/economy.md section 2).
export const MAX_LEVEL = 99;

/** XP needed to go from this level to the next. */
export function xpToNext(level: number): number {
  if (level < 20) {
    const n = level - 1;
    return Math.round((45 + 7 * n + 0.25 * n ** 2) / 5) * 5;
  }
  const k = level - 19;
  return Math.round((250 + 12 * k + 0.14 * k ** 2 + 0.0018 * k ** 3) / 10) * 10;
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
