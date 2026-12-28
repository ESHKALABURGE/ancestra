import { ConvexError, v } from "convex/values";
import { PHOTO_KEPT_DAYS, PHOTO_MAX_BYTES } from "../packages/game-rules/src/photo.ts";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, type MutationCtx } from "./_generated/server";
import { findPlayer } from "./session";

// One photo on an entry, as proof that it was done. Its owner adds it, and every signed-in player can look at it.
//
// - A photo has no web address. An ordinary file link of Convex works for anyone who has it, and for ever, so none is
//   ever made. The photo itself is sent to a signed-in player who asks for it (`open`).
// - It is saved and put on the entry in one step (`add`). Either both happen or neither, so no loose file is left.
// - It is deleted when its owner replaces it, takes it off or removes the entry, and after PHOTO_KEPT_DAYS.

const DAY = 24 * 60 * 60 * 1000;
/** How many old photos are deleted at a time. The rest go the next hour. */
const DELETED_AT_ONCE = 100;

/** Whether a file starts the way every JPEG does. The browser makes every photo into one before it is sent. */
function isJpeg(file: ArrayBuffer): boolean {
  const [first, second, third] = new Uint8Array(file.slice(0, 3));
  return first === 0xff && second === 0xd8 && third === 0xff;
}

/** Deletes the photo of an entry, if it has one. The entry stays. */
export async function dropPhoto(ctx: MutationCtx, { _id, photo }: Pick<Doc<"activityLogs">, "_id" | "photo">) {
  if (!photo) return;
  // A file that is somehow gone already must never stop a player from removing an entry.
  if (await ctx.db.system.get("_storage", photo.storageId)) await ctx.storage.delete(photo.storageId);
  await ctx.db.patch(_id, { photo: undefined });
}

/** The signed-in player's own entry, to change its photo, or a refusal. */
async function ownEntry(ctx: MutationCtx, entryId: Id<"activityLogs">): Promise<Doc<"activityLogs">> {
  const me = await findPlayer(ctx);
  if (!me) throw new ConvexError("Please sign in again.");
  const log = await ctx.db.get(entryId);
  if (!log) throw new ConvexError("That entry does not exist.");
  if (log.playerId !== me._id) throw new ConvexError("Only the player who ticked a task can change its photo.");
  if (log.removedAt !== undefined) throw new ConvexError("This entry was already removed.");
  return log;
}

/** Puts a photo on the player's own entry. One that was there before is deleted. */
export const add = mutation({
  args: { entryId: v.id("activityLogs"), photo: v.bytes() },
  handler: async (ctx, { entryId, photo }) => {
    const log = await ownEntry(ctx, entryId);
    if (photo.byteLength > PHOTO_MAX_BYTES) throw new ConvexError("That photo is too big.");
    if (!isJpeg(photo)) throw new ConvexError("That file is not a photo.");
    await dropPhoto(ctx, log);
    const storageId = await ctx.storage.store(new Blob([photo], { type: "image/jpeg" }));
    await ctx.db.patch(entryId, { photo: { storageId, addedAt: Date.now() } });
  },
});

/** Takes the photo off the player's own entry and deletes it. */
export const remove = mutation({
  args: { entryId: v.id("activityLogs") },
  handler: async (ctx, { entryId }) => dropPhoto(ctx, await ownEntry(ctx, entryId)),
});

/** Which stored file is the photo of an entry, for a signed-in player. Null in every other case. */
export const find = internalQuery({
  args: { entryId: v.id("activityLogs") },
  handler: async (ctx, { entryId }): Promise<Id<"_storage"> | null> => {
    if (!(await findPlayer(ctx))) return null;
    return (await ctx.db.get(entryId))?.photo?.storageId ?? null;
  },
});

/** The photo of an entry, as a JPEG file, for any signed-in player. Null when there is none to see. */
export const open = action({
  args: { entryId: v.id("activityLogs") },
  handler: async (ctx, { entryId }): Promise<ArrayBuffer | null> => {
    const storageId = await ctx.runQuery(internal.photos.find, { entryId });
    const photo = storageId && (await ctx.storage.get(storageId));
    return photo ? photo.arrayBuffer() : null;
  },
});

/** Deletes every photo that has been kept long enough. The timer in crons.ts calls it. */
export const deleteOld = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query("activityLogs")
      // Above 0, because an entry without a photo comes before every number.
      .withIndex("by_photo", (q) => q.gt("photo.addedAt", 0).lte("photo.addedAt", Date.now() - PHOTO_KEPT_DAYS * DAY))
      .take(DELETED_AT_ONCE);
    for (const log of old) await dropPhoto(ctx, log);
  },
});
