// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { gameDay } from "../packages/game-rules/src/day.ts";
import { periodOf } from "../packages/game-rules/src/period.ts";
import { api, internal } from "./_generated/api";
import { ROLLOVER } from "./calendar";
import { emptyGame, signUp } from "./test.setup";

// Changing the clock or the time zone of a phone or a laptop gives nothing. The server never hears what time a device
// thinks it is: only four things about time can be sent at all. Three are looked at here. The fourth is when a photo was
// taken, which is only shown and never changes what an entry gave (convex/photos.test.ts). Everything else (energy,
// eggs, offers, turns, boss fights, objections, photos) counts from the server's own clock, which the tests of those
// files move. That no function takes anything it did not ask for, a time included, is in convex/cheating.test.ts.

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOON = Date.parse("2026-12-27T12:00:00+08:00");
beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date"] }));
afterEach(() => void vi.useRealTimers());

/** The test database moves its clock by a millisecond now and then. */
const about = (moment: number) => expect.closeTo(moment, -2);
const MANILA = { resetTime: "03:00", timeZone: "Asia/Manila" };
async function playerIn(t: ReturnType<typeof emptyGame>, name: string, zone: { resetTime: string; timeZone: string }) {
  const person = await signUp(t, name);
  await person.mutation(api.players.create, { displayName: name, classId: "emberoth", ...zone });
  return person;
}

test("only four things about time can be sent: the day of a tick, when a photo was taken, and once ever a reset time and a zone", () => {
  const files = import.meta.glob<Record<string, { isPublic?: boolean; exportArgs?: () => string } | undefined>>(
    ["./*.ts", "!./*.test.ts", "!./test.*.ts", "!./convex.config.ts"],
    { eager: true },
  );
  const aboutTime = /time|zone|date|day|clock|now|when|until|moment|since(?!Event)|[a-z]At$|period|week|month/i;
  const sent = Object.entries(files).flatMap(([path, file]) =>
    Object.entries(file).flatMap(([name, found]) =>
      found?.isPublic ? Object.keys(JSON.parse(found.exportArgs!()).value ?? {}).filter((arg) => aboutTime.test(arg)).map((arg) => `${path.slice(2, -3)}.${name} ${arg}`) : [],
    ),
  );
  expect(sent.sort()).toEqual(["photos.add takenAt", "players.create resetTime", "players.create timeZone", "tasks.tick day"]);
});

test("a tick counts for the server's day, whatever day the device says it is", async () => {
  const t = emptyGame();
  const tala = await playerIn(t, "tala", MANILA);
  const tick = (day?: string) => tala.mutation(api.tasks.tick, { taskId: "running-1km", ...(day && { day }) });
  // Two days wrong in both directions, and a day further than any time zone reaches.
  for (const day of ["2026-12-25", "2026-12-26", "2026-12-28", "2026-12-29"]) await expect(tick(day), day).rejects.toThrow("on the day you did it");
  await tick("2026-12-27");
  await expect(tick("2026-12-27")).rejects.toThrow("already ticked");
  expect(await t.run((ctx) => ctx.db.query("activityLogs").collect())).toMatchObject([{ day: "2026-12-27", loggedAt: about(NOON) }]);

  // Just after midnight it is still the 27th for them, also if the device names the 28th.
  vi.setSystemTime(Date.parse("2026-12-28T00:30:00+08:00"));
  await expect(tick("2026-12-28")).rejects.toThrow("on the day you did it");
  vi.setSystemTime(Date.parse("2026-12-28T03:00:00+08:00"));
  await tick("2026-12-28");
});

test("the reset time and the zone are chosen once: asking for a new one is refused and changes nothing", async () => {
  const t = emptyGame();
  const tala = await playerIn(t, "tala", MANILA);
  const saved = () => t.run((ctx) => ctx.db.query("players").first());
  const before = await saved();
  await expect(
    tala.mutation(api.players.create, { displayName: "tala", classId: "emberoth", resetTime: "12:01", timeZone: "Pacific/Kiritimati" }),
  ).rejects.toThrow("already have a player");
  expect(await saved()).toEqual(before);
});

/** The furthest ahead and behind a zone can be, one that moves its clocks, one that is not on the hour, and one nobody lives in. */
const ODD_ZONES = ["Pacific/Kiritimati", "Etc/GMT+12", "Europe/London", "Asia/Kathmandu", "+23:59"];

test("an odd time zone gives nobody more days, weeks or months than Manila", () => {
  const seen = ({ timeZone, resetTime }: typeof MANILA) => {
    const days = new Set<string>();
    // Half a year, so that the clocks of London move twice.
    for (let now = NOON; now < NOON + 182 * DAY; now += 6 * HOUR) days.add(gameDay(now, timeZone, resetTime));
    const periods = (rhythm: "weekly" | "monthly") => new Set([...days].map((day) => periodOf(day, rhythm, ROLLOVER))).size;
    return { days: days.size, weeks: periods("weekly"), months: periods("monthly") };
  };
  const manila = seen(MANILA);
  for (const timeZone of ODD_ZONES) {
    for (const resetTime of ["00:00", "03:00", "12:01", "23:59"]) {
      const odd = seen({ timeZone, resetTime });
      // At most the one day that had already begun, never one that comes back.
      expect(Math.abs(odd.days - manila.days), `${timeZone} ${resetTime}`).toBeLessThanOrEqual(1);
      expect(Math.abs(odd.weeks - manila.weeks), `${timeZone} ${resetTime}`).toBeLessThanOrEqual(1);
      expect(Math.abs(odd.months - manila.months), `${timeZone} ${resetTime}`).toBeLessThanOrEqual(1);
    }
  }
});

test("in every zone a day resets once every 24 hours, on the server's clock", async () => {
  const t = emptyGame();
  const people = [];
  for (const [place, timeZone] of ODD_ZONES.entries()) people.push(await playerIn(t, `player${place}`, { timeZone, resetTime: "03:00" }));
  const daysOf = people.map(() => new Set<string>());
  for (let hour = 0; hour < 96; hour += 1) {
    vi.setSystemTime(NOON + hour * HOUR);
    await t.mutation(internal.reset.endFinishedDays, {});
    // Read from the table: a login does not last as long as this clock moves.
    const players = await t.run((ctx) => ctx.db.query("players").collect());
    for (const [place, { day }] of players.entries()) daysOf[place].add(day);
  }
  // Four days, and for most the one that had already begun.
  for (const [place, days] of daysOf.entries()) expect([4, 5], ODD_ZONES[place]).toContain(days.size);
});

test("the server says what time it is, so a screen need not trust the device", async () => {
  const t = emptyGame();
  const tala = await playerIn(t, "tala", MANILA);
  expect(await tala.query(api.players.me, {})).toMatchObject({ now: about(NOON), timeZone: "Asia/Manila", resetsAt: Date.parse("2026-12-28T03:00:00+08:00") });
  vi.setSystemTime(NOON + 5000);
  expect(await tala.mutation(api.presence.signal, {})).toEqual(about(NOON + 5000));
});
