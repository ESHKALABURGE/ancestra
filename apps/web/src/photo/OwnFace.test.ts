import { expect, test } from "vitest";
import { FACE_MAX_BYTES, FACE_SIDE } from "../../../../packages/game-rules/src/photo.ts";
import { facePicture } from "./OwnFace";

test("a face is always sent as the same small square, as good as fits", async () => {
  const asked: number[][] = [];
  const jpeg = await facePicture({
    save: async (width, height, quality) => {
      asked.push([width, height, quality]);
      return new Blob([new Uint8Array(quality > 0.6 ? FACE_MAX_BYTES + 1 : 100)]);
    },
  });
  expect(jpeg.size).toBe(100);
  expect(asked).toEqual([0.85, 0.7, 0.5].map((quality) => [FACE_SIDE, FACE_SIDE, quality]));
});

test("a photo that never gets small enough is refused in words", async () => {
  await expect(facePicture({ save: async () => new Blob([new Uint8Array(FACE_MAX_BYTES + 1)]) })).rejects.toThrow("small enough");
});
