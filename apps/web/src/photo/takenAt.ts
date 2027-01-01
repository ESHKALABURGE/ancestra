import { when } from "../screens/when";

// When a photo was taken. A camera writes that into the file, next to other things such as the place. Only the date, the
// time and its time zone are read here, on the phone itself. Nothing else is looked at, kept or sent.

/** Where the three things stand that are read, by the numbers of the EXIF standard. The place would be 0x8825. */
const DETAILS = 0x8769;
const TAKEN = 0x9003;
const TIME_ZONE = 0x9011;
/** In a JPEG the camera writes all this at the start, well within the first 256 KB. */
const START = 256 * 1024;

const latin = new TextDecoder("latin1");
const wordsAt = (bytes: Uint8Array, at: number, length: number) => latin.decode(bytes.subarray(at, at + length));

interface Part {
  kind: number;
  from: number;
  to: number;
}
/** The parts of a JPEG that come before the picture itself. Empty when it is not one. */
function partsOf(jpeg: Uint8Array): Part[] {
  const parts: Part[] = [];
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return parts;
  for (let at = 2; at + 4 <= jpeg.length && jpeg[at] === 0xff; ) {
    const kind = jpeg[at + 1]!;
    if (kind === 0xda) break;
    const to = at + 2 + jpeg[at + 2]! * 256 + jpeg[at + 3]!;
    if (to < at + 4) break;
    parts.push({ kind, from: at, to });
    at = to;
  }
  return parts;
}
const APP1 = 0xe1;

/** The notes of the camera in a file, or nothing. */
function notesIn(file: Uint8Array): Uint8Array | undefined {
  if (file[0] === 0xff) {
    const part = partsOf(file).find(({ kind, from }) => kind === APP1 && wordsAt(file, from + 4, 6) === "Exif\0\0");
    return part && file.subarray(part.from + 10, part.to);
  }
  // A HEIC, the other kind an iPhone makes, holds the same notes somewhere in the file, after the same word.
  if (wordsAt(file, 4, 4) !== "ftyp") return undefined;
  for (let at = file.indexOf(0x45); at >= 0; at = file.indexOf(0x45, at + 1)) {
    if (/^Exif\0\0(II\*\0|MM\0\*)/.test(wordsAt(file, at, 10))) return file.subarray(at + 6);
  }
  return undefined;
}

/** The moment in the camera's words, such as "2026:12:28 06:42:10" and "+08:00". Without a zone it is the phone's own. */
export function momentOf(taken: string, zone?: string): number | undefined {
  const found = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(taken);
  if (!found) return undefined;
  const [year, month, day, hour, minute, second] = found.slice(1).map(Number) as [number, number, number, number, number, number];
  const utc = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  // A camera without a clock writes zeros, and there is no 31 February.
  if (utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) return undefined;
  const away = /^([+-])(\d\d):(\d\d)/.exec(zone ?? "");
  if (!away) return new Date(year, month - 1, day, hour, minute, second).getTime();
  return utc.getTime() - (away[1] === "-" ? -1 : 1) * (Number(away[2]) * 60 + Number(away[3])) * 60_000;
}

/** When the photo in this file was taken, or nothing if the file does not say it clearly. */
export function takenIn(file: Uint8Array): number | undefined {
  const notes = notesIn(file);
  if (!notes) return undefined;
  const view = new DataView(notes.buffer, notes.byteOffset, notes.byteLength);
  const little = notes[0] === 0x49;
  /** Where the value of one entry of a list stands, and how long it is. */
  const find = (list: number, wanted: number) => {
    const count = view.getUint16(list, little);
    for (let i = 0; i < count; i += 1) {
      const entry = list + 2 + i * 12;
      if (view.getUint16(entry, little) === wanted) return { length: view.getUint32(entry + 4, little), value: view.getUint32(entry + 8, little) };
    }
    return undefined;
  };
  const details = find(view.getUint32(4, little), DETAILS);
  if (!details) return undefined;
  const words = (wanted: number) => {
    const found = find(details.value, wanted);
    return found && wordsAt(notes, found.value, Math.min(found.length, 20));
  };
  const taken = words(TAKEN);
  return taken === undefined ? undefined : momentOf(taken, words(TIME_ZONE));
}

/** The same for a file the player chose. It never fails: a photo that cannot be read has no time. */
export async function takenAt(file: Blob): Promise<number | undefined> {
  try {
    const start = new Uint8Array(await file.slice(0, START).arrayBuffer());
    return takenIn(start[0] === 0xff || file.size <= START ? start : new Uint8Array(await file.arrayBuffer()));
  } catch {
    return undefined;
  }
}

/** A JPEG without any notes. Some browsers write a few of their own into a picture they have just made. */
export function withoutNotes(jpeg: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const notes = partsOf(jpeg).filter(({ kind }) => kind === APP1);
  if (notes.length === 0) return jpeg;
  const kept = new Uint8Array(jpeg.length - notes.reduce((sum, { from, to }) => sum + to - from, 0));
  let read = 0;
  let written = 0;
  for (const { from, to } of [...notes, { from: jpeg.length, to: jpeg.length }]) {
    kept.set(jpeg.subarray(read, from), written);
    written += from - read;
    read = to;
  }
  return kept;
}

const clock = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });
/** "Taken 6:42 am", with the date when that was not the day the photo was added. */
export const takenWords = (taken: number, addedAt: number) =>
  `Taken ${new Date(taken).toDateString() === new Date(addedAt).toDateString() ? clock.format(taken) : when.format(taken)}`;
