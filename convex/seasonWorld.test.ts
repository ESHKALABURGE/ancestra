// @vitest-environment edge-runtime
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { DIRECTIONS } from "../packages/game-rules/src/walking.ts";
import { mapKey } from "../packages/game-rules/src/worldMap.ts";
import { makeCandidate } from "../scripts/season/test.candidate";
import { api, internal } from "./_generated/api";
import type { BattleView } from "./battles";
import { BOSS_ENTRY_ENERGY } from "./bossSettings";
import { newKey, seal } from "./sealedFile.ts";
import { emptyGame, signUp } from "./test.setup";
import { classList, encounterTables, openWorld, regionList } from "./theWorld";

// The server runs a whole new season's world (#518): six starters, every map, a wild fight of every list, and the boss.
//
// It always runs with a stand-in world. The secret session runs it once more with the real sealed file:
//   SEASON_FILE=content/season/<name>.sealed.json BOSS_FILE_KEY=... npx vitest run convex/seasonWorld.test.ts
// A FAILURE HERE NEVER SHOWS ANYTHING OF THE WORLD: `quietly` keeps every reason to itself and gives only the step.

const slot = vi.hoisted(() => ({ file: null as unknown }));
vi.mock("./sealedWorldFile", () => ({
  get SEALED_WORLD() {
    return slot.file;
  },
}));

const realFile = process.env.SEASON_FILE;
const key = realFile ? process.env.BOSS_FILE_KEY! : newKey();

beforeEach(async () => {
  slot.file ??= realFile ? JSON.parse(readFileSync(realFile, "utf8")) : await seal(makeCandidate(), key);
  vi.stubEnv("BOSS_FILE_KEY", key);
  vi.stubEnv("SEALED_WORLD", "on");
  vi.stubEnv("CONVEX_SITE_URL", "https://pictures.invalid");
  // An error the server writes down could name something too.
  for (const how of ["log", "warn", "error"] as const) vi.spyOn(console, how).mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

async function quietly(step: string, work: () => Promise<boolean>) {
  const went = await work().catch(() => false);
  expect(went, step).toBe(true);
}

type Person = Awaited<ReturnType<typeof signUp>>;
type Game = ReturnType<typeof emptyGame>;
type Going = Extract<BattleView, { status: "going" | "over" }>;

const signUpWith = async (t: Game, classId: string) => {
  const person = await signUp(t, `player${classId}`);
  const { skills } = await person.mutation(api.players.create, { displayName: classId, resetTime: "03:00", timeZone: "Asia/Manila", classId });
  const id = (await t.run((ctx) => ctx.db.query("players").collect())).find(({ displayName }) => displayName === classId)!._id;
  return { person, id, skills };
};

/** Plays the open fight to its end, always with the first move that is allowed. */
async function playToTheEnd(person: Person): Promise<boolean> {
  const view = async (encounterId?: Going["encounterId"]) => (await person.query(api.battles.view, { encounterId })) as Going;
  let now = await view();
  const { encounterId } = now;
  for (let turn = 0; turn < 200 && now.status === "going"; turn += 1) {
    const [move] = now.turn!.moves;
    if (!("skillId" in move)) return false;
    await person.mutation(api.battles.move, { skillId: move.skillId, targetId: move.targets?.[0] });
    now = await view(encounterId);
  }
  return now.status === "over" && ["win", "loss"].includes(now.result!);
}

/** A team of three, each with the rare skills of one class. */
const addTeam = (t: Game, ownerId: Awaited<ReturnType<typeof signUpWith>>["id"], classIds: string[]) =>
  t.run((ctx) =>
    Promise.all(
      classIds.map((classId) => {
        const { skills } = classList().find(({ id }) => id === classId)!;
        const genes = Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: skills.find((skill) => skill.part === part && skill.rare)!.id, ex: true, exPoints: 0 }]));
        return ctx.db.insert("creatures", { ownerId, genes: genes as Creature["genes"], origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 });
      }),
    ),
  );

test("the server opens the world, and every class gives a new player a first creature", async () => {
  const t = emptyGame();
  await quietly("open the world", async () => (await t.query(internal.theWorld.check, {})) === "sealed world, opens");
  await openWorld();
  await quietly("choose from six classes", async () => (await t.query(api.players.starterChoices, {})).length === 6);
  for (const { id } of classList()) {
    await quietly(`start with ${id}`, async () => (await signUpWith(t, id)).skills.every(({ name, artAssetKey }) => Boolean(name && artAssetKey)));
  }
});

test("a player can stand and walk on every map", async () => {
  const t = emptyGame();
  await openWorld();
  const { person, id } = await signUpWith(t, classList()[0].id);
  for (const { id: regionId, cell, maps } of regionList()) {
    for (const { map, entrance, landmarks = [] } of maps) {
      await quietly(`walk in ${regionId}, map ${map.x},${map.y}`, async () => {
        const position = { region: cell, map, tile: entrance };
        await t.run(async (ctx) => {
          for (const open of await ctx.db.query("encounters").collect()) await ctx.db.delete(open._id);
          await ctx.db.patch(id, { position, visitedMaps: [mapKey(position)], energy: 50, quietMovesLeft: 9 });
        });
        const here = await person.query(api.walk.here, {});
        if (here!.landmarks!.length !== landmarks.length) return false;
        for (const direction of DIRECTIONS) {
          const went = await person.mutation(api.walk.move, { direction }).then(() => true, () => false);
          if (went) return true;
        }
        return false;
      });
    }
  }
});

test("a fight from every list of wild creatures, and the boss, can be played to the end", async () => {
  const t = emptyGame();
  await openWorld();
  const { person, id } = await signUpWith(t, classList()[0].id);
  await quietly("make a team", async () => {
    const teamIds = await addTeam(t, id, classList().slice(0, 3).map((one) => one.id));
    await t.run((ctx) => ctx.db.patch(id, { teamIds }));
    return true;
  });
  for (const { id: encounterRef, regionId } of encounterTables()) {
    await quietly(`fight from ${encounterRef}`, async () => {
      const region = regionList().find((one) => one.id === regionId)!;
      const position = { region: region.cell, map: region.maps[0].map, tile: region.maps[0].entrance };
      await t.run(async (ctx) => {
        const { teamIds } = (await ctx.db.get(id))!;
        await ctx.db.insert("encounters", { playerId: id, kind: "wild", encounterRef, position, teamIds, seed: 7, startedAt: Date.now() });
      });
      await person.mutation(api.battles.start, {});
      return playToTheEnd(person);
    });
  }
  await quietly("fight the boss", async () => {
    const region = regionList().find(({ maps }) => maps.some(({ boss }) => boss))!;
    const { map, boss } = region.maps.find((one) => one.boss)!;
    await t.run(async (ctx) => {
      for (const over of await ctx.db.query("encounters").collect()) await ctx.db.delete(over._id);
      await ctx.db.patch(id, { energy: BOSS_ENTRY_ENERGY, position: { region: region.cell, map, tile: boss!.tile } });
    });
    await person.mutation(api.bossTile.fight, {});
    return playToTheEnd(person);
  });
});
