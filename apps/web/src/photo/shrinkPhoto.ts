import { ConvexError } from "convex/values";
import { PHOTO_LONGEST_SIDE, PHOTO_MAX_BYTES } from "../../../../packages/game-rules/src/photo.ts";
import { withoutNotes } from "./takenAt";

// Makes a photo small before it leaves the phone. It is drawn again and saved as a new JPEG, so only what can be seen
// in it is sent. What a camera writes into the file, such as where it was taken, stays behind. Only the time is sent, on
// its own (takenAt.ts).

/** How good the JPEG is, best first. */
const QUALITIES = [0.8, 0.65, 0.5];
/** How much smaller it is drawn when even the last quality is too big. */
const SMALLER = 0.75;
/** Below this many pixels it gives up. No real photo gets here. */
const SMALLEST_SIDE = 200;

/** Never longer than this many times the usual longest side, whatever its shape. */
const LONGEST_EVER = 2;

/**
 * How long the longest side may be. A tall screenshot is mostly words, and would be too narrow to read at the usual
 * length. It may be longer, up to as many pixels as an ordinary photo (4 by 3) has.
 */
export function longestFor(width: number, height: number): number {
  const shape = Math.max(width, height) / Math.min(width, height);
  return Math.round(PHOTO_LONGEST_SIDE * Math.min(LONGEST_EVER, Math.max(1, Math.sqrt(0.75 * shape))));
}

/** The size to draw a photo at, so that its longest side is at most `longest`. It is never made bigger. */
export function fitInside(width: number, height: number, longest: number): { width: number; height: number } {
  const scale = Math.min(1, longest / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** A photo that is open, and how to save it as a JPEG of a given size. The browser does this; the tests stand in for it. */
export interface OpenPhoto {
  width: number;
  height: number;
  save: (width: number, height: number, quality: number) => Promise<Blob>;
}

/** The best JPEG that is small enough: first a lower quality, then a smaller size. */
export async function smallEnough({ width, height, save }: OpenPhoto): Promise<Blob> {
  for (let longest = longestFor(width, height); longest >= SMALLEST_SIDE; longest = Math.floor(longest * SMALLER)) {
    const size = fitInside(width, height, longest);
    for (const quality of QUALITIES) {
      const jpeg = await save(size.width, size.height, quality);
      if (jpeg.size <= PHOTO_MAX_BYTES) return jpeg;
    }
  }
  throw new ConvexError("That photo could not be made small enough. Try another one.");
}

/** Opens a file as a photo, the right way up. `square` takes the biggest square in it, a little above the middle, where a face is. */
export async function openInBrowser(file: Blob, square = false): Promise<OpenPhoto> {
  const address = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = address;
    await image.decode();
  } catch {
    throw new ConvexError("That file could not be opened as a photo. Try another one.");
  } finally {
    URL.revokeObjectURL(address);
  }
  const { naturalWidth, naturalHeight } = image;
  const side = Math.min(naturalWidth, naturalHeight);
  const cut = square ? { x: (naturalWidth - side) / 2, y: (naturalHeight - side) / 3, width: side, height: side } : { x: 0, y: 0, width: naturalWidth, height: naturalHeight };
  return {
    width: cut.width,
    height: cut.height,
    save: (width, height, quality) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const pen = canvas.getContext("2d")!;
      // A JPEG cannot be see-through, and would show black there.
      pen.fillStyle = "white";
      pen.fillRect(0, 0, width, height);
      pen.drawImage(image, cut.x, cut.y, cut.width, cut.height, 0, 0, width, height);
      return new Promise((resolve, reject) =>
        canvas.toBlob((jpeg) => (jpeg ? resolve(jpeg) : reject(new ConvexError("That photo could not be saved. Try another one."))), "image/jpeg", quality),
      );
    },
  };
}

/** A photo as it is sent to the server: a new JPEG of at most PHOTO_MAX_BYTES. */
export async function shrinkPhoto(file: Blob): Promise<ArrayBuffer> {
  return withoutNotes(new Uint8Array(await (await smallEnough(await openInBrowser(file))).arrayBuffer())).buffer;
}
