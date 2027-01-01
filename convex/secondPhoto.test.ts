// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import { activityLogSchema } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import { emptyGame, newPlayer } from "./test.setup";

// The saved shape of the second photo of an entry. An entry saved before it existed stays as it is.
test("an entry has room for no photo, one, the other, or both, and each is found by the day it was added", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  await t.run(async (ctx) => {
    const { _id: entryId } = (await ctx.db.query("activityLogs").first())!;
    const photo = async (addedAt: number) => ({ storageId: await ctx.storage.store(new Blob(["photo"])), addedAt });
    const fits = async () => {
      const { _id, _creationTime, ...row } = (await ctx.db.get(entryId))!;
      return activityLogSchema.safeParse(row).success;
    };
    const oldFirst = () => ctx.db.query("activityLogs").withIndex("by_photo", (q) => q.gt("photo.addedAt", 0).lte("photo.addedAt", 10)).collect();
    const oldSecond = () => ctx.db.query("activityLogs").withIndex("by_second_photo", (q) => q.gt("secondPhoto.addedAt", 0).lte("secondPhoto.addedAt", 10)).collect();

    expect(await fits()).toBe(true);
    expect([await oldFirst(), await oldSecond()]).toEqual([[], []]);
    await ctx.db.patch(entryId, { secondPhoto: await photo(5) });
    expect(await fits()).toBe(true);
    expect([(await oldFirst()).length, (await oldSecond()).length]).toEqual([0, 1]);
    await ctx.db.patch(entryId, { photo: { ...(await photo(20)), takenAt: 15 } });
    expect(await fits()).toBe(true);
    // The first is too young, the second is not.
    expect([(await oldFirst()).length, (await oldSecond()).length]).toEqual([0, 1]);
  });
});
