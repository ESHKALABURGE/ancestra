import type { WithoutSystemFields } from "convex/server";
import { ConvexError, v } from "convex/values";
import {
  acceptRefusal,
  answerBy,
  answerRefusal,
  challengeRefusal,
  counterRefusal,
  hasLapsed,
  highestWager,
  isLive,
  otherPlayer,
  readyRefusal,
  sizeRefusal,
  sizesOnOffer,
  whoRefusal,
  withdrawRefusal,
  type AcceptRefusal,
  type ChallengeRefusal,
  type Contender,
  type CounterRefusal,
  type Offer,
  type ReadyRefusal,
  type WithdrawRefusal,
} from "../packages/game-rules/src/pvp/challenge.ts";
import { leftOfDailyCap } from "../packages/game-rules/src/pvp/wagerCaps.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { canBeRead } from "./battles";
import { CHALLENGE_SETTINGS } from "./challengeSettings";
import { challengeSchema } from "./challengeShape";
import { creatureLocks } from "./creatureLock";
import { recordEnergy } from "./energy";
import { openFight } from "./fightEnd";
import { isOnlineNow, isShownOnline, type OnlineCheck } from "./presence";
import { asOfToday, findPlayer, moveToToday, playerForChange } from "./session";
import { wageredTodayBy, wagerLimitsOf, type WagerLimits } from "./wagerCaps";

// Challenging another player and agreeing a wager (card #126). The design is docs/design/pvp.md section 2;
// section numbers below point there. The rules themselves are in packages/game-rules/src/pvp/challenge.ts.
//
// - The browser sends only who to challenge, the size, a wager, and which challenge an answer is for.
//   Who is sending or answering is always whoever is signed in. Everything else is decided here.
// - A challenge is open until someone accepts it. A declined, withdrawn or lapsed one is removed and leaves
//   no record, and no energy moves for it (2.3).
// - Nothing happens at the moment an offer lapses, so no timer fires for it. A challenge past its time is
//   treated everywhere as if it were not there, and its row is cleared away the next time either of its players
//   sends a challenge. The screens are given the time, and count down with their own clock.
// - Energy moves at one moment only: when a challenge is accepted, the wager is taken from both players and
//   held (2.4). It then sits with the accepted challenge, not with either player, so it cannot be spent elsewhere.
// - Every wager is checked against the two caps (card #128) each time it is offered and again when it is
//   accepted: the per-match cap, and what each of the two players has left of their own day's cap (2.2).
//   What a player has wagered today is counted here on the server at that moment (convex/wagerCaps.ts).
// - This card ends there. The draft (#200), the match (#63), its timer and the payout are other cards.
//   They start from `acceptedChallengeOf`, at the bottom of this file. A forfeited draft or a finished match
//   ends the accepted challenge and pays out the held wagers (`settleHeldWagers` in convex/draft.ts).

type Reader = Pick<QueryCtx, "db">;
type Saved = WithoutSystemFields<Doc<"challenges">>;

const NO_SUCH_PLAYER = "That player does not exist.";
// A challenge that is gone and one between two other players get the same answer, so nobody can probe for ids.
const NO_SUCH_CHALLENGE = "You have no such challenge. It may have been declined or withdrawn, or it ran out of time.";
const ALREADY_ACCEPTED = "This challenge has already been accepted.";
const RAN_OUT = "This challenge ran out of time.";

