// Turns anything that went wrong into words a person can use (#509). Nothing here touches the screen.
// Everyone with the test link can read the result, so it never holds a password, a key, sign-in details or a
// player's details: messages are cleaned first, and what an answer or a request held is left out altogether.

import { ConvexError } from "convex/values";

/** The part of the game that failed. */
export type FailedPart = "server" | "connection" | "page";

export interface ErrorReport {
  /** One short sentence in plain words. */
  reason: string;
  part: FailedPart;
  /** The server function that failed, such as "players:me". */
  serverFunction?: string;
  /** Where the player was, such as "world". */
  page: string;
  /** When, in UTC. */
  at: string;
  /** Everything above and the technical part, for "Copy details". */
  details: string;
  /** The same in separate pieces, for the server to save (#511). */
  toSave: ErrorToSave;
}

export interface ErrorToSave {
  part: FailedPart;
  page: string;
  serverFunction?: string;
  kind: string;
  places: string[];
  requestId?: string;
  siteVersion?: string;
  /** What the error said, when that is safe to repeat. The server keeps it during the trial only. */
  words?: string;
}

/** Said on the page itself: a lost connection comes back, so it does not take the game away. */
export const NO_CONNECTION = "Could not reach the game. Check your internet and try again.";

/**
 * What to tell the player on the page itself: the server's own words when it means them for the player, or that the
 * connection was lost. Null for an error nobody expected, which belongs on the error page.
 */
export function wordsForPlayer(error: unknown): string | null {
  if (error instanceof ConvexError) return String(error.data);
  return isConnectionProblem(error) ? NO_CONNECTION : null;
}

const LONGEST_MESSAGE = 300;
const MOST_PLACES_IN_CODE = 6;
/**
 * Errors the programming language itself makes, on the server too. What they say is about the code. Anything else
 * is words somebody wrote, and those can hold a player's name that no rule can pick out: only their kind is told.
 */
const LANGUAGE_ERRORS = ["TypeError", "ReferenceError", "RangeError"];

const MISMATCH = "The website and its server do not match. The server probably needs an update.";

const LEFT_OUT = "(its words are left out, because they can hold a name)";

/** What an error said, or nothing when that is not safe to repeat. */
const wordsOf = (kind: string, message: string) => (LANGUAGE_ERRORS.includes(kind) ? cleanMessage(message) || undefined : undefined);

