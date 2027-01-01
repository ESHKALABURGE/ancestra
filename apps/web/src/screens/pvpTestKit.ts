import type { HiddenCard } from "./matchWords";
import type { Challenge, ChallengeablePlayer, Challenges, DraftBegun, DraftView, MatchBegun, MatchView, RecordView } from "./pvpWords";

// FOR TESTS ONLY. MADE-UP TEST CONTENT, in the shape the server sends, shared by the tests of the PvP screens.
// Nothing here is game content and no screen imports it. The player reading the screen is Ada. The other
// player is Bea, and a third player is Cal.

/** A moment on this computer's own clock, so the times on a page read the same wherever the tests run. */
export const NOW = new Date(2027, 0, 15, 14, 3, 0).getTime();
export const SECOND = 1000;

type PlayerId = ChallengeablePlayer["playerId"];
export const ADA = { playerId: "player-ada" as PlayerId, displayName: "Ada" };
export const BEA = { playerId: "player-bea" as PlayerId, displayName: "Bea" };
export const CAL = { playerId: "player-cal" as PlayerId, displayName: "Cal" };

/** Text as it was written, where the markup spells an apostrophe or an ampersand its own way. */
const plain = (text: string) => text.replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
/** A page as a reader sees it: no tags, and one space wherever the markup had a gap. */
export const read = (html: string) => plain(html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
/** Every button in some markup: what it says, its spoken name if it has one, and whether it can be pressed. */
export const buttonsIn = (html: string) =>
  [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(([, attributes, inside]) => {
    const label = read(inside).trim();
    const name = /aria-label="([^"]*)"/.exec(attributes)?.[1];
    return { label, name: name === undefined ? undefined : plain(name), disabled: /\sdisabled(=|\s|$)/.test(attributes) };
  });
/** The buttons that can be pressed, by what they say. */
export const pressable = (html: string) => buttonsIn(html).filter((button) => !button.disabled).map((button) => button.label);

// ---------------------------------------------------------------------------------------------------------------
// The lobby
// ---------------------------------------------------------------------------------------------------------------

export const LIMITS: Challenges["wagerLimits"] = { perMatchCap: 30, perDayCap: 60, wageredToday: 25, leftToday: 35 };

export const listed = (who: typeof BEA, details: Partial<ChallengeablePlayer> = {}): ChallengeablePlayer => ({
  ...who,
  canChallenge: true,
  reason: null,
  busyUntil: null,
  sizes: [1, 2, 3],
  highestWager: 20,
  ...details,
});

/** An open offer with Bea that waits for Ada's answer. */
export const offer = (details: Partial<Challenge> = {}): Challenge => ({
  id: "challenge-1" as Challenge["id"],
  opponent: BEA,
  size: 3,
  wager: 10,
  state: "open",
  yourTurn: true,
  answerBy: NOW + 42 * SECOND,
  acceptedAt: null,
  ...details,
});

export const challenges = (details: Partial<Challenges> = {}): Challenges => ({ incoming: null, outgoing: null, wagerLimits: LIMITS, ...details });

type Contest = RecordView["recent"][number];
export const contest = (details: Partial<Contest> = {}): Contest => ({
  draftId: "draft-1" as Contest["draftId"],
  matchId: "match-1" as Contest["matchId"],
  opponent: BEA,
  result: "win",
  how: "played",
  forfeitedBy: [],
  size: 3,
  wager: 10,
  endedAt: NOW,
  ...details,
});

export const record = (details: Partial<RecordView> = {}): RecordView => ({
  player: ADA,
  yours: true,
  total: { wins: 8, losses: 1 },
  against: [
    { ...BEA, wins: 5, losses: 1 },
    { ...CAL, wins: 3, losses: 0 },
  ],
  recent: [],
  ...details,
});

// ---------------------------------------------------------------------------------------------------------------
// The draft
// ---------------------------------------------------------------------------------------------------------------

export type DraftCreature = DraftBegun["yourPicks"][number];
type DraftPart = DraftCreature["parts"][number];
/** A part the player may read. */
type ShownPart = Exclude<DraftPart, { hidden: true }>;

