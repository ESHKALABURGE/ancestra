// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { PHOTO_KEPT_DAYS, PHOTO_MAX_BYTES } from "../packages/game-rules/src/photo.ts";
import { api, internal } from "./_generated/api";
import { emptyGame, newPlayer, setTotalLevel, signUp } from "./test.setup";

afterEach(() => vi.useRealTimers());

const DAY = 24 * 60 * 60 * 1000;
type Game = ReturnType<typeof emptyGame>;

/** A made-up file that starts the way a JPEG does. `mark` tells one from another. */
function jpeg(mark: number, size = 50): ArrayBuffer {
  const bytes = new Uint8Array(size).fill(mark);
  bytes.set([0xff, 0xd8, 0xff]);
  return bytes.buffer;
}
const files = (t: Game) => t.run(async (ctx) => (await ctx.db.system.query("_storage").collect()).length);
/** Two players. Tala has ticked one task. */
async function withEntry() {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  const entryId = await tala.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
  return { t, tala, luis, entryId };
}

test("a photo on an entry is in the feed, and every player can open it", async () => {
  const { tala, luis, entryId } = await withEntry();
  expect((await luis.query(api.feed.latest, {}))![0]).not.toHaveProperty("photoAddedAt");
  expect(await luis.action(api.photos.open, { entryId })).toBeNull();
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(7) });
  for (const person of [tala, luis]) {
    expect((await person.query(api.feed.latest, {}))![0].photoAddedAt).toBeTypeOf("number");
    expect(new Uint8Array((await person.action(api.photos.open, { entryId }))!)).toEqual(new Uint8Array(jpeg(7)));
  }
});

test("nobody else can open it, and the feed never sends an address or the file's id", async () => {
  const { t, tala, entryId } = await withEntry();
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(7) });
  expect(await t.action(api.photos.open, { entryId })).toBeNull();
  expect(await (await signUp(t, "stranger")).action(api.photos.open, { entryId })).toBeNull();
  const { storageId } = await t.run(async (ctx) => (await ctx.db.get(entryId))!.photo!);
  const feed = JSON.stringify(await tala.query(api.feed.latest, {}));
  expect(feed).not.toContain(storageId);
  expect(feed).not.toContain("http");
});

test("only the owner of an entry can add, replace or take off its photo", async () => {
  const { t, tala, luis, entryId } = await withEntry();
  await expect(luis.mutation(api.photos.add, { entryId, photo: jpeg(1) })).rejects.toThrow("Only the player who ticked");
  await expect(t.mutation(api.photos.add, { entryId, photo: jpeg(1) })).rejects.toThrow("sign in");
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(1) });
  await expect(luis.mutation(api.photos.remove, { entryId })).rejects.toThrow("Only the player who ticked");
  expect(await files(t)).toBe(1);
});

test("a file that is not a photo, or is too big, is refused and leaves nothing behind", async () => {
  const { t, tala, entryId } = await withEntry();
  const add = (photo: ArrayBuffer) => tala.mutation(api.photos.add, { entryId, photo });
  await add(jpeg(1));
  await expect(add(new TextEncoder().encode("<script>").buffer)).rejects.toThrow("not a photo");
  await expect(add(new ArrayBuffer(0))).rejects.toThrow("not a photo");
  await expect(add(jpeg(2, PHOTO_MAX_BYTES + 1))).rejects.toThrow("too big");
  // The photo that was there stays.
  expect(new Uint8Array((await tala.action(api.photos.open, { entryId }))!)).toEqual(new Uint8Array(jpeg(1)));
  expect(await files(t)).toBe(1);
  await add(jpeg(3, PHOTO_MAX_BYTES));
});

