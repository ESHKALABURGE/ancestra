// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import economy from "../content/economy.json";
import { LIFE_SKILL_IDS } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { emptyGame, newPlayer } from "./test.setup";
import { gateOf, hasUnlock, regionsOpenTo, requireUnlock, timesBelow, UNLOCKS } from "./unlocks";
import { WORLD } from "./world";

type Game = ReturnType<typeof emptyGame>;
const gate = { region: { x: 0, y: 1 }, map: { x: 1, y: 0 }, tile: { x: 7, y: 0 } };
const player = (t: Game) => t.run(async (ctx) => (await ctx.db.query("players").first())!);
const setPlayer = async (t: Game, change: Partial<Doc<"players">>) => {
  const { _id } = await player(t);
  await t.run((ctx) => ctx.db.patch(_id, change));
};
/** Gives the player enough running XP to have exactly this total level. */
async function setTotalLevel(t: Game, total: number) {
  const { levelFromXp } = await import("../packages/game-rules/src/levels.ts");
  let xp = 0;
  while (levelFromXp(xp).level + LIFE_SKILL_IDS.length - 1 < total) xp += 5;
  const { _id: playerId } = await player(t);
  await t.run(async (ctx) => {
    const row = await ctx.db.query("playerLifeSkills").first();
    if (row) await ctx.db.patch(row._id, { xp });
    else await ctx.db.insert("playerLifeSkills", { playerId, lifeSkillId: "running", xp });
  });
}

test("each thing opens at its own total level in the economy file", () => {
  const { breeding, rareWildsOutsideStartRegion, firstLockedRegion } = economy.totalLevelUnlocks;
  expect(Object.values(UNLOCKS).map(({ name, level }) => [name, level])).toEqual([
    ["Breeding", breeding],
    ["Rare creatures", rareWildsOutsideStartRegion],
    ["Underglow", firstLockedRegion],
  ]);
});

test("every mechanic and region in the table is shut below its level and open at it", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  for (const [id, { level, name }] of Object.entries(UNLOCKS)) {
    const check = async () => {
      const saved = await player(t);
      return t.run((ctx) => requireUnlock(ctx, saved, id as keyof typeof UNLOCKS));
    };
    await setTotalLevel(t, level - 1);
    await expect(check()).rejects.toThrow(`${name} opens at total level ${level}.`);
    expect((await tala.query(api.unlocks.list, {}))!.unlocks.find((u) => u.id === id)).toMatchObject({ reached: false, level });
    await setTotalLevel(t, level);
    await check();
    expect((await tala.query(api.unlocks.list, {}))!.unlocks.find((u) => u.id === id)).toMatchObject({ reached: true });
  }
});

test("rare creatures are on the list, and lock again when the level is lost", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const { level } = UNLOCKS["rare-creatures"];
  const has = async () => {
    const saved = await player(t);
    return t.run((ctx) => hasUnlock(ctx, saved, "rare-creatures"));
  };
  expect((await tala.query(api.unlocks.list, {}))!.unlocks.map((unlock) => unlock.name)).toEqual(["Breeding", "Rare creatures", "Underglow"]);
  expect(await has()).toBe(false);
  await setTotalLevel(t, level);
  expect(await has()).toBe(true);
  await setTotalLevel(t, level - 1);
  expect(await has()).toBe(false);
});

test("a gated region needs both the boss and the level, and shuts again if the level is lost", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const { level } = UNLOCKS["locked-region"];
  const goIn = () => tala.mutation(api.walk.move, { direction: "up" });
  const before = { energy: 20, position: gate, quietMovesLeft: 9 };

  await setPlayer(t, { ...before, bossesBeaten: ["region-2-boss"] });
  await setTotalLevel(t, level - 1);
  await expect(goIn()).rejects.toThrow(`total level ${level}`);
  await setTotalLevel(t, level);
  await setPlayer(t, { bossesBeaten: [] });
  await expect(goIn()).rejects.toThrow("boss");
  await setPlayer(t, { bossesBeaten: ["region-2-boss"] });
  await goIn();
  expect(await tala.query(api.walk.here, {})).toMatchObject({ regionLabel: "Underglow" });

  await setPlayer(t, before);
  await setTotalLevel(t, level - 1);
  await expect(goIn()).rejects.toThrow("total level");
});

test("every gated region file names an unlock that has a level", async () => {
  const t = emptyGame();
  await newPlayer(t, "tala");
  const saved = await player(t);
  for (const region of WORLD) {
    gateOf(region, saved);
    // The list of unlocks and the world map must call it the same thing.
    if (region.access.kind === "gated") expect(UNLOCKS[region.access.unlockId as keyof typeof UNLOCKS].name).toBe(region.label);
  }
  const isOpen = await t.run((ctx) => regionsOpenTo(ctx, { ...saved, bossesBeaten: ["region-2-boss"] }).then((f) => WORLD.map(f)));
  expect(isOpen).toEqual([true, true, false]);
});

test("a level that a swap brings back counts as lost until the moment of the swap", async () => {
  const t = emptyGame();
  await newPlayer(t, "tala");
  const saved = await player(t);
  const daily = { playerId: saved._id, lifeSkillId: "running", rhythm: "daily", day: "2026-12-28", period: "2026-12-28", energy: 0 } as const;
  await t.run(async (ctx) => {
    // Level 2 takes 45 XP. The stretch had it, and is removed at 200. The run of 40 only gets there once it is changed at 300.
    await ctx.db.insert("activityLogs", { ...daily, taskId: "stretch", xp: 45, loggedAt: 100, removedAt: 200 });
    await ctx.db.insert("activityLogs", { ...daily, taskId: "run", xp: 60, loggedAt: 110, swaps: [{ at: 300, xp: 20 }] });
    await ctx.db.insert("playerLifeSkills", { playerId: saved._id, lifeSkillId: "running", xp: 60 });
  });
  expect(await t.run((ctx) => timesBelow(ctx, saved, LIFE_SKILL_IDS.length + 1))).toEqual([{ from: 200, until: 300 }]);
});
