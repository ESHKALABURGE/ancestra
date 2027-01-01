import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { kitCss } from "../ui-kit/styles";
import type { BattleEvent } from "../../../../packages/game-rules/src/battle/state.ts";
import { creaturesInPlay, healthSteps, manaSteps, moveEnds, moveLands, movesArrive, moveStarts, nothingToPlay, NO_MANA_STEP, playSkips, useFightPlayback, type Play, type Playable, type PlayedBeat, type PlayStep } from "./fightPlayback";

const creature = (id: string, health: number, effects: string[] = [], mana = 5): Playable => ({ id, health, fullHealth: 100, mana, fullMana: 10, defeated: health === 0, effects, skills: [] });
const beat = (key: number, ...targetIds: string[]): PlayedBeat => ({ key, targetIds, impactMs: 700 });
const idle: Play<PlayedBeat, Playable> = nothingToPlay("f", 0, [], "mine");
const step = (of: PlayedBeat, hit: Record<string, number>): PlayStep<PlayedBeat> => ({ key: of.key, beat: of, before: {}, hit, mana: NO_MANA_STEP });
const seen = (creatures: readonly Playable[], play: Play<PlayedBeat, Playable>) => creaturesInPlay(creatures, play).map(({ id, health, defeated }) => `${id} ${health}${defeated ? " beaten" : ""}`);

describe("which move changes whose Health", () => {
  test("what a move does belongs to it, and what a turn begins with belongs to the move after it", () => {
    expect(
      healthSteps([
        { type: "skillUsed" },
        { type: "damage", targetId: "wild", healthLeft: 60 } as { type: string },
        { type: "damage", targetId: "wild", healthLeft: 40 } as { type: string },
        { type: "heal", targetId: "mine", healthLeft: 90 } as { type: string },
        { type: "damageOverTime", targetId: "wild", healthLeft: 35 } as { type: string },
        { type: "skillUsed" },
        { type: "damage", targetId: "mine", healthLeft: 70 } as { type: string },
      ]),
    ).toEqual([
      { before: {}, hit: { wild: 40, mine: 90 } },
      { before: { wild: 35 }, hit: { mine: 70 } },
    ]);
  });
});

describe("a blow is seen before what it did", () => {
  // The player beats the wild creature's friend, then the wild one hits back. The server sends both at once.
  const before = [creature("mine", 100), creature("wild", 30), creature("friend", 20)];
  const after = [creature("mine", 80, ["burn"]), creature("wild", 30), creature("friend", 0)];
  const start = movesArrive(idle, 4, [
    step(beat(1, "friend"), { friend: 0 }),
    step(beat(2, "mine"), { mine: 80 }),
  ], before);

  test("Health and the grey of a beaten creature wait for the blow, one move after the other", () => {
    expect(seen(after, start)).toEqual(["mine 100", "wild 30", "friend 20"]);
    const landed = moveLands(start);
    expect(seen(after, landed)).toEqual(["mine 100", "wild 30", "friend 0 beaten"]);
    const second = moveEnds(landed);
    expect(second.landed).toBe(false);
    expect(seen(after, second)).toEqual(["mine 100", "wild 30", "friend 0 beaten"]);
    expect(seen(after, moveLands(second))).toEqual(["mine 80", "wild 30", "friend 0 beaten"]);
    expect(moveEnds(moveLands(second)).steps).toEqual([]);
  });

  test("an effect is not on a creature before the move that brings it has landed", () => {
    expect(creaturesInPlay(after, moveEnds(start))[0].effects).toEqual([]);
    expect(creaturesInPlay(after, moveLands(moveEnds(start)))[0].effects).toEqual(["burn"]);
  });

  test("a move that ends before its blow was timed still counts, and skipping shows the server's answer at once", () => {
    expect(seen(after, moveEnds(start))).toEqual(["mine 100", "wild 30", "friend 0 beaten"]);
    expect(creaturesInPlay(after, playSkips(start))).toBe(after);
  });

  test("moves that arrive while one is playing wait behind it and do not take back what was seen", () => {
    const landed = moveLands(start);
    const more = movesArrive(landed, 6, [step(beat(3, "wild"), { wild: 10 })], creaturesInPlay(after, landed));
    const now = [creature("mine", 80), creature("wild", 10), creature("friend", 0)];
    expect(more.steps.map(({ key }) => key)).toEqual([1, 2, 3]);
    expect(more.landed).toBe(true);
    expect(seen(now, more)).toEqual(["mine 100", "wild 30", "friend 0 beaten"]);
  });

  test("events without a move, such as a lost turn, change nothing on the stage and are shown at once", () => {
    const quiet = movesArrive(idle, 1, [], before);
    expect(quiet.eventCount).toBe(1);
    expect(creaturesInPlay(after, quiet)).toBe(after);
  });
});

