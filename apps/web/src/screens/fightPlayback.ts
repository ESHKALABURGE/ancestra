// The timing of a fight, in one place. The server answers with how things stand AFTER every move it played; the
// screen plays those moves one by one. Until a blow lands, everything it changes is still shown as it was: the Health
// bar, the effects, the grey of a beaten creature, and that the fight is over.
//
// Mana goes along with it. A creature's turn begins with what it gains, then its move starts and is paid for, then the
// move lands and may give mana to others. Rest is a move that only gives mana.
//
// A burn does its damage as a turn begins. It gets a number of its own there, apart from the hit that started it.
//
// A move of the other side is announced first: who acts, with which card and on whom. The sign does not wait until the
// effect of the blow before it is gone, so there is as much time to read and less to wait. And nothing at all is played
// while the fight still opens (`opening`): everybody stands there as they arrived.
import { useCallback, useEffect, useRef, useState } from "react";
import { STARTING_BATTLE_SETTINGS } from "../../../../packages/game-rules/src/battle/settings.ts";
import type { BattleEvent } from "../../../../packages/game-rules/src/battle/state.ts";

/** How long the screen takes for the moments that are not a blow, in milliseconds. */
export const FIGHT_PACE = {
  /** A creature gains its mana, and then its move starts. */
  gain: 420,
  /** A round ends: everybody's burns and healing are seen together, and the number of the next one. */
  round: 1300,
  /** The same for the other side, with the time to read what is coming. */
  announce: 850,
  /** After a blow, when a move of the other side comes next: its sign is up this long after the hit, while the effect fades. */
  tellAhead: 450,
  /** A creature rests. */
  rest: 900,
};

/**
 * How long the sign of a move is still up before the move starts, when it has been there for `told` milliseconds already.
 * What was read is not waited for again, but the mana that is gained is still seen.
 */
export const signLasts = (told?: number): number => (told === undefined ? FIGHT_PACE.announce : Math.max(FIGHT_PACE.gain, FIGHT_PACE.announce - told));

/** What playing needs to know of a move: which one it is, who it touches, and when it lands. */
export interface PlayedBeat {
  key: number;
  targetIds: readonly string[];
  impactMs: number;
}

/** What a creature on the stage has that a move can change. */
export interface Playable {
  id: string;
  health: number;
  fullHealth: number;
  /** The mana it holds, and what a full bar holds. */
  mana: number;
  fullMana: number;
  defeated: boolean;
  effects: readonly unknown[];
  /** Its skills, for what they cost. A skill nobody has seen says nothing about that. */
  skills: readonly object[];
}

/** A number for each creature, by its id. */
type Amounts = Readonly<Record<string, number>>;
type Healths = Amounts;

/** Damage that a burn, a poison or sudden death does to a creature as a round ends. */
export interface Tick {
  kind: "burn" | "poison" | "suddenDeath" | null;
  amount: number;
}
/** What changes at one moment: the mana each creature holds after it, how much of that is new, and what burns did. */
export interface ManaMoment {
  mana: Amounts;
  gained: Amounts;
  ticks?: Readonly<Record<string, readonly Tick[]>>;
  /** The round that starts at this moment, when one does. */
  round?: number;
}
/** The mana of one move: gained as turns begin on the way to it, held once it is paid for, and given by it. */
export interface ManaStep {
  before: ManaMoment;
  paid: Amounts;
  hit: ManaMoment;
}
const NO_MANA: ManaMoment = { mana: {}, gained: {} };
export const NO_MANA_STEP: ManaStep = { before: NO_MANA, paid: {}, hit: NO_MANA };

/** One move being played: the Health that changed on the way to it (burn, sudden death), what it does itself, and the mana. */
export interface PlayStep<Beat> {
  key: number;
  /** Nothing for Rest: no blow flies. */
  beat: Beat | null;
  /** Who rests, when it is that. */
  restsId?: string;
  before: Healths;
  hit: Healths;
  mana: ManaStep;
  /** Who makes the move, and whether it is announced before it starts. */
  byId?: string;
  announced?: boolean;
  /** The round it is played in. */
  round?: number;
}

