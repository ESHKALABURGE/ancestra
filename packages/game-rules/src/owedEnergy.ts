/** One player's energy on one of their days. `owed` is what earlier days still had to take from it. */
export interface DayEnergy {
  owed: number;
  earned: number;
  spent: number;
}

/** What a day leaves unpaid. Energy that is left over is not kept. */
const unpaid = ({ owed, earned, spent }: DayEnergy) => Math.max(0, owed + spent - earned);

/**
 * How much more a player owes when a task that paid `amount` is removed from a day that is over (D-68).
 * Energy they never spent is already gone, so only the part that was used is owed.
 */
export function owedByRemoving(amount: number, day: DayEnergy): number {
  return unpaid({ ...day, earned: day.earned - amount }) - unpaid(day);
}
