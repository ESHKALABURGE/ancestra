import type { Creature } from "../packages/contracts/src/index.ts";
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS } from "../packages/game-rules/src/creature/class-and-stats.ts";
import {
  homeOn,
  makeWildGroup,
  STARTING_WILD_GROUP_SETTINGS,
  tableOnMap,
  withRareSteps,
  type EncounterTable,
  type WildCreature,
} from "../packages/game-rules/src/encounter/wild-group.ts";
import { seededRandom, type Random } from "../packages/game-rules/src/random.ts";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { classList, encounterTables } from "./theWorld";
import { rareStepsOf, rareStepsOpen } from "./unlocks";

// Which wild creatures stand in a fight. They are seen before the player chooses to fight or to run away, so they have
// to be known before the battle is saved, and be the same ones when it starts.
//
// Nothing is saved for that. The group is the first thing drawn from the fight's own seed, so asking twice gives the
// same creatures. The one other thing the draw needs is which rare skills are open to this player (world.md 6.2),
// and that can change while they stand there. So it is settled as the fight appears, and the seed itself says it.
//
// A boss is not here: nobody sees one before the fight (docs/design/battle.md 3.5).

type Fight = Doc<"encounters">;

/** How many seeds there are. The dice only read this much of a seed, so what is above it changes no roll. */
const SEEDS = 2 ** 32;

/** What stands above the dice in a fight where every rare skill of the region was open, from before they opened in steps. */
const ALL_OPEN = 2;

/**
 * The seed of a new wild fight. Above the part the dice read, it says how many steps of rare skills were open to the
 * player: 1 is none, 3 is one step, 4 is two, and so on.
 */
export const wildFightSeed = (stepsOpen: number): number =>
  Math.floor(Math.random() * SEEDS) + (stepsOpen === 0 ? 1 : ALL_OPEN + stepsOpen) * SEEDS;

/** How many steps the seed says were open. Null for a fight from before it said anything: the player's level now decides. */
function stepsOpenIn(seed: number, steps: number): number | null {
  const said = Math.floor(seed / SEEDS);
  if (said === 0) return null;
  return said === ALL_OPEN ? steps : Math.max(0, said - ALL_OPEN);
}

/** The seed of a fight this player walks into now, against this encounter table. */
export async function newWildFightSeed(ctx: QueryCtx | MutationCtx, player: Doc<"players">, encounterRef: string): Promise<number> {
  const table = encounterTables().find(({ id }) => id === encounterRef);
  return wildFightSeed(table ? await rareStepsOpen(ctx, player, table.regionId) : 0);
}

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
  const steps = rareStepsOf(table.regionId).length;
  const open = stepsOpenIn(fight.seed, steps) ?? (await rareStepsOpen(ctx, player, table.regionId));
  // Where nothing is open yet, no wild creature carries a rare skill. After that, only those of the open steps.
  const settings = open > 0 ? STARTING_WILD_GROUP_SETTINGS : { ...STARTING_WILD_GROUP_SETTINGS, rareSkillChance: 0 };
  const drawn = open > 0 ? withRareSteps(table, open, steps) : table;
  const random = fightRandom(fight.seed);
  return { table, group: makeWildGroup(tableOnMap(drawn, fight.position), classList(), settings, random.next, homeOn(table, fight.position)), random };
}

/** What a wild creature is called inside its battle, by its place in the group. */
export const wildId = (place: number) => `wild-${place + 1}`;

/** The class a creature with these genes is. */
export const classIdOf = (genes: Creature["genes"]): string => classAndStats(genes, classList(), STARTING_CREATURE_STAT_SETTINGS).classId;
