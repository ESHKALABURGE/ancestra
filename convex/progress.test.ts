// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BODY_PARTS } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import { findTask } from "./lifeSkills";
import { emptyGame, newPlayer } from "./test.setup";
import { skillList } from "./theWorld";

const DAY = 24 * 60 * 60 * 1000;
/** A Friday. */
const NOON = Date.parse("2027-01-01T12:00:00+08:00");
beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date"] }));
afterEach(() => void vi.useRealTimers());

async function family() {
  const t = emptyGame();
  const people = [await newPlayer(t, "tala"), await newPlayer(t, "luis")] as const;
  const ids = (await t.run((ctx) => ctx.db.query("players").collect())).map(({ _id }) => _id);
  const log = (who: number, taskId: string, day: string, xp: number, more: { removedAt?: number } = {}) =>
    t.run((ctx) => {
      const { lifeSkillId, rhythm } = findTask(taskId)!;
      return ctx.db.insert("activityLogs", { playerId: ids[who]!, taskId, lifeSkillId, rhythm, day, period: day, xp, energy: 0, loggedAt: Date.now(), ...more });
    });
  return { t, people, ids, log };
}

test("nobody who is signed out is told anything", async () => {
  const { t } = await family();
  expect(await t.action(api.progress.all, {})).toBeNull();
});

test("the asker comes first, then the others as they joined", async () => {
  const { people } = await family();
  const seen = (await people[1].action(api.progress.all, {}))!;
  expect(seen.players.map(({ name, you }) => [name, you])).toEqual([["luis", true], ["tala", false]]);
  expect(seen.mapsInGame).toBe(27);
});

test("XP is counted in the week of the player's own day, without what was removed, and a weekly goal is no active day", async () => {
  const { people, log } = await family();
  await log(0, "running-1km", "2026-12-28", 10); // the Monday of this week
  await log(0, "cooking-simple", "2026-12-28", 5);
  await log(0, "running-1km", "2026-12-31", 20);
  await log(0, "running-week-3", "2026-12-30", 50);
  await log(0, "running-1km", "2027-01-01", 99, { removedAt: 1 });
  await log(0, "running-1km", "2026-12-27", 7); // the Sunday before
  vi.setSystemTime(NOON + 7 * DAY);
  await log(0, "golf-9-holes", "2027-01-08", 40);
  const seen = (await people[0].action(api.progress.all, {}))!;
  expect(seen.weeks).toEqual(["2026-12-21", "2026-12-28", "2027-01-04"]);
  expect(seen.players[0]!.weeks).toEqual([
    { xp: { running: 7 }, days: 1 },
    { xp: { running: 80, cooking: 5 }, days: 2 },
    { xp: { golf: 40 }, days: 1 },
  ]);
  expect(seen.players[1]!.weeks.every(({ xp, days }) => days === 0 && Object.keys(xp).length === 0)).toBe(true);
});

test("the island: what was caught and hatched, the maps, and how many skills were found but never which", async () => {
  const { t, people, ids } = await family();
  const [first, second] = skillList();
  const genes = Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: first!.id, ex: false, exPoints: 0 }])) as never;
  await t.run(async (ctx) => {
    for (const origin of ["starter", "captured", "captured", "bred"] as const) await ctx.db.insert("creatures", { ownerId: ids[1]!, genes, origin, parentIds: [], breedCount: 0, createdAt: 1 });
    await ctx.db.patch(ids[1]!, {
      visitedMaps: ["a", "b", "b"],
      // The same skill plain and EX is one skill, and one that is not in the game does not count.
      discovered: [{ skillId: first!.id, ex: false }, { skillId: first!.id, ex: true }, { skillId: second!.id, ex: false }, { skillId: "gone", ex: false }],
    });
  });
  const seen = (await people[0].action(api.progress.all, {}))!;
  expect(seen.players[1]).toMatchObject({ caught: 2, bred: 1, maps: 2, skills: 2, wins: 0 });
  expect(seen.skillsInGame).toBe(skillList().length);
  expect(JSON.stringify(seen)).not.toContain(first!.id);
});
