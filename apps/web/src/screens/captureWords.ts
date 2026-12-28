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
/** What a try costs before boosts, and why (7). */
export type CapturePrice = NonNullable<CaptureCreature["price"]>;
type Hint = CaptureChoice["hint"];

/** The step's opening line while something can still be tried (1). */
export const captureLead = (beaten: number): string => (beaten === 1 ? "Catch it?" : "Catch them?");
/** Over the choices for one creature: what the words on them are. */
export const YOUR_CHANCE = "Your chance";
/** Why a try costs what it costs, as the small marks next to the price: "2 new", "1 ?", "1 rare" (7). */
export const priceMarks = ({ newSkills, unknownSkills, rareSkills }: CapturePrice): string[] => {
  const marks = [newSkills > 0 && `${newSkills} new`, unknownSkills > 0 && `${unknownSkills} ?`, rareSkills > 0 && `${rareSkills} rare`].filter((mark) => mark !== false);
  return marks.length > 0 ? marks : ["nothing new"];
};
/** The same for a screen reader. */
export const priceWords = (price: CapturePrice) => `A try costs ${price.energy} energy: ${priceMarks(price).join(", ").replace("?", "unknown")}.`;
/** Said when not even a try without boosts can be paid for. Leaving is always free. */
export const TOO_LITTLE_ENERGY = "Not enough energy. Do a task, or leave it.";
/** Try, or leave it (1). */
export const TRY_OR_LEAVE = "Each one gets one try.";
/** The button that leaves every creature not tried yet, what it asks first, and what going ahead says. */
export const LEAVE_REST = "Leave";
export const leaveRestSureWords = (names: readonly string[]) =>
  `Are you sure? You cannot try ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`} later.`;
export const LEAVE_REST_YES = "Yes, leave them";
/** What must be said before the player pays (3 and 7). */
export const GAMBLE_RULES = "Every try costs energy, caught or not. New and rare skills cost more. A boost can raise the chance, but is never certain.";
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
export const HINT_RULE = `From the lowest chance to the highest: ${Object.values(HINTS_LOW_TO_HIGH).join(", ")}.`;

/** "1 boost", "2 boosts". */
const boostsWord = (boosts: number) => `${boosts} ${boosts === 1 ? "boost" : "boosts"}`;
const costWord = (energy: number) => `${energy} energy`;

/** The player's energy right now. */
export const energyWords = (energy: number) => `You have ${energy} energy.`;

/** One choice, as its button says it: "No boost: Fair, 15 energy" or "2 boosts: Good, 60 energy". */
export const choiceLabel = (choice: Pick<CaptureChoice, "boosts" | "hint" | "energy">) =>
  `${choice.boosts === 0 ? "No boost" : boostsWord(choice.boosts)}: ${choice.hint}, ${costWord(choice.energy)}`;

/** A choice's button as a screen reader says it, so two creatures' buttons are told apart. */
export const choiceSpokenName = (creatureName: string, choice: Pick<CaptureChoice, "boosts" | "hint" | "energy">) =>
  `Try to capture ${creatureName}. ${choiceLabel(choice)}`;

/** Asked before a try is sent, which spends energy either way (3, #332). */
export const trySureWords = (energy: number) => `Are you sure? ${costWord(energy)} is spent whether or not the capture works.`;
/** What the button that goes ahead says. */
export const tryYesWords = (energy: number) => `Yes, spend ${costWord(energy)}`;

/** Why a choice cannot be pressed. `energy` is the player's energy, or null while it is not known. */
export const cannotPayWords = (cost: number, energy: number | null) =>
  energy === null ? "You do not have enough energy." : `You do not have enough energy: it costs ${cost} and you have ${energy}.`;

/** A creature the player chose to leave (1). */
export const leftWords = (creatureName: string) => `You left ${creatureName}.`;
export const LEFT = "Left";

/** What its mark does not say about a creature that was tried: where a caught one is, or what a miss cost. */
export const attemptWords = ({ energySpent, caught }: Pick<CaptureResult, "energySpent" | "caught">): string =>
  caught ? "It is with your creatures now." : energySpent > 0 ? `${energySpent} energy spent.` : "";

/** A creature that was not tried before the player's day ended (1). */
export const leftBehindWords = (creatureName: string) => `${creatureName} was left behind when your day ended.`;
