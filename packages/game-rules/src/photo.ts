// What a photo on an entry may be (convex/photos.ts). The browser needs these too, to shrink a photo before it is sent.

/** How many days the photo on an entry is kept after it was added. After that it is deleted; the entry stays. */
export const PHOTO_KEPT_DAYS = 14;

/** The biggest photo the server takes, in bytes: 200 KB. The browser shrinks every photo to fit before it is sent. */
export const PHOTO_MAX_BYTES = 200_000;

/** The longest side of an ordinary photo after the browser shrank it, in pixels. A tall screenshot may be longer (shrinkPhoto.ts). */
export const PHOTO_LONGEST_SIDE = 1280;

/** The side of the square picture of a player, in pixels. The browser cuts it out of the photo before it is sent. */
export const FACE_SIDE = 256;

/** The biggest picture of a player the server takes, in bytes. Every page brings everybody's, so they are small. */
export const FACE_MAX_BYTES = 40_000;