/** A round that has just started, to say so once. A new one has another key. */
export interface RoundStarts {
  key: number;
  round: number;
}

/** A gain to show, once. A new one of the same creature has another key. */
export interface ManaGain {
  key: number;
  amount: number;
}

/** The burns of each creature that are seen last, once. New ones have another key. */
export type Ticks = Readonly<Record<string, { key: number; list: readonly Tick[] }>>;

export interface Play<Beat, Creature> {
  fightId: string | null;
  eventCount: number;
  lastKey: number;
  /** The move on the stage, then the ones that wait. */
  steps: readonly PlayStep<Beat>[];
  /** The first move has started: what was gained before it has been seen, and it is paid for. */
  started: boolean;
  landed: boolean;
  /** The creatures as they were shown when the newest moves arrived, and the Health that has changed since. */
  held: readonly Creature[];
  health: Healths;
  /** The mana shown while moves are played, the mana that changes once all have been, and the last gain of each creature. */
  mana: Amounts;
  after: ManaMoment;
  gains: Readonly<Record<string, ManaGain>>;
  ticks: Ticks;
  roundStarts: RoundStarts | null;
  /** Counts the gains and burns that were seen, for their keys. */
  lastGain: number;
  /** What the server said last: each creature's mana, and whose turn it is. */
  serverMana: Amounts;
  turnId: string | null;
}

const manaOf = (creatures: readonly Playable[]): Amounts => Object.fromEntries(creatures.map(({ id, mana }) => [id, mana]));

/** A fight as it is met: the server's answer, with nothing to play. */
export const nothingToPlay = <Beat, Creature extends Playable>(fightId: string | null, eventCount: number, creatures: readonly Creature[], turnId: string | null): Play<Beat, Creature> => ({
  fightId,
  eventCount,
  lastKey: 0,
  steps: [],
  started: false,
  landed: false,
  held: creatures,
  health: {},
  mana: manaOf(creatures),
  after: NO_MANA,
  gains: {},
  ticks: {},
  roundStarts: null,
  lastGain: 0,
  serverMana: manaOf(creatures),
  turnId,
});

/** Things that happen between two moves. */
const TURN_BEGINS: ReadonlySet<string> = new Set(["roundEnded", "damageOverTime", "suddenDeathDamage", "recovery", "turnLost"]);

/** A move that is played: a skill, the plain attack, or Rest. */
const isMove = ({ type }: { type: string }) => type === "skillUsed" || type === "rested";

/** For every move among the events, in order, the round it was played in. `round` is the one being played after them all. */
export function roundsOfMoves(events: readonly { type: string }[], round: number): number[] {
  let now = round - events.filter(({ type }) => type === "roundEnded").length;
  const rounds: number[] = [];
  for (const event of events) {
    if (event.type === "roundEnded") now += 1;
    if (isMove(event)) rounds.push(Math.max(1, now));
  }
  return rounds;
}

/** For every move among the events, in order, whose Health it changes and to what. */
export function healthSteps(events: readonly { type: string }[]): { before: Healths; hit: Healths }[] {
  const steps: { before: Healths; hit: Healths }[] = [];
  let before: Record<string, number> = {};
  let hit: Record<string, number> | null = null;
  for (const event of events) {
    if (isMove(event)) {
      hit = {};
      steps.push({ before, hit });
      before = {};
      continue;
    }
    if (TURN_BEGINS.has(event.type)) hit = null;
    if ("healthLeft" in event && typeof event.healthLeft === "number" && "targetId" in event && typeof event.targetId === "string") {
      (hit ?? before)[event.targetId] = event.healthLeft;
    }
  }
  return steps;
}

/** What a creature pays for a skill. The plain attack is on no creature's list, and costs nothing. */
const costFor = (creature: Playable | undefined, skillId: string): number => {
  const skill = creature?.skills.find((one) => "skillId" in one && one.skillId === skillId);
  return skill && "cost" in skill && typeof skill.cost === "number" ? skill.cost : 0;
};

