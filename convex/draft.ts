import type { WithoutSystemFields } from "convex/server";
import { ConvexError, v } from "convex/values";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import {
  classAndStats,
  STARTING_CREATURE_STAT_SETTINGS,
  WANDERYN_CLASS_ID,
} from "../packages/game-rules/src/creature/class-and-stats.ts";
import type { Stats } from "../packages/game-rules/src/battle/damage.ts";
import { otherPlayer } from "../packages/game-rules/src/pvp/challenge.ts";
import {
  DRAFT_SIDES,
  firstPickBy,
  flipForA,
  forfeitPayout,
  forfeitsNow,
  isSecret,
  orderFor,
  otherSide,
  pickRefusal,
  picksOf,
  picksShownTo,
  sidesToPick,
  winnerByForfeit,
  withPick,
  type DraftSide,
  type DraftState,
  type Forfeit,
  type ForfeitReason,
  type PickedCreature,
  type PickRefusal,
  type TeamStanding,
} from "../packages/game-rules/src/pvp/draft.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { canBeRead } from "./battles";
import { acceptedChallengeOf, type AcceptedChallenge } from "./challenges";
import { classList, skillById } from "./theWorld";
import { creatureLocks } from "./creatureLock";
import { WANDERYN_NAME, type CollectionPart } from "./creatures";
import { knownTo, skillCardsFromGenes, skillDetails, type HiddenSkillCard, type Known, type SkillDetails } from "./discovery";
import { DRAFT_SETTINGS } from "./draftSettings";
import { draftSchema } from "./draftShape";
import { recordEnergy } from "./energy";
import { beginDraftedMatch } from "./matches";
import { pictureLinks, skillsOn, type PictureLinks } from "./pictures";
import { findPlayer, moveToToday, playerForChange } from "./session";

// The team draft before a PvP match (card #200). The design is docs/design/pvp.md section 2.5, with 2.4 and
// 1.2 for forfeits; section numbers below point there. The rules themselves are in
// packages/game-rules/src/pvp/draft.ts.
//
// - The browser sends only which creature to pick. Who is picking is always whoever is signed in, and their
//   draft is always the one of their own accepted challenge. Everything else is decided here.
// - A draft begins the first time either of its two players acts on it: `check`, `pick` or `leave`. That is
//   when the coin is flipped and the first pick's time starts. convex/challenges.ts is not changed.
//   (The design does not say when the first pick's time starts. Beginning at the moment of acceptance instead
//   is one call to `beginDraft` from `challenges.accept`.)
// - A query cannot write. So when a pick's time runs out, the screen of either player calls `check`, which
//   saves the forfeit. Until it is saved the forfeit is still real: `mine` already shows it, and no pick is
//   taken after the time. Nothing is ever picked for a player (D-16).
// - A forfeit pays the two held wagers at once and removes the accepted challenge, so both players are free
//   to challenge again (2.1). The draft's own row is kept as the record of who forfeited.
// - This card ends when the last pick is made. The draft is then "complete" and its accepted challenge stays,
//   so both players still count as in a match. The last pick begins the match in the same step (#328).

type Reader = Pick<QueryCtx, "db">;
type Draft = Doc<"drafts">;
type Saved = WithoutSystemFields<Draft>;
type Genes = Creature["genes"];

const NOT_IN_DRAFT = "You are not in a draft.";
const DRAFT_COMPLETE = "The draft is finished. Both teams are fixed.";
const DRAFT_FORFEITED = "That draft is over. It was forfeited.";
const RAN_OUT = "Your time to pick ran out. Missing a pick forfeits the draft.";
const CANNOT_FIELD = "You can no longer bring a full team, so you forfeit the draft.";
// A creature that does not exist and another player's creature get the same answer, so nobody can probe for ids.
const NOT_YOUR_CREATURE = "You can only pick one of your own creatures.";
const RELEASED = "You have released that creature, so it cannot be picked.";
const ALREADY_PICKED = "You have already picked that creature.";
const CANNOT_BE_READ = "That creature has a skill the game does not know, so it cannot fight for now. Pick another.";

