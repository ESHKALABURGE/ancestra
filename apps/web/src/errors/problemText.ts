// The text of "Something's wrong": short, for the family chat, and the same everywhere. It holds no password, no sign-in
// name and nothing a player wrote. The player's name in the game is there, because everybody sees that one anyway.

import type { Trail } from "./steps";

/** The first of these that a browser's own name for itself fits. The order matters: most of them also say they are Safari. */
const BROWSERS: readonly (readonly [RegExp, string])[] = [
  [/Edg(?:e|A|iOS)?\/(\d+)/, "Edge"],
  [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
  [/Version\/([\d.]+).*Safari/, "Safari"],
  [/AppleWebKit.*Mobile()/, "Safari"],
];
const DEVICES: readonly (readonly [RegExp, string])[] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X/, "Mac"],
  [/Linux/, "Linux"],
];

/** The browser and the kind of device, in a few words. A browser we do not know is only "a browser". */
export function browserName(agent: string): string {
  const known = BROWSERS.find(([sign]) => sign.test(agent));
  const browser = known ? `${known[1]} ${known[0].exec(agent)![1]}`.trim() : "a browser";
  const device = DEVICES.find(([sign]) => sign.test(agent))?.[1];
  return device ? `${browser} on ${device}` : browser;
}

export interface Around {
  page: string;
  now: Date;
  playerName?: string;
  /** Such as "1.1 (0123456)". */
  version?: string;
  look: string;
  screen: { width: number; height: number };
  agent: string;
  /** Opened from the home screen, without the browser around it. */
  asApp?: boolean;
}

/** An id is long, and breaks the line it is on. Its first signs are enough to find the fight. */
const short = (id: string) => id.slice(0, 8);
const minutes = (at: string) => at.slice(0, 16).replace("T", " ");

export function problemText({ steps, fight, problem }: Trail, around: Around): string {
  const { page, now, playerName, version, look, screen, agent, asApp } = around;
  return [
    "Something's wrong in Ancestra",
    `Page: ${page}`,
    fight && `${fight.over ? `Last ${fight.kind.toLowerCase()}` : fight.kind}: ${short(fight.id)}`,
    steps.length > 0 && `Did last: ${steps.map(({ what, times }) => (times > 1 ? `${what} x${times}` : what)).join(", ")}`,
    problem && `Last error, ${minutes(problem.at)} UTC: ${[problem.reason, ...problem.more].join(" / ")}`,
    `Time: ${minutes(now.toISOString())} UTC`,
    playerName && `Player: ${playerName}`,
    version && `Version: ${version}`,
    `Screen: ${look}, ${screen.width}x${screen.height}, ${browserName(agent)}${asApp ? ", from the home screen" : ""}`,
    "",
    "What went wrong: ",
  ]
    .filter((line) => typeof line === "string")
    .join("\n");
}
