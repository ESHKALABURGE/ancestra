import { ConvexError, v } from "convex/values";
import { takeStep, type Refusal } from "../packages/game-rules/src/walking.ts";
import { findMap, findRegion, mapKey } from "../packages/game-rules/src/worldMap.ts";
import { mutation, query } from "./_generated/server";
import { captureWaiting } from "./capture";
import { recordEnergy } from "./energy";
import { openFight } from "./fightEnd";
import { asOfToday, findPlayer, playerForChange } from "./session";
import { WALKING, WILD_ENCOUNTER_REF } from "./standIns";
import { isOpen, WORLD } from "./world";

/** The map the signed-in player stands on. */
export const here = query({
  args: {},
  handler: async (ctx) => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const player = asOfToday(saved, Date.now());
    const { position, energy, movesLeft } = player;
    const fight = await openFight(ctx, saved._id);
    // After a win the player decides on the creatures they may capture before walking on (docs/design/capture.md 1).
    const deciding = !fight && (await captureWaiting(ctx, player)) !== null;
    const { entrance, boss } = findMap(WORLD, position);
    return {
      position,
      fight: fight && { kind: fight.kind },
      canMove: !fight && !deciding && (movesLeft > 0 || energy > 0),
      movesLeft,
      regionLabel: findRegion(WORLD, position.region)!.label,
      entrance,
      boss: boss?.tile ?? null,
    };
  },
});

/** The whole world: which regions are open to this player, and which maps they have been to. */
export const worldMap = query({
  args: {},
  handler: async (ctx) => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    return {
      at: { region: player.position.region, map: player.position.map },
      regions: WORLD.map((region) => ({
        id: region.id,
        label: region.label,
        cell: region.cell,
        open: isOpen(region),
        maps: region.maps.map(({ map, boss }) => ({
          map,
          boss: boss !== undefined,
          visited: player.visitedMaps.includes(mapKey({ region: region.cell, map })),
        })),
      })),
    };
  },
});

const REFUSALS: Record<Refusal, string> = {
  edge: "That is the edge of the world.",
  "not-made": "Nothing is made there yet.",
  "no-crossing": "There is no way through here. Regions join in the middle of the side they share.",
  locked: "That region is locked.",
  "no-energy": "You are out of energy. Tick a task to earn more.",
};

/** One step. The browser only sends a direction. */
export const move = mutation({
  args: { direction: v.union(v.literal("up"), v.literal("down"), v.literal("left"), v.literal("right")) },
  handler: async (ctx, { direction }) => {
    const player = await playerForChange(ctx);
    if (await openFight(ctx, player._id)) throw new ConvexError("Finish your fight first.");
    if (await captureWaiting(ctx, player)) throw new ConvexError("Try or leave the wild creatures you beat first.");
    const step = takeStep(player, direction, { world: WORLD, isOpen, settings: WALKING }, Math.random);
    if (!step.ok) throw new ConvexError(REFUSALS[step.reason]);
    const { position, energy, movesLeft, quietMovesLeft } = step.walker;
    const key = mapKey(position);
    const visitedMaps = player.visitedMaps.includes(key) ? player.visitedMaps : [...player.visitedMaps, key];
    await ctx.db.patch(player._id, { position, energy, movesLeft, quietMovesLeft, visitedMaps });
    await recordEnergy(ctx, player, { spent: step.energySpent });
    if (step.encounter) {
      // What the map hands to the battle (docs/design/world.md section 2.2). The encounter's own id is its row's id.
      await ctx.db.insert("encounters", {
        playerId: player._id,
        kind: "wild",
        encounterRef: WILD_ENCOUNTER_REF,
        position,
        teamIds: player.teamIds,
        seed: Math.floor(Math.random() * 2 ** 32),
        startedAt: Date.now(),
      });
    }
  },
});