/** Each reason from the draft rules, as a sentence for the player who is picking. `name` is the other player's. */
function pickSentence(refusal: PickRefusal, draft: Draft, name: string): string {
  switch (refusal) {
    case "draftComplete":
      return DRAFT_COMPLETE;
    case "draftForfeited":
      return DRAFT_FORFEITED;
    case "notYourPick":
      return isSecret(draft.size, DRAFT_SETTINGS) ? `You have already picked. Waiting for ${name}.` : `It is ${name}'s pick.`;
    case "ranOut":
      return RAN_OUT;
    case "notYourCreature":
      return NOT_YOUR_CREATURE;
    case "released":
      return RELEASED;
    case "alreadyPicked":
      return ALREADY_PICKED;
    case "cannotBeRead":
      return CANNOT_BE_READ;
  }
}

/** Why nothing more can be picked in a draft someone has forfeited, for the player who tried. */
function forfeitSentence(forfeits: Forfeit[], you: DraftSide, name: string): string {
  const yours = forfeits.find((forfeit) => forfeit.side === you);
  if (!yours) return `${name} has forfeited the draft.`;
  return yours.reason === "missedPick" ? RAN_OUT : CANNOT_FIELD;
}

const sideOf = (draft: Draft, playerId: Id<"players">): DraftSide => (draft.playerAId === playerId ? "A" : "B");
const playerIdOf = (draft: Draft, side: DraftSide) => (side === "A" ? draft.playerAId : draft.playerBId);

/** The draft of an accepted challenge, if it has begun. A challenge never has two. */
const draftOfChallenge = (ctx: Reader, challengeId: Id<"challenges">) =>
  ctx.db
    .query("drafts")
    .withIndex("by_challenge", (q) => q.eq("challengeId", challengeId))
    .unique();

/** The newest draft this player has been part of, whatever its state. Null when they have never drafted. */
export async function latestDraftOf(ctx: Reader, playerId: Id<"players">): Promise<Draft | null> {
  const asA = await ctx.db
    .query("drafts")
    .withIndex("by_player_a", (q) => q.eq("playerAId", playerId))
    .order("desc")
    .first();
  const asB = await ctx.db
    .query("drafts")
    .withIndex("by_player_b", (q) => q.eq("playerBId", playerId))
    .order("desc")
    .first();
  if (!asA || !asB) return asA ?? asB;
  return asA._creationTime >= asB._creationTime ? asA : asB;
}

/** One player's creatures as the draft rules read them. */
interface Team {
  /** Everything they could have picked from, newest first, with what they picked still in it. */
  pool: Doc<"creatures">[];
  /** Their creatures that can still be picked, newest first: theirs, not released, readable, not locked, not picked yet. */
  canPick: Doc<"creatures">[];
  /** The rest that could be picked if they were not locked, newest first, each with why it is. */
  locked: { row: Doc<"creatures">; reason: string }[];
  standing: TeamStanding;
}

async function teamOfSide(ctx: Reader, draft: Draft, side: DraftSide): Promise<Team> {
  const rows = await ctx.db
    .query("creatures")
    .withIndex("by_owner", (q) => q.eq("ownerId", playerIdOf(draft, side)))
    .collect();
  const owned = rows.filter((row) => row.releasedAt === undefined);
  const ownedIds = new Set<string>(owned.map((row) => row._id));
  const picked = picksOf(draft, side);
  // A creature that locks after it was picked stays picked (docs/design/world.md section 3.6).
  const player = await ctx.db.get(playerIdOf(draft, side));
  const lockOf = player ? await creatureLocks(ctx, player) : () => null;
  const all = owned
    .filter((row) => canBeRead(row.genes))
    .sort((a, b) => b.createdAt - a.createdAt || b._creationTime - a._creationTime)
    .map((row) => ({ row, reason: lockOf(row) }));
  const pool = all.flatMap(({ row, reason }) => (reason === null ? [row] : []));
  const left = all.filter(({ row }) => !picked.includes(row._id));
  const canPick = left.flatMap(({ row, reason }) => (reason === null ? [row] : []));
  const locked = left.flatMap(({ row, reason }) => (reason === null ? [] : [{ row, reason }]));
  return { pool, canPick, locked, standing: { picksStillTheirs: picked.every((id) => ownedIds.has(id)), leftToPick: canPick.length } };
}

