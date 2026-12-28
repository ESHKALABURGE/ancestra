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
  /** A try to catch something. `caught` answers once the server has. It is told once the answer may be seen. */
  | { kind: "catch"; creature: Star; caught: Promise<boolean>; onAnswer: () => void }
  | { kind: "hatch"; creature: Star }
  /** A skill became EX. */
  | { kind: "ex"; skill: SkillShown; classId: string; creature: string }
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
type Counts = Partial<Record<MomentKind, number>>;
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
function countOne(kind: MomentKind) {
  counts = { ...seen(), [kind]: (seen()[kind] ?? 0) + 1 };
  try {
    localStorage.setItem(KEY, JSON.stringify(counts));
  } catch {
    // Then it is remembered until the page is closed.
  }
}

export interface Showing {
  key: number;
  moment: Moment;
  /** Seen often enough: the short one. */
  short: boolean;
}

let line: readonly Showing[] = [];
let lastKey = 0;
let stages = 0;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/**
 * Puts a moment in line. It is shown when those before it are over. False when there is no stage to show it on: then
 * nothing was put in line, and whoever asked goes on as if it had been.
 */
export function celebrate(moment: Moment): boolean {
  if (stages === 0 || line.length >= LONGEST_LINE) return false;
  line = [...line, { key: (lastKey += 1), moment, short: (seen()[moment.kind] ?? 0) >= FULL_TIMES }];
  countOne(moment.kind);
  tell();
  return true;
}

/** The moment with this key is over, or was tapped away. */
export function momentOver(key: number): void {
  if (line[0]?.key !== key) return;
  line = line.slice(1);
  tell();
}

const first = () => line[0];
export const useShowing = (): Showing | undefined => useSyncExternalStore(subscribe, first, () => undefined);

/** Called by the stage while it is there. */
export function stageIsUp(): () => void {
  stages += 1;
  return () => {
    stages -= 1;
    if (stages > 0) return;
    // Whoever waits for an answer still gets it.
    for (const { moment } of line) if (moment.kind === "catch") moment.onAnswer();
    line = [];
  };
}

/** For tests: nothing is in line, and nothing has been seen. */
export function forgetMoments(): void {
  line = [];
  counts = null;
  tell();
}
