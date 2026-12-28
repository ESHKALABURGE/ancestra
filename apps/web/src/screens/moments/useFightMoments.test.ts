import { beforeEach, expect, test, vi } from "vitest";
import type { Fighter } from "../FightStage";
import { forgetMoments, momentOver, noteFirstWin, nowShowing, stageIsUp, type Moment } from "./moments";
import { useFightMoments } from "./useFightMoments";

// There is no page here, so the two hooks it needs are played by hand: a render, then the effects whose inputs changed.
const hooks = vi.hoisted(() => ({ at: 0, slots: [] as { current?: unknown; deps?: readonly unknown[]; stop?: () => void }[], todo: [] as (() => void)[] }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: (initial: unknown) => (hooks.slots[hooks.at++] ??= { current: initial }),
  useEffect: (effect: () => (() => void) | void, deps: readonly unknown[]) => {
    const slot = (hooks.slots[hooks.at++] ??= {});
    if (slot.deps?.every((one, i) => Object.is(one, deps[i]))) return;
    slot.deps = deps;
    slot.stop?.();
    slot.stop = undefined;
    hooks.todo.push(() => (slot.stop = effect() || undefined));
  },
}));

type Fight = Parameters<typeof useFightMoments>[0];
const look = (fight: Fight) => {
  hooks.at = 0;
  useFightMoments(fight);
  hooks.todo.splice(0).forEach((run) => run());
};
const known = (skillId: string, name: string) => ({ skillId, name, part: "arms", ex: false, target: "oneEnemy", effects: [], cost: 1 }) as unknown as Fighter["skills"][number];
const hidden = { hidden: true, part: "arms", key: "?" } as unknown as Fighter["skills"][number];
const mine = { id: "m", side: "player", classId: "gravorn", className: "Gravorn", name: "Rok", skills: [known("a", "Made-up Fist")] };
const wild = (...skills: Fighter["skills"][number][]) => ({ id: "w", side: "wild", classId: "thalune", className: "Thalune", skills });
const going: Fight = { fightId: "f", live: true, playing: false, won: false, creatures: [mine, wild(hidden, hidden)], mine: "player", partsOf: () => [] };
const over: Fight = { ...going, live: false, won: true };

let down = () => {};
beforeEach(() => {
  down();
  hooks.slots = [];
  forgetMoments();
  down = stageIsUp();
});
/** Everything that is shown from here, one after the other. */
const all = () => {
  const shown: Moment[] = [];
  for (let one = nowShowing(); one; one = nowShowing()) {
    shown.push(one.moment);
    momentOver(one.key);
  }
  return shown;
};

test("a win is celebrated once, with the player's own team, and then what became EX", () => {
  look(going);
  const awards = [
    { creatureId: "m", skillId: "a", becameEx: true },
    { creatureId: "m", skillId: "a", becameEx: false },
  ];
  look({ ...over, exAwards: awards });
  look({ ...over, exAwards: [...awards] });
  expect(all()).toMatchObject([{ kind: "win", team: [{ name: "Rok" }] }, { kind: "ex", creature: "Rok", skill: { name: "Made-up Fist" } }]);
});

test("a fight that is opened again when it is over, a loss and a flight are not celebrated", () => {
  look(over);
  expect(all()).toEqual([]);
  look({ ...going, fightId: "g" });
  look({ ...over, fightId: "g", won: false });
  expect(all()).toEqual([]);
});

test("the win waits for the last move that is still to be seen", () => {
  look(going);
  look({ ...going, playing: true, won: true });
  expect(all()).toEqual([]);
  look(over);
  expect(all()).toMatchObject([{ kind: "win" }]);
});

test("a boss is a boss only the first time", () => {
  look({ ...going, bossId: "w" });
  noteFirstWin(true);
  look({ ...over, bossId: "w" });
  expect(all()).toMatchObject([{ kind: "boss", boss: { name: "Thalune" } }]);
  look({ ...going, bossId: "w", fightId: "h" });
  noteFirstWin(true);
  look({ ...over, bossId: "w", fightId: "h", creatures: [mine, { ...wild(), name: "Made-up Boss" }] });
  expect(all()).toMatchObject([{ kind: "boss", boss: { name: "Made-up Boss" } }]);
  look({ ...going, bossId: "w", fightId: "g" });
  look({ ...over, bossId: "w", fightId: "g" });
  expect(all()).toMatchObject([{ kind: "win" }]);
});

test("a match names the other player", () => {
  look({ ...going, against: "Alder" });
  look({ ...over, against: "Alder" });
  expect(all()).toMatchObject([{ kind: "match", against: "Alder" }]);
});

test("a skill is discovered when its move has been played, several at once are one moment, and it is told once", () => {
  look(going);
  const seen = [mine, wild(known("b", "Made-up Wave"), known("c", "Made-up Fin"))];
  look({ ...going, creatures: seen, playing: true });
  expect(all()).toEqual([]);
  look({ ...going, creatures: seen });
  look({ ...going, creatures: [...seen] });
  expect(all()).toMatchObject([{ kind: "discovery", skills: [{ name: "Made-up Wave" }, { name: "Made-up Fin" }] }]);
});

test("a new fight discovers nothing by itself", () => {
  look(going);
  look({ ...going, fightId: "g", creatures: [mine, wild(known("b", "Made-up Wave"))] });
  expect(all()).toEqual([]);
});
