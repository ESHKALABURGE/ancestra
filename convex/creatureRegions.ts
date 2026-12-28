import type { Creature } from "../packages/contracts/src/index.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import { encounterTables, openWorld, regionList } from "./theWorld";

// Which regions a creature comes from (card #429). Saved on the creature itself as `regionIds`, so that locking a
// region's creatures (#379) never has to search a family tree or look at the map, where regions can move.

/**
 * The region a fight belongs to: its encounter table's, or that of the map its boss stands on. A list of that one
 * region, ready to save. Undefined when the table or the boss is no longer in the game.
 */
export function regionsOfFight({ kind, encounterRef }: Pick<Doc<"encounters">, "kind" | "encounterRef">): Creature["regionIds"] {
  const id =
    kind === "wild"
      ? encounterTables().find((table) => table.id === encounterRef)?.regionId
      : regionList().find((region) => region.maps.some((map) => map.boss?.bossRef === encounterRef))?.id;
  return id === undefined ? undefined : [id];
}

/**
 * Every region either parent comes from, each named once. Undefined while a parent has none saved yet, so that
 * `fillIn` can still complete the child instead of it being saved with half of its regions.
 */
export function regionsOfParents(parents: (Pick<Creature, "regionIds"> | null | undefined)[]): Creature["regionIds"] {
  const found = new Set<string>();
  for (const parent of parents) {
    if (!parent?.regionIds) return undefined;
    for (const id of parent.regionIds) found.add(id);
  }
  return [...found].sort();
}

/**
 * Gives every creature saved before #429 its regions. Run it once on each database after the update that brings it:
 *   npx convex run creatureRegions:fillIn
 * Running it again changes nothing. `unknown` counts the creatures whose region cannot be found, which are left as
 * they are.
 */
export const fillIn = internalMutation({
  args: {},
  handler: async (ctx): Promise<{ filled: number; unknown: number }> => {
    await openWorld();
    const fightOf = new Map<Id<"creatures">, Id<"encounters">>();
    for (const attempt of await ctx.db.query("captureAttempts").collect()) {
      if (attempt.creatureId) fightOf.set(attempt.creatureId, attempt.encounterId);
    }

    const done = new Map<Id<"creatures">, Pick<Creature, "regionIds">>();
    let filled = 0;
    let unknown = 0;
    // The database gives the oldest first, so both parents always come before their child.
    for (const creature of await ctx.db.query("creatures").collect()) {
      let { regionIds } = creature;
      if (!regionIds) {
        if (creature.origin === "starter") regionIds = [];
        else if (creature.origin === "bred") regionIds = regionsOfParents(creature.parentIds.map((id) => done.get(id)));
        else {
          const fightId = fightOf.get(creature._id);
          const fight = fightId && (await ctx.db.get(fightId));
          regionIds = fight ? regionsOfFight(fight) : undefined;
        }
        if (regionIds) {
          await ctx.db.patch(creature._id, { regionIds });
          filled += 1;
        } else unknown += 1;
      }
      done.set(creature._id, { regionIds });
    }
    return { filled, unknown };
  },
});
