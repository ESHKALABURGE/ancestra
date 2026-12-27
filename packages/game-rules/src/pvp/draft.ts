// The team draft before a PvP match: who is player A, the order of picks, what may be picked, when a pick has
// run out of time, who forfeits, and what a forfeit does to the two held wagers.
// The rules are in docs/design/pvp.md section 2.5 (D-73, settles #61). Section numbers below point there.
//
// Nothing here knows about the database. The server looks the draft and the creatures up and passes in what
// these rules need. The numbers live with the server's draft settings.
import type { Random } from "../random.ts";

/** The two players of a draft. A coin flip decides which of them is A (2.5). */
export type DraftSide = "A" | "B";
export const DRAFT_SIDES: readonly DraftSide[] = ["A", "B"];

/** The other player of a draft. */
export const otherSide = (side: DraftSide): DraftSide => (side === "A" ? "B" : "A");

/**
 * How one match size is drafted (2.5). "together" means both players pick at the same time, in secret, and
 * the picks are revealed together. Otherwise it is the order of the picks, one at a time.
 */
export type PickOrder = "together" | readonly DraftSide[];

export interface DraftSettings {
  /** How long a pick has, in seconds (2.5). */
  pickSeconds: number;
  /** How each match size is drafted, by size: 1 for 1v1, up to 3 for 3v3 (2.5). */
  orders: Readonly<Record<number, PickOrder>>;
}

/** Where a draft stands. "going" until the last pick is made or someone forfeits. */
export type DraftState = "going" | "complete" | "forfeited";

export interface DraftPick {
  side: DraftSide;
  creatureId: string;
}

/** What the rules need to know about a draft. */
export interface DraftNow {
  /** How many creatures each player brings. */
  size: number;
  state: DraftState;
  /** Every pick so far, in the order they were made. */
  picks: readonly DraftPick[];
  /** The moment the pick being waited for must be made by, in milliseconds. Missing once the draft is not going. */
  pickBy?: number;
}

/**
 * The coin flip that decides who is player A (2.5). It does not depend on who challenged whom (2.7):
 * each of the two players is A half the time.
 */
export function flipForA<Player>(players: readonly [Player, Player], random: Random): Record<DraftSide, Player> {
  const [first, second] = players;
  return random() < 0.5 ? { A: first, B: second } : { A: second, B: first };
}

/** How this size is drafted (2.5). */
export function orderFor(size: number, settings: DraftSettings): PickOrder {
  checkSettings(settings);
  const order = settings.orders[size];
  if (order === undefined) throw new Error(`There is no pick order for a match of ${size} against ${size}.`);
  return order;
}

/** True when this size is picked by both players at the same time, in secret (2.5: 1v1). */
export const isSecret = (size: number, settings: DraftSettings): boolean => orderFor(size, settings) === "together";

/** The creatures one player has picked, in the order they picked them. */
export function picksOf(draft: Pick<DraftNow, "picks">, side: DraftSide): string[] {
  return draft.picks.filter((pick) => pick.side === side).map((pick) => pick.creatureId);
}

/** True once both players have picked their whole team (2.5: "When the last pick is made the match begins"). */
export function allPicksMade(draft: Pick<DraftNow, "size" | "picks">): boolean {
  return DRAFT_SIDES.every((side) => picksOf(draft, side).length >= draft.size);
}

/**
 * Whose pick it is right now (2.5). Nobody once the draft is complete or forfeited.
 * In a secret draft it is every player who has not picked yet. Otherwise it is the one player whose turn is next.
 */
export function sidesToPick(draft: DraftNow, settings: DraftSettings): DraftSide[] {
  const order = orderFor(draft.size, settings);
  if (draft.state !== "going" || allPicksMade(draft)) return [];
  if (order === "together") return DRAFT_SIDES.filter((side) => picksOf(draft, side).length < draft.size);
  return [order[draft.picks.length]];
}