/**
 * When each creature's mana changes. The events say what a skill or Rest gives. What a creature gains as its turn
 * begins has no event of its own (docs/design/battle.md 7.2), and a boss may gain more than others, so it is worked out
 * from the server's own numbers: what it held before (`was`), what it holds now, and what it paid.
 */
export function manaSteps(
  events: readonly { type: string }[],
  creatures: readonly Playable[],
  was: { mana: Amounts; turnId: string | null },
  turnId: string | null,
): { steps: ManaStep[]; after: ManaMoment } {
  interface Moment {
    mana: Record<string, number>;
    gained: Record<string, number>;
    ticks?: Record<string, Tick[]>;
    round?: number;
  }
  const moment = (): Moment => ({ mana: {}, gained: {} });
  type Change = { at: Moment; id: string } & ({ is: "turn" } | { is: "paid"; cost: number } | { is: "given"; amount: number; left: number });
  const changes: Change[] = [];
  const steps: { before: Moment; paid: Record<string, number>; hit: Moment }[] = [];
  let coming = moment();
  let first = true;
  const turnOf = (id: string) => {
    // The creature the events begin with was already choosing: it has had the mana of this turn.
    if (!first || id !== was.turnId) changes.push({ at: coming, id, is: "turn" });
    first = false;
  };
  for (const event of events as readonly BattleEvent[]) {
    if (event.type === "roundEnded") coming.round = event.round + 1;
    if (event.type === "suddenDeathDamage") ((coming.ticks ??= {})[event.targetId] ??= []).push({ kind: "suddenDeath", amount: event.amount });
    if (event.type === "damageOverTime") ((coming.ticks ??= {})[event.targetId] ??= []).push({ kind: event.kind ?? null, amount: event.amount });
    if (event.type === "turnLost") turnOf(event.creatureId);
    if (event.type === "skillUsed" || event.type === "rested") {
      const id = event.type === "rested" ? event.creatureId : event.byId;
      turnOf(id);
      const paid = moment();
      const hit = moment();
      steps.push({ before: coming, paid: paid.mana, hit });
      coming = moment();
      if (event.type === "rested") changes.push({ at: hit, id, is: "given", amount: event.amount, left: event.manaLeft });
      else changes.push({ at: paid, id, is: "paid", cost: costFor(creatures.find((one) => one.id === id), event.skillId) });
    }
    if (event.type === "manaGained") changes.push({ at: steps.at(-1)?.hit ?? coming, id: event.targetId, is: "given", amount: event.amount, left: event.manaLeft });
  }
  if (turnId !== null) turnOf(turnId);

  for (const { id, mana: now, fullMana } of creatures) {
    const own = changes.filter((change) => change.id === id);
    let mana = was.mana[id] ?? STARTING_BATTLE_SETTINGS.mana.start;
    own.forEach((change, place) => {
      if (change.is === "paid") mana = Math.max(0, mana - change.cost);
      if (change.is === "given") mana = change.left;
      if (change.is === "turn") {
        // Up to the next number the server did say, whatever is not explained by paying was gained in the turns between.
        const rest = own.slice(place);
        const known = rest.findIndex(({ is }) => is === "given");
        const between = known < 0 ? rest : rest.slice(0, known);
        const said = rest[known];
        const end = said?.is === "given" ? said.left - said.amount : now;
        const paid = between.reduce((sum, one) => sum + (one.is === "paid" ? one.cost : 0), 0);
        const turns = between.filter(({ is }) => is === "turn").length;
        const gained = Math.max(0, Math.min(fullMana - mana, Math.ceil((end - mana + paid) / turns)));
        mana += gained;
        change.at.gained[id] = (change.at.gained[id] ?? 0) + gained;
      }
      if (change.is === "given") change.at.gained[id] = (change.at.gained[id] ?? 0) + change.amount;
      change.at.mana[id] = mana;
    });
  }
  return { steps, after: coming };
}

