/** The player's own day, as YYYY-MM-DD. It starts at their reset time in their time zone (D-78). */
export function gameDay(now: number, timeZone: string, resetTime: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(now));
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const [resetHour, resetMinute] = resetTime.split(":").map(Number);
  const beforeReset = get("hour") * 60 + get("minute") < resetHour * 60 + resetMinute;
  const date = new Date(Date.UTC(get("year"), get("month") - 1, get("day") - (beforeReset ? 1 : 0)));
  return date.toISOString().slice(0, 10);
}
