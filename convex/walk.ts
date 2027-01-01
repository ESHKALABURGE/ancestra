import { ConvexError, v } from "convex/values";
import { tileAt } from "../packages/contracts/src/index.ts";
import { isHidden } from "../packages/game-rules/src/discovery/discovery.ts";
import { mapsAway } from "../packages/game-rules/src/travel.ts";
import { DIRECTIONS, neighbour, takeStep, type Refusal } from "../packages/game-rules/src/walking.ts";
import { homeOn } from "../packages/game-rules/src/encounter/wild-group.ts";
import { encounterTableId, findMap, findRegion, mapKey } from "../packages/game-rules/src/worldMap.ts";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { bossOfferFor } from "./bossTile";
import { captureWaiting } from "./capture";
import { contestOf } from "./contest";
import { knownTo } from "./discovery";
import { CHOOSE_A_TEAM, mustChooseTeam, usableTeamOf } from "./creatureLock";
import { ENERGY_COSTS } from "./economy";
import { recordEnergy } from "./energy";
import { openFight } from "./fightEnd";
import { asOfToday, findPlayer, playerForChange } from "./session";
import { WALKING } from "./walkSettings";
import { closedUntil, gateOf, regionsOpenTo } from "./unlocks";
import { encounterTables, regionList, skillById } from "./theWorld";
import { newWildFightSeed } from "./wildGroup";

/** The map the signed-in player stands on. */
export const here = query({
  args: {},
  handler: async (ctx) => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const player = asOfToday(saved, Date.now());
    const { position, energy } = player;
    const fight = await openFight(ctx, saved._id);
    // After a win the player decides on the creatures they may capture before walking on (docs/design/capture.md 1).
    const deciding = !fight && (await captureWaiting(ctx, player)) !== null;
    const contest = await contestOf(ctx, saved._id, Date.now());
    const { entrance, sideEntrances, boss, landmarks, tiles } = findMap(regionList(), position);
    const needsTeam = !fight && !contest && (await mustChooseTeam(ctx, player));
    return {
      position,
      fight: fight && { kind: fight.kind },
      /** The PvP draft or match to finish before walking on, or null (docs/design/world.md 5.1). */
      contest,
      canMove: !fight && !contest && !deciding && energy >= WALKING.stepEnergy && !needsTeam,
      /** What to do first when the team is empty, in plain words. Null when it is not, or in a fight, a draft or a match. */
      needsTeam: needsTeam ? CHOOSE_A_TEAM : null,
      /** What one step costs, in energy. */
      stepEnergy: WALKING.stepEnergy,
      regionLabel: findRegion(regionList(), position.region)!.label,
      entrance,
      sideEntrances,
      boss: boss?.tile ?? null,
      /** The boss fight on offer on this tile, with its price. Null when there is none (convex/bossTile.ts). */
      bossOffer: fight || contest || deciding ? null : await bossOfferFor(ctx, player),
      /** What there is to see on this map. Left out when the screens place it themselves, as for the practice world. */
      ...(landmarks ? { landmarks } : {}),
      tiles,
    };
  },
});

/** The whole world: which regions are open to this player, and which maps they have been to. */
export const worldMap = query({
  args: {},
  handler: async (ctx) => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const isOpen = await regionsOpenTo(ctx, player);
    const away = mapsAway(player.position, regionList(), isOpen);
    const known = await knownTo(ctx, player);
    const isFound = (skillId: string) => [false, true].some((ex) => !isHidden({ skillId, ex }, known));
    return {
      at: { region: player.position.region, map: player.position.map },
      regions: regionList().map((region) => ({
        id: region.id,
        label: region.label,
        cell: region.cell,
        open: isOpen(region),
        gate: gateOf(region, player),
        /** When it opens again, for a region this player closed to themself by removing a task. Null for any other. */
        closedUntil: closedUntil(region, player),
        maps: region.maps.map(({ map, boss }) => {
          // The land of a map says who lives there. Only for a region that is open, so a closed one keeps its secrets.
          const land = isOpen(region) ? encounterTables().find(({ id }) => id === encounterTableId(region, "land")) : undefined;
          const home = land && homeOn(land, { region: region.cell, map });
          const key = mapKey({ region: region.cell, map });
          const visited = player.visitedMaps.includes(key);
          const distance = away.get(key);
          return {
            map,
            /** Whether the boss is here. Always false for a map they have not been to, so nobody is told where it is. */
            boss: visited && boss !== undefined,
            visited,
            /** The classes most wild creatures here are of. */
            classIds: [...(home?.classIds ?? [])],
            /**
             * The common and uncommon skills that live here: the ids of those the player has discovered, and only the
             * class of each other one. That a rare skill hides here is never said, not even as one more to find.
             */
            lives: {
              found: (home?.skillIds ?? []).filter(isFound),
              notFound: (home?.skillIds ?? []).filter((id) => !isFound(id)).map((id) => skillById().get(id)!.classId).sort(),
            },
            /** What travelling there costs. Null when you cannot: not visited, locked away, or already there. */
            travelCost: visited && distance ? distance * ENERGY_COSTS.fastTravelPerMap : null,
          };
        }),
      })),
    };
  },
});

