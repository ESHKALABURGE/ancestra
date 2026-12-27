/// <reference types="vite/client" />
import { registerPassword } from "@convex-dev/auth/components/password/test";
import { registerUsername } from "@convex-dev/auth/components/username/test";
import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import { convexTest } from "convex-test";
import { LIFE_SKILL_IDS } from "../packages/contracts/src/index.ts";
import { levelFromXp } from "../packages/game-rules/src/levels.ts";
import { api } from "./_generated/api";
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
 */
export async function playerWithStarter(t: ReturnType<typeof emptyGame>, username: string, resetTime = "03:00") {
  const person = await signUp(t, username);
  await person.mutation(api.players.create, { displayName: username, resetTime, timeZone: "Asia/Manila", classId: "emberoth" });
  return person;
}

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

/** Gives a player with no other XP enough running XP to have exactly this total level. */
export async function setTotalLevel(t: ReturnType<typeof emptyGame>, username: string, total: number) {
  let xp = 0;
  while (levelFromXp(xp).level + LIFE_SKILL_IDS.length - 1 < total) xp += 5;
  await t.run(async (ctx) => {
    const { _id: playerId } = (await ctx.db.query("players").collect()).find((one) => one.displayName === username)!;
    const row = await ctx.db
      .query("playerLifeSkills")
      .withIndex("by_player_skill", (q) => q.eq("playerId", playerId).eq("lifeSkillId", "running"))
      .unique();
    if (row) await ctx.db.patch(row._id, { xp });
    else await ctx.db.insert("playerLifeSkills", { playerId, lifeSkillId: "running", xp });
  });
}