test("a new photo in the same place deletes the old file, and taking it off deletes the last", async () => {
  const { t, tala, entryId } = await withEntry();
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(1) });
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(2) });
  expect(new Uint8Array((await tala.action(api.photos.open, { entryId }))!)).toEqual(new Uint8Array(jpeg(2)));
  expect(await files(t)).toBe(1);
  await tala.mutation(api.photos.remove, { entryId });
  expect(await files(t)).toBe(0);
  expect((await tala.query(api.feed.latest, {}))![0]).not.toHaveProperty("photoAddedAt");
  // Taking off a photo that is not there changes nothing.
  await tala.mutation(api.photos.remove, { entryId });
});

test("a second photo stands next to the first, and each is replaced or taken off alone", async () => {
  const { t, tala, luis, entryId } = await withEntry();
  const add = (mark: number, place: 1 | 2) => tala.mutation(api.photos.add, { entryId, photo: jpeg(mark), place });
  const see = async (place: 1 | 2) => {
    const photo = await luis.action(api.photos.open, { entryId, place });
    return photo && new Uint8Array(photo)[3];
  };
  const inFeed = async () => {
    const [entry] = (await luis.query(api.feed.latest, {}))!;
    return [entry.photoAddedAt !== undefined, entry.secondPhotoAddedAt !== undefined];
  };
  await add(1, 1);
  await add(2, 2);
  expect([await see(1), await see(2), await files(t)]).toEqual([1, 2, 2]);
  await add(3, 1);
  expect([await see(1), await see(2), await files(t)]).toEqual([3, 2, 2]);
  await tala.mutation(api.photos.remove, { entryId, place: 1 });
  expect([await see(1), await see(2), await files(t)]).toEqual([null, 2, 1]);
  expect(await inFeed()).toEqual([false, true]);
  // The place that is free again can be filled, and the one that stayed is not touched.
  await add(4, 1);
  expect([await see(1), await see(2), await files(t)]).toEqual([4, 2, 2]);
  expect(await inFeed()).toEqual([true, true]);
});

test("the second photo has the same rules as the first, and there is no place for a third", async () => {
  const { t, tala, luis, entryId } = await withEntry();
  const add = (person: typeof tala, photo: ArrayBuffer, place: number) => person.mutation(api.photos.add, { entryId, photo, place: place as 1 });
  await add(tala, jpeg(1), 1);
  await expect(add(luis, jpeg(2), 2)).rejects.toThrow("Only the player who ticked");
  await expect(add(tala, new ArrayBuffer(9), 2)).rejects.toThrow("not a photo");
  await expect(add(tala, jpeg(2, PHOTO_MAX_BYTES + 1), 2)).rejects.toThrow("too big");
  for (const place of [0, 3, -1, 1.5]) await expect(add(tala, jpeg(2), place), String(place)).rejects.toThrow();
  // The first photo stays whatever happens to the second.
  expect(await files(t)).toBe(1);
  await add(tala, jpeg(2), 2);
  await expect(luis.mutation(api.photos.remove, { entryId, place: 2 })).rejects.toThrow("Only the player who ticked");
  expect(await (await signUp(t, "stranger")).action(api.photos.open, { entryId, place: 2 })).toBeNull();
  await tala.mutation(api.tasks.remove, { entryId });
  expect(await files(t)).toBe(0);
});

test("when each photo was taken is in the feed, and goes with the photo", async () => {
  const { tala, luis, entryId } = await withEntry();
  const now = Date.now();
  const times = async () => {
    const [entry] = (await luis.query(api.feed.latest, {}))!;
    return [entry.photoTakenAt, entry.secondPhotoTakenAt];
  };
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(1), takenAt: now - 5000 });
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(2), place: 2, takenAt: now - DAY });
  expect(await times()).toEqual([now - 5000, now - DAY]);
  // Another photo in the same place does not take over the time of the one before.
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(3) });
  await tala.mutation(api.photos.remove, { entryId, place: 2 });
  expect(await times()).toEqual([undefined, undefined]);
});

