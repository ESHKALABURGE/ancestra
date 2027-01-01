// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { newKey, seal, type SealedFile } from "./sealedFile.ts";
import { MADE_UP_WORLD } from "./test.sealedWorld";
import { emptyGame, signUp } from "./test.setup";

const slot = vi.hoisted(() => ({ file: null as unknown }));
vi.mock("./sealedWorldFile", () => ({
  get SEALED_WORLD() {
    return slot.file;
  },
}));

const key = newKey();
let file: SealedFile;

beforeEach(async () => {
  file ??= await seal(MADE_UP_WORLD, key);
  slot.file = file;
  for (const [name, value] of Object.entries({ SEALED_WORLD: "on", BOSS_FILE_KEY: key, INVITE_CODE: "a made-up code", ERROR_READERS: "tala", TESTING_HELP: "", ERROR_NAMES: "" })) vi.stubEnv(name, value);
});
afterEach(() => vi.unstubAllEnvs());

const ask = (t: ReturnType<typeof emptyGame>) => t.query(internal.seasonReady.check, {});

type Drawn = { rarePictures?: Record<string, string> };
const ofSkills = (skills: unknown) => (skills as Drawn[]).flatMap(({ rarePictures }) => Object.values(rarePictures ?? {}));
const bosses = MADE_UP_WORLD.bosses as unknown as { picture: string; ownSkills: Drawn[] }[];

/** As if every secret picture was uploaded, but for the ones left out. */
async function withPictures(leftOut: string[] = []) {
  const t = emptyGame();
  const names = new Set([...[...MADE_UP_WORLD.classes, MADE_UP_WORLD.ultras].flatMap(({ skills }) => ofSkills(skills)), ...bosses.flatMap(({ picture, ownSkills }) => [picture, ...ofSkills(ownSkills)])]);
  for (const name of names) {
    if (leftOut.includes(name)) continue;
    const storageId = await t.run((ctx) => ctx.storage.store(new Blob(["picture"])));
    await t.mutation(internal.pictures.keep, { name, storageId });
  }
  return { t, names };
}

test("a server with nothing left of trying the game out has nothing to change", async () => {
  const { t } = await withPictures();
  expect(await ask(t)).toEqual([]);
});

test("a season is not ready while the boss, or a card of its own, has no picture", async () => {
  const { picture, ownSkills } = bosses[0];
  for (const name of [picture, ofSkills(ownSkills)[0]]) {
    const { t } = await withPictures([name]);
    expect(await ask(t)).toEqual([expect.stringMatching(/^1 of \d+ secret pictures are missing\.$/)]);
  }
});

test("it names everything that is left, one line for each", async () => {
  vi.stubEnv("SEALED_WORLD", "off");
  vi.stubEnv("ERROR_NAMES", "trial");
  vi.stubEnv("INVITE_CODE", "everyone");
  vi.stubEnv("ERROR_READERS", "");
  const t = emptyGame();
  await signUp(t, "tala").then((person) => person.mutation(api.players.create, { displayName: "tala", resetTime: "03:00", timeZone: "Asia/Manila", classId: "emberoth" }));
  const left = (await ask(t)).join(" ");
  for (const word of ["practice world", "test tools", "ERROR_NAMES", "Anybody can join", "ERROR_READERS", "players from before"]) expect(left).toContain(word);
});

test("the test tools count as left also when a setting switches them on in the sealed world", async () => {
  const { t } = await withPictures();
  vi.stubEnv("TESTING_HELP", "on");
  expect(await ask(t)).toEqual(["The test tools are on. Take TESTING_HELP away."]);
});

test("a world that does not open, missing pictures and a missing code are said", async () => {
  const t = emptyGame();
  expect((await ask(t)).join(" ")).toMatch(/secret pictures are missing/);
  vi.stubEnv("INVITE_CODE", "");
  vi.stubEnv("BOSS_FILE_KEY", newKey());
  const left = (await ask(t)).join(" ");
  expect(left).toContain("does not open");
  expect(left).toContain("Nobody can join");
});