const REFUSALS: Record<Exclude<Refusal, "locked" | "blocked">, string> = {
  edge: "That is the edge of the world.",
  "not-made": "Nothing is made there yet.",
  "no-crossing": "There is no way through here. Regions join in the middle of the side they share.",
  corner: "There is no room to squeeze through there.",
  "no-energy": "You are out of energy. Tick a task to earn more.",
};

/** Said at a region the player closed to themself (docs/design/world.md section 3.4). */
const CLOSED_FOR_NOW = "That region is closed to you for now, because you removed a task while you were in it. The world map says until when.";

/** Said to a player who has won a fight and not yet tried or left each wild creature (docs/design/capture.md 1). */
const DECIDE_FIRST = "Try or leave the wild creatures you beat first.";

/** Refuses a player who has something to finish before they may walk or travel. */
export async function mustBeFree(ctx: MutationCtx, player: Doc<"players">) {
  if (await openFight(ctx, player._id)) throw new ConvexError("Finish your fight first.");
  const contest = await contestOf(ctx, player._id, Date.now());
  if (contest) throw new ConvexError(contest.reason);
  if (await captureWaiting(ctx, player)) throw new ConvexError(DECIDE_FIRST);
}

/** One step. The browser only sends a direction. */
export const move = mutation({
  args: { direction: v.union(...DIRECTIONS.map((direction) => v.literal(direction))) },
  handler: async (ctx, { direction }) => {
    const player = await playerForChange(ctx);
    await mustBeFree(ctx, player);
    if (await mustChooseTeam(ctx, player)) throw new ConvexError(CHOOSE_A_TEAM);
    const isOpen = await regionsOpenTo(ctx, player);
    const step = takeStep(player, direction, { world: regionList(), isOpen, settings: WALKING }, Math.random);
    if (!step.ok) {
      if (step.reason !== "locked" && step.reason !== "blocked") throw new ConvexError(REFUSALS[step.reason]);
      const refused = neighbour(player.position, direction)!;
      if (step.reason === "blocked") {
        const { label } = tileAt(findMap(regionList(), refused), refused.tile);
        throw new ConvexError(`You cannot walk onto ${label.toLowerCase()}.`);
      }
      const region = findRegion(regionList(), refused.region)!;
      if (closedUntil(region, player) !== null) throw new ConvexError(CLOSED_FOR_NOW);
      const { level, bossBeaten } = gateOf(region, player)!;
      const boss = bossBeaten ? "" : " and after you beat the boss that guards it";
      throw new ConvexError(`That region is locked. It opens at total level ${level}${boss}.`);
    }
    const { position, energy, quietMovesLeft } = step.walker;
    const key = mapKey(position);
    const visitedMaps = player.visitedMaps.includes(key) ? player.visitedMaps : [...player.visitedMaps, key];
    await ctx.db.patch(player._id, { position, energy, quietMovesLeft, visitedMaps });
    await recordEnergy(ctx, player, { spent: step.energySpent });
    // A fight needs a team. Only a player who owns no creature that can fight gets here without one.
    const team = step.encounterRef ? await usableTeamOf(ctx, player) : [];
    if (step.encounterRef && team.length > 0) {
      // What the map hands to the battle (docs/design/world.md section 2.2). The encounter's own id is its row's id.
      await ctx.db.insert("encounters", {
        playerId: player._id,
        kind: "wild",
        encounterRef: step.encounterRef,
        position,
        teamIds: team.map((creature) => creature._id),
        seed: await newWildFightSeed(ctx, player, step.encounterRef),
        startedAt: Date.now(),
      });
    }
  },
});

const cell = v.object({ x: v.number(), y: v.number() });

/** Fast travel to the main entrance of a map you have been to (D-69). */
export const travel = mutation({
  args: { region: cell, map: cell },
  handler: async (ctx, to) => {
    const player = await playerForChange(ctx);
    await mustBeFree(ctx, player);
    const key = mapKey(to);
    if (!player.visitedMaps.includes(key)) throw new ConvexError("You can only travel to a map you have been to.");
    const distance = mapsAway(player.position, regionList(), await regionsOpenTo(ctx, player)).get(key);
    if (distance === undefined) {
      throw new ConvexError(closedUntil(findRegion(regionList(), to.region)!, player) === null ? "That region is locked." : CLOSED_FOR_NOW);
    }
    if (distance === 0) throw new ConvexError("You are already on that map.");
    const cost = distance * ENERGY_COSTS.fastTravelPerMap;
    if (player.energy < cost) throw new ConvexError(`That costs ${cost} energy, and you have ${player.energy}.`);
    await ctx.db.patch(player._id, {
      energy: player.energy - cost,
      position: { ...to, tile: findMap(regionList(), to).entrance },
    });
    await recordEnergy(ctx, player, { spent: cost });
  },
});