test("a time that cannot be true is left out, the photo stays, and no time ever changes what the entry gave", async () => {
  const { t, tala, entryId } = await withEntry();
  const saved = () => t.run(async (ctx) => (await ctx.db.get(entryId))!);
  const { photo: none, ...before } = await saved();
  expect(none).toBeUndefined();
  const now = Date.now();
  for (const takenAt of [NaN, Infinity, -Infinity, -1, 0, 1e300, now + 0.5, now + 3 * DAY, Date.UTC(1999, 0, 1)]) {
    await tala.mutation(api.photos.add, { entryId, photo: jpeg(1), takenAt });
    const { photo, ...after } = await saved();
    expect(photo, String(takenAt)).toEqual({ storageId: expect.any(String), addedAt: expect.any(Number) });
    expect(after).toEqual(before);
  }
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(1), takenAt: now });
  const { photo, ...after } = await saved();
  expect([photo?.takenAt, after]).toEqual([now, before]);
});

test("two photos of one entry are each deleted after their own last day", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T12:00:00+08:00"), toFake: ["Date"] });
  const { t, tala, entryId } = await withEntry();
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(1), place: 2 });
  vi.setSystemTime(Date.now() + DAY);
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(2), place: 1 });
  const left = async () => {
    await t.mutation(internal.photos.deleteOld, {});
    const row = (await t.run((ctx) => ctx.db.get(entryId)))!;
    return [row.photo !== undefined, row.secondPhoto !== undefined, await files(t)];
  };
  vi.setSystemTime(Date.now() + (PHOTO_KEPT_DAYS - 1) * DAY + 1000);
  expect(await left()).toEqual([true, false, 1]);
  vi.setSystemTime(Date.now() + DAY);
  expect(await left()).toEqual([false, false, 0]);
});

test("removing an entry deletes its photo, and no new one can be added", async () => {
  const { t, tala, entryId } = await withEntry();
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(1) });
  await tala.mutation(api.tasks.remove, { entryId });
  expect(await files(t)).toBe(0);
  expect(await tala.action(api.photos.open, { entryId })).toBeNull();
  await expect(tala.mutation(api.photos.add, { entryId, photo: jpeg(1) })).rejects.toThrow("already removed");
});

test("changing to a bigger task keeps the entry and its photo", async () => {
  const { t, tala } = await withEntry();
  await setTotalLevel(t, "tala", 20);
  const entryId = await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(1) });
  expect(await tala.mutation(api.tasks.tick, { taskId: "running-3km" })).toBe(entryId);
  expect(await tala.action(api.photos.open, { entryId })).not.toBeNull();
});

test("an entry can still be removed when its file is somehow gone already", async () => {
  const { t, tala, entryId } = await withEntry();
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(1) });
  await t.run(async (ctx) => ctx.storage.delete((await ctx.db.get(entryId))!.photo!.storageId));
  await tala.mutation(api.tasks.remove, { entryId });
  expect((await tala.query(api.feed.latest, {}))![0]).toMatchObject({ removed: true });
});

test("a photo is deleted once it has been kept long enough, and the entry stays", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T12:00:00+08:00"), toFake: ["Date"] });
  const { t, tala, luis, entryId } = await withEntry();
  const later = await luis.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
  await tala.mutation(api.photos.add, { entryId, photo: jpeg(1) });
  vi.setSystemTime(Date.now() + DAY);
  await luis.mutation(api.photos.add, { entryId: later, photo: jpeg(2) });

  vi.setSystemTime(Date.now() + (PHOTO_KEPT_DAYS - 1) * DAY - 1000);
  await t.mutation(internal.photos.deleteOld, {});
  expect(await files(t)).toBe(2);
  vi.setSystemTime(Date.now() + 2000);
  await t.mutation(internal.photos.deleteOld, {});
  expect(await files(t)).toBe(1);
  // Read from the table: a login does not last as long as this test's clock moves.
  const rows = await t.run((ctx) => ctx.db.query("activityLogs").collect());
  expect(rows.map((row) => [row.removedAt, row.photo !== undefined])).toEqual([[undefined, false], [undefined, true]]);
});