const together = (one: ManaMoment, next: ManaMoment): ManaMoment => ({
  mana: { ...one.mana, ...next.mana },
  gained: Object.entries(next.gained).reduce<Amounts>((sum, [id, amount]) => ({ ...sum, [id]: (sum[id] ?? 0) + amount }), one.gained),
  ...((one.ticks || next.ticks) && { ticks: { ...one.ticks, ...next.ticks } }),
  ...((next.round ?? one.round) !== undefined && { round: next.round ?? one.round }),
});

const manaChanges = <Beat, Creature>(play: Play<Beat, Creature>, { mana, gained, ticks: burns = {}, round }: ManaMoment): Play<Beat, Creature> => {
  let { lastGain } = play;
  const gains = { ...play.gains };
  for (const [id, amount] of Object.entries(gained)) if (amount > 0) gains[id] = { key: (lastGain += 1), amount };
  const ticks = { ...play.ticks };
  for (const [id, list] of Object.entries(burns)) ticks[id] = { key: (lastGain += 1), list };
  const roundStarts = round === undefined ? play.roundStarts : { key: (lastGain += 1), round };
  return { ...play, mana: { ...play.mana, ...mana }, gains, ticks, roundStarts, lastGain };
};

/** The first move of a line begins: what happened on the way to it is seen now. Without one, the next turn has begun. */
const begin = <Beat, Creature>(play: Play<Beat, Creature>): Play<Beat, Creature> => {
  const [step] = play.steps;
  if (!step) return { ...manaChanges(play, play.after), after: NO_MANA, started: false, landed: false };
  const begun = manaChanges({ ...play, started: false, landed: false, health: { ...play.health, ...step.before } }, step.mana.before);
  // With nothing gained and nothing burned there is nothing to wait for.
  return begun.lastGain === play.lastGain && !step.announced ? moveStarts(begun) : begun;
};

/** The move starts, and is paid for. Rest gives its mana at the same moment. */
export const moveStarts = <Beat, Creature>(play: Play<Beat, Creature>): Play<Beat, Creature> => {
  const [step] = play.steps;
  if (play.started || !step) return play;
  const started = { ...play, started: true, mana: { ...play.mana, ...step.mana.paid } };
  return step.beat === null ? moveLands(started) : started;
};

/** New moves have come in. `shown` is what the stage shows at this moment; that stays until each blow lands. */
export function movesArrive<Beat, Creature>(
  play: Play<Beat, Creature>,
  eventCount: number,
  steps: readonly PlayStep<Beat>[],
  shown: readonly Creature[],
  after: ManaMoment = NO_MANA,
): Play<Beat, Creature> {
  if (play.steps.length === 0) {
    const next = { ...play, eventCount, steps, after, mana: play.serverMana };
    return begin(steps.length === 0 ? next : { ...next, held: shown, health: {} });
  }
  if (steps.length === 0) return { ...play, eventCount, after: together(play.after, after) };
  // What was to be seen after the moves that still play now comes before the first new one.
  const [first, ...others] = steps;
  const joined = { ...first, mana: { ...first.mana, before: together(play.after, first.mana.before) } };
  return { ...play, eventCount, steps: [...play.steps, joined, ...others], held: shown, health: {}, after };
}

export const moveLands = <Beat, Creature>(play: Play<Beat, Creature>): Play<Beat, Creature> => {
  if (play.landed || play.steps.length === 0) return play;
  const started = moveStarts(play);
  if (started.landed) return started;
  const [step] = started.steps;
  return manaChanges({ ...started, landed: true, health: { ...started.health, ...step.hit } }, step.mana.hit);
};

export const moveEnds = <Beat, Creature>(play: Play<Beat, Creature>): Play<Beat, Creature> => {
  if (play.steps.length === 0) return play;
  const landed = moveLands(play);
  return begin({ ...landed, steps: landed.steps.slice(1) });
};

