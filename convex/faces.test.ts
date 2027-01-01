// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import { FACE_MAX_BYTES } from "../packages/game-rules/src/photo.ts";
import { api } from "./_generated/api";
import { emptyGame, newPlayer } from "./test.setup";

/** Starts the way every JPEG does. */
const jpeg = (last: number, length = 20) => {
  const bytes = new Uint8Array(length);
  bytes.set([0xff, 0xd8, 0xff]);
  bytes[length - 1] = last;
  return bytes.buffer;
};

test("a player's picture is seen by everybody who is signed in, and by nobody else", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  await tala.mutation(api.faces.choose, { picture: jpeg(1) });
  expect(await luis.query(api.faces.all, {})).toMatchObject([{ name: "luis" }, { name: "tala", picture: jpeg(1) }]);
  expect((await luis.query(api.faces.all, {}))![0]).not.toHaveProperty("picture");
  expect(await t.query(api.faces.all, {})).toBeNull();
});

test("a new picture replaces the one before, and taking it away brings the letter back", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await tala.mutation(api.faces.choose, { picture: jpeg(1) });
  await tala.mutation(api.faces.choose, { picture: jpeg(2) });
  expect(await tala.query(api.faces.all, {})).toMatchObject([{ picture: jpeg(2) }]);
  expect(await t.run((ctx) => ctx.db.query("faces").collect())).toHaveLength(1);
  await tala.mutation(api.faces.remove, {});
  await tala.mutation(api.faces.remove, {});
  expect((await tala.query(api.faces.all, {}))![0]).not.toHaveProperty("picture");
});

test("only a small JPEG of somebody who is signed in is taken", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await expect(tala.mutation(api.faces.choose, { picture: jpeg(1, FACE_MAX_BYTES + 1) })).rejects.toThrow("too big");
  await expect(tala.mutation(api.faces.choose, { picture: new TextEncoder().encode("<svg onload=alert(1)>").buffer as ArrayBuffer })).rejects.toThrow("not a photo");
  await expect(t.mutation(api.faces.choose, { picture: jpeg(1) })).rejects.toThrow("sign in");
});
