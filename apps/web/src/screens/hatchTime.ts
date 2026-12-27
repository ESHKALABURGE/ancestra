// The wording for how long an egg has left. This is display only: the browser's clock is compared with the
// hatch time the server sent. Whether an egg may be collected is decided by the server.

const SECOND = 1000;
const MINUTES_IN_HOUR = 60;
const MINUTES_IN_DAY = 24 * MINUTES_IN_HOUR;
export const HOUR_MS = MINUTES_IN_HOUR * 60 * SECOND;

const counted = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;

/**
 * A length of time in plain words: "1 day 5 hours 20 minutes". Parts that are zero are left out.
 * It is rounded up to the whole minute, so the wording never promises an egg sooner than it comes.
 */
export function durationWords(milliseconds: number): string {
  const minutes = Math.max(0, Math.ceil(Math.round(milliseconds / SECOND) / 60));
  const parts = [
    { count: Math.floor(minutes / MINUTES_IN_DAY), unit: "day" },
    { count: Math.floor((minutes % MINUTES_IN_DAY) / MINUTES_IN_HOUR), unit: "hour" },
    { count: minutes % MINUTES_IN_HOUR, unit: "minute" },
  ].filter((part) => part.count > 0);
  if (parts.length === 0) return "0 minutes";
  return parts.map((part) => counted(part.count, part.unit)).join(" ");
}

/** True once the egg's time has passed by this clock. */
export const hasHatched = (hatchesAt: number, now: number) => now >= hatchesAt;

export const HATCHED = "Hatched and ready to collect";

/** What a nest says about an egg that is paused because its player has lost a total level it needs. */
export const pausedWords = (left: number) => `Paused until you have the level for it again, with ${durationWords(left)} left`;

/** What a nest says about its egg: "Hatches in 5 hours 20 minutes", or that it has hatched. */
export const hatchWords = (hatchesAt: number, now: number) =>
  hasHatched(hatchesAt, now) ? HATCHED : `Hatches in ${durationWords(hatchesAt - now)}`;
