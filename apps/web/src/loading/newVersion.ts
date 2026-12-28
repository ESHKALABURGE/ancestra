// A new version of the website may go live while somebody has the game open. The old page goes on working, but a piece
// of code it had not loaded yet is gone. So the open page looks now and then whether it is still the newest one, and
// when it is not, it opens the new one at a calm moment: never in a fight or a match, and never with something half
// typed on the screen. The player comes back to the page they were on.

const LOOK_EVERY = 10 * 60_000;
/** Coming back to the game looks again too, but not more often than this. */
const LOOK_AGAIN = 60_000;
/** After an update the page is left alone for this long, so two servers that disagree can never make it load for ever. */
const LEAVE_ALONE = 5 * 60_000;
const OPEN_ON = "ancestra.after-update";
const UPDATED_AT = "ancestra.updated-at";

/** The name of the first piece of code of a page: each version of the site has another. Null on a laptop. */
export const firstPieceIn = (html: string): string | null => /\/code\/[\w-]+-[\w-]{8}\.js/.exec(html)?.[0] ?? null;

/** Whether this is the page of another version. A page that cannot be read says nothing. */
export function isOtherVersion(own: string | null, html: string): boolean {
  const theirs = firstPieceIn(html);
  return own !== null && theirs !== null && theirs !== own;
}

let isOut = false;
let lookedAt = 0;
let isConnected = true;
let isCalm = () => true;
let openPage: () => string | null = () => null;

const ownFirstPiece = () => firstPieceIn(document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src ?? "");

/** Asks the site which version is live. Never fails: without an answer nothing changes. */
export async function lookForNewVersion(): Promise<boolean> {
  const own = ownFirstPiece();
  if (own === null) return false;
  lookedAt = Date.now();
  try {
    const answer = await fetch("/", { cache: "no-store" });
    isOut = answer.ok && isOtherVersion(own, await answer.text());
  } catch {
    // No connection. There is nothing to open either.
    isOut = false;
  }
  return isOut;
}

/** A window that lies open, or a field with words in it, would be lost. A field for a number is never empty: the wager says 0. */
const somethingHalfDone = () =>
  document.querySelector('[role="dialog"]') !== null ||
  [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")].some((field) => field.value !== "" && !["checkbox", "radio", "range", "number", "hidden"].includes(field.type));

const kept = {
  get(key: string) {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      sessionStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  },
};

/** Opens the new version on this page of the game. False when it did not, because it just did or nothing can be kept. */
function openNewVersion(page: string | null): boolean {
  if (Date.now() - Number(kept.get(UPDATED_AT) ?? 0) < LEAVE_ALONE) return false;
  if (!kept.set(UPDATED_AT, String(Date.now()))) return false;
  if (page) kept.set(OPEN_ON, page);
  window.location.reload();
  return true;
}

/** The page the player was on before an update. It is told once, so loading again starts on the first page. */
export function pageBeforeUpdate(): string | null {
  const page = kept.get(OPEN_ON);
  if (page) kept.set(OPEN_ON, "");
  return page || null;
}

/** Said when the player goes to another page. True when the new version opens there instead. */
export const updateOnTheWay = (page: string): boolean => isOut && isConnected && isCalm() && !somethingHalfDone() && openNewVersion(page);

/** Said when a piece of code is not there. If a new version is out, waiting will not help: only the new page has it. */
export async function pieceMissing(): Promise<void> {
  if ((await lookForNewVersion()) && isCalm()) openNewVersion(openPage());
}

/** Tells this file what is going on in the game. */
export function newVersionMayOpen(when: { calm: () => boolean; page: () => string | null }) {
  isCalm = when.calm;
  openPage = when.page;
}

/** Without a connection there is no other version to open. */
export function connectionIs(there: boolean) {
  isConnected = there;
}

/** Starts looking. Returns how to stop. */
export function watchForNewVersion(): () => void {
  const look = () => {
    if (document.visibilityState === "visible" && !isOut) void lookForNewVersion();
  };
  const onSight = () => {
    if (document.visibilityState === "visible") {
      if (Date.now() - lookedAt > LOOK_AGAIN) look();
    } else if (isOut && isCalm() && !somethingHalfDone()) {
      // Nobody is looking: the best moment there is. Asked once more, so it never opens a page that is not there.
      void lookForNewVersion().then((still) => {
        if (still && document.visibilityState === "hidden" && isCalm() && !somethingHalfDone()) openNewVersion(openPage());
      });
    }
  };
  const timer = setInterval(look, LOOK_EVERY);
  document.addEventListener("visibilitychange", onSight);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onSight);
  };
}
