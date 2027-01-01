/** The clock of each time zone. Making one takes far longer than reading it, and `nextReset` reads it many times. */
const clocks = new Map<string, Intl.DateTimeFormat>();
function clockOf(timeZone: string): Intl.DateTimeFormat {
  let clock = clocks.get(timeZone);
  if (!clock) {
    clock = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    clocks.set(timeZone, clock);
  }
  return clock;
}

/** The player's own day, as YYYY-MM-DD. It starts at their reset time in their time zone (D-78). */
export function gameDay(now: number, timeZone: string, resetTime: string): string {
  const parts = clockOf(timeZone).formatToParts(new Date(now));
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const [resetHour, resetMinute] = resetTime.split(":").map(Number);
  const beforeReset = get("hour") * 60 + get("minute") < resetHour * 60 + resetMinute;
  const date = new Date(Date.UTC(get("year"), get("month") - 1, get("day") - (beforeReset ? 1 : 0)));
  return date.toISOString().slice(0, 10);
}

/** The day after this one, both as YYYY-MM-DD. */
export const dayAfter = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) + 24 * 60 * 60_000).toISOString().slice(0, 10);

const MINUTE = 60_000;
/** Clocks are never moved by more than this in one night, and always by a multiple of the step. */
const CLOCK_CHANGE = 120 * MINUTE;
const STEP = 15 * MINUTE;

/**
 * The moment the player's day after `day` begins: their next reset, for `day` the day they are on now. It is asked of
 * `gameDay` itself, so it is right on a night the clocks change, and after a reset time was corrected.
 */
export function nextReset(now: number, timeZone: string, resetTime: string, day: string): number {
  const isLater = (moment: number) => gameDay(moment, timeZone, resetTime) > day;
  const clock = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(new Date(now));
  const minutesOf = (time: string) => time.split(":").reduce((total, part) => total * 60 + Number(part), 0);
  const thisMinute = Math.floor(now / MINUTE) * MINUTE;
  // When their clock next shows the reset time, if nobody moves the clocks.
  let next = thisMinute + ((minutesOf(resetTime) - minutesOf(clock) + 24 * 60) % (24 * 60)) * MINUTE;
  for (;;) {
    for (let moment = next - CLOCK_CHANGE; moment <= next + CLOCK_CHANGE; moment += STEP) {
      if (!isLater(moment)) continue;
      // The reset time was skipped by the clocks: the day began at the minute they moved.
      while (isLater(moment - MINUTE)) moment -= MINUTE;
      return moment;
    }
    next += 24 * 60 * MINUTE;
  }
}