/** "1 creature", "3 creatures". */
const creatures = (count: number) => `${count} ${count === 1 ? "creature" : "creatures"}`;
/** "3v3". */
const versus = (size: number) => `${size}v${size}`;
/** "1v1, 2v2 or 3v3". */
function sizesInWords(): string {
  const names = [...CHALLENGE_SETTINGS.sizes].sort((a, b) => a - b).map(versus);
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

/** What a sentence may need to say about the two players and the offer. */
interface Facts {
  you: Contender;
  /** The other player's name. */
  name: string;
  offer: Offer;
}

/** Each reason from the challenge rules, as a sentence for the player who is acting. */
function sentenceFor(
  refusal: ChallengeRefusal | ReadyRefusal | AcceptRefusal | CounterRefusal | WithdrawRefusal,
  { you, name, offer }: Facts,
): string {
  switch (refusal) {
    case "yourself":
      return "You cannot challenge yourself.";
    case "youInFight":
      return "You are in a fight. Finish it first.";
    case "youInMatch":
      return "You already have a match to play.";
    case "youInChallenge":
      return "You already have a challenge open. A player can have one at a time.";
    case "theyAreOffline":
      return `${name} is not online.`;
    case "theyInFight":
      return `${name} is in a fight right now.`;
    case "theyInMatch":
      return `${name} is in a match right now.`;
    case "theyInChallenge":
      return `${name} is in another challenge right now.`;
    case "noSuchSize":
      return `A match is ${sizesInWords()}.`;
    case "youHaveTooFewCreatures":
      return `A ${versus(offer.size)} match needs ${creatures(offer.size)} that can fight and you have ${you.creatures}.`;
    case "theyHaveTooFewCreatures":
      return `${name} does not have enough creatures that can fight for a ${versus(offer.size)} match.`;
    case "wagerNotWhole":
      return "A wager is a whole number of energy, from 0 up.";
    case "wagerAbovePerMatchCap":
      return `A wager can be at most ${CHALLENGE_SETTINGS.perMatchCap} energy.`;
    case "wagerAboveYourEnergy":
      return `You cannot wager ${offer.wager} energy. You have ${you.energy}.`;
    case "wagerAboveTheirEnergy":
      return `${name} does not have ${offer.wager} energy to wager right now.`;
    case "wagerAboveYourDailyCap":
      return `You can wager ${you.leftOfDailyCap} more energy today.`;
    case "wagerAboveTheirDailyCap":
      return `${name} cannot wager ${offer.wager} more energy today.`;
    case "notPartOfIt":
      return NO_SUCH_CHALLENGE;
    case "alreadyAccepted":
      return ALREADY_ACCEPTED;
    case "lapsed":
      return RAN_OUT;
    case "notYourTurn":
      return `This offer is waiting for ${name}'s answer, not yours. You can withdraw it.`;
    case "yourTurnToAnswer":
      return "This offer is waiting for your answer. You can decline it.";
    case "offerChanged":
      return "The wager on offer has changed. Look at it again before you accept.";
    case "sameWager":
      return `A counter-offer needs a different wager. The offer is already ${offer.wager} energy.`;
  }
}

/** Every challenge this player is part of, as either player, lapsed ones included. */
async function challengesOf(ctx: Reader, playerId: Id<"players">): Promise<Doc<"challenges">[]> {
  const sent = await ctx.db
    .query("challenges")
    .withIndex("by_challenger", (q) => q.eq("challengerId", playerId))
    .collect();
  const received = await ctx.db
    .query("challenges")
    .withIndex("by_challenged", (q) => q.eq("challengedId", playerId))
    .collect();
  return [...sent, ...received];
}

/**
 * The one challenge this player is part of right now: accepted, or open and not lapsed. Null when they have none.
 * A player has at most one at a time (2.1). A lapsed one is treated as if it were not there (2.3).
 */
async function liveChallengeOf(ctx: Reader, playerId: Id<"players">, now: number): Promise<Doc<"challenges"> | null> {
  const live = (await challengesOf(ctx, playerId)).filter((challenge) => isLive(challenge, now));
  return live.find((challenge) => challenge.state === "accepted") ?? live[0] ?? null;
}

/**
 * A player as the challenge rules read them (2.1, 2.2). `player` must already be as they are today.
 * `isOnline` is `isOnlineNow` for a change, and `isShownOnline` for a screen (convex/presence.ts).
 */
async function contenderOf(ctx: QueryCtx, player: Doc<"players">, now: number, isOnline: OnlineCheck): Promise<Contender> {
  const live = await liveChallengeOf(ctx, player._id, now);
  const owned = await ctx.db
    .query("creatures")
    .withIndex("by_owner", (q) => q.eq("ownerId", player._id))
    .collect();
  const lockOf = await creatureLocks(ctx, player);
  return {
    id: player._id,
    online: await isOnline(ctx, player._id, now),
    // A wild fight today. A live match is covered by `inMatch`, because every match starts from an accepted challenge.
    inFight: (await openFight(ctx, player._id)) !== null,
    inMatch: live?.state === "accepted",
    inChallenge: live?.state === "open",
    // Only creatures that can fight count (2.2): theirs, not released, not locked, and readable by the game (`canBeRead`).
    // A creature with a skill the class list does not have cannot be drafted, so it must not count here either.
    creatures: owned.filter((creature) => creature.releasedAt === undefined && canBeRead(creature.genes) && lockOf(creature) === null)
      .length,
    energy: player.energy,
    // Counted now, from what is saved, in the player's own day (2.2, D-78). See convex/wagerCaps.ts.
    leftOfDailyCap: leftOfDailyCap(await wageredTodayBy(ctx, player, now), CHALLENGE_SETTINGS),
  };
}

/** One other player, as the screen that lists who to challenge shows them. */
export interface ChallengeablePlayer {
  playerId: Id<"players">;
  displayName: string;
  /** True when the signed-in player may send them a challenge right now. */
  canChallenge: boolean;
  /** Why not, in plain words. Null when they may. */
  reason: string | null;
  /**
   * When the reason is an open challenge, yours or theirs, the moment that challenge lapses by itself if
   * nobody answers it, in milliseconds. Null for every other reason. The screen can look again then.
   */
  busyUntil: number | null;
  /** The sizes that can be offered: both players own enough creatures for them (2.2). 1 for 1v1, up to 3 for 3v3. */
  sizes: number[];
  /** The largest wager the two could agree right now (2.2). Zero is always allowed. */
  highestWager: number;
}

/** Everything the screen for sending a challenge shows. */
export interface ChallengeableView {
  /** How long an offer waits for its answer, in seconds (2.3). */
  offerSeconds: number;
  /**
   * The two wager caps, and what the signed-in player has wagered and may still wager today (2.2). A screen
   * can show these before a challenge is sent. Each player's `highestWager` below already allows for them.
   */
  wagerLimits: WagerLimits;
  /** Every other player, in name order. */
  players: ChallengeablePlayer[];
}

/**
 * Who the signed-in player can challenge right now, and for everyone else why not (2.1, 2.2).
 * Null when nobody is signed in or they have no player yet.
 *
 * A player who is busy shows only that they are in a fight, a match or another challenge: never with whom,
 * at what size or for what wager.
 */
export const challengeable = query({
  args: {},
  handler: async (ctx): Promise<ChallengeableView | null> => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const now = Date.now();
    const you = await contenderOf(ctx, asOfToday(saved, now), now, isShownOnline);
    const yourChallenge = await liveChallengeOf(ctx, saved._id, now);
    const others = (await ctx.db.query("players").collect()).filter((player) => player._id !== saved._id);

    const players = await Promise.all(
      others.map(async (other): Promise<ChallengeablePlayer> => {
        const they = await contenderOf(ctx, asOfToday(other, now), now, isShownOnline);
        const sizes = sizesOnOffer(you, they, CHALLENGE_SETTINGS);
        const smallest = Math.min(...CHALLENGE_SETTINGS.sizes);
        // With nobody busy, the only thing left to stop a challenge is that no size can be offered at all.
        const refusal = whoRefusal(you, they) ?? sizeRefusal(smallest, you, they, CHALLENGE_SETTINGS);
        const facts: Facts = { you, name: other.displayName, offer: { size: smallest, wager: 0 } };
        const theirChallenge = refusal === "theyInChallenge" ? await liveChallengeOf(ctx, other._id, now) : null;
        const waitingOn = refusal === "youInChallenge" ? yourChallenge : theirChallenge;
        return {
          playerId: other._id,
          displayName: other.displayName,
          canChallenge: refusal === null,
          reason: refusal && sentenceFor(refusal, facts),
          busyUntil: waitingOn?.answerBy ?? null,
          sizes,
          highestWager: highestWager(you, they, CHALLENGE_SETTINGS),
        };
      }),
    );
    return {
      offerSeconds: CHALLENGE_SETTINGS.offerSeconds,
      wagerLimits: await wagerLimitsOf(ctx, saved, now),
      players: players.sort((a, b) => a.displayName.localeCompare(b.displayName)),
    };
  },
});