/** Everything that was still to be played is over at once. */
export const playSkips = <Beat, Creature>(play: Play<Beat, Creature>): Play<Beat, Creature> => begin({ ...play, steps: [] });

/** The creatures as the stage shows them now: the server's, without what a blow that has not landed yet will do. */
export function creaturesInPlay<Creature extends Playable>(creatures: readonly Creature[], play: Play<PlayedBeat, Playable>): readonly Creature[] {
  if (play.steps.length === 0) return creatures;
  const toLand = play.landed ? play.steps.slice(1) : play.steps;
  return creatures.map((server) => {
    const creature = { ...server, mana: play.mana[server.id] ?? server.mana };
    if (toLand.length === 0) return creature;
    const was = play.held.find(({ id }) => id === creature.id);
    const health = play.health[creature.id] ?? was?.health ?? creature.fullHealth;
    const touched = toLand.some(({ beat }) => beat?.targetIds.includes(creature.id));
    return { ...creature, health, defeated: health <= 0, effects: touched ? ((was?.effects ?? []) as Creature["effects"]) : creature.effects };
  });
}

/** The creatures as they arrive: nobody has moved, been hit or gained anything. */
const asTheyArrive = <Creature extends Playable>(creatures: readonly Creature[]): readonly Creature[] =>
  creatures.map((creature) => ({ ...creature, health: creature.fullHealth, mana: STARTING_BATTLE_SETTINGS.mana.start, defeated: false, effects: [] }));

const moverOf = (event: { type: string }): string | undefined => {
  if ("byId" in event && typeof event.byId === "string") return event.byId;
  return "creatureId" in event && typeof event.creatureId === "string" ? event.creatureId : undefined;
};

/** Everybody who has moved already while the fight still opens, each with its round. */
const openingMoves = (events: readonly { type: string }[], round: number) => {
  const rounds = roundsOfMoves(events, round);
  return events.filter(isMove).map((event, index) => ({ id: moverOf(event), round: rounds[index] }));
};

const prefersStillness = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Plays every newly arrived move. `beatsOf` turns new events into moves, one for each skill that was used; it is asked
 * only when the count goes up, and a new fight starts without playing anything. `playing` says that something is still
 * to be seen; for somebody who wants no motion there never is, and the result is there at once.
 */