/**
 * Both players' creatures, and who has forfeited a draft that is still going as things stand right now:
 * a pick that was not made in time (2.5), or a player who can no longer bring a full team (3.3).
 * The forfeit is not saved here. `saveForfeit` does that.
 */
async function standingOf(ctx: Reader, draft: Draft, now: number) {
  const teams = { A: await teamOfSide(ctx, draft, "A"), B: await teamOfSide(ctx, draft, "B") };
  const forfeits = forfeitsNow(draft, { A: teams.A.standing, B: teams.B.standing }, now, DRAFT_SETTINGS);
  return { teams, forfeits };
}

/**
 * The draft this player is in right now, or null: it has begun, picks are still being made, and nobody has
 * forfeited it, saved or not. So a draft whose time has run out no longer counts, before `check` has saved that.
 */
export async function draftGoingFor(ctx: Reader, playerId: Id<"players">, now: number): Promise<Draft | null> {
  const accepted = await acceptedChallengeOf(ctx, playerId);
  const draft = accepted && (await draftOfChallenge(ctx, accepted._id));
  if (draft?.state !== "going") return null;
  return (await standingOf(ctx, draft, now)).forfeits.length > 0 ? null : draft;
}

/**
 * Begins the draft of an accepted challenge. The server flips the coin for who is player A here, once, and
 * keeps the result (2.5). The first pick's time starts now.
 */
async function beginDraft(ctx: MutationCtx, challenge: AcceptedChallenge, now: number): Promise<Draft> {
  const { A, B } = flipForA([challenge.challengerId, challenge.challengedId], Math.random);
  const draft = {
    challengeId: challenge._id,
    playerAId: A,
    playerBId: B,
    size: challenge.size,
    wager: challenge.wager,
    picks: [],
    state: "going",
    beganAt: now,
    pickBy: firstPickBy(now, DRAFT_SETTINGS),
  } satisfies Saved;
  draftSchema.parse(draft);
  return (await ctx.db.get(await ctx.db.insert("drafts", draft)))!;
}

/**
 * The draft of the signed-in player's accepted challenge, begun now if it had not begun yet.
 * Null when they have no accepted challenge, so they are in no draft.
 */
async function draftInPlay(ctx: MutationCtx, you: Doc<"players">, now: number): Promise<Draft | null> {
  const accepted = await acceptedChallengeOf(ctx, you._id);
  if (!accepted) return null;
  return (await draftOfChallenge(ctx, accepted._id)) ?? (await beginDraft(ctx, accepted, now));
}

/**
 * THE one place the two held wagers are paid (1.2, 2.4, 2.6). A forfeited draft (`saveForfeit`, below) and the
 * end of a match (convex/matches.ts) both call it, once for an accepted challenge.
 *
 * `lostBy` is who lost: one player, or both when they forfeited at the same moment.
 * - The player who did not lose takes both held wagers at once: twice the wager is added to their energy
 *   and written down as earned today. The player who lost gets nothing back: their wager was taken, and
 *   written down as spent, when the challenge was accepted.
 * - When both forfeited at the same moment, each takes the other's wager, so each gets their own amount back,
 *   written down as earned today.
 * - The accepted challenge is removed, so both players are free to challenge again (2.1).
 *
 * The wager caps are convex/wagerCaps.ts (#128). Winnings are ordinary energy, so they disappear at the winner's
 * own next daily reset like all energy (D-35).
 */
export async function settleHeldWagers(
  ctx: MutationCtx,
  held: { challengeId: Id<"challenges">; playerAId: Id<"players">; playerBId: Id<"players">; wager: number },
  lostBy: readonly DraftSide[],
): Promise<void> {
  const payout = forfeitPayout(held.wager, lostBy);
  for (const side of DRAFT_SIDES) {
    if (payout[side] === 0) continue;
    const saved = await ctx.db.get(side === "A" ? held.playerAId : held.playerBId);
    if (!saved) throw new Error("A draft must have two players.");
    // A day of theirs that ended since the challenge was accepted is closed first, so the energy lands today.
    const player = await moveToToday(ctx, saved);
    await ctx.db.patch(player._id, { energy: player.energy + payout[side] });
    await recordEnergy(ctx, player, { won: payout[side] });
  }
  if (await ctx.db.get(held.challengeId)) await ctx.db.delete(held.challengeId);
}

