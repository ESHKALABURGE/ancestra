/** A tap on one glass of the row: which one, counted from 1, and whether it is now full or empty. */
export interface Tap {
  place: number;
  full: boolean;
}

/**
 * How many are full after a tap, in a row that fills one by one from the left. The same tap twice, as from a phone and a
 * laptop at once, changes nothing the second time. Null when the tap does not fit: only the next one can be filled, and
 * only the last full one can be emptied.
 */
export function fullAfter(before: number, { place, full }: Tap, times: number): number | null {
  if (!Number.isInteger(place) || place < 1 || place > times) return null;
  if (full) return before >= place ? before : before === place - 1 ? place : null;
  return before < place ? before : before === place ? place - 1 : null;
}