/** One challenge, as one of its two players sees it. */
export interface MyChallenge {
  id: Id<"challenges">;
  /** The other player. */
  opponent: { playerId: Id<"players">; displayName: string };
  /** How many creatures each player brings: 1 for 1v1, up to 3 for 3v3 (2.2). */
  size: number;
  /** The wager on the table while it is open, and the agreed wager once it is accepted. */
  wager: number;
  /** "open" while it waits for an answer. "accepted" once both wagers are held and it is waiting for its draft. */
  state: "open" | "accepted";
  /** Open only: true when the offer on the table is waiting for this player's answer. False once accepted. */
  yourTurn: boolean;
  /**
   * Open only: the moment the offer on the table lapses, in milliseconds. The screen counts down to this with
   * its own clock. Whether an answer is in time is still decided by the server. Null once accepted.
   */
  answerBy: number | null;
  /** When it was accepted, in milliseconds. Null while it is open. */
  acceptedAt: number | null;
}

/** The signed-in player's challenges. A player has at most one at a time (2.1), so at most one of the two is set. */
export interface MyChallenges {
  /** The challenge another player sent them. */
  incoming: MyChallenge | null;
  /** The challenge they sent. */
  outgoing: MyChallenge | null;
  /**
   * The two wager caps, and what the signed-in player has wagered and may still wager today (2.2), so a screen
   * can show them beside an offer or a counter-offer. A wager that is held right now is already counted.
   */
  wagerLimits: WagerLimits;
}