/**
 * Saves a forfeit and settles it (1.2, 2.4, 2.5, 2.6): the two held wagers are paid and the accepted challenge
 * is removed (see `settleHeldWagers`). The draft's row stays.
 */
async function saveForfeit(ctx: MutationCtx, draft: Draft, by: Forfeit[], now: number): Promise<Draft> {
  // The wagers are paid once: only a draft that is still going can be forfeited.
  if (draft.state !== "going") throw new Error("Only a draft that is still going can be forfeited.");
  await settleHeldWagers(ctx, draft, by.map((forfeit) => forfeit.side));

  const { challengeId, playerAId, playerBId, size, wager, picks, beganAt } = draft;
  const forfeited = { challengeId, playerAId, playerBId, size, wager, picks, state: "forfeited", beganAt, forfeit: { by, at: now } } satisfies Saved;
  draftSchema.parse(forfeited);
  await ctx.db.replace(draft._id, forfeited);
  return (await ctx.db.get(draft._id))!;
}

/** What every change to a draft answers with. The screen reads everything else from `mine`. */
export interface DraftResult {
  draftId: Id<"drafts">;
  state: DraftState;
  /** The players who forfeited. Empty unless the state is "forfeited". Both when they forfeited at the same moment. */
  forfeitedBy: Id<"players">[];
}

const resultOf = (draft: Draft): DraftResult => ({
  draftId: draft._id,
  state: draft.state,
  forfeitedBy: (draft.forfeit?.by ?? []).map((forfeit) => playerIdOf(draft, forfeit.side)),
});

/**
 * Looks at the signed-in player's draft and saves what is due. Safe to call at any time, by either player,
 * as often as they like. The draft screen calls it when it opens and when the time for a pick reaches zero.
 *
 * - If their accepted challenge has no draft yet, the draft begins: the coin is flipped and the first pick's
 *   time starts (2.5).
 * - If a pick was not made in time, or a player can no longer bring a full team, the forfeit is saved and the
 *   wagers are paid (see `saveForfeit`). If the time has not passed, nothing happens.
 * - A draft that is already complete or forfeited is left as it is.
 */
export const check = mutation({
  args: {},
  handler: async (ctx): Promise<DraftResult> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const draft = await draftInPlay(ctx, you, now);
    if (!draft) {
      // The other player's screen may have saved the forfeit a moment ago. That is not a mistake.
      const last = await latestDraftOf(ctx, you._id);
      if (last?.state === "forfeited") return resultOf(last);
      throw new ConvexError(NOT_IN_DRAFT);
    }
    if (draft.state !== "going") return resultOf(draft);
    const { forfeits } = await standingOf(ctx, draft, now);
    return resultOf(forfeits.length > 0 ? await saveForfeit(ctx, draft, forfeits, now) : draft);
  },
});

/**
 * Picks one of the signed-in player's own creatures for their team (2.5). The browser sends only the creature.
 * A pick is final. The last pick completes the draft, and nothing else starts by itself.
 *
 * A pick after its time is refused and changes nothing. The forfeit it means is saved by `check`.
 */
