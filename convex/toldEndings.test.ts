// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { emptyGame, newPlayer } from "./test.setup";
import { TOLD_KEPT } from "./toldEndings";

test("what a player was told is theirs alone, and is kept once", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  await tala.mutation(api.toldEndings.add, { ids: ["a", "a"] });
  await tala.mutation(api.toldEndings.add, { ids: ["a", "b"] });
  expect(await tala.query(api.toldEndings.mine, {})).toEqual(["a", "b"]);
  expect(await luis.query(api.toldEndings.mine, {})).toEqual([]);
  expect(await t.query(api.toldEndings.mine, {})).toBeNull();
});

test("only the newest are kept, and nothing that is no ending is taken", async () => {
  const tala = await newPlayer(emptyGame(), "tala");
  await tala.mutation(api.toldEndings.add, { ids: Array.from({ length: TOLD_KEPT }, (_, n) => `old-${n}`) });
  await tala.mutation(api.toldEndings.add, { ids: ["new"] });
  const kept = await tala.query(api.toldEndings.mine, {});
  expect(kept).toHaveLength(TOLD_KEPT);
  expect(kept?.at(-1)).toBe("new");
  await expect(tala.mutation(api.toldEndings.add, { ids: ["x".repeat(101)] })).rejects.toThrow("not something that ended");
});