async function asMine(ctx: Reader, challenge: Doc<"challenges">, playerId: Id<"players">): Promise<MyChallenge> {
  const opponentId = otherPlayer(challenge, playerId) as Id<"players">;
  const opponent = await ctx.db.get(opponentId);
  return {
    id: challenge._id,
    opponent: { playerId: opponentId, displayName: opponent?.displayName ?? "" },
    size: challenge.size,
    wager: challenge.wager,
    state: challenge.state,
    yourTurn: challenge.state === "open" && challenge.awaitingId === playerId,
    answerBy: challenge.answerBy ?? null,
    acceptedAt: challenge.acceptedAt ?? null,
  };
}

/**
 * The signed-in player's incoming and outgoing challenge, with its state. A lapsed challenge is not shown.
 * Null when nobody is signed in or they have no player yet. Nobody can ask for a challenge they are not part of:
 * the player is always whoever is asking.
 */
export const mine = query({
  args: {},
  handler: async (ctx): Promise<MyChallenges | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const now = Date.now();
    const live = await liveChallengeOf(ctx, player._id, now);
    const shown = live && (await asMine(ctx, live, player._id));
    const sentIt = live?.challengerId === player._id;
    return {
      incoming: sentIt ? null : shown,
      outgoing: sentIt ? shown : null,
      wagerLimits: await wagerLimitsOf(ctx, player, now),
    };
  },
});

/**
 * The signed-in player's accepted challenge that is waiting for its draft, or null when they have none
 * (also when nobody is signed in). Both wagers are already held (2.4).
 */
export const waitingForDraft = query({
  args: {},
  handler: async (ctx): Promise<MyChallenge | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const accepted = await acceptedChallengeOf(ctx, player._id);
    return accepted && (await asMine(ctx, accepted, player._id));
  },
});

/** Loads the other player of a challenge for a change. A day of theirs that ended seconds ago is closed first. */
async function otherPlayerForChange(ctx: MutationCtx, challenge: Doc<"challenges">, you: Doc<"players">) {
  const saved = await ctx.db.get(otherPlayer(challenge, you._id) as Id<"players">);
  if (!saved) throw new Error("A challenge must have two players.");
  return moveToToday(ctx, saved);
}

/** The signed-in player's challenge with this id. A missing one and someone else's are refused in the same words. */
async function challengeForChange(ctx: MutationCtx, you: Doc<"players">, id: string): Promise<Doc<"challenges">> {
  const challengeId = ctx.db.normalizeId("challenges", id);
  const challenge = challengeId && (await ctx.db.get(challengeId));
  if (!challenge || (challenge.challengerId !== you._id && challenge.challengedId !== you._id)) {
    throw new ConvexError(NO_SUCH_CHALLENGE);
  }
  return challenge;
}

/**
 * Sends a challenge to another player: a size and a wager (2.2). The challenger is whoever is signed in.
 * Nothing is paid or held. The other player has `offerSeconds` to answer (2.3).
 */
export const send = mutation({
  args: { playerId: v.string(), size: v.number(), wager: v.number() },
  handler: async (ctx, { playerId, size, wager }): Promise<{ challengeId: Id<"challenges">; answerBy: number }> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const theirId = ctx.db.normalizeId("players", playerId);
    const saved = theirId && (await ctx.db.get(theirId));
    if (!saved) throw new ConvexError(NO_SUCH_PLAYER);
    const they = saved._id === you._id ? you : await moveToToday(ctx, saved);

    const offer: Offer = { size, wager };
    const yours = await contenderOf(ctx, you, now, isOnlineNow);
    const refusal = challengeRefusal(yours, await contenderOf(ctx, they, now, isOnlineNow), offer, CHALLENGE_SETTINGS);
    if (refusal) throw new ConvexError(sentenceFor(refusal, { you: yours, name: they.displayName, offer }));

    // A lapsed challenge leaves no record (2.3). Nothing removed it when its time ran out, so it is removed here.
    for (const player of [you, they]) {
      for (const old of await challengesOf(ctx, player._id)) if (hasLapsed(old, now)) await ctx.db.delete(old._id);
    }

    const challenge = {
      challengerId: you._id,
      challengedId: they._id,
      size,
      wager,
      state: "open",
      awaitingId: they._id,
      answerBy: answerBy(now, CHALLENGE_SETTINGS),
    } satisfies Saved;
    challengeSchema.parse(challenge);
    return { challengeId: await ctx.db.insert("challenges", challenge), answerBy: challenge.answerBy };
  },
});