/** The moment the first pick must be made by, for a draft that begins at `beganAt`, in milliseconds (2.5). */
export function firstPickBy(beganAt: number, settings: DraftSettings): number {
  checkSettings(settings);
  return beganAt + settings.pickSeconds * 1000;
}

/**
 * True once the pick being waited for has had its whole time (2.5).
 * A pick has to arrive before that moment: one that arrives exactly on it is too late.
 */
export function hasRunOut(draft: DraftNow, now: number): boolean {
  return draft.state === "going" && draft.pickBy !== undefined && now >= draft.pickBy;
}

/** What the rules need to know about the creature a player is trying to pick. */
export interface PickedCreature {
  id: string;
  /** True when it belongs to the player who is picking. */
  theirs: boolean;
  /** True when its owner has let it go. */
  released: boolean;
  /** True when the game knows every one of its skills, so it can fight. */
  readable: boolean;
}

/** Each reason a pick is refused. The server turns it into a sentence for the player. */
export type PickRefusal =
  | "draftComplete"
  | "draftForfeited"
  | "notYourPick"
  | "ranOut"
  | "notYourCreature"
  | "released"
  | "alreadyPicked"
  | "cannotBeRead";

/**
 * Why this player may not pick this creature right now, or null when they may (2.5).
 *
 * Each player picks from their own creatures, when it is their pick, inside the time. `creature` is null when
 * there is no such creature, which is refused like someone else's. A creature that has been released, that the
 * player has already picked, or that the game cannot read (so it could not fight) cannot be picked.
 * The first reason that applies, in the order written here, is returned.
 */
export function pickRefusal(
  draft: DraftNow,
  side: DraftSide,
  creature: PickedCreature | null,
  now: number,
  settings: DraftSettings,
): PickRefusal | null {
  if (draft.state === "complete") return "draftComplete";
  if (draft.state === "forfeited") return "draftForfeited";
  if (!sidesToPick(draft, settings).includes(side)) return "notYourPick";
  if (hasRunOut(draft, now)) return "ranOut";
  if (!creature || !creature.theirs) return "notYourCreature";
  if (creature.released) return "released";
  if (picksOf(draft, side).includes(creature.id)) return "alreadyPicked";
  if (!creature.readable) return "cannotBeRead";
  return null;
}

/**
 * The draft after a pick made at `now`. Check `pickRefusal` first.
 *
 * The last pick completes the draft. Otherwise the next pick gets a fresh `pickSeconds` (2.5: "Each pick has
 * 60 seconds"), except in a secret draft, where both players have the same time and it does not start again
 * when one of them picks (2.5: "In 1v1 both players have the same 60 seconds").
 */
export function withPick(draft: DraftNow, side: DraftSide, creatureId: string, now: number, settings: DraftSettings): DraftNow {
  const picks = [...draft.picks, { side, creatureId }];
  if (allPicksMade({ size: draft.size, picks })) return { size: draft.size, state: "complete", picks };
  const pickBy = isSecret(draft.size, settings) ? draft.pickBy : now + settings.pickSeconds * 1000;
  return { size: draft.size, state: "going", picks, pickBy };
}

/**
 * The picks one player may see (2.5). A player always sees their own. In a secret draft the other player's
 * pick is shown only once both are in, so the two are revealed together. Otherwise a pick is shown to the
 * other player as soon as it is made.
 */
export function picksShownTo(draft: Pick<DraftNow, "size" | "picks">, viewer: DraftSide, settings: DraftSettings): DraftPick[] {
  const hidden = isSecret(draft.size, settings) && !allPicksMade(draft);
  return draft.picks.filter((pick) => pick.side === viewer || !hidden);
}

/** Each way a player forfeits a draft. */
export type ForfeitReason =
  /** Their pick was not made in time (2.5). */
  | "missedPick"
  /** They gave the draft up (2.4, 2.5: "leaving during the draft"). */
  | "left"
  /** They can no longer bring a full team (3.3): a creature they picked is gone, or too few are left to pick. */
  | "cannotField";

export interface Forfeit {
  side: DraftSide;
  reason: ForfeitReason;
}