/** A "?" card, as the server sends a skill the player has not discovered: its body part and nothing about the skill. */
export const hiddenCard = (creatureId: string, part: HiddenCard["part"]): HiddenCard => ({ hidden: true, key: `hidden:${creatureId}:${part}`, part });

export const draftCreature = (id: string, className: string | null, parts: Partial<Record<DraftPart["part"], Partial<ShownPart> | HiddenCard>> = {}): DraftCreature => ({
  id: id as DraftCreature["id"],
  classId: className && `made-up-${className.toLowerCase()}`,
  className,
  parts: (["crown", "arms", "mantle", "tail"] as const).map((part): DraftPart => {
    const change = parts[part];
    if (change && "hidden" in change && change.hidden) return change;
    return {
      part,
      skillId: `made-up-${id}-${part}`,
      skill: { name: `Made-up ${className ?? "unknown"} ${part}`, effects: [{ effect: "strike", strength: 30 }] },
      ex: false,
      ...change,
    };
  }),
});

/** A 3v3 draft that is going. Bea is player A and has picked one creature. It is Ada's pick. */
export const draftGoing = (details: Partial<DraftBegun> = {}): DraftBegun => ({
  state: "going",
  draftId: "draft-1" as DraftBegun["draftId"],
  opponent: BEA,
  size: 3,
  wager: 10,
  playerA: BEA,
  playerB: ADA,
  youAre: "B",
  secret: false,
  order: ["A", "B", "B", "A", "A", "B"],
  picksMade: { A: 1, B: 0 },
  waitingFor: ["B"],
  yourPick: true,
  pickBy: NOW + 42 * SECOND,
  pickSeconds: 60,
  yourPicks: [],
  theirPicks: [draftCreature("b1", "Birch")],
  theirPool: [],
  canPick: [draftCreature("a1", "Alder"), draftCreature("a2", "Cedar", { arms: { ex: true } })],
  locked: [],
  forfeit: null,
  completedAt: null,
  ...details,
});

/** A 1v1 draft, where both pick in secret. Ada is player A. Nobody has picked. */
export const draftSecret = (details: Partial<DraftBegun> = {}): DraftBegun =>
  draftGoing({
    size: 1,
    playerA: ADA,
    playerB: BEA,
    youAre: "A",
    secret: true,
    order: null,
    picksMade: { A: 0, B: 0 },
    waitingFor: ["A", "B"],
    theirPicks: [],
    ...details,
  });

/** A draft that was forfeited, by the players and for the reasons given. `winner` is who takes the wagers, or null. */
export const draftForfeited = (
  by: NonNullable<DraftBegun["forfeit"]>["by"],
  winner: typeof BEA | null,
  details: Partial<DraftBegun> = {},
  saved = true,
): DraftBegun =>
  draftGoing({
    state: "forfeited",
    waitingFor: [],
    yourPick: false,
    pickBy: null,
    canPick: [],
    forfeit: { by, winnerId: winner && winner.playerId, at: saved ? NOW : null, saved },
    ...details,
  });

export const DRAFT_NOT_BEGUN: DraftView = { state: "notBegun", opponent: BEA, size: 3, wager: 10 };

// ---------------------------------------------------------------------------------------------------------------
// The match
// ---------------------------------------------------------------------------------------------------------------

export type MatchCreature = MatchBegun["creatures"][number];
/** A skill in a match that the player may read. A "?" card is `hiddenCard` above. */
export type MatchSkill = Exclude<MatchCreature["skills"][number], { hidden: true }>;
export type TurnMove = NonNullable<NonNullable<MatchBegun["turn"]>["moves"]>[number];

