import type { LogRhythm } from "../../contracts/src/index.ts";

export interface RolloverSettings {
  /** The first day of a week: 0 is Sunday, 1 is Monday. */
  weekStartsOn: number;
  /** The day of the month a new month starts on, 1 to 28. */
  monthStartsOn: number;
}

/** Which day, week or month a tick fills, named by its first day. A task can be ticked once in each. A quest has only one. */
export function periodOf(day: string, rhythm: LogRhythm, { weekStartsOn, monthStartsOn }: RolloverSettings): string {
  if (rhythm === "once") return "once";
  if (rhythm === "daily") return day;
  const date = new Date(`${day}T00:00:00Z`);
  if (rhythm === "weekly") {
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() - weekStartsOn + 7) % 7));
  } else {
    const before = date.getUTCDate() < monthStartsOn;
    date.setUTCDate(monthStartsOn);
    if (before) date.setUTCMonth(date.getUTCMonth() - 1);
  }
  return date.toISOString().slice(0, 10);
}
