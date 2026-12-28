// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { emptyGame, PASSWORD, signUp } from "./test.setup";

afterEach(() => vi.unstubAllEnvs());
const setting = (value: string | undefined) => vi.stubEnv("INVITE_CODE", value);

const CODE = "only-for-tests-1";
const player = { displayName: "Tala", resetTime: "03:00", timeZone: "Asia/Manila", classId: "emberoth" };
const everything = (t: ReturnType<typeof emptyGame>) =>
  t.run(async (ctx) => [await ctx.db.query("users").collect(), await ctx.db.query("players").collect(), await ctx.db.query("creatures").collect()]);

test("with the code somebody can make a player, and a space around it does no harm", async () => {
  setting(CODE);
  const t = emptyGame();
  const tala = await signUp(t, "tala");
  expect(await tala.query(api.players.joining, {})).toBe("code");
  await tala.mutation(api.players.create, { ...player, inviteCode: ` ${CODE} ` });
  expect(await tala.query(api.players.me, {})).toMatchObject({ displayName: "Tala" });
});

test("without the right code the server refuses, and nothing is made", async () => {
  setting(CODE);
  const t = emptyGame();
  const stranger = await signUp(t, "stranger");
  const before = await everything(t);
  for (const inviteCode of [undefined, "", " ", "everyone", CODE.slice(0, -1), `${CODE}1`, CODE.toUpperCase()]) {
    await expect(stranger.mutation(api.players.create, { ...player, inviteCode })).rejects.toThrow("That invite code is not right.");
  }
  expect(await everything(t)).toEqual(before);
});

test("once the code is taken away nobody new gets in, and the players who are in still do", async () => {
  setting(CODE);
  const t = emptyGame();
  const tala = await signUp(t, "tala");
  await tala.mutation(api.players.create, { ...player, inviteCode: CODE });
  const waiting = await signUp(t, "waiting");
  const before = await everything(t);

  // Missing, empty, or too short to be safe.
  for (const none of [undefined, "", "  ", "short"]) {
    setting(none);
    expect(await waiting.query(api.players.joining, {})).toBe("closed");
    for (const inviteCode of [undefined, "", "short", CODE]) {
      await expect(waiting.mutation(api.players.create, { ...player, inviteCode })).rejects.toThrow("New players cannot join right now.");
    }
    await expect(signUp(t, "stranger")).rejects.toThrow("New players cannot join right now.");
  }
  expect(await everything(t)).toEqual(before);
  // The name was not kept either, so it is free when joining opens again.
  setting(CODE);
  await signUp(t, "stranger");

  setting(undefined);
  expect((await t.mutation(api.auth.signInWithUsernamePassword, { username: "tala", password: PASSWORD })).status).toBe("complete");
  expect(await tala.query(api.players.me, {})).toMatchObject({ displayName: "Tala" });
});

test("a test server can be open to everyone, and only that exact word does it", async () => {
  setting("everyone");
  const t = emptyGame();
  const tala = await signUp(t, "tala");
  expect(await tala.query(api.players.joining, {})).toBe("everyone");
  await tala.mutation(api.players.create, player);
  setting("Everyone");
  expect(await (await signUpWhenOpen(t)).query(api.players.joining, {})).toBe("closed");
});

test("the screen is told how to join, never the code, and only before there is a player", async () => {
  setting(CODE);
  const t = emptyGame();
  expect(await t.query(api.players.joining, {})).toBeNull();
  const tala = await signUp(t, "tala");
  expect(await tala.query(api.players.joining, {})).toBe("code");
  await tala.mutation(api.players.create, { ...player, inviteCode: CODE });
  expect(await tala.query(api.players.joining, {})).toBeNull();
});

/** A login made while joining was open. */
async function signUpWhenOpen(t: ReturnType<typeof emptyGame>) {
  const now = process.env.INVITE_CODE;
  setting("everyone");
  const person = await signUp(t, "mira");
  setting(now);
  return person;
}
