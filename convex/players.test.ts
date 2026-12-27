// @vitest-environment edge-runtime
import { sessionIdentity } from "@convex-dev/auth/test";
import { afterEach, expect, test, vi } from "vitest";
import starter from "../content/starter.json";
import { creatureSchema, playerSchema } from "../packages/contracts/src/index.ts";
import { api, internal } from "./_generated/api";
import { emptyGame, PASSWORD, signUp } from "./test.setup";

const details = { displayName: " Tala ", resetTime: "03:00", timeZone: "Asia/Manila" };
afterEach(() => vi.useRealTimers());

test("a new player is saved and still there after signing out and back in", async () => {
  const t = emptyGame();
  const first = await signUp(t, "tala");
  expect(await first.query(api.players.me, {})).toBeNull();
  await first.mutation(api.players.create, details);
  expect(await first.query(api.players.me, {})).toMatchObject({ displayName: "Tala" });

  const again = await t.mutation(api.auth.signInWithUsernamePassword, { username: "tala", password: PASSWORD });
  if (again.status !== "complete") throw new Error("could not sign in again");
  const second = t.withIdentity(sessionIdentity(again.tokens));
  expect(await second.query(api.players.me, {})).toMatchObject({ displayName: "Tala" });
});

test("a wrong password and a taken username are refused", async () => {
  const t = emptyGame();
  await signUp(t, "tala");
  const wrong = await t.mutation(api.auth.signInWithUsernamePassword, { username: "tala", password: "not-the-password" });
  expect(wrong).toMatchObject({ status: "error", userError: { error: "INVALID_CREDENTIALS" } });
  await expect(signUp(t, "tala")).rejects.toThrow("USERNAME_TAKEN");
});

test("one login has one player, and nobody signed out can make one", async () => {
  const t = emptyGame();
  const tala = await signUp(t, "tala");
  await tala.mutation(api.players.create, details);
  await expect(tala.mutation(api.players.create, details)).rejects.toThrow("already have a player");
  await expect(t.mutation(api.players.create, details)).rejects.toThrow("sign in");
});

test("two people each see only their own player", async () => {
  const t = emptyGame();
  const tala = await signUp(t, "tala");
  const luis = await signUp(t, "luis");
  await tala.mutation(api.players.create, details);
  expect(await luis.query(api.players.me, {})).toBeNull();
});

test("the chosen reset time is saved, and a time or time zone that makes no sense is refused", async () => {
  const t = emptyGame();
  const tala = await signUp(t, "tala");
  await expect(tala.mutation(api.players.create, { ...details, resetTime: "" })).rejects.toThrow("reset time");
  await expect(tala.mutation(api.players.create, { ...details, resetTime: "25:00" })).rejects.toThrow("reset time");
  await expect(tala.mutation(api.players.create, { ...details, timeZone: "Moon/Base" })).rejects.toThrow("time zone");
  await tala.mutation(api.players.create, { ...details, resetTime: "04:30" });
  const [saved] = await t.run((ctx) => ctx.db.query("players").collect());
  expect(saved).toMatchObject({ resetTime: "04:30", timeZone: "Asia/Manila" });
});

test("a correction by hand is saved, but never gives a second reset in the same day", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T02:00:00+08:00"), toFake: ["Date"] });
  const t = emptyGame();
  const tala = await signUp(t, "tala");
  await tala.mutation(api.players.create, details); // resets at 03:00, so it is still the 26th for Tala
  const [{ _id: playerId }] = await t.run((ctx) => ctx.db.query("players").collect());
  const correct = (resetTime: string) =>
    t.mutation(internal.players.correctResetTime, { playerId, resetTime, timeZone: "Asia/Manila" });
  await expect(correct("01:00")).rejects.toThrow("second reset");
  await correct("05:00");
  expect(await t.run((ctx) => ctx.db.get(playerId))).toMatchObject({ resetTime: "05:00", day: "2026-12-26" });
});

test("a new player gets exactly one creature, the one in the content file, and never a second", async () => {
  const t = emptyGame();
  const tala = await signUp(t, "tala");
  await tala.mutation(api.players.create, details);
  await t.mutation(api.auth.signInWithUsernamePassword, { username: "tala", password: PASSWORD });
  await expect(tala.mutation(api.players.create, details)).rejects.toThrow("already have a player");

  const [player] = await t.run((ctx) => ctx.db.query("players").collect());
  const creatures = await t.run((ctx) => ctx.db.query("creatures").collect());
  expect(creatures).toHaveLength(1);
  const [creature] = creatures;
  expect(creature).toMatchObject({ ownerId: player._id, origin: "starter" });
  expect(Object.entries(creature.genes).map(([part, gene]) => [part, gene.skillId]).sort()).toEqual(
    Object.entries(starter.genes).sort(),
  );
  expect(player.teamIds).toEqual([creature._id]);
  expect(player.discovered.map((d) => d.skillId).sort()).toEqual(Object.values(starter.genes).sort());
  expect(creatureSchema.safeParse(creature).success).toBe(true);
  expect(playerSchema.safeParse(player).success).toBe(true);
});