export const pick = mutation({
  args: { creatureId: v.string() },
  handler: async (ctx, { creatureId }): Promise<DraftResult> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const draft = await draftInPlay(ctx, you, now);
    if (!draft) {
      const last = await latestDraftOf(ctx, you._id);
      throw new ConvexError(last?.state === "forfeited" ? DRAFT_FORFEITED : NOT_IN_DRAFT);
    }
    const side = sideOf(draft, you._id);
    const name = (await ctx.db.get(playerIdOf(draft, otherSide(side))))?.displayName ?? "";

    // A forfeit that is due but not saved yet ends the draft all the same.
    const { forfeits } = await standingOf(ctx, draft, now);
    if (forfeits.length > 0) throw new ConvexError(forfeitSentence(forfeits, side, name));

    const id = ctx.db.normalizeId("creatures", creatureId);
    const row = id && (await ctx.db.get(id));
    const creature: PickedCreature | null = row && {
      id: row._id,
      theirs: row.ownerId === you._id,
      released: row.releasedAt !== undefined,
      readable: canBeRead(row.genes),
    };
    const refusal = pickRefusal(draft, side, creature, now, DRAFT_SETTINGS);
    if (refusal || !row) throw new ConvexError(pickSentence(refusal ?? "notYourCreature", draft, name));
    const locked = (await creatureLocks(ctx, you))(row);
    if (locked) throw new ConvexError(locked);

    const after = withPick(draft, side, row._id, now, DRAFT_SETTINGS);
    const { challengeId, playerAId, playerBId, size, wager, beganAt } = draft;
    const kept = { challengeId, playerAId, playerBId, size, wager, beganAt };
    const picks = [...draft.picks, { side, creatureId: row._id, pickedAt: now }];
    const picked =
      after.state === "complete"
        ? ({ ...kept, picks, state: "complete", completedAt: now } satisfies Saved)
        : ({ ...kept, picks, state: "going", pickBy: after.pickBy } satisfies Saved);
    draftSchema.parse(picked);
    await ctx.db.replace(draft._id, picked);
    // "When the last pick is made the match begins" (2.5), in this same step, with its first turn's timer running.
    if (picked.state === "complete") await beginDraftedMatch(ctx, you._id, now);
    return { draftId: draft._id, state: picked.state, forfeitedBy: [] };
  },
});

/**
 * Leaves the draft. Leaving is a forfeit (2.4, 2.5): the signed-in player loses and the other player takes
 * both wagers (see `saveForfeit`). It works from the moment the challenge is accepted, even before either
 * player has opened the draft.
 *
 * If a forfeit was already due, for example the other player's time had run out, that forfeit is saved
 * and the player who is leaving does not forfeit as well.
 */
export const leave = mutation({
  args: {},
  handler: async (ctx): Promise<DraftResult> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const draft = await draftInPlay(ctx, you, now);
    if (!draft) {
      // Leaving twice, or leaving just after the other player's screen saved a forfeit, is not a mistake.
      const last = await latestDraftOf(ctx, you._id);
      if (last?.state === "forfeited") return resultOf(last);
      throw new ConvexError(NOT_IN_DRAFT);
    }
    if (draft.state === "complete") throw new ConvexError(DRAFT_COMPLETE);
    if (draft.state !== "going") return resultOf(draft);
    const { forfeits } = await standingOf(ctx, draft, now);
    const by: Forfeit[] = forfeits.length > 0 ? forfeits : [{ side: sideOf(draft, you._id), reason: "left" }];
    return resultOf(await saveForfeit(ctx, draft, by, now));
  },
});

/**
 * One body part of a creature in a draft: the part, its skill and whether it is the EX version. For the other
 * player's creature, a skill the viewer has not discovered is a "?" card that says only which part it is (#197).
 */
export type DraftPart = (Pick<CollectionPart, "part" | "skillId" | "ex"> & { skill: SkillDetails | null; hidden?: false }) | HiddenSkillCard;

/** One creature as the draft screen shows it: a player's own, or one the other player has picked or may pick. */
export interface DraftCreature {
  id: Id<"creatures">;
  /** The name its owner gave it. Left out until they give one. */
  name?: string;
  /** The id and name of its class, or of a Wanderyn. Both null for a creature the game cannot read. */
  classId: string | null;
  className: string | null;
  /** Its five stats. Left out for a creature the game cannot read. */
  stats?: Stats;
  /** The four parts, in body-part order: crown, arms, mantle, tail. */
  parts: DraftPart[];
}

/**
 * A creature as the draft sends it to a browser. This is the ONE place a creature in a draft is turned into
 * what a player sees, for their own creatures and for the other player's alike.
 *
 * It sends its name, its class, its stats and, for each part, the same skill fields the collection sends (convex/creatures.ts), but not where the skill comes from.
 * The damage on a card is what this creature really does with the skill.
 * It leaves out purity, EX points and where the creature came from.
 * A skill of the other player's creature that this player has not discovered is sent as a "?" card (#197,
 * docs/design/battle.md section 5). The class still shows. `known` is everything the viewer has discovered.
 */