describe("mana goes along with the moves", () => {
  // MADE-UP TEST CONTENT: what each creature's skill costs. "Pour" gives mana to the whole team.
  const holds = (id: string, mana: number, cost = 4): Playable => ({ ...creature(id, 100, [], mana), skills: [{ skillId: "blow", cost }, { skillId: "pour", cost: 5 }, { hidden: true, key: "?" }] });
  const uses = (byId: string, skillId = "blow"): BattleEvent => ({ type: "skillUsed", byId, skillId, ex: false, targetId: null });
  const rests = (creatureId: string, amount: number, manaLeft: number): BattleEvent => ({ type: "rested", creatureId, amount, manaLeft });
  const gives = (targetId: string, amount: number, manaLeft: number): BattleEvent => ({ type: "manaGained", byId: "mine", skillId: "pour", targetId, amount, manaLeft });
  const arrive = (events: BattleEvent[], before: Playable[], after: Playable[], turnId: string | null, turnWas: string | null = "mine") => {
    const met: Play<PlayedBeat, Playable> = nothingToPlay("f", 0, before, turnWas);
    const { steps, after: last } = manaSteps(events, after, { mana: met.serverMana, turnId: turnWas }, turnId);
    const moves = events.filter(({ type }) => type === "skillUsed" || type === "rested");
    return movesArrive(met, events.length, steps.map((mana, index) => ({ key: index + 1, beat: moves[index].type === "rested" ? null : beat(index + 1), before: {}, hit: {}, mana })), before, last);
  };
  const held = (after: Playable[], play: Play<PlayedBeat, Playable>) => Object.fromEntries(creaturesInPlay(after, play).map(({ id, mana }) => [id, mana]));
  const shownGains = (play: Play<PlayedBeat, Playable>) => Object.fromEntries(Object.entries(play.gains).map(([id, { amount }]) => [id, amount]));

  test("a move is paid for when it starts; the next creature first gains its mana, then pays", () => {
    const after = [holds("mine", 3), holds("wild", 1)];
    // Mine had 5 and uses a skill of 4. The wild one had 3, gains 2, pays 4. Then it is mine again: 2 more.
    const first = arrive([uses("mine"), uses("wild")], [holds("mine", 5), holds("wild", 3)], after, "mine");
    expect(first.started).toBe(true);
    expect(held(after, first)).toEqual({ mine: 1, wild: 3 });
    expect(shownGains(first)).toEqual({});
    const turn = moveEnds(moveLands(first));
    expect(turn.started).toBe(false);
    expect(held(after, turn)).toEqual({ mine: 1, wild: 5 });
    expect(shownGains(turn)).toEqual({ wild: 2 });
    const paid = moveStarts(turn);
    expect(held(after, paid)).toEqual({ mine: 1, wild: 1 });
    const done = moveEnds(paid);
    expect(held(after, done)).toEqual({ mine: 3, wild: 1 });
    expect(shownGains(done)).toEqual({ wild: 2, mine: 2 });
  });

  test("a gain is shown once: its key stays the same until the creature gains again", () => {
    const after = [holds("mine", 3), holds("wild", 1)];
    const turn = moveEnds(arrive([uses("mine"), uses("wild")], [holds("mine", 5), holds("wild", 3)], after, "mine"));
    const { key } = turn.gains.wild;
    const later = moveEnds(moveLands(moveStarts(turn)));
    expect(later.gains.wild.key).toBe(key);
    // Nothing new has come in: ending or skipping again adds nothing.
    expect(playSkips(moveEnds(later)).gains).toEqual(later.gains);
    // Opened again in the middle of a fight, there is nothing to show.
    expect(nothingToPlay("f", 9, after, "mine").gains).toEqual({});
  });

  test("Rest gives its mana at once, and no blow flies", () => {
    const after = [holds("mine", 9), holds("wild", 5)];
    const rest = arrive([rests("mine", 2, 7)], [holds("mine", 5), holds("wild", 5)], after, "mine");
    expect(rest.steps[0].beat).toBeNull();
    expect(held(after, rest)).toEqual({ mine: 7, wild: 5 });
    expect(shownGains(rest)).toEqual({ mine: 2 });
    const next = moveEnds(rest);
    expect(held(after, next)).toEqual({ mine: 9, wild: 5 });
    expect(next.gains.mine.key).not.toBe(rest.gains.mine.key);
  });

  test("a skill that gives mana to the team shows it for each teammate, when it lands", () => {
    const after = [holds("mine", 3), holds("friend", 7), holds("other", 10)];
    const pour = arrive([uses("mine", "pour"), gives("friend", 3, 7), gives("other", 1, 10)], [holds("mine", 6), holds("friend", 4), holds("other", 9)], after, "mine");
    expect(held(after, pour)).toEqual({ mine: 1, friend: 4, other: 9 });
    expect(shownGains(pour)).toEqual({});
    expect(shownGains(moveLands(pour))).toEqual({ friend: 3, other: 1 });
    expect(held(after, moveLands(pour))).toEqual({ mine: 1, friend: 7, other: 10 });
  });

  test("a boss that gains more, a bar that is nearly full and a turn lost to a stun all come out of the server's numbers", () => {
    expect(manaSteps([uses("mine"), uses("wild")], [holds("mine", 3), holds("wild", 2)], { mana: { mine: 5, wild: 3 }, turnId: "mine" }, "mine").steps[1].before).toEqual({ mana: { wild: 6 }, gained: { wild: 3 } });
    // From 9 there is room for one. It pays 4 and gains 2 on the turn after that.
    const { steps, after } = manaSteps([uses("mine"), uses("wild")], [holds("mine", 1), holds("wild", 8)], { mana: { mine: 5, wild: 9 }, turnId: "mine" }, "wild");
    expect([steps[1].before.gained, steps[1].paid, after]).toEqual([{ wild: 1 }, { wild: 6 }, { mana: { wild: 8 }, gained: { wild: 2 } }]);
    const ranOut: BattleEvent = { type: "turnLost", creatureId: "mine", reason: "timedOut" };
    const lost: BattleEvent = { type: "turnLost", creatureId: "wild", reason: "stun" };
    expect(manaSteps([uses("mine"), lost], [holds("mine", 3), holds("wild", 5)], { mana: { mine: 5, wild: 3 }, turnId: "mine" }, "mine").after.gained).toEqual({ wild: 2, mine: 2 });
    // Running out of time gives nothing: the turn had already begun.
    expect(manaSteps([ranOut], [holds("mine", 5), holds("wild", 5)], { mana: { mine: 5, wild: 3 }, turnId: "mine" }, "wild").after.gained).toEqual({ wild: 2 });
  });

  test("a burn has a number of its own, as the turn begins and apart from the hit that lit it", () => {
    const burns = (targetId: string, kind?: "burn" | "poison"): BattleEvent => ({ type: "damageOverTime", byId: "mine", skillId: "blow", targetId, ...(kind && { kind }), amount: 14, absorbed: 0, healthLost: 14, healthLeft: 60, defeated: false }) as BattleEvent;
    const hit = { type: "damage", byId: "mine", skillId: "blow", targetId: "wild", amount: 15, lucky: false, absorbed: 0, healthLost: 15, healthLeft: 74, defeated: false } as BattleEvent;
    const after = [holds("mine", 3), holds("wild", 1)];
    const play = arrive([uses("mine"), hit, burns("wild", "burn"), uses("wild"), burns("mine", "poison")], [holds("mine", 5), holds("wild", 3)], after, "mine");
    expect(moveLands(play).ticks).toEqual({});
    const turn = moveEnds(play);
    expect(turn.ticks.wild.list).toEqual([{ kind: "burn", amount: 14 }]);
    const done = moveEnds(turn);
    expect(done.ticks.mine.list).toEqual([{ kind: "poison", amount: 14 }]);
    // The first one is not shown a second time.
    expect(done.ticks.wild.key).toBe(turn.ticks.wild.key);
  });

  test("the first creature of a new fight is seen gaining its mana too", () => {
    expect(manaSteps([], [holds("mine", 5), holds("wild", 3)], { mana: {}, turnId: null }, "mine").after).toEqual({ mana: { mine: 5 }, gained: { mine: 2 } });
  });

  test("what comes in while a move plays is seen after it, and loses no gain", () => {
    const playing = arrive([uses("mine")], [holds("mine", 5), holds("wild", 3)], [holds("mine", 1), holds("wild", 5)], "wild");
    const after = [holds("mine", 3), holds("wild", 1)];
    const mana = manaSteps([uses("wild")], after, { mana: { mine: 1, wild: 5 }, turnId: "wild" }, "mine");
    const more = movesArrive(playing, 2, [{ key: 9, beat: beat(9), before: {}, hit: {}, mana: mana.steps[0] }], [], mana.after);
    const turn = moveEnds(more);
    expect([held(after, turn), shownGains(turn)]).toEqual([{ mine: 1, wild: 5 }, { wild: 2 }]);
    expect(held(after, moveStarts(turn))).toEqual({ mine: 1, wild: 1 });
  });
});

test("the fight is over on the screen only once nothing is left to play", () => {
  const Probe = ({ first }: { first: PlayedBeat | null }) => {
    const { playing } = useFightPlayback({ fightId: "f", eventCount: 3, events: [], creatures: [], turnId: null, round: 1, beatsOf: () => [], first });
    return <p>{playing ? "playing" : "over"}</p>;
  };
  expect(renderToStaticMarkup(<Probe first={beat(1, "wild")} />)).toBe("<p>playing</p>");
  // Opened again after it ended: nothing is played and the result is there.
  expect(renderToStaticMarkup(<Probe first={null} />)).toBe("<p>over</p>");
});

test("the flash, the number and the shake all wait for the same moment, and the push of the creature too (fightMoves.test.ts)", () => {
  expect(kitCss).toMatch(/\.anc-creature--anim-hit \{ animation: anc-creature-hit 200ms steps\(4, end\) var\(--anc-hit-delay, 0ms\) 1; \}/);
  for (const name of ["anc-arena-shake-med", "anc-float-pop"]) {
    expect(kitCss, name).toMatch(new RegExp(`animation: ${name} [^;]*var\\(--anc-hit-delay`));
  }
});
