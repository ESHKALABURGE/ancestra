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

/** As if every secret picture was uploaded. */
async function withPictures() {
  const t = emptyGame();
  const names = [...MADE_UP_WORLD.classes, MADE_UP_WORLD.ultras].flatMap(({ skills }) => skills as { rarePictures?: Record<string, string> }[]).flatMap(({ rarePictures }) => Object.values(rarePictures ?? {}));
  for (const name of names) {
    const storageId = await t.run((ctx) => ctx.storage.store(new Blob(["picture"])));
    await t.mutation(internal.pictures.keep, { name, storageId });
  }
  return { t, names };
}

test("a server with nothing left of trying the game out has nothing to change", async () => {
  const { t } = await withPictures();
  expect(await ask(t)).toEqual([]);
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
