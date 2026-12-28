import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { kitCss } from "../ui-kit/styles";
import { creaturesInPlay, healthSteps, moveEnds, moveLands, movesArrive, playSkips, useFightPlayback, type Play, type Playable, type PlayedBeat } from "./fightPlayback";

const creature = (id: string, health: number, effects: string[] = []): Playable => ({ id, health, fullHealth: 100, defeated: health === 0, effects });
const beat = (key: number, ...targetIds: string[]): PlayedBeat => ({ key, targetIds, impactMs: 700 });
const idle: Play<PlayedBeat, Playable> = { fightId: "f", eventCount: 0, lastKey: 0, steps: [], landed: false, held: [], health: {} };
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
    { beat: beat(1, "friend"), before: {}, hit: { friend: 0 } },
    { beat: beat(2, "mine"), before: {}, hit: { mine: 80 } },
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
    const more = movesArrive(landed, 6, [{ beat: beat(3, "wild"), before: {}, hit: { wild: 10 } }], creaturesInPlay(after, landed));
    const now = [creature("mine", 80), creature("wild", 10), creature("friend", 0)];
    expect(more.steps.map((step) => step.beat.key)).toEqual([1, 2, 3]);
    expect(more.landed).toBe(true);
    expect(seen(now, more)).toEqual(["mine 100", "wild 30", "friend 0 beaten"]);
  });

  test("events without a move, such as a lost turn, change nothing on the stage and are shown at once", () => {
    const quiet = movesArrive(idle, 1, [], before);
    expect(quiet.eventCount).toBe(1);
    expect(creaturesInPlay(after, quiet)).toBe(after);
  });
});

test("the fight is over on the screen only once nothing is left to play", () => {
  const Probe = ({ first }: { first: PlayedBeat | null }) => {
    const { playing } = useFightPlayback({ fightId: "f", eventCount: 3, events: [], creatures: [], beatsOf: () => [], first });
    return <p>{playing ? "playing" : "over"}</p>;
  };
  expect(renderToStaticMarkup(<Probe first={beat(1, "wild")} />)).toBe("<p>playing</p>");
  // Opened again after it ended: nothing is played and the result is there.
  expect(renderToStaticMarkup(<Probe first={null} />)).toBe("<p>over</p>");
});

test("the flash, the push, the number and the shake all wait for the same moment", () => {
  expect(kitCss).toMatch(/\.anc-creature--anim-hit \{ animation: anc-creature-hit 200ms steps\(4, end\) var\(--anc-hit-delay, 0ms\) 1; \}/);
  for (const name of ["anc-hit-recoil-right", "anc-hit-recoil-left", "anc-arena-shake-med", "anc-float-pop"]) {
    expect(kitCss, name).toMatch(new RegExp(`animation: ${name} [^;]*var\\(--anc-hit-delay`));
  }
});
