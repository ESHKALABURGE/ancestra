// What a photo on an entry may be (convex/photos.ts). The browser needs these too, to shrink a photo before it is sent.

/** How many days the photo on an entry is kept after it was added. After that it is deleted; the entry stays. */
export const PHOTO_KEPT_DAYS = 30;

/** The biggest photo the server takes, in bytes: 200 KB. The browser shrinks every photo to fit before it is sent. */
export const PHOTO_MAX_BYTES = 200_000;

/** The longest side of a photo after the browser shrank it, in pixels. */
export const PHOTO_LONGEST_SIDE = 1280;