/**
 * Accepts the offer on the table (2.3). `wager` is the wager the player was looking at: if a counter-offer
 * arrived in between, nothing is agreed and they are asked to look again.
 *
 * This is the one moment energy moves. The wager is taken from both players at once and held, so it cannot be
 * spent elsewhere, and it is written down as spent for both (2.4). From here the challenge waits for its draft.
 */
export const accept = mutation({
  args: { challengeId: v.string(), wager: v.number() },
  handler: async (
    ctx,
    { challengeId, wager },
  ): Promise<{ challengeId: Id<"challenges">; size: number; wager: number; acceptedAt: number }> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const challenge = await challengeForChange(ctx, you, challengeId);
    const they = await otherPlayerForChange(ctx, challenge, you);
    const offer: Offer = { size: challenge.size, wager: challenge.wager };
    const yours = await contenderOf(ctx, you, now, isOnlineNow);
    const facts: Facts = { you: yours, name: they.displayName, offer };

    const refusal = acceptRefusal(challenge, you._id, wager, now);
    if (refusal) throw new ConvexError(sentenceFor(refusal, facts));
    // Up to a minute has passed since the offer was made, so everything about the two players is checked again.
    const notReady = readyRefusal(yours, await contenderOf(ctx, they, now, isOnlineNow), offer, CHALLENGE_SETTINGS);
    if (notReady) throw new ConvexError(sentenceFor(notReady, facts));

    const { challengerId, challengedId, size } = challenge;
    const accepted = { challengerId, challengedId, size, wager: challenge.wager, state: "accepted", acceptedAt: now } satisfies Saved;
    challengeSchema.parse(accepted);
    await ctx.db.replace(challenge._id, accepted);

    // Both wagers are held at once (2.4). A wager of zero moves nothing and writes nothing down.
    if (accepted.wager > 0) {
      for (const player of [you, they]) {
        await ctx.db.patch(player._id, { energy: player.energy - accepted.wager });
        await recordEnergy(ctx, player, { spent: accepted.wager });
      }
    }
    return { challengeId: challenge._id, size, wager: accepted.wager, acceptedAt: now };
  },
});

/** Declines the offer on the table (2.3). The challenge is removed. It costs nothing and leaves no record. */
export const decline = mutation({
  args: { challengeId: v.string() },
  handler: async (ctx, { challengeId }): Promise<null> => {
    const you = await playerForChange(ctx);
    const challenge = await challengeForChange(ctx, you, challengeId);
    const refusal = answerRefusal(challenge, you._id, Date.now());
    if (refusal) throw new ConvexError(await sentenceAbout(ctx, refusal, challenge, you));
    await ctx.db.delete(challenge._id);
    return null;
  },
});

/**
 * Counters the offer on the table with a different wager (2.3). Only the wager changes: the size stays as first
 * offered. The offer goes back to the other player, who has a fresh `offerSeconds` and the same three choices.
 * Nothing is paid or held.
 */
export const counter = mutation({
  args: { challengeId: v.string(), wager: v.number() },
  handler: async (ctx, { challengeId, wager }): Promise<{ answerBy: number }> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const challenge = await challengeForChange(ctx, you, challengeId);
    const they = await otherPlayerForChange(ctx, challenge, you);
    const yours = await contenderOf(ctx, you, now, isOnlineNow);

    const refusal = counterRefusal(challenge, yours, await contenderOf(ctx, they, now, isOnlineNow), wager, now, CHALLENGE_SETTINGS);
    if (refusal) {
      throw new ConvexError(sentenceFor(refusal, { you: yours, name: they.displayName, offer: { size: challenge.size, wager } }));
    }

    const { challengerId, challengedId, size } = challenge;
    const countered = {
      challengerId,
      challengedId,
      size,
      wager,
      state: "open",
      awaitingId: they._id,
      answerBy: answerBy(now, CHALLENGE_SETTINGS),
    } satisfies Saved;
    challengeSchema.parse(countered);
    await ctx.db.replace(challenge._id, countered);
    return { answerBy: countered.answerBy };
  },
});

