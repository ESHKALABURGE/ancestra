import { expect, test } from "vitest";
import { momentOf, takenAt, takenIn, takenWords, withoutNotes } from "./takenAt";

const ascii = (words: string) => [...words].map((letter) => letter.charCodeAt(0));
type Entry = [tag: number, value: string | Entry[]];

/** Notes as a camera writes them, in the order of bytes of an iPhone (MM) or of most others (II). */
function notes(entries: Entry[], little = false): number[] {
  const bytes: number[] = [...ascii(little ? "II" : "MM")];
  const number = (value: number, size: number) => {
    const big = Array.from({ length: size }, (_, i) => (value >>> (8 * (size - 1 - i))) & 255);
    return little ? big.reverse() : big;
  };
  bytes.push(...number(42, 2), ...number(8, 4));
  const list = (items: Entry[]) => {
    const at = bytes.length;
    bytes.push(...number(items.length, 2), ...Array<number>(items.length * 12 + 4).fill(0));
    items.forEach(([tag, value], i) => {
      const where = bytes.length;
      if (typeof value === "string") bytes.push(...ascii(`${value}\0`));
      else list(value);
      const length = typeof value === "string" ? value.length + 1 : 1;
      bytes.splice(at + 2 + i * 12, 12, ...number(tag, 2), ...number(typeof value === "string" ? 2 : 4, 2), ...number(length, 4), ...number(where, 4));
    });
  };
  list(entries);
  return bytes;
}
const part = (kind: number, inside: number[]) => [0xff, kind, (inside.length + 2) >> 8, (inside.length + 2) & 255, ...inside];
const exif = (inside: number[]) => [...ascii("Exif\0\0"), ...inside];
const PICTURE = [0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xe1, 0xff, 0xd9];
const jpeg = (...parts: number[][]) => new Uint8Array([0xff, 0xd8, ...parts.flat(), ...PICTURE]);

const TAKEN: Entry = [0x9003, "2026:12:28 06:42:10"];
const ZONE: Entry = [0x9011, "+08:00"];
const MOMENT = Date.parse("2026-12-28T06:42:10+08:00");

test("the time comes out of a JPEG, whichever way its bytes are ordered", () => {
  for (const little of [true, false]) {
    const camera = notes([[0x010f, "A maker of phones"], [0x8769, [TAKEN, ZONE]]], little);
    expect(takenIn(jpeg(part(0xe0, ascii("JFIF\0")), part(0xe1, exif(camera))))).toBe(MOMENT);
  }
});

test("a HEIC says it too, although the same word stands in it earlier", () => {
  const camera = notes([[0x8769, [TAKEN, ZONE]]]);
  expect(takenIn(new Uint8Array([0, 0, 0, 36, ...ascii("ftypheic....Exif\0\0\0\0)inf E"), ...exif(camera), 1, 2, 3]))).toBe(MOMENT);
});

test("without a time zone it is the time of the phone", () => {
  expect(takenIn(jpeg(part(0xe1, exif(notes([[0x8769, [TAKEN]]])))))).toBe(new Date(2026, 11, 28, 6, 42, 10).getTime());
  expect(momentOf("2026:12:28 06:42:10", "-03:30")).toBe(Date.parse("2026-12-28T06:42:10-03:30"));
});

test("a photo that does not say when has no time, and a broken one never fails", async () => {
  const whole = jpeg(part(0xe1, exif(notes([[0x8769, [TAKEN, ZONE]]]))));
  for (const words of ["0000:00:00 00:00:00", "    :  :     :  :  ", "2026:02:31 10:00:00", "2026:12:28 25:00:00", "yesterday"]) expect(momentOf(words, "+08:00"), words).toBeUndefined();
  expect(takenIn(jpeg())).toBeUndefined();
  expect(takenIn(jpeg(part(0xe1, exif(notes([[0x8825, "a place"]])))))).toBeUndefined();
  for (let length = 0; length < whole.length; length += 1) await expect(takenAt(new Blob([whole.slice(0, length)]))).resolves.not.toBeNull();
  expect(await takenAt(new Blob(["a screenshot"]))).toBeUndefined();
  expect(await takenAt(new Blob([whole]))).toBe(MOMENT);
});

test("what is sent carries no notes, and the picture itself is not touched", () => {
  const look = part(0xe0, ascii("JFIF\0"));
  const colours = part(0xe2, ascii("ICC"));
  const noted = jpeg(look, part(0xe1, exif(notes([[0x8825, "a place"]]))), colours, part(0xe1, ascii("http://ns.adobe.com/xap/1.0/\0")));
  expect(withoutNotes(noted)).toEqual(jpeg(look, colours));
  expect(withoutNotes(jpeg(look))).toEqual(jpeg(look));
});

test("it is said in a few words, with the date only when that was another day", () => {
  const taken = new Date(2026, 11, 28, 6, 42).getTime();
  expect(takenWords(taken, new Date(2026, 11, 28, 20).getTime())).toMatch(/^Taken 0?6:42/);
  expect(takenWords(taken, new Date(2026, 11, 29, 1).getTime())).toMatch(/^Taken .*28.*6:42/);
});