export function asDraftCreature(row: Doc<"creatures">, viewer: { known: Known; own: boolean; links?: PictureLinks }): DraftCreature {
  const cards = skillCardsFromGenes(viewer.known, { id: row._id, genes: row.genes }, viewer.own, viewer.links);
  const known = canBeRead(row.genes) ? classAndStats(row.genes, classList(), STARTING_CREATURE_STAT_SETTINGS) : null;
  const parts = BODY_PARTS.map((part, place): DraftPart => {
    const card = cards[place];
    if (!viewer.own && card.hidden) return card;
    const gene = row.genes[part];
    const found = skillById().get(gene.skillId);
    const skill = found?.part === part ? found : undefined;
    return {
      part,
      skillId: gene.skillId,
      skill: skill ? skillDetails(skill, gene.ex, viewer.links, known?.stats) : null,
      ex: gene.ex,
    };
  });
  if (!known) return { id: row._id, name: row.name, classId: null, className: null, parts };
  const { classId } = known;
  const className = classId === WANDERYN_CLASS_ID ? WANDERYN_NAME : (classList().find((c) => c.id === classId)?.name ?? classId);
  return { id: row._id, name: row.name, classId, className, stats: known.stats, parts };
}

/** One of the two players of a draft. */
export interface DraftPlayer {
  playerId: Id<"players">;
  displayName: string;
}

/** Everything the draft screen is told. */
export type DraftView =
  /**
   * The challenge is accepted and neither player has opened the draft yet. The screen calls `check`, which
   * begins it. Nobody is A or B until then.
   */
  | { state: "notBegun"; opponent: DraftPlayer; size: number; wager: number }
  | {
      /**
       * "going" while picks are being made. "complete" once the last pick is made: both teams are fixed.
       * "forfeited" once a player has forfeited, even if that has not been saved yet (see `forfeit.saved`).
       */
      state: DraftState;
      draftId: Id<"drafts">;
      opponent: DraftPlayer;
      /** How many creatures each player brings: 1 for 1v1, up to 3 for 3v3. */
      size: number;
      /** The energy held from each player. */
      wager: number;
      /** The result of the coin flip (2.5). It is the same every time the draft is read. */
      playerA: DraftPlayer;
      playerB: DraftPlayer;
      /** Which of the two the signed-in player is. */
      youAre: DraftSide;
      /** True when both players pick at the same time in secret and the picks are revealed together (1v1). */
      secret: boolean;
      /** The order of the picks for this size. Null when both pick at the same time. */
      order: DraftSide[] | null;
      /**
       * How many picks each player has made. In a secret draft this says that the other player has picked,
       * never what they picked.
       */
      picksMade: Record<DraftSide, number>;
      /** Whose pick it is now. Both players at the start of a secret draft. Empty unless the draft is going. */
      waitingFor: DraftSide[];
      /** True when the draft is waiting for a pick from the signed-in player. */
      yourPick: boolean;
      /**
       * The moment the pick being waited for must be made by, in milliseconds. The screen counts down to this
       * with its own clock and calls `check` when it reaches zero. Whether a pick is in time is still decided
       * by the server. Null unless the draft is going.
       */
      pickBy: number | null;
      /** How long a pick has, in seconds (2.5). */
      pickSeconds: number;
      /** The signed-in player's own picks, in the order they picked them. */
      yourPicks: DraftCreature[];
      /**
       * The other player's picks that the signed-in player may see, in the order they were picked. In 2v2 and
       * 3v3 that is every pick, as soon as it is made. In 1v1 it is empty until both have picked.
       */
      theirPicks: DraftCreature[];
      /**
       * The creatures the other player can still pick, newest first, so that a team can be drafted against them
       * (2.5). In 1v1 the one they have picked stays in it, because leaving it out would say which it is. Empty
       * once their team is full in 2v2 and 3v3, and unless the draft is going.
       */
      theirPool: DraftCreature[];
      /**
       * The signed-in player's own creatures that can still be picked, newest first. They are sent while it is
       * the other player's pick too. Empty once their team is full, and unless the draft is going.
       */
      canPick: DraftCreature[];
      /**
       * The signed-in player's own creatures that cannot be picked because they are locked, each with why in plain
       * words. Empty once their team is full, and unless the draft is going.
       */
      locked: (DraftCreature & { reason: string })[];
      /** Who forfeited and why. Null unless the state is "forfeited". */
      forfeit: {
        /** Usually one player. Both when they forfeited at the same moment. */
        by: { playerId: Id<"players">; reason: ForfeitReason }[];
        /** The player who takes both wagers. Null when both forfeited: each then gets their own wager back. */
        winnerId: Id<"players"> | null;
        /** When the forfeit was saved, in milliseconds. Null while it has not been. */
        at: number | null;
        /**
         * False while the forfeit is due but not saved: the wagers have not been paid and neither player can
         * send a new challenge yet. The screen calls `check` to save it.
         */
        saved: boolean;
      } | null;
      /** When the last pick was made, in milliseconds. Null unless the state is "complete". */
      completedAt: number | null;
    };

