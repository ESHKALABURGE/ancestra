import { ConvexError } from "convex/values";
import { LIFE_SKILL_IDS, type CreatureSkill, type Region } from "../packages/contracts/src/index.ts";
import { totalLevel } from "../packages/game-rules/src/levels.ts";
import type { Doc } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { withRareSteps } from "../packages/game-rules/src/encounter/wild-group.ts";
import { TOTAL_LEVEL_UNLOCKS } from "./economy";
import { encounterTables, skillById } from "./theWorld";
import { findPlayer } from "./session";

const { breeding, firstLockedRegion, awakenedBoss, rareSkillSteps } = TOTAL_LEVEL_UNLOCKS;
const [firstRares, secondRares] = rareSkillSteps["region-2"];
// The first ones of the locked region open together with the region itself.
const [, lastRares] = rareSkillSteps["locked-region"];

/** Everything total level opens. The locked region needs a win over its boss as well (D-32): see `regionsOpenTo`. */
export const UNLOCKS = {
  breeding: { name: "Breeding", level: breeding },
  "rare-creatures": { name: "Rare creatures", level: firstRares },
  "rare-creatures-2": { name: "More rares", level: secondRares },
  "locked-region": { name: "Underglow", level: firstLockedRegion },
  "awakened-boss": { name: "The awakened boss", level: awakenedBoss },
  "rare-creatures-3": { name: "The last rares", level: lastRares },
} as const;
export type UnlockId = keyof typeof UNLOCKS;

/** An entry a player may be about to remove. Given to the functions below, they answer as if it were already gone. */
type Entry = Pick<Doc<"activityLogs">, "lifeSkillId" | "xp">;

/** Worked out from XP every time and never saved, so losing XP locks things again by itself (D-14). */
export async function totalLevelOf(ctx: Pick<QueryCtx, "db">, player: Doc<"players">, without?: Entry): Promise<number> {
  const rows = await ctx.db
    .query("playerLifeSkills")
    .withIndex("by_player_skill", (q) => q.eq("playerId", player._id))
    .collect();
  const xpOf = (row: Doc<"playerLifeSkills">) => row.xp - (row.lifeSkillId === without?.lifeSkillId ? without.xp : 0);
  return totalLevel(rows.map(xpOf), LIFE_SKILL_IDS.length);
}

/** Whether a player has the level for an unlock now. For what simply does not happen yet, like meeting rare creatures. */
export async function hasUnlock(ctx: QueryCtx, player: Doc<"players">, id: UnlockId): Promise<boolean> {
  return (await totalLevelOf(ctx, player)) >= UNLOCKS[id].level;
}

/** The total levels at which the rare skills of a region open, one for each step. None for a region without any. */
export const rareStepsOf = (regionId: string): readonly number[] =>
  Object.hasOwn(rareSkillSteps, regionId) ? rareSkillSteps[regionId as keyof typeof rareSkillSteps] : [];

/** How many of those steps this player has reached now. */
export async function rareStepsOpen(ctx: QueryCtx, player: Doc<"players">, regionId: string): Promise<number> {
  const total = await totalLevelOf(ctx, player);
  return rareStepsOf(regionId).filter((level) => total >= level).length;
}

/**
 * Every rare skill that wild creatures can carry for this player now, of every class: those of the open steps, in the
 * regions they may enter.
 */
export async function openRares(ctx: QueryCtx, player: Doc<"players">, regions: readonly Region[]): Promise<CreatureSkill[]> {
  const isOpen = await regionsOpenTo(ctx, player);
  const found = new Set<string>();
  for (const table of encounterTables()) {
    const region = regions.find(({ id }) => id === table.regionId);
    const steps = rareStepsOf(table.regionId).length;
    if (!region || steps === 0 || !isOpen(region)) continue;
    for (const id of withRareSteps(table, await rareStepsOpen(ctx, player, table.regionId), steps).rareSkillIds) found.add(id);
  }
  return [...found].flatMap((id) => skillById().get(id) ?? []);
}

/** Call this first in anything a player does that is unlocked by total level, for example starting to breed. */
export async function requireUnlock(ctx: QueryCtx, player: Doc<"players">, id: UnlockId) {
  const { name, level } = UNLOCKS[id];
  if (!(await hasUnlock(ctx, player, id))) throw new ConvexError(`${name} opens at total level ${level}.`);
}

