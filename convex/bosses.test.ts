import { afterEach, expect, test, vi } from "vitest";
import { openBoss } from "./bosses";
import { newKey, seal, unseal } from "./sealedFile.ts";

/** A plain stand-in, so nobody meets the real boss early. */
const standIn = { name: "Stand-in boss", escorts: ["Left stand-in", "Right stand-in"], note: "Not a real boss — with an accent: é" };
afterEach(() => vi.unstubAllEnvs());

test("a sealed boss cannot be read by opening the file, and comes back exactly with the key", async () => {
  const key = newKey();
  const file = await seal(standIn, key);
  const text = JSON.stringify(file);
  for (const word of ["Stand-in", "escorts", "name", key]) expect(text).not.toContain(word);
  expect(atob(file.data)).not.toContain("Stand-in");
  expect(await unseal(file, key)).toEqual(standIn);
});

test("sealing the same boss twice gives two different files", async () => {
  const key = newKey();
  expect((await seal(standIn, key)).data).not.toBe((await seal(standIn, key)).data);
});

test("the wrong key or a changed file is refused without saying what is inside", async () => {
  const key = newKey();
  const file = await seal(standIn, key);
  await expect(unseal(file, newKey())).rejects.toThrow("cannot be opened");
  const changed = { ...file, data: (file.data[0] === "A" ? "B" : "A") + file.data.slice(1) };
  await expect(unseal(changed, key)).rejects.toThrow("cannot be opened");
  await expect(unseal(file, "short")).rejects.toThrow();
});

test("the server opens a boss with the key from its private settings, and not without it", async () => {
  const key = newKey();
  const bosses = { "test-boss": await seal(standIn, key) };
  vi.stubEnv("BOSS_FILE_KEY", "");
  await expect(openBoss("test-boss", bosses)).rejects.toThrow("BOSS_FILE_KEY is not set");
  vi.stubEnv("BOSS_FILE_KEY", key);
  expect(await openBoss("test-boss", bosses)).toEqual(standIn);
  await expect(openBoss("nobody", bosses)).rejects.toThrow("no boss called");
});