async function shownPlayer(ctx: Reader, playerId: Id<"players">): Promise<DraftPlayer> {
  return { playerId, displayName: (await ctx.db.get(playerId))?.displayName ?? "" };
}

async function viewOf(ctx: Reader, draft: Draft, viewer: Doc<"players">, now: number): Promise<DraftView> {
  const you = sideOf(draft, viewer._id);
  const known = await knownTo(ctx, viewer);
  const playerA = await shownPlayer(ctx, draft.playerAId);
  const playerB = await shownPlayer(ctx, draft.playerBId);

  // A forfeit that is due but not saved yet is shown as what it is: the draft is over.
  const standing = draft.state === "going" ? await standingOf(ctx, draft, now) : null;
  const by = draft.forfeit?.by ?? standing?.forfeits ?? [];
  const state: DraftState = by.length > 0 ? "forfeited" : draft.state;
  const going = state === "going";
  const winner = winnerByForfeit(by.map((forfeit) => forfeit.side));
  const teamIsFull = picksOf(draft, you).length >= draft.size;
  const picking = going && standing && !teamIsFull ? standing.teams[you] : null;

  const order = orderFor(draft.size, DRAFT_SETTINGS);
  const secret = order === "together";
  // What the other player may still pick. In a secret draft their pick is left in, so that it does not show by being gone.
  const theirs = going ? standing?.teams[otherSide(you)] : undefined;
  const theirPool = !theirs ? [] : secret ? theirs.pool : picksOf(draft, otherSide(you)).length < draft.size ? theirs.canPick : [];
  const waitingFor = going ? sidesToPick(draft, DRAFT_SETTINGS) : [];
  // Only the picks this player may see are ever looked up (2.5).
  const shown = picksShownTo(draft, you, DRAFT_SETTINGS);
  const picks = await Promise.all(shown.map(async ({ side, creatureId }) => ({ side, row: await ctx.db.get(creatureId as Id<"creatures">) })));
  const mayPick = picking ? [...picking.canPick, ...picking.locked.map(({ row }) => row)] : [];
  const onScreen = [...picks.flatMap(({ row }) => row ?? []), ...mayPick, ...theirPool];
  const links = await pictureLinks(viewer, skillsOn(onScreen), known, { kind: "draft", id: draft._id });
  const picked = (side: DraftSide): DraftCreature[] =>
    picks.flatMap((each) => (each.row && each.side === side ? [asDraftCreature(each.row, { known, own: side === you, links })] : []));

  return {
    state,
    draftId: draft._id,
    opponent: you === "A" ? playerB : playerA,
    size: draft.size,
    wager: draft.wager,
    playerA,
    playerB,
    youAre: you,
    secret,
    order: order === "together" ? null : [...order],
    picksMade: { A: picksOf(draft, "A").length, B: picksOf(draft, "B").length },
    waitingFor,
    yourPick: waitingFor.includes(you),
    pickBy: going ? (draft.pickBy ?? null) : null,
    pickSeconds: DRAFT_SETTINGS.pickSeconds,
    yourPicks: picked(you),
    theirPicks: picked(otherSide(you)),
    theirPool: theirPool.map((row) => asDraftCreature(row, { known, own: false, links })),
    canPick: picking ? picking.canPick.map((row) => asDraftCreature(row, { known, own: true, links })) : [],
    locked: picking ? picking.locked.map(({ row, reason }) => ({ ...asDraftCreature(row, { known, own: true, links }), reason })) : [],
    forfeit:
      by.length > 0
        ? {
            by: by.map((forfeit) => ({ playerId: playerIdOf(draft, forfeit.side), reason: forfeit.reason })),
            winnerId: winner && playerIdOf(draft, winner),
            at: draft.forfeit?.at ?? null,
            saved: draft.forfeit !== undefined,
          }
        : null,
    completedAt: draft.completedAt ?? null,
  };
}

