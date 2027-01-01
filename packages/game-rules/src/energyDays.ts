// Energy lasts until the end of the day after the one it was earned on (docs/design/economy.md section 1). What is left
// of yesterday's is always spent first, so nobody loses energy they could still have used.

/**
 * One player's energy on one of their days. `start` is what came over from the day before: what is left of its energy,
 * or below zero what is still owed (D-68). Energy won in a match is added to it, so a wager never makes old energy new.
 */
export interface EnergyDay {
  start: number;
  earned: number;
  spent: number;
}

/** What the player has on that day after all of it. Below zero is owed. */
export const energyOn = ({ start, earned, spent }: EnergyDay): number => start + earned - spent;

/** The part of it that ends with the day. */
export const endsWith = ({ start, spent }: EnergyDay): number => Math.max(0, start - spent);

/** What the next day starts with: what is left of this day's own energy, or what is owed. */
export const startAfter = (day: EnergyDay): number => energyOn(day) - endsWith(day);

/** The days after the change, when `amount` that was earned on the first of them is taken back. They follow on each other. */
export function daysWithout(amount: number, [first, ...later]: readonly EnergyDay[]): EnergyDay[] {
  const days = [{ ...first!, earned: first!.earned - amount }];
  let before = startAfter(first!);
  for (const day of later) {
    // What was won in a match that day stays: only what came over from the day before changes.
    days.push({ ...day, start: day.start - before + startAfter(days.at(-1)!) });
    before = startAfter(day);
  }
  return days;
}