export const skill = (name: string, details: Partial<MatchSkill> = {}): MatchSkill => ({
  skillId: `made-up-${name.toLowerCase()}`,
  name: `Made-up ${name}`,
  part: "arms",
  ex: false,
  target: "oneEnemy",
  effects: [{ effect: "strike", strength: 30 }],
  cost: 2,
  ...details,
});
export const LASH = skill("Lash");
export const WAVE = skill("Wave", { part: "tail", target: "allEnemies", effects: [{ effect: "sweep", strength: 15 }], ex: true });
export const SHELL = skill("Shell", { part: "mantle", target: "self", effects: [{ effect: "shield", strength: 25, turns: 2 }], cost: 8 });
export const HUSH = skill("Hush", { part: "mantle", effects: [{ effect: "stun" }], cost: 2 });
export const asMove = (card: MatchSkill, targets: string[] | null): TurnMove => ({ ...card, targets });
export const PLAIN: TurnMove = {
  skillId: "plain-attack",
  name: "Plain attack",
  part: null,
  cost: 0,
  ex: false,
  target: "oneEnemy",
  effects: [{ effect: "strike", strength: 20 }],
  targets: ["b1", "b2"],
};

export const matchCreature = (id: string, side: MatchCreature["side"], className: string, details: Partial<MatchCreature> = {}): MatchCreature => ({
  id,
  side,
  yours: side === "A",
  classId: `made-up-${className.toLowerCase()}`,
  className,
  health: 110,
  fullHealth: 110,
  mana: 5,
  fullMana: 10,
  defeated: false,
  effects: [],
  skills: side === "A" ? [LASH, WAVE, SHELL] : [HUSH],
  ...details,
});

/** A 2v2 match that is going. Ada is player A, and it is her first creature's turn. */
export const matchGoing = (details: Partial<MatchBegun> = {}): MatchBegun => ({
  status: "going",
  matchId: "match-1" as MatchBegun["matchId"],
  playerA: ADA,
  playerB: BEA,
  youAre: "A",
  opponent: BEA,
  size: 2,
  wager: 10,
  startedAt: NOW - 60 * SECOND,
  creatures: [
    matchCreature("a1", "A", "Alder"),
    matchCreature("a2", "A", "Alder", { health: 40.5, effects: [{ kind: "shield", size: 20, turnsLeft: 2 }] }),
    matchCreature("b1", "B", "Birch"),
    matchCreature("b2", "B", "Birch", { health: 0, defeated: true }),
  ],
  turn: {
    creatureId: "a1",
    side: "A",
    yours: true,
    beganAt: NOW - 18 * SECOND,
    endsAt: NOW + 12 * SECOND,
    rest: { gives: 2 },
    moves: [asMove(LASH, ["b1", "b2"]), asMove(WAVE, null), PLAIN],
  },
  turnSeconds: 30,
  timedOutTurnsToForfeit: 3,
  timedOutTurnsInARow: { A: 1, B: 2 },
  upcomingTurns: ["a1", "b1", "a2", "a1"],
  upcomingRounds: [1, 1, 1, 2],
  round: 1,
  suddenDeath: { startsAfterRound: 10, share: 0 },
  tieBreakOrder: ["a1", "b1", "a2", "b2"],
  eventsFrom: 0,
  events: [],
  eventCount: 0,
  result: null,
  ...details,
});

/** The same match on Bea's turn: the server sends Ada no moves. */
export const matchOnTheirTurn = (details: Partial<MatchBegun> = {}): MatchBegun =>
  matchGoing({
    turn: { creatureId: "b1", side: "B", yours: false, beganAt: NOW - 18 * SECOND, endsAt: NOW + 12 * SECOND, rest: null, moves: null },
    upcomingTurns: ["b1", "a2", "a1"],
    upcomingRounds: [1, 1, 1],
    round: 1,
    suddenDeath: { startsAfterRound: 10, share: 0 },
    ...details,
  });

/** The same match once it is over, ended the way given. */
export const matchOver = (result: Partial<NonNullable<MatchBegun["result"]>> = {}, details: Partial<MatchBegun> = {}): MatchBegun =>
  matchGoing({
    status: "over",
    turn: null,
    timedOutTurnsInARow: null,
    upcomingTurns: [],
    upcomingRounds: [],
    round: 1,
    suddenDeath: { startsAfterRound: 10, share: 0 },
    result: { how: "played", winnerId: ADA.playerId, loserId: BEA.playerId, forfeitedBy: [], endedAt: NOW, youWon: true, ...result },
    ...details,
  });

export const MATCH_NOT_STARTED: MatchView = { status: "notStarted", opponent: BEA, size: 2, wager: 10 };
