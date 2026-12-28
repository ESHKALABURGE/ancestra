// The big and small moments of the game: which one is on the screen, which wait behind it, and how long each lasts.
// A moment only celebrates. Everything it is about is on the page behind it, and stays there when it is gone.
import { useSyncExternalStore } from "react";
import type { CreatureSpritePart } from "../../ui-kit";
import type { CardFacts } from "../skillCardOf";

/** A creature to stand in the light: as a fight or a collection already draws it. */
export interface Star {
  classId: string;
  parts: readonly CreatureSpritePart[];
  name: string;
}
/** A skill's picture with its level, as on its card. */
export type SkillShown = Pick<CardFacts, "name" | "art" | "level">;

/** What may be celebrated, and what each needs to be shown. */
export type Moment =
  /** Skills nobody had seen before. */
  | { kind: "discovery"; skills: readonly SkillShown[] }
  /** A real-life skill went up a level. */
  | { kind: "level"; skill: string; name: string; level: number }
  | { kind: "win"; team: readonly Star[] }
  /**
   * A try to catch something. `caught` answers once the server has, with null when it
   * refused. `onAnswer` is called when the answer may be seen on the page.
   */
  | { kind: "catch"; creature: Star; caught: Promise<boolean | null>; onAnswer: () => void }
  | { kind: "hatch"; creature: Star }
  /** A skill became EX. */
  | { kind: "ex"; skill: SkillShown; creature: string }
  /** A boss was beaten for the first time. */
  | { kind: "boss"; boss: Star }
  /** Something opened: a region with its painting, or what the total level gives. */
  | { kind: "opens"; id: string; name: string; painting?: string }
  | { kind: "match"; team: readonly Star[]; against: string }
  | { kind: "champion"; name: string };
export type MomentKind = Moment["kind"];

/** Small ones never stand in the way. The others take the screen for a moment, and a tap ends them. */
export const SIZES = {
  discovery: "small",
  level: "small",
  win: "medium",
  catch: "medium",
  match: "medium",
  hatch: "big",
  ex: "big",
  boss: "big",
  opens: "big",
  champion: "big",
} as const satisfies Record<MomentKind, "small" | "medium" | "big">;

/** How long each lasts, in milliseconds: the first times, and after that. For a catch it is what comes after the answer. */
export const LASTS: Readonly<Record<MomentKind, readonly [first: number, later: number]>> = {
  discovery: [1500, 1300],
  level: [1700, 1500],
  win: [2000, 900],
  catch: [1700, 850],
  match: [2800, 1500],
  hatch: [4300, 1900],
  ex: [3400, 1700],
  boss: [4200, 2000],
  opens: [4000, 2000],
  champion: [4800, 2400],
};
/** How long nobody knows whether a creature is caught. The server mostly answers sooner, and sometimes later. */
export const SUSPENSE = [1500, 700] as const;
/** So many times a moment is seen in full. */
export const FULL_TIMES = 3;
/** More than this many never wait in line: what comes on top is on its page anyway. */
const LONGEST_LINE = 5;

const KEY = "ancestra.moments";
/** What is long the first times: the moments, and how a wild fight opens (FightMoments.tsx). */
type Told = MomentKind | "opening";
type Counts = Partial<Record<Told, number>>;
/** How often this browser has shown each kind. Only how long the next one lasts depends on it. */
let counts: Counts | null = null;
function seen(): Counts {
  if (counts) return counts;
  try {
    counts = (JSON.parse(localStorage.getItem(KEY) ?? "{}") as Counts | null) ?? {};
  } catch {
    counts = {};
  }
  return counts;
}
function countOne(kind: Told) {
  counts = { ...seen(), [kind]: (seen()[kind] ?? 0) + 1 };
  try {
    localStorage.setItem(KEY, JSON.stringify(counts));
  } catch {
    // Then it is remembered until the page is closed.
  }
}

/** Whether this kind was seen in full often enough. Asking counts as seeing it once more. */
export function seenEnough(kind: Told): boolean {
  const enough = (seen()[kind] ?? 0) >= FULL_TIMES;
  countOne(kind);
  return enough;
}

export interface Showing {
  key: number;
  moment: Moment;
  /** Seen often enough: the short one. */
  short: boolean;
}

/** The one on the screen, and those that wait behind it. */
let on: Showing | undefined;
let line: readonly Showing[] = [];
let lastKey = 0;
let stages = 0;
/** How many fights are being fought. While one is, only small moments are shown, and the others wait for its end. */
let busy = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
function next() {
  if (!on) {
    on = line.find(({ moment }) => busy === 0 || SIZES[moment.kind] === "small");
    line = line.filter((one) => one !== on);
  }
  listeners.forEach((listener) => listener());
}

/**
 * Puts a moment in line. It is shown when those before it are over. False when there is no stage to show it on: then
 * nothing was put in line, and whoever asked goes on as if it had been. What opened comes after what opened it.
 */
export function celebrate(moment: Moment): boolean {
  if (stages === 0 || line.length >= LONGEST_LINE) return false;
  // A second one of its kind in the same line is short too: three skills that turn EX at once are not three long waits.
  const another = [on, ...line].some((one) => one?.moment.kind === moment.kind);
  const enough = seenEnough(moment.kind);
  const showing = { key: (lastKey += 1), moment, short: another || enough };
  const last = line.findIndex((one) => one.moment.kind === "opens");
  line = moment.kind === "opens" || last < 0 ? [...line, showing] : [...line.slice(0, last), showing, ...line.slice(last)];
  next();
  return true;
}

/** The moment with this key is over. */
export function momentOver(key: number): void {
  if (on?.key !== key) return;
  on = undefined;
  next();
}

/** Whether a tap on the moment before it leaves this one in line. */
const staysInLine = ({ kind }: Moment, tapped: MomentKind) => SIZES[kind] === "small" || kind === "catch" || (kind === "opens" && tapped !== "opens");
/**
 * The moment with this key was tapped away, and what waits behind it goes with it: one tap for everything a fight
 * brought. What opened is still told, once, because it is about more than the fight. A second tap ends that too.
 */
export function tapAway(key: number): void {
  if (on?.key !== key) return;
  const { kind } = on.moment;
  line = line.filter(({ moment }) => staysInLine(moment, kind));
  momentOver(key);
}

/** Called while a fight goes on. */
export function fightGoesOn(): () => void {
  busy += 1;
  return () => {
    busy -= 1;
    // A moment later, so that the win itself is in line before what waited for it.
    queueMicrotask(next);
  };
}

/** Whether the boss that is being fought was never beaten before. Openings.tsx sees it, the fight asks for it once. */
let firstWin = false;
export const noteFirstWin = (first: boolean) => void (firstWin = first);
export function takeFirstWin(): boolean {
  const first = firstWin;
  firstWin = false;
  return first;
}

export const nowShowing = () => on;
export const useShowing = (): Showing | undefined => useSyncExternalStore(subscribe, nowShowing, () => undefined);

/** Called by the stage while it is there. */
export function stageIsUp(): () => void {
  stages += 1;
  return () => {
    stages -= 1;
    if (stages > 0) return;
    // Whoever waits for an answer still gets it.
    for (const one of [on, ...line]) if (one?.moment.kind === "catch") one.moment.onAnswer();
    on = undefined;
    line = [];
  };
}

/** For tests: nothing is in line, and nothing has been seen. */
export function forgetMoments(): void {
  on = undefined;
  line = [];
  counts = null;
  busy = 0;
  firstWin = false;
  next();
}
