// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { SIGNED_IN_DAYS_AT_MOST, SIGNED_IN_DAYS_AWAY } from "./settings";
import { emptyGame, PASSWORD } from "./test.setup";

// How long a player stays signed in (convex/auth.ts). A browser shows its key at each visit and gets a new one.

const DAY = 24 * 60 * 60 * 1000;
beforeEach(() => void vi.useFakeTimers({ now: Date.parse("2027-01-01T12:00:00+08:00"), toFake: ["Date"] }));
afterEach(() => vi.useRealTimers());

/** A browser where somebody just signed up. `visit` opens the game so many days later and says whether they are still in. */
async function browser() {
  const t = emptyGame();
  const signedUp = await t.mutation(api.auth.signUpWithUsernamePassword, { username: "tala", password: PASSWORD });
  if (signedUp.status !== "complete") throw new Error("no sign-up");
  let key = signedUp.tokens.refreshToken;
  const show = (refreshToken: string) => t.mutation(api.auth.refreshSession, { refreshToken });
  const visit = async (daysLater: number) => {
    vi.setSystemTime(Date.now() + daysLater * DAY);
    const answer = await show(key);
    if (answer.kind === "rotated") key = answer.tokens.refreshToken;
    return answer.kind === "rotated";
  };
  return { t, show, visit, key: () => key };
}

test("whoever plays through a whole season never has to sign in again", async () => {
  const { visit } = await browser();
  for (let week = 1; week <= 13; week += 1) expect(await visit(7), `week ${week}`).toBe(true);
  // And then stays away for almost as long as is allowed.
  expect(await visit(SIGNED_IN_DAYS_AT_MOST - 13 * 7 - 1)).toBe(true);
});

test("after too long away, and at the very end, the password is asked for again", async () => {
  const away = await browser();
  expect(await away.visit(SIGNED_IN_DAYS_AWAY - 1)).toBe(true);
  expect(await away.visit(SIGNED_IN_DAYS_AWAY + 1)).toBe(false);
  const often = await browser();
  for (let day = 30; day < SIGNED_IN_DAYS_AT_MOST; day += 30) expect(await often.visit(30)).toBe(true);
  expect(await often.visit(31)).toBe(false);
});

test("two tabs that show the same key at once both stay in, and signing out ends it at once", async () => {
  const { t, show, visit, key } = await browser();
  const same = key();
  expect((await Promise.all([show(same), show(same)])).map(({ kind }) => kind)).toEqual(["rotated", "rotated"]);
  expect(await visit(1)).toBe(true);
  await t.mutation(api.auth.signOut, { refreshToken: key() });
  expect(await visit(0)).toBe(false);
});
