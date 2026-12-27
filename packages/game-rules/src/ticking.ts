/**
 * The day a tick counts for, or null if that day is not allowed. Days are written YYYY-MM-DD, so they sort as text.
 * With `sameDayOnly` off, an earlier day may be named. A later day never can.
 */
export function dayToTick(today: string, asked: string | undefined, sameDayOnly: boolean): string | null {
  const day = asked ?? today;
  if (day === today) return day;
  if (sameDayOnly || day > today || !/^\d{4}-\d\d-\d\d$/.test(day)) return null;
  return day;
}
