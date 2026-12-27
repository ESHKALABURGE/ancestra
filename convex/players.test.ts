// @vitest-environment edge-runtime
import { sessionIdentity } from "@convex-dev/auth/test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { emptyGame, PASSWORD, signUp } from "./test.setup";

const details = { displayName: " Tala ", timeZone: "Asia/Manila" };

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