/** What the rules need to know about one player's creatures to tell whether they can still bring a full team. */
export interface TeamStanding {
  /** True while every creature they have picked is still theirs and not released. */
  picksStillTheirs: boolean;
  /** How many more of their creatures could still be picked: theirs, not released, readable, not picked yet. */
  leftToPick: number;
}

/**
 * True while this player can still end the draft with a full team: every pick they made is still theirs, and
 * with what they could still pick they reach the size. A pick is final, so a picked creature that is released
 * cannot be swapped for another.
 *
 * STAND-IN, not a decision. Section 2.5 does not say what happens when a player cannot finish their team.
 * Section 3.3 says it for a tournament match ("A player who cannot field a full team when a match starts,
 * for example after releasing creatures, forfeits that match"), and the same rule is used here for every match.
 */
export function canStillField(draft: Pick<DraftNow, "size" | "picks">, side: DraftSide, team: TeamStanding): boolean {
  return team.picksStillTheirs && picksOf(draft, side).length + team.leftToPick >= draft.size;
}

/**
 * Who has forfeited a draft that is still going, as things stand at `now`. Empty when nobody has.
 *
 * - A player who can no longer bring a full team forfeits (3.3).
 * - A player whose pick has run out of time forfeits (2.5). No pick is ever made for a player (D-16).
 *
 * Both players can forfeit at the same moment: in a secret draft when neither picked in time, or when one
 * missed a pick while the other lost a creature. Player A is listed first.
 */
export function forfeitsNow(
  draft: DraftNow,
  teams: Readonly<Record<DraftSide, TeamStanding>>,
  now: number,
  settings: DraftSettings,
): Forfeit[] {
  if (draft.state !== "going") return [];
  const late = hasRunOut(draft, now) ? sidesToPick(draft, settings) : [];
  return DRAFT_SIDES.flatMap((side): Forfeit[] => {
    if (!canStillField(draft, side, teams[side])) return [{ side, reason: "cannotField" }];
    return late.includes(side) ? [{ side, reason: "missedPick" }] : [];
  });
}

/**
 * The energy each player receives from the two held wagers when a draft is forfeited (1.2, 2.4, 2.6).
 *
 * `wager` was taken from each player when the challenge was accepted, so twice that is held.
 * - One player forfeits: it is a loss. The other player wins and takes both wagers (1.2).
 * - Both forfeit at the same moment: each takes the other's wager, so each ends with what they put in.
 *   STAND-IN, not a decision: the design does not say what happens when both players forfeit a draft at once.
 */
export function forfeitPayout(wager: number, forfeitedBy: readonly DraftSide[]): Record<DraftSide, number> {
  if (!Number.isInteger(wager) || wager < 0) throw new Error("A wager is a whole number of energy, from 0 up.");
  const sides = DRAFT_SIDES.filter((side) => forfeitedBy.includes(side));
  if (sides.length === 0) throw new Error("A forfeit is by at least one player.");
  if (sides.length === 2) return { A: wager, B: wager };
  return sides[0] === "A" ? { A: 0, B: wager * 2 } : { A: wager * 2, B: 0 };
}

/** The player who wins a forfeited draft: the one who did not forfeit. Null when both forfeited. */
export function winnerByForfeit(forfeitedBy: readonly DraftSide[]): DraftSide | null {
  const standing = DRAFT_SIDES.filter((side) => !forfeitedBy.includes(side));
  return standing.length === 1 ? standing[0] : null;
}

function checkSettings(settings: DraftSettings): void {
  if (!(settings.pickSeconds > 0)) throw new Error("The time for a pick must be above zero.");
  for (const [size, order] of Object.entries(settings.orders)) {
    const each = Number(size);
    if (!Number.isInteger(each) || each < 1) throw new Error("A match size must be a whole number above zero.");
    if (order === "together") continue;
    if (DRAFT_SIDES.some((side) => order.filter((turn) => turn === side).length !== each)) {
      throw new Error(`The pick order for ${each} against ${each} must give each player exactly ${each} picks.`);
    }
  }
}