/** Takes out everything that could be private. When in doubt it takes out too much. */
export function cleanMessage(message: string): string {
  let text = message
    // A web address can carry a sign-in token.
    .replace(/\b(?:https?|wss?):\/\/\S+/gi, "[address]")
    .replace(/\S+@\S+\.\S+/g, "[email]")
    // A Convex key, and "password: x" or "token=x" in any form.
    .replace(/\b(?:prod|dev|preview|project):\S+/gi, "[key]")
    .replace(/\b(password|passcode|secret|token|key|code|authorization|bearer|username|name)\b(\s*[:=]\s*|\s+is\s+)\S+/gi, "$1$2[left out]")
    // Whole objects and lists: they hold what was sent or saved.
    .replace(/[{[][^\n]*[}\]]/g, "[left out]")
    // Ids, tokens and keys are long runs of letters and digits.
    .replace(/\b(?=\w*\d)[\w-]{16,}\b/g, "[id]")
    .replace(/\b[a-z]{25,}\b|[\w-]{40,}/g, "[id]");
  // One quoted word is a name in the code, such as (reading 'energy'). More than that is not.
  text = text.replace(/(["'`])(?![\w.$]{1,40}\1)[^"'`\n]*\1/g, "[left out]").replace(/\s+/g, " ").trim();
  return text.length > LONGEST_MESSAGE ? `${text.slice(0, LONGEST_MESSAGE)}...` : text;
}

/** Only the places in the code: the names of functions and files. Never a full address. */
function placesInCode(stack: string | undefined): string[] {
  return (stack ?? "")
    .split("\n")
    .map((line) => /(?:at\s+)?([\w$.<>]*)\s*\(?@?(?:\w+:\/\/[^/\s)]+)?\/?([\w@./-]+\.(?:tsx?|m?jsx?))(?:\?[^:)\s]*)?:(\d+):(\d+)\)?\s*$/.exec(line))
    .filter((found) => found !== null)
    .slice(0, MOST_PLACES_IN_CODE)
    .map(([, name, file, line, column]) => `${name || "(no name)"} ${file.split("/").slice(-2).join("/")}:${line}:${column}`);
}

function read(error: unknown): { name: string; message: string; stack?: string } {
  if (error instanceof Error) return { name: error.name, message: error.message, stack: error.stack };
  // Something thrown that is not an error could be anything at all, so only its kind is told.
  return { name: "Error", message: `Something was thrown that is not an error (${typeof error}).` };
}

/** True when a message only says that the game could not be reached. */
export function isConnectionProblem(error: unknown): boolean {
  const { message } = read(error);
  return /failed to fetch|load failed|networkerror|network request failed|connection lost while/i.test(message);
}

/** What went wrong, for the error page. `version` is which version of the website this is. */
export function describeError(error: unknown, where: { page: string; now: Date; version?: string }): ErrorReport {
  const { name, message, stack } = read(error);
  const fromServer = /^\[CONVEX [A-Z]+\(([\w./:-]+)\)\](?:\s*\[Request ID: (\w+)\])?\s*/.exec(message);
  const serverFunction = fromServer?.[1];

  let part: FailedPart = "page";
  let reason: string;
  let kind = /^\w{1,40}$/.test(name) ? name : "Error";
  let words: string | undefined;
  /** For the details: null when there is nothing to say about it. */
  let said: string | null = null;
  if (fromServer) {
    part = "server";
    const answer = message.slice(fromServer[0].length).replace(/^Server Error\s*/, "");
    // The first line says what happened. The lines after it are places in the code, or what was sent.
    const thrown = /^Uncaught (\w+): (.*)/.exec(answer);
    if (/could not find (?:public )?function/i.test(answer)) {
      reason = MISMATCH;
      kind = "MissingFunction";
      said = `The server has no function called ${serverFunction}.`;
    } else if (/ArgumentValidationError|ReturnsValidationError/.test(answer)) {
      // These repeat everything that was sent or found, so nothing of the message is kept.
      reason = MISMATCH;
      kind = "WrongShape";
      said = `The server refused the shape of what ${serverFunction} was sent or gave back.`;
    } else {
      reason = `The server failed while running ${serverFunction}.`;
      // The live server never says what was thrown.
      if (thrown) {
        kind = thrown[1].slice(0, 40);
        words = wordsOf(kind, thrown[2]);
        said = `${kind}: ${words ?? LEFT_OUT}`;
      }
    }
  } else if (isConnectionProblem(error)) {
    part = "connection";
    reason = "The game could not reach its server. The internet may be down.";
  } else {
    words = wordsOf(kind, message);
    said = `${kind}: ${words ?? LEFT_OUT}`;
    reason = /(?:of|is) (?:undefined|null)|(?:undefined|null) is not/.test(message)
      ? "The page was missing something it needed. If the website was just updated, its server may be behind."
      : "The page itself broke.";
  }

  const at = `${where.now.toISOString().slice(0, 19).replace("T", " ")} UTC`;
  const places = placesInCode(stack);
  const details = [
    "Ancestra error",
    `Page: ${where.page}`,
    `Time: ${at}`,
    `What happened: ${reason}`,
    `What failed: ${serverFunction ? `the server function ${serverFunction}` : part === "connection" ? "the connection to the server" : "the page"}`,
    said && `Message: ${said}`,
    fromServer?.[2] && `Request: ${fromServer[2]}`,
    where.version && `Website version: ${where.version}`,
    places.length > 0 && `Where in the code:\n${places.map((place) => `- ${place}`).join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n");
  const requestId = fromServer?.[2];
  const toSave: ErrorToSave = {
    part,
    page: where.page,
    kind,
    places,
    ...(serverFunction ? { serverFunction } : {}),
    ...(requestId ? { requestId } : {}),
    ...(where.version ? { siteVersion: where.version } : {}),
    ...(words ? { words } : {}),
  };
  return { reason, part, ...(serverFunction ? { serverFunction } : {}), page: where.page, at, details, toSave };
}
