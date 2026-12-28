/** One tick, as far as the disputed percentage cares (docs/design/honesty.md section 2). */
export interface TickToCount {
  /** The player's own day it was ticked on, as YYYY-MM-DD. */
  day: string;
  removed: boolean;
  /** Whether at least one objection to it is open. On a removed tick: was open when it was removed. */
  openObjection: boolean;
}

export interface DisputedCount {
  /** A whole number from 0 to 100. Null when there is nothing to count: that is not the same as 0. */
  percent: number | null;
  disputed: number;
  counted: number;
}

const DAY = 24 * 60 * 60 * 1000;

/** Whether a day is one of the last `windowDays` days of a player, today included. */
export const inWindow = (day: string, today: string, windowDays: number) =>
  (Date.parse(today) - Date.parse(day)) / DAY < windowDays;

/** Disputed tasks divided by all tasks counted, for the ticks of one player. */
export function disputedCount(ticks: readonly TickToCount[], today: string, windowDays: number): DisputedCount {
  const counted = ticks.filter(
    (tick) => inWindow(tick.day, today, windowDays) && (!tick.removed || tick.openObjection),
  );
  const disputed = counted.filter((tick) => tick.openObjection).length;
  return {
    percent: counted.length === 0 ? null : Math.round((100 * disputed) / counted.length),
    disputed,
    counted: counted.length,
  };
}
