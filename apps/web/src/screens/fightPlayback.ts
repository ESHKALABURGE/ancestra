// The timing of a fight, in one place. The server answers with how things stand AFTER every move it played; the
// screen plays those moves one by one. Until a blow lands, everything it changes is still shown as it was: the Health
// bar, the effects, the grey of a beaten creature, and that the fight is over.
import { useCallback, useEffect, useRef, useState } from "react";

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
  defeated: boolean;
  effects: readonly unknown[];
}

type Healths = Readonly<Record<string, number>>;

/** One move being played: the Health that changed on the way to it (burn, sudden death) and what it does itself. */
export interface PlayStep<Beat> {
  beat: Beat;
  before: Healths;
  hit: Healths;
}

export interface Play<Beat, Creature> {
  fightId: string | null;
  eventCount: number;
  lastKey: number;
  /** The move on the stage, then the ones that wait. */
  steps: readonly PlayStep<Beat>[];
  landed: boolean;
  /** The creatures as they were shown when the newest moves arrived, and the Health that has changed since. */
  held: readonly Creature[];
  health: Healths;
}

/** Things that happen when a turn begins, before its move. */
const TURN_BEGINS: ReadonlySet<string> = new Set(["damageOverTime", "suddenDeathDamage", "recovery", "turnLost"]);

/** For every move among the events, in order, whose Health it changes and to what. */
export function healthSteps(events: readonly { type: string }[]): { before: Healths; hit: Healths }[] {
  const steps: { before: Healths; hit: Healths }[] = [];
  let before: Record<string, number> = {};
  let hit: Record<string, number> | null = null;
  for (const event of events) {
    if (event.type === "skillUsed") {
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

/** The first move of a line begins: what happened on the way to it is seen now. */
const begin = <Beat, Creature>(play: Play<Beat, Creature>): Play<Beat, Creature> => ({
  ...play,
  landed: false,
  health: { ...play.health, ...play.steps[0]?.before },
});

/** New moves have come in. `shown` is what the stage shows at this moment; that stays until each blow lands. */
export function movesArrive<Beat, Creature>(
  play: Play<Beat, Creature>,
  eventCount: number,
  steps: readonly PlayStep<Beat>[],
  shown: readonly Creature[],
): Play<Beat, Creature> {
  if (steps.length === 0) return { ...play, eventCount };
  const waiting = play.steps.length > 0;
  const next = { ...play, eventCount, steps: [...play.steps, ...steps], held: shown, health: {} };
  return waiting ? next : begin(next);
}

export const moveLands = <Beat, Creature>(play: Play<Beat, Creature>): Play<Beat, Creature> =>
  play.landed || play.steps.length === 0 ? play : { ...play, landed: true, health: { ...play.health, ...play.steps[0].hit } };

export const moveEnds = <Beat, Creature>(play: Play<Beat, Creature>): Play<Beat, Creature> => {
  if (play.steps.length === 0) return play;
  const landed = moveLands(play);
  return begin({ ...landed, steps: landed.steps.slice(1) });
};

/** Everything that was still to be played is over at once. */
export const playSkips = <Beat, Creature>(play: Play<Beat, Creature>): Play<Beat, Creature> => ({ ...play, steps: [], landed: false });

/** The creatures as the stage shows them now: the server's, without what a blow that has not landed yet will do. */
export function creaturesInPlay<Creature extends Playable>(creatures: readonly Creature[], play: Play<PlayedBeat, Playable>): readonly Creature[] {
  const toLand = play.landed ? play.steps.slice(1) : play.steps;
  if (toLand.length === 0) return creatures;
  return creatures.map((creature) => {
    const was = play.held.find(({ id }) => id === creature.id);
    const health = play.health[creature.id] ?? was?.health ?? creature.fullHealth;
    const touched = toLand.some(({ beat }) => beat.targetIds.includes(creature.id));
    return { ...creature, health, defeated: health <= 0, effects: touched ? ((was?.effects ?? []) as Creature["effects"]) : creature.effects };
  });
}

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
  beatsOf,
  first,
}: {
  fightId: string | null;
  eventCount: number;
  events: readonly Event[];
  creatures: readonly Creature[];
  beatsOf: (fresh: Event[], nextKey: () => number) => Beat[];
  first: Beat | null;
}) {
  const [play, setPlay] = useState<Play<Beat, Creature>>(() => ({
    fightId,
    eventCount,
    lastKey: 0,
    steps: first ? [{ beat: first, before: {}, hit: {} }] : [],
    landed: false,
    held: creatures,
    health: {},
  }));
  const shownLast = useRef<readonly Creature[]>(creatures);

  // Worked out while rendering, not after it: otherwise the end of a move would be seen for a moment before it begins.
  let now = play;
  if (play.fightId !== fightId) {
    now = { ...play, fightId, eventCount, steps: [], landed: false, held: creatures, health: {} };
    setPlay(now);
  } else if (play.eventCount !== eventCount) {
    const fresh = eventCount > play.eventCount ? events.slice(play.eventCount - eventCount) : [];
    let { lastKey } = play;
    const beats = beatsOf(fresh, () => (lastKey += 1));
    const changes = healthSteps(fresh);
    now = movesArrive(
      { ...play, lastKey },
      eventCount,
      beats.map((beat, index) => ({ beat, before: changes[index]?.before ?? {}, hit: changes[index]?.hit ?? {} })),
      shownLast.current,
    );
    setPlay(now);
  }

  const still = prefersStillness();
  const beat = now.steps[0]?.beat ?? null;
  const shown = still ? creatures : creaturesInPlay(creatures, now);
  useEffect(() => {
    shownLast.current = shown;
  });

  const key = beat?.key;
  const impactMs = beat?.impactMs;
  useEffect(() => {
    if (key === undefined) return;
    const timer = setTimeout(() => setPlay(moveLands), impactMs);
    return () => clearTimeout(timer);
  }, [key, impactMs]);

  const done = useCallback(() => setPlay(moveEnds), []);
  const skip = useCallback(() => setPlay(playSkips), []);
  return { fx: beat, shown, playing: !still && beat !== null, done, skip };
}