/**
 * Takes back the offer on the table. Only the player who made that offer can, and only while it waits for its
 * answer. The challenge is removed. It costs nothing and leaves no record, the same as a decline (2.3).
 */
export const withdraw = mutation({
  args: { challengeId: v.string() },
  handler: async (ctx, { challengeId }): Promise<null> => {
    const you = await playerForChange(ctx);
    const challenge = await challengeForChange(ctx, you, challengeId);
    const refusal = withdrawRefusal(challenge, you._id, Date.now());
    if (refusal) throw new ConvexError(await sentenceAbout(ctx, refusal, challenge, you));
    await ctx.db.delete(challenge._id);
    return null;
  },
});

/** The sentence for a refusal that needs nothing about the two players but the other one's name. */
async function sentenceAbout(
  ctx: MutationCtx,
  refusal: AcceptRefusal | WithdrawRefusal,
  challenge: Doc<"challenges">,
  you: Doc<"players">,
): Promise<string> {
  const they = await otherPlayerForChange(ctx, challenge, you);
  const { size, wager } = challenge;
  return sentenceFor(refusal, { you: await contenderOf(ctx, you, Date.now(), isOnlineNow), name: they.displayName, offer: { size, wager } });
}

/** An accepted challenge: the two players, the size, the agreed wager and when it was accepted. */
export type AcceptedChallenge = Doc<"challenges"> & { state: "accepted"; acceptedAt: number };

/**
 * THE HAND-OFF to the draft (#200) and the match (#63). A player's accepted challenge, or null when they have none.
 *
 * The draft starts from this row. It holds everything agreed: `challengerId` and `challengedId` are the two
 * players, `size` is how many creatures each brings, `wager` is the energy already taken from EACH of them and
 * held (so the pot is twice that), and `acceptedAt` is the moment leaving became a forfeit (2.4).
 *
 * While this row exists neither player can send, receive or accept another challenge (2.1). So whatever ends
 * the match (a win, a forfeit, a missed pick) must also end this row and pay out the held wagers (2.6).
 * The coin flip for who is player A does not depend on who challenged (2.5, 2.7).
 */
export async function acceptedChallengeOf(ctx: Reader, playerId: Id<"players">): Promise<AcceptedChallenge | null> {
  const found = (await challengesOf(ctx, playerId)).find((challenge) => challenge.state === "accepted");
  return (found as AcceptedChallenge | undefined) ?? null;
}

/**
 * THE way a tournament match is reached (card #65, section 3.3). Joining the tournament was the agreement, so
 * there is no offer and no answer: `accept` saves an accepted challenge between the two players at once, with
 * no wager. Nothing is held, no energy moves, and neither wager cap is read or used up. From there it is an
 * accepted challenge like any other, so the draft, the match, the forfeits and the record apply unchanged.
 *
 * Both players must be free in the same way, and are told so in the same words, as for any challenge (2.1).
 * `refusal` is why `you` may not start a match with `they` right now, or null; `accept` refuses with it too.
 * The size is not checked: a player who cannot field a full team forfeits in the draft (3.3).
 * Both players must already be as they are today. `isOnline` is as for `contenderOf`.
 */
export async function matchWithoutWager(
  ctx: QueryCtx,
  you: Doc<"players">,
  they: Doc<"players">,
  size: number,
  now: number,
  isOnline: OnlineCheck,
) {
  const yours = await contenderOf(ctx, you, now, isOnline);
  const stopped = whoRefusal(yours, await contenderOf(ctx, they, now, isOnline));
  const refusal = stopped && sentenceFor(stopped, { you: yours, name: they.displayName, offer: { size, wager: 0 } });
  const accept = async ({ db }: Pick<MutationCtx, "db">): Promise<Id<"challenges">> => {
    if (refusal) throw new ConvexError(refusal);
    const accepted = { challengerId: you._id, challengedId: they._id, size, wager: 0, state: "accepted", acceptedAt: now } satisfies Saved;
    challengeSchema.parse(accepted);
    return db.insert("challenges", accepted);
  };
  return { refusal, accept };
}