/** The total level behind an unlock a region file names. */
export const levelFor = (unlockId: string): number => {
  if (!Object.hasOwn(UNLOCKS, unlockId)) throw new Error(`No unlock level is set for "${unlockId}"`);
  return UNLOCKS[unlockId as UnlockId].level;
};

/** When a region this player closed to themself opens again (docs/design/world.md section 3.4). Null when it is not closed. */
export const closedUntil = ({ id }: Region, player: Doc<"players">): number | null =>
  player.closedRegions?.find(({ regionId, until }) => regionId === id && until > Date.now())?.until ?? null;

/**
 * Which regions this player may enter: the open ones, and gated ones once both the boss and the level are done (D-32),
 * unless one is closed to them for a day.
 */
export async function regionsOpenTo(ctx: QueryCtx, player: Doc<"players">, without?: Entry) {
  const level = await totalLevelOf(ctx, player, without);
  return (region: Region) =>
    region.access.kind === "open" ||
    (player.bossesBeaten.includes(region.access.bossRef) &&
      level >= levelFor(region.access.unlockId) &&
      closedUntil(region, player) === null);
}

/** What a player still sees before a gated region. Null for one that was never locked. */
export const gateOf = ({ access }: Region, player: Doc<"players">) =>
  access.kind === "open"
    ? null
    : { level: levelFor(access.unlockId), bossBeaten: player.bossesBeaten.includes(access.bossRef) };

/** Everything total level unlocks, and whether this player has the level for it. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const total = await totalLevelOf(ctx, player);
    return {
      total,
      unlocks: Object.entries(UNLOCKS).map(([id, unlock]) => ({ id, ...unlock, reached: total >= unlock.level })),
    };
  },
});

/** Why this player may not use something yet, naming the level it needs. Null when it is open to them. */
export async function lockedReason(ctx: QueryCtx, player: Doc<"players">, id: UnlockId): Promise<string | null> {
  const { name, level } = UNLOCKS[id];
  return (await totalLevelOf(ctx, player)) < level ? `${name} opens at total level ${level}.` : null;
}

/** A stretch of time a total level was lost for. `until` is null while it is still lost. */
export interface LockedTime {
  from: number;
  until: number | null;
}

/**
 * Every time this player fell below a total level by removing a task, oldest first (D-68). Nothing extra is saved for this:
 * a tick keeps when it was made, when it was removed and the XP it gave, so the total level is replayed from those.
 * It relies on whatever removes a tick setting `removedAt` and taking its XP back in the same step.
 */
export async function timesBelow(ctx: QueryCtx, player: Doc<"players">, level: number): Promise<LockedTime[]> {
  const rows = await ctx.db
    .query("playerLifeSkills")
    .withIndex("by_player_skill", (q) => q.eq("playerId", player._id))
    .collect();
  const logs = await ctx.db
    .query("activityLogs")
    .withIndex("by_player_task_period", (q) => q.eq("playerId", player._id))
    .collect();

  // Start from the XP that no tick accounts for, so the replay always ends on the XP the player has now.
  const xp = new Map(rows.map((row) => [row.lifeSkillId, row.xp]));
  const add = (skill: Doc<"activityLogs">["lifeSkillId"], amount: number) => xp.set(skill, (xp.get(skill) ?? 0) + amount);
  for (const log of logs) if (log.removedAt === undefined) add(log.lifeSkillId, -log.xp);
  const isOpen = () => totalLevel([...xp.values()], LIFE_SKILL_IDS.length) >= level;

  const changes = logs
    .flatMap((log) => [
      // A tick that was changed to a bigger task gave the rest of its XP at that moment.
      { at: log.loggedAt, skill: log.lifeSkillId, amount: (log.swaps ?? []).reduce((xp, swap) => xp - swap.xp, log.xp) },
      ...(log.swaps ?? []).map((swap) => ({ at: swap.at, skill: log.lifeSkillId, amount: swap.xp })),
      ...(log.removedAt === undefined ? [] : [{ at: log.removedAt, skill: log.lifeSkillId, amount: -log.xp }]),
    ])
    .sort((a, b) => a.at - b.at);
  const locked: LockedTime[] = [];
  let open = isOpen();
  for (const { at, skill, amount } of changes) {
    add(skill, amount);
    const wasOpen = open;
    open = isOpen();
    if (wasOpen && !open) locked.push({ from: at, until: null });
    if (!wasOpen && open && locked.length > 0) locked[locked.length - 1].until = at;
  }
  return locked;
}
