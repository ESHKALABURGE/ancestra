// PLACEHOLDER CONTENT. NOT REAL GAME CONTENT.
//
// Made-up creatures built from the placeholder skills, for building and testing the battle
// rules. The stats are invented and say nothing about Jason's stat list (#18).
import type { BattleCreature } from "../battle/battle";
import type { Stats } from "../battle/damage";
import { BODY_PARTS } from "../../../contracts/src/index.ts";
import { PLACEHOLDER_SKILLS } from "./placeholder-classes";

/** Made-up stats. With Attack and Defense equal, the stand-in formula deals a skill's strength as damage. */
export const PLACEHOLDER_STATS: Stats = { health: 100, attack: 10, defense: 10, speed: 20, luck: 0 };

/**
 * A creature whose four skills are skill number 1 on each body part of one placeholder class.
 * Pass `stats` to change any of the made-up stats.
 */
export function placeholderCreature(
  id: string,
  side: string,
  colour: "red" | "blue" | "green",
  stats: Partial<Stats> = {},
): BattleCreature {
  return {
    id,
    side,
    stats: { ...PLACEHOLDER_STATS, ...stats },
    skills: BODY_PARTS.map((part) => {
      const skillId = `placeholder-${colour}-${part}-1`;
      return PLACEHOLDER_SKILLS.find((skill) => skill.id === skillId)!;
    }),
  };
}