/**
 * The draft screen's one question: the signed-in player's draft, as far as they may see it.
 *
 * It is the draft of their accepted challenge. With no accepted challenge it is the last draft they were in,
 * if that one was forfeited, so the screen can say who forfeited; `forfeit.at` says how long ago.
 * Null when nobody is signed in, they have no player yet, or they have neither.
 *
 * Nobody can ask for a draft they are not part of: the player is always whoever is asking.
 * Never sent: in 1v1, which creature the other player has picked until both are in, and any skill the signed-in player has not discovered.
 */
export const mine = query({
  args: {},
  handler: async (ctx): Promise<DraftView | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const now = Date.now();
    const accepted = await acceptedChallengeOf(ctx, player._id);
    if (!accepted) {
      const last = await latestDraftOf(ctx, player._id);
      return last?.state === "forfeited" ? viewOf(ctx, last, player, now) : null;
    }
    const draft = await draftOfChallenge(ctx, accepted._id);
    if (draft) return viewOf(ctx, draft, player, now);
    const opponent = await shownPlayer(ctx, otherPlayer(accepted, player._id) as Id<"players">);
    return { state: "notBegun", opponent, size: accepted.size, wager: accepted.wager };
  },
});

/** Two drafted teams, ready for a match. */
export interface DraftedMatch {
  draftId: Id<"drafts">;
  /** The accepted challenge the match belongs to. It is still there, so both players still count as in a match. */
  challengeId: Id<"challenges">;
  /** How many creatures each player brings. */
  size: number;
  /** The energy already taken from EACH player and held, so the pot is twice this. */
  wager: number;
  /** The result of the coin flip. */
  playerAId: Id<"players">;
  playerBId: Id<"players">;
  /** Each player's creatures, in the order they picked them. */
  teamA: Id<"creatures">[];
  teamB: Id<"creatures">[];
  /** When the last pick was made, in milliseconds: the moment the match begins (2.5). */
  completedAt: number;
}

/**
 * THE HAND-OFF to the match (#63). A player's completed draft, or null when they have none: no accepted
 * challenge, a draft that is still going, or one that was forfeited.
 *
 * Every creature in the two teams was its player's own, not released and readable when the draft completed.
 * A creature can still be released between then and the match's first turn, so the match checks again when
 * it turns the teams into fighters (3.3).
 *
 * Nothing has been paid: both wagers are still held. Whatever ends the match must remove the accepted
 * challenge (`challengeId`) and pay the wagers (2.6), the way `saveForfeit` does for a forfeited draft.
 */
export async function draftedMatchOf(ctx: Reader, playerId: Id<"players">): Promise<DraftedMatch | null> {
  const accepted = await acceptedChallengeOf(ctx, playerId);
  const draft = accepted && (await draftOfChallenge(ctx, accepted._id));
  if (!draft || draft.state !== "complete" || draft.completedAt === undefined) return null;
  return {
    draftId: draft._id,
    challengeId: draft.challengeId,
    size: draft.size,
    wager: draft.wager,
    playerAId: draft.playerAId,
    playerBId: draft.playerBId,
    teamA: picksOf(draft, "A") as Id<"creatures">[],
    teamB: picksOf(draft, "B") as Id<"creatures">[],
    completedAt: draft.completedAt,
  };
}
