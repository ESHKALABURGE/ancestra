import { useEffect, useState } from "react";
import { serverNow } from "./serverTime";

// Morning, day, evening and night. It is only light: no rule of the game asks for it, and nothing about an encounter
// changes with it. The hour is the server's time on the clock of the player's own time zone, the one they chose when
// they joined, so turning the clock of a device changes nothing here either.
// The page is told once, as `data-light` on <html>, and the styles do the rest (dayLightStyles.ts, softLook.ts).

export const LIGHTS = ["morning", "day", "evening", "night"] as const;
export type Light = (typeof LIGHTS)[number];

/** The hour from which each light shines. Before the first one it is still night. */
const FROM: readonly (readonly [number, Light])[] = [
  [20, "night"],
  [17, "evening"],
  [9, "day"],
  [5, "morning"],
];

export function lightAt(now: number, timeZone: string): Light {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", hour: "2-digit" }).format(now));
  return FROM.find(([from]) => hour >= from)?.[1] ?? "night";
}

/** How often is looked whether the light changes. */
const LOOK = 30_000;

/** Keeps the light of the page right while the game is open. Without a time zone it stays day. */
export function useDayLight(timeZone: string | undefined) {
  const [light, setLight] = useState<Light>("day");
  useEffect(() => {
    if (!timeZone) return setLight("day");
    const look = () => setLight(lightAt(serverNow(), timeZone));
    look();
    const timer = setInterval(look, LOOK);
    return () => clearInterval(timer);
  }, [timeZone]);
  useEffect(() => {
    // Some tests have a page without <html>. Nothing is lit there.
    const page = document.documentElement as HTMLElement | undefined;
    if (!page) return;
    page.dataset.light = light;
    return () => void delete page.dataset.light;
  }, [light]);
}