export function useFightPlayback<Beat extends PlayedBeat, Creature extends Playable, Event extends { type: string }>({
  fightId,
  eventCount,
  events,
  creatures,
  turnId,
  round,
  beatsOf,
  first,
  opening = false,
  announces,
}: {
  fightId: string | null;
  eventCount: number;
  events: readonly Event[];
  creatures: readonly Creature[];
  /** Whose turn it is, once everything has been played. */
  turnId: string | null;
  /** The round being played, once everything has been played. */
  round: number;
  beatsOf: (fresh: Event[], nextKey: () => number) => Beat[];
  first: Beat | null;
  /** The fight still opens. What has happened in it already is played as soon as that is over. */
  opening?: boolean;
  /** Whether the moves of this creature are announced. */
  announces?: (creatureId: string) => boolean;
}) {
  /** A fight as it is met, or, while it opens, one in which nothing has happened yet. */
  const fresh = (): Play<Beat, Creature> => (opening ? nothingToPlay(fightId, 0, [], null) : nothingToPlay(fightId, eventCount, creatures, turnId));
  const [play, setPlay] = useState<Play<Beat, Creature>>(() => ({
    ...fresh(),
    ...(first && { steps: [{ key: first.key, beat: first, before: {}, hit: {}, mana: NO_MANA_STEP }], started: true }),
  }));
  const shownLast = useRef<readonly Creature[]>(creatures);

  // Worked out while rendering, not after it: otherwise the end of a move would be seen for a moment before it begins.
  let now = play;
  if (play.fightId !== null && play.fightId !== fightId) {
    now = fresh();
    setPlay(now);
  } else if (opening) {
    // It waits.
  } else if (play.eventCount !== eventCount || (play.turnId === null && turnId !== null)) {
    const news = eventCount > play.eventCount ? events.slice(play.eventCount - eventCount) : [];
    let { lastKey } = play;
    const nextKey = () => (lastKey += 1);
    const beats = beatsOf(news, nextKey);
    const health = healthSteps(news);
    const mana = manaSteps(news, creatures, { mana: play.serverMana, turnId: play.turnId }, turnId);
    const rounds = roundsOfMoves(news, round);
    const steps = news.filter(isMove).map((event, index) => {
      const beat = (event.type === "skillUsed" && beats.shift()) || null;
      const byId = moverOf(event);
      const rests = event.type === "rested" && "creatureId" in event ? { restsId: String(event.creatureId) } : {};
      return { key: beat?.key ?? nextKey(), beat, ...rests, ...health[index], mana: mana.steps[index], round: rounds[index], byId, announced: byId !== undefined && announces?.(byId) };
    });
    now = { ...movesArrive({ ...play, fightId, lastKey }, eventCount, steps, shownLast.current, mana.after), serverMana: manaOf(creatures), turnId };
    setPlay(now);
  }

  const still = prefersStillness();
  const step = now.steps[0];
  const shown = opening ? asTheyArrive(creatures) : still ? creatures : creaturesInPlay(creatures, now);
  useEffect(() => {
    shownLast.current = shown;
  });

  const key = step?.key;
  const impactMs = step?.beat?.impactMs;
  const announced = step?.announced;
  const { started, landed } = now;
  const roundTurns = step?.mana.before.round !== undefined;
  // The move that is announced while the one before it still fades, and since when.
  const [told, setTold] = useState<{ key: number; since: number } | null>(null);
  const coming = now.steps[1]?.announced ? now.steps[1] : undefined;
  const comingKey = coming?.key;
  useEffect(() => {
    if (!landed || comingKey === undefined) return;
    const timer = setTimeout(() => setTold({ key: comingKey, since: performance.now() }), FIGHT_PACE.tellAhead);
    return () => clearTimeout(timer);
  }, [key, landed, comingKey]);
  const toldSince = told?.key === key ? told?.since : undefined;
  const onSign = coming && told?.key === coming.key ? coming : step;
  useEffect(() => {
    if (key === undefined) return;
    const next = !started
      ? ([moveStarts, announced ? signLasts(toldSince === undefined ? undefined : performance.now() - toldSince) : roundTurns ? FIGHT_PACE.round : FIGHT_PACE.gain] as const)
      : impactMs === undefined
        ? ([moveEnds, FIGHT_PACE.rest] as const)
        : ([moveLands, impactMs] as const);
    const timer = setTimeout(() => setPlay(next[0]), next[1]);
    return () => clearTimeout(timer);
  }, [key, started, impactMs, announced, toldSince, roundTurns]);

  const done = useCallback(() => setPlay(moveEnds), []);
  const skip = useCallback(() => setPlay(playSkips), []);
  const resting = started && step?.restsId ? { key: step.key, id: step.restsId } : null;
  return {
    fx: (started && step?.beat) || null,
    /** Who is resting on the stage now. */
    resting,
    /** The move that is on the stage, from the moment it is announced. Without a beat it is Rest. */
    move: onSign?.byId === undefined ? null : { key: onSign.key, byId: onSign.byId, beat: onSign.beat },
    /** Who still has to be seen moving, before whoever the server says is next. While the fight opens, that is everybody who has moved. */
    ahead: (opening ? openingMoves(events, round) : now.steps.slice(onSign === step ? 0 : 1).map(({ byId, round: playedIn = round }) => ({ id: byId, round: playedIn }))).filter((one): one is { id: string; round: number } => one.id !== undefined),
    shown,
    gains: now.gains,
    ticks: now.ticks,
    roundStarts: now.roundStarts,
    playing: opening || (!still && step !== undefined),
    done,
    skip,
  };
}
