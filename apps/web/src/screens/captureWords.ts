import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";

// Everything the capture step says, in a player's words. Nothing here works anything out: each function only
// puts what the server sent into a sentence. The design is docs/design/capture.md, and the section numbers
// below point there. The chance and the number rolled are never sent, so no sentence here has either (4).

/** What the server says a won fight offers to capture. */
export type CaptureView = NonNullable<FunctionReturnType<typeof api.capture.view>>;
export type CaptureCreature = CaptureView["creatures"][number];
/** One number of boosts the player may choose for a creature. */
export type CaptureChoice = NonNullable<CaptureCreature["choices"]>[number];
/** What happened when a creature was tried. */
export type CaptureResult = NonNullable<CaptureCreature["attempt"]>;
type Hint = CaptureChoice["hint"];

/** The step's opening line while something can still be tried (1). */
export const captureLead = (beaten: number): string => `You can try to capture the wild ${beaten === 1 ? "creature" : "creatures"} you beat.`;
/** The step's opening line once every creature has been tried or left behind. */
export const NOTHING_LEFT = "There is nothing left to capture from this fight.";
/** Try, or leave it (1). The player cannot walk on until they have decided on each one. */
export const TRY_OR_LEAVE = "Each one gets one try. Try the ones you want and leave the rest. You can walk on once you have.";
/** The button that leaves every creature not tried yet, what it asks first, and what going ahead says. */
export const LEAVE_REST = "Leave the rest and go back to the map";
export const leaveRestSureWords = (names: readonly string[]) =>
  `Are you sure? You cannot try ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`} later.`;
export const LEAVE_REST_YES = "Yes, leave them";
/** What must be said before the player pays (3 and 7). */
export const GAMBLE_RULES =
  "Trying with no boost is free. A boost costs energy and can raise the chance, but no number of boosts makes a capture certain. The energy is spent whether or not the capture works.";
/** Said while the server is making a roll. */
export const ROLLING = "Making the roll…";
/** The mark next to a creature that was caught, one that got away, and one that was left behind. */
export const CAUGHT = "Caught";
export const GOT_AWAY = "Got away";
export const LEFT_BEHIND = "Left behind";

/**
 * The four words for the chance, lowest first (4). They are written out here only to tell the player their
 * order. If the capture rules gain a word, this stops type checking until the word is given its place.
 */
const HINTS_LOW_TO_HIGH: Record<Hint, Hint> = { Slim: "Slim", Fair: "Fair", Good: "Good", Strong: "Strong" };
/** What the word on each choice means (4). */
export const HINT_RULE = `The word on each choice is the chance with that many boosts. From lowest to highest: ${Object.values(HINTS_LOW_TO_HIGH).join(", ")}.`;

/** "1 boost", "2 boosts". */
const boostsWord = (boosts: number) => `${boosts} ${boosts === 1 ? "boost" : "boosts"}`;
/** "free", or "5 energy". */
const costWord = (energy: number) => (energy === 0 ? "free" : `${energy} energy`);

/** What each boost costs, as the server sent it: first, second, third. Nothing when it sent no prices. */
export function boostPricesWords(prices: readonly number[]): string | null {
  if (prices.length === 0) return null;
  if (prices.length === 1) return `A boost costs ${prices[0]} energy.`;
  return `Boosts cost ${prices.join(", then ")} energy. Each choice shows the total for its boosts.`;
}

/** The player's energy right now. */
export const energyWords = (energy: number) => `You have ${energy} energy.`;

/** One choice, as its button says it: "No boost: Fair, free" or "2 boosts: Good, 15 energy". */
export const choiceLabel = (choice: Pick<CaptureChoice, "boosts" | "hint" | "energy">) =>
  `${choice.boosts === 0 ? "No boost" : boostsWord(choice.boosts)}: ${choice.hint}, ${costWord(choice.energy)}`;

/** A choice's button as a screen reader says it, so two creatures' buttons are told apart. */
export const choiceSpokenName = (creatureName: string, choice: Pick<CaptureChoice, "boosts" | "hint" | "energy">) =>
  `Try to capture ${creatureName}. ${choiceLabel(choice)}`;

/** Asked before a boosted try is sent, which spends energy either way (3, #332). A plain try is free and just goes. */
export const boostSureWords = (energy: number) => `Are you sure? ${costWord(energy)} is spent whether or not the capture works.`;
/** What the button that goes ahead says. */
export const boostYesWords = (energy: number) => `Yes, spend ${costWord(energy)}`;

/** Why a choice cannot be pressed. `energy` is the player's energy, or null while it is not known. */
export const cannotPayWords = (cost: number, energy: number | null) =>
  energy === null ? "You do not have enough energy." : `You do not have enough energy: it costs ${cost} and you have ${energy}.`;

/** A creature the player chose to leave (1). */
export const leftWords = (creatureName: string) => `You left ${creatureName}.`;
export const LEFT = "Left";

/** What happened to a creature that was tried: the outcome, what went on it, and for a catch where it is now. */
export function attemptWords(creatureName: string, attempt: Pick<CaptureResult, "boosts" | "energySpent" | "caught">): string {
  const how = attempt.boosts === 0 ? "no boost" : boostsWord(attempt.boosts);
  const cost = attempt.energySpent === 0 ? "no energy" : `${attempt.energySpent} energy`;
  const tried = `You tried with ${how}, for ${cost}.`;
  return attempt.caught
    ? `You caught ${creatureName}! ${tried} It is now with your creatures.`
    : `${creatureName} got away. ${tried}`;
}

/** A creature that was not tried before the player's day ended (1). */
export const leftBehindWords = (creatureName: string) => `${creatureName} was left behind when your day ended.`;
