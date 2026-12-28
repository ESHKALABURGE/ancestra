// What the player was doing last, for the text of "Something's wrong" (problemText.ts). Only names of ours are kept:
// pages, tabs and server functions. Never what somebody typed, whom it was about or what the server answered.
// It stays in this tab, so it is still there after the game was loaded again, and is sent nowhere.

import type { ErrorReport } from "./errorReport";

const KEY = "ancestra.steps";
const MOST = 8;

interface Step {
  what: string;
  /** How often it was done in a row. */
  times: number;
}
export interface Trail {
  steps: Step[];
  /** The fight or match on the screen, or the last one that was. */
  fight?: { kind: "Fight" | "Match"; id: string; over: boolean };
  problem?: Pick<ErrorReport, "at" | "reason"> & { more: string[] };
}

let trail: Trail | null = null;

export function currentTrail(): Trail {
  if (trail) return trail;
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Trail | null;
    if (kept && Array.isArray(kept.steps)) return (trail = kept);
  } catch {
    // Not there, or not to be read: it starts empty.
  }
  return (trail = { steps: [] });
}
function keep(change: Partial<Trail>) {
  trail = { ...currentTrail(), ...change };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(trail));
  } catch {
    // This browser keeps nothing. Then it is remembered until the page is closed.
  }
}
/** For the tests: as if the tab had just been opened. */
export const forgetTrail = () => void (trail = { steps: [] });

export function noteStep(what: string) {
  const { steps } = currentTrail();
  const last = steps.at(-1);
  keep({ steps: last?.what === what ? [...steps.slice(0, -1), { what, times: last.times + 1 }] : [...steps, { what, times: 1 }].slice(-MOST) });
}

/** What the page does by itself, without the player. */
const BY_ITSELF = ["presence:signal", "errors:save", "auth:refreshSession", "auth:isAuthenticated"];

/** "bossTile:fight" as "boss tile fight". */
const asWords = (serverFunction: string) => serverFunction.replace(/[:/]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

/** Notes that the player asked the server for something, and later if it was refused. */
export function noteCall<T>(serverFunction: string, answer: Promise<T>): Promise<T> {
  if (BY_ITSELF.includes(serverFunction)) return answer;
  noteStep(asWords(serverFunction));
  // What went wrong goes on to whoever asked, so that it is told or caught as before.
  return answer.catch((error: unknown) => {
    noteStep(`${asWords(serverFunction)} did not work`);
    throw error;
  });
}

/** The fight or match that is on the screen. Call what it answers when it is not any more. */
export function noteFight(kind: "Fight" | "Match", id: string): () => void {
  keep({ fight: { kind, id, over: false } });
  return () => {
    if (currentTrail().fight?.id === id) keep({ fight: { kind, id, over: true } });
  };
}

/** The last thing that broke. `testing` keeps what it said as well, which can name something the live game keeps secret. */
export function noteProblem({ at, reason, toSave }: ErrorReport, testing: boolean) {
  const { kind, words, places, requestId } = toSave;
  const said = testing && words ? `${kind}: ${words}` : kind;
  keep({ problem: { at, reason, more: [said, ...places.slice(0, 2), ...(requestId ? [`request ${requestId}`] : [])] } });
}

/** Notes which tab of a page is opened. The words on a tab are always ours. */
export function noteTabs(): () => void {
  const onClick = ({ target }: MouseEvent) => {
    const tab = target instanceof Element ? target.closest(".anc-tabs > button") : null;
    if (tab?.textContent) noteStep(`tab ${tab.textContent.trim().slice(0, 30)}`);
  };
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}
