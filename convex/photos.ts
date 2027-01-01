import { ConvexError, v } from "convex/values";
import { PHOTO_KEPT_DAYS, PHOTO_MAX_BYTES } from "../packages/game-rules/src/photo.ts";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, type MutationCtx } from "./_generated/server";
import { findPlayer } from "./session";

// One or two photos on an entry, as proof that it was done, such as a selfie and the screen of a running app. Its owner
// adds them, and every signed-in player can look at them. Each has a place of its own, the first or the second, so one
// can be replaced or taken off while the other stays. The same rules hold for both.
//
// - A photo has no web address. An ordinary file link of Convex works for anyone who has it, and for ever, so none is
//   ever made. The photo itself is sent to a signed-in player who asks for it (`open`).
// - It is saved and put on the entry in one step (`add`). Either both happen or neither, so no loose file is left.
// - It is deleted when its owner replaces it, takes it off or removes the entry, and after PHOTO_KEPT_DAYS.

const DAY = 24 * 60 * 60 * 1000;
/** How many old photos are deleted at a time. The rest go the next hour. */
const DELETED_AT_ONCE = 100;

/** Whether a file starts the way every JPEG does. The browser makes every photo into one before it is sent. */
export function isJpeg(file: ArrayBuffer): boolean {
  const [first, second, third] = new Uint8Array(file.slice(0, 3));
  return first === 0xff && second === 0xd8 && third === 0xff;
}

/** No camera in a phone is older than this, and one that lost its clock often starts at 1970 or 1980. */
const EARLIEST_TAKEN = Date.UTC(2000, 0, 1);
/**
 * The time a browser says a photo was taken, if it can be true: a whole number, not long ago and not ahead by more than a
 * day, for a clock that is off. Anything else is left out and the photo is kept, so a wrong clock never stops a player.
 */
const likelyTaken = (at: number | undefined, now: number): { takenAt?: number } =>
  at !== undefined && Number.isInteger(at) && at >= EARLIEST_TAKEN && at <= now + DAY ? { takenAt: at } : {};

/** Which of the two photos of an entry is meant. There is no third place. A browser from before the second one names none. */
const place = v.optional(v.union(v.literal(1), v.literal(2)));
type Place = 1 | 2;
const FIELD = { 1: "photo", 2: "secondPhoto" } as const;
type WithPhotos = Pick<Doc<"activityLogs">, "_id" | "photo" | "secondPhoto">;

/** Deletes one photo of an entry, if it is there. The entry and the other photo stay. */
async function dropPhoto(ctx: MutationCtx, log: WithPhotos, which: Place) {
  const photo = log[FIELD[which]];
  if (!photo) return;
  // A file that is somehow gone already must never stop a player from removing an entry.
  if (await ctx.db.system.get("_storage", photo.storageId)) await ctx.storage.delete(photo.storageId);
  await ctx.db.patch(log._id, { [FIELD[which]]: undefined });
}

/** Deletes every photo of an entry. The entry stays. */
export async function dropPhotos(ctx: MutationCtx, log: WithPhotos) {
  await dropPhoto(ctx, log, 1);
  await dropPhoto(ctx, log, 2);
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

/**
 * Puts a photo on the player's own entry. One that was in the same place before is deleted. `takenAt` can be made up, so
 * it is only ever shown: it never counts for XP, for energy, or for whether a task is allowed.
 */
export const add = mutation({
  args: { entryId: v.id("activityLogs"), photo: v.bytes(), place, takenAt: v.optional(v.number()) },
  handler: async (ctx, { entryId, photo, place = 1, takenAt }) => {
    const log = await ownEntry(ctx, entryId);
    if (photo.byteLength > PHOTO_MAX_BYTES) throw new ConvexError("That photo is too big.");
    if (!isJpeg(photo)) throw new ConvexError("That file is not a photo.");
    await dropPhoto(ctx, log, place);
    const storageId = await ctx.storage.store(new Blob([photo], { type: "image/jpeg" }));
    const addedAt = Date.now();
    await ctx.db.patch(entryId, { [FIELD[place]]: { storageId, addedAt, ...likelyTaken(takenAt, addedAt) } });
  },
});

/** Takes one photo off the player's own entry and deletes it. */
export const remove = mutation({
  args: { entryId: v.id("activityLogs"), place },
  handler: async (ctx, { entryId, place = 1 }) => dropPhoto(ctx, await ownEntry(ctx, entryId), place),
});

/** Which stored file is the photo of an entry, for a signed-in player. Null in every other case. */
export const find = internalQuery({
  args: { entryId: v.id("activityLogs"), place },
  handler: async (ctx, { entryId, place = 1 }): Promise<Id<"_storage"> | null> => {
    if (!(await findPlayer(ctx))) return null;
    return (await ctx.db.get(entryId))?.[FIELD[place]]?.storageId ?? null;
  },
});

/** One photo of an entry, as a JPEG file, for any signed-in player. Null when there is none to see. */
export const open = action({
  args: { entryId: v.id("activityLogs"), place },
  handler: async (ctx, args): Promise<ArrayBuffer | null> => {
    const storageId = await ctx.runQuery(internal.photos.find, args);
    const photo = storageId && (await ctx.storage.get(storageId));
    return photo ? photo.arrayBuffer() : null;
  },
});

/** Deletes every photo that has been kept long enough. The timer in crons.ts calls it. */
export const deleteOld = internalMutation({
  args: {},
  handler: async (ctx) => {
    const last = Date.now() - PHOTO_KEPT_DAYS * DAY;
    // Above 0, because an entry without a photo comes before every number.
    const first = await ctx.db
      .query("activityLogs")
      .withIndex("by_photo", (q) => q.gt("photo.addedAt", 0).lte("photo.addedAt", last))
      .take(DELETED_AT_ONCE);
    for (const log of first) await dropPhoto(ctx, log, 1);
    // Each photo has its own last day. Read after the first ones are gone, for an entry that loses both at once.
    const second = await ctx.db
      .query("activityLogs")
      .withIndex("by_second_photo", (q) => q.gt("secondPhoto.addedAt", 0).lte("secondPhoto.addedAt", last))
      .take(DELETED_AT_ONCE);
    for (const log of second) await dropPhoto(ctx, log, 2);
  },
});
