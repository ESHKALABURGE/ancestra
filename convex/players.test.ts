// @vitest-environment edge-runtime
import { sessionIdentity } from "@convex-dev/auth/test";
import { afterEach, expect, test, vi } from "vitest";
import { BODY_PARTS, creatureSchema, playerSchema } from "../packages/contracts/src/index.ts";
import { api, internal } from "./_generated/api";
import { STARTER_CLASSES } from "./starterClasses";
import { emptyGame, PASSWORD, signUp } from "./test.setup";

const details = { displayName: " Tala ", resetTime: "03:00", timeZone: "Asia/Manila", classId: "emberoth" };
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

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

test("a name that cannot be seen, or that turns the words around it, is refused, and other alphabets are not", async () => {
  const t = emptyGame();
  const someone = await signUp(t, "someone");
  const called = (displayName: string) => someone.mutation(api.players.create, { ...details, displayName });
  for (const hidden of ["\u200b", "\u202eevE", "Ta\nla"]) await expect(called(hidden)).rejects.toThrow("no hidden characters");
  for (const empty of ["", "   ", "\u2800\u3164", "a".repeat(25)]) await expect(called(empty)).rejects.toThrow("Use a name of 1 to 24 letters.");
  await called("محمد 🎾");
  expect(await someone.query(api.players.me, {})).toMatchObject({ displayName: "محمد 🎾" });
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

test("a new player can pick from the six classes, each with its name and what it is about", async () => {
  const choices = await emptyGame().query(api.players.starterChoices, {});
  expect(choices.map((c) => c.name).sort()).toEqual(["Briaroth", "Emberoth", "Gravorn", "Noctharn", "Thalune", "Zephyrn"]);
  expect(choices.every((c) => c.theme.length > 0)).toBe(true);
});

test.each(STARTER_CLASSES)("someone who picks $name gets exactly one, with common skills only, and never a second", async (picked) => {
  const t = emptyGame();
  const tala = await signUp(t, "tala");
  const shown = await tala.mutation(api.players.create, { ...details, classId: picked.id });
  await t.mutation(api.auth.signInWithUsernamePassword, { username: "tala", password: PASSWORD });
  for (const { id: classId } of STARTER_CLASSES) {
    await expect(tala.mutation(api.players.create, { ...details, classId })).rejects.toThrow("already have a player");
  }

  const [player] = await t.run((ctx) => ctx.db.query("players").collect());
  const creatures = await t.run((ctx) => ctx.db.query("creatures").collect());
  expect(creatures).toHaveLength(1);
  const [creature] = creatures;
  expect(creature).toMatchObject({ ownerId: player._id, origin: "starter" });
  const skills = BODY_PARTS.map((part) => {
    const gene = creature.genes[part];
    expect(gene).toMatchObject({ ex: false, exPoints: 0 });
    const skill = picked.skills.find((s) => s.id === gene.skillId)!;
    expect(skill).toMatchObject({ part, tier: 1, rare: false });
    return skill;
  });
  // What the player is shown is the creature that was saved.
  expect(shown.className).toBe(picked.name);
  expect(shown.skills.map((s) => s.name)).toEqual(skills.map((s) => s.name));
  expect(player.teamIds).toEqual([creature._id]);
  expect(player.discovered).toEqual(skills.map((s) => ({ skillId: s.id, ex: false })));
  expect(creatureSchema.safeParse(creature).success).toBe(true);
  expect(playerSchema.safeParse(player).success).toBe(true);
});

test("the server draws the creature, so two players of one class can get different ones", async () => {
  const t = emptyGame();
  const draw = async (username: string, roll: number) => {
    const person = await signUp(t, username);
    vi.spyOn(Math, "random").mockReturnValue(roll);
    const { skills } = await person.mutation(api.players.create, details);
    vi.restoreAllMocks();
    return skills.map((s) => s.name);
  };
  expect(await draw("tala", 0)).toEqual(["Spark Tuft", "Spark Glance", "Fiery Fists", "Smoke Cloak", "Spark Trail"]);
  expect(await draw("luis", 0.999)).toEqual(["Ember Circlet", "Ember Gaze", "Ember Claws", "Ash Coat", "Ember Lash"]);
});

test("a class that does not exist, or a Wanderyn, is refused and no player is made", async () => {
  const t = emptyGame();
  const tala = await signUp(t, "tala");
  for (const classId of ["", "wanderyn", "placeholder-red"]) {
    await expect(tala.mutation(api.players.create, { ...details, classId })).rejects.toThrow("Pick a class");
  }
  expect(await tala.query(api.players.me, {})).toBeNull();
  expect(await t.run((ctx) => ctx.db.query("creatures").collect())).toEqual([]);
});

test("a player is told when their own day resets, by their own clock", async () => {
  const manila = (time: string) => Date.parse(`2026-12-27T${time}:00+08:00`);
  vi.useFakeTimers({ now: manila("02:59"), toFake: ["Date"] });
  const t = emptyGame();
  const [tala, luis] = [await signUp(t, "tala"), await signUp(t, "luis")];
  await tala.mutation(api.players.create, details);
  await luis.mutation(api.players.create, { ...details, timeZone: "Europe/London", resetTime: "05:30" });
  const resetsAt = async (person: typeof tala) => (await person.query(api.players.me, {}))!.resetsAt;
  expect(await resetsAt(tala)).toBe(manila("03:00"));
  expect(await resetsAt(luis)).toBe(Date.parse("2026-12-27T05:30:00Z"));
  // Once it has passed it is tomorrow's, even before the server has closed the day.
  vi.setSystemTime(manila("03:00"));
  expect(await resetsAt(tala)).toBe(Date.parse("2026-12-28T03:00:00+08:00"));
});
