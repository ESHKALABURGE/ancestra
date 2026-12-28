import type { Creature } from "../packages/contracts/src/index.ts";
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS } from "../packages/game-rules/src/creature/class-and-stats.ts";
import {
  makeWildGroup,
  STARTING_WILD_GROUP_SETTINGS,
  tableOnMap,
  type EncounterTable,
  type WildCreature,
} from "../packages/game-rules/src/encounter/wild-group.ts";
import { seededRandom, type Random } from "../packages/game-rules/src/random.ts";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { classList, encounterTables } from "./theWorld";
import { hasUnlock } from "./unlocks";

// Which wild creatures stand in a fight. They are seen before the player chooses to fight or to run away, so they have
// to be known before the battle is saved, and be the same ones when it starts.
//
// Nothing is saved for that. The group is the first thing drawn from the fight's own seed, so asking twice gives the
// same creatures. The one other thing the draw needs is whether this player may meet rare creatures yet (world.md 6.2),
// and that can change while they stand there. So it is settled as the fight appears, and the seed itself says it.
//
// A boss is not here: nobody sees one before the fight (docs/design/battle.md 3.5).

type Fight = Doc<"encounters">;

/** How many seeds there are. The dice only read this much of a seed, so what is above it changes no roll. */
const SEEDS = 2 ** 32;

/**
 * The seed of a new wild fight. Above the part the dice read, it says whether rare creatures were open to the player:
 * 1 is no and 2 is yes.
 */
export const wildFightSeed = (rareCreatures: boolean): number => Math.floor(Math.random() * SEEDS) + (rareCreatures ? 2 : 1) * SEEDS;

/** What the seed says about rare creatures. Null for a fight from before it said so: the player's level now decides. */
const rareCreaturesIn = (seed: number): boolean | null => (seed < SEEDS ? null : Math.floor(seed / SEEDS) === 2);

/**
 * The encounter table a fight is fought from. Null when there is none: it is a boss fight, which is fought from
 * a boss entry instead (`bossEncounterFor` in convex/bossFights.ts), there are no classes, or no table has the
 * name on the fight.
 */
export function encounterTableFor(fight: Pick<Fight, "kind" | "encounterRef">): EncounterTable | null {
  if (fight.kind !== "wild" || classList().length === 0) return null;
  return encounterTables().find((table) => table.id === fight.encounterRef) ?? null;
}

/**
 * The fight's own run of random numbers, carrying on after the numbers it has already used. The whole fight
 * draws from one run in order, so no two turns ever get the same numbers, and the same seed with the same
 * choices always gives the same fight.
 */
export function fightRandom(seed: number, alreadyUsed = 0): { next: Random; used: () => number } {
  const source = seededRandom(seed);
  for (let skipped = 0; skipped < alreadyUsed; skipped += 1) source();
  let used = alreadyUsed;
  return {
    next: () => {
      used += 1;
      return source();
    },
    used: () => used,
  };
}

/**
 * The wild creatures of a wild fight, and its run of random numbers with the ones that drew them used up (world.md
 * 2.2). What a player is shown before the fight and what the battle starts with both come from here.
 * Null when the fight has no table to draw from.
 */
export async function wildGroupOf(
  ctx: QueryCtx | MutationCtx,
  player: Doc<"players">,
  fight: Pick<Fight, "kind" | "encounterRef" | "position" | "seed">,
): Promise<{ table: EncounterTable; group: WildCreature[]; random: ReturnType<typeof fightRandom> } | null> {
  const table = encounterTableFor(fight);
  if (!table) return null;
  const rare = rareCreaturesIn(fight.seed) ?? (await hasUnlock(ctx, player, "rare-creatures"));
  // Below the level for rare creatures, no wild creature carries a rare skill (world.md 6.2).
  const settings = rare ? STARTING_WILD_GROUP_SETTINGS : { ...STARTING_WILD_GROUP_SETTINGS, rareSkillChance: 0 };
  const random = fightRandom(fight.seed);
  return { table, group: makeWildGroup(tableOnMap(table, fight.position), classList(), settings, random.next), random };
}

/** What a wild creature is called inside its battle, by its place in the group. */
export const wildId = (place: number) => `wild-${place + 1}`;

/** The class a creature with these genes is. */
export const classIdOf = (genes: Creature["genes"]): string => classAndStats(genes, classList(), STARTING_CREATURE_STAT_SETTINGS).classId;
