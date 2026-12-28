// The family records: who did the most of something, once for all time. What is counted comes from saved rows
// (convex/familyRecords.ts). A record says who holds it and nothing about anybody else.

const DAY = 24 * 60 * 60 * 1000;

/** The most days one after the other. Days are written YYYY-MM-DD, in any order, and may be there twice. */
export function longestRow(days: Iterable<string>): number {
  const all = new Set([...days].map((day) => Date.parse(day) / DAY));
  let longest = 0;
  for (const day of all) {
    if (all.has(day - 1)) continue;
    let end = day;
    while (all.has(end + 1)) end += 1;
    longest = Math.max(longest, end - day + 1);
  }
  return longest;
}

/** The most different days in one month of the calendar. */
export function mostInAMonth(days: Iterable<string>): number {
  const months = new Map<string, number>();
  for (const day of new Set(days)) months.set(day.slice(0, 7), (months.get(day.slice(0, 7)) ?? 0) + 1);
  return Math.max(0, ...months.values());
}

/** The kilometres a task names, such as 10 for "Ran 10 km" and for "Ran a race of 10 km or more". Null when it names none. */
export function kmNamed(label: string): number | null {
  const found = /(\d+(?:\.\d+)?) km\b/.exec(label);
  return found && Number(found[1]);
}

/**
 * Who holds a record: whoever has the most, and all of them when it is a tie. Nobody when nobody has `least` yet, so
 * that a record is never held for something everybody starts with. `lowest` turns it round, for who was first.
 */
export function holdersOf<Id>(values: ReadonlyMap<Id, number>, { least = 1, lowest = false } = {}): { value: number; holders: Id[] } | null {
  const counted = [...values].filter(([, value]) => value >= least);
  if (counted.length === 0) return null;
  const value = (lowest ? Math.min : Math.max)(...counted.map(([, each]) => each));
  return { value, holders: counted.filter(([, each]) => each === value).map(([id]) => id) };
}
