/// <reference types="vite/client" />
import { registerPassword } from "@convex-dev/auth/components/password/test";
import { registerUsername } from "@convex-dev/auth/components/username/test";
import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import { convexTest } from "convex-test";
import { LIFE_SKILL_IDS } from "../packages/contracts/src/index.ts";
import { levelFromXp, MAX_LEVEL } from "../packages/game-rules/src/levels.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { finishFight, openFight } from "./fightEnd";
import schema from "./schema";

/** An empty test database with the login service in it. */
export function emptyGame() {
  const t = convexTest(schema, import.meta.glob("./**/*.ts"));
  registerCore(t);
  registerPassword(t);
  registerUsername(t);
  return t;
}

/** Signs someone up for real and returns a caller signed in as them. */
export async function signUp(t: ReturnType<typeof emptyGame>, username: string) {
  const result = await t.mutation(api.auth.signUpWithUsernamePassword, { username, password: PASSWORD });
  if (result.status !== "complete") throw new Error(result.userError.error);
  return t.withIdentity(sessionIdentity(result.tokens));
}
export const PASSWORD = "only-for-automatic-tests";

/**
 * Signs someone up and makes their player, who keeps the starter creature every new player gets: an Emberoth.
 * Their day resets at 03:00 in Manila unless you say otherwise.
 * They count as online for the whole test, however far its clock moves, until `closeGame` or a signal of their own.
 */
export async function playerWithStarter(t: ReturnType<typeof emptyGame>, username: string, resetTime = "03:00") {
  const person = await signUp(t, username);
  await person.mutation(api.players.create, { displayName: username, resetTime, timeZone: "Asia/Manila", classId: "emberoth" });
  await t.run(async (ctx) => {
    const { _id: playerId } = (await ctx.db.query("players").collect()).find((p) => p.displayName === username)!;
    await ctx.db.insert("presence", { playerId, online: true });
    await ctx.db.insert("heartbeats", { playerId, seenAt: Number.MAX_SAFE_INTEGER });
  });
  return person;
}

/** Makes it as if this player had never opened the game, so they are not online until they signal. */
export const closeGame = (t: ReturnType<typeof emptyGame>, playerId: Id<"players">) =>
  t.run(async (ctx) => {
    for (const table of ["presence", "heartbeats"] as const) {
      const row = await ctx.db.query(table).withIndex("by_player", (q) => q.eq("playerId", playerId)).unique();
      if (row) await ctx.db.delete(row._id);
    }
  });

/** The same, but the player owns nothing yet, so that a test only has the creatures it gives them itself. */
export async function newPlayer(t: ReturnType<typeof emptyGame>, username: string, resetTime = "03:00") {
  const person = await playerWithStarter(t, username, resetTime);
  await t.run(async (ctx) => {
    const player = (await ctx.db.query("players").collect()).find((p) => p.displayName === username)!;
    const starters = await ctx.db.query("creatures").withIndex("by_owner", (q) => q.eq("ownerId", player._id)).collect();
    await Promise.all(starters.map((starter) => ctx.db.delete(starter._id)));
    await ctx.db.patch(player._id, { teamIds: [], discovered: [] });
  });
  return person;
}

/**
 * The same, with the starter creature taken away again: a player who owns nothing and has no team. For tests that
 * give a player exactly the creatures they are about.
 */
export async function newPlayerWithNothing(t: ReturnType<typeof emptyGame>, username: string, resetTime = "03:00") {
  const person = await newPlayer(t, username, resetTime);
  await t.run(async (ctx) => {
    const player = (await ctx.db.query("players").collect()).find((one) => one.displayName === username)!;
    for (const row of await ctx.db.query("creatures").collect()) if (row.ownerId === player._id) await ctx.db.delete(row._id);
    await ctx.db.patch(player._id, { teamIds: [], discovered: [] });
  });
  return person;
}

/**
 * Ends this player's open fight as a win, the way a won battle ends one, without playing it: for tests about what
 * comes after a fight. Nothing in the game can do this.
 */
/** The price the capture screen shows for a try, which the screen sends back. 0 when there is nothing to choose any more. */
export async function shownPrice(person: Pick<Awaited<ReturnType<typeof newPlayer>>, "query">, encounterId: Id<"encounters">, wildId: string, boosts = 0) {
  const view = await person.query(api.capture.view, { encounterId });
  return view?.creatures.find(({ id }) => id === wildId)?.choices?.[boosts]?.energy ?? 0;
}

export const winOpenFight = (t: ReturnType<typeof emptyGame>, username: string) =>
  t.run(async (ctx) => {
    const player = (await ctx.db.query("players").collect()).find((one) => one.displayName === username)!;
    await finishFight(ctx, player, (await openFight(ctx, player._id))!, "win", "played");
  });

/** Gives a player exactly this total level: running takes as much as one skill can, and tennis the rest. */
export async function setTotalLevel(t: ReturnType<typeof emptyGame>, username: string, total: number) {
  const extra = total - LIFE_SKILL_IDS.length;
  const xpFor = (levels: number) => {
    let xp = 0;
    while (levelFromXp(xp).level - 1 < levels) xp += 5;
    return xp;
  };
  const running = Math.min(extra, MAX_LEVEL - 1);
  await t.run(async (ctx) => {
    const { _id: playerId } = (await ctx.db.query("players").collect()).find((one) => one.displayName === username)!;
    for (const [lifeSkillId, xp] of [["running", xpFor(running)], ["tennis", xpFor(extra - running)]] as const) {
      const row = await ctx.db
        .query("playerLifeSkills")
        .withIndex("by_player_skill", (q) => q.eq("playerId", playerId).eq("lifeSkillId", lifeSkillId))
        .unique();
      if (row) await ctx.db.patch(row._id, { xp });
      else if (xp > 0 || lifeSkillId === "running") await ctx.db.insert("playerLifeSkills", { playerId, lifeSkillId, xp });
    }
  });
}

/** Gives a player just enough XP for level 2 in one real-life skill, where its first quest opens. Returns that XP. */
export async function skillAtLevel2(t: ReturnType<typeof emptyGame>, username: string, lifeSkillId: (typeof LIFE_SKILL_IDS)[number]) {
  let xp = 0;
  while (levelFromXp(xp).level < 2) xp += 5;
  await t.run(async (ctx) => {
    const { _id: playerId } = (await ctx.db.query("players").collect()).find((one) => one.displayName === username)!;
    await ctx.db.insert("playerLifeSkills", { playerId, lifeSkillId, xp });
  });
  return xp;
}
