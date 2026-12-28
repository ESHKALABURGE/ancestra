import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { DEFAULT_CLASS_PARTS } from "../../ui-kit";
import { lightScene } from "./light";
import { MomentStyles } from "./momentStyles";
import { celebrate, fightGoesOn, forgetMoments, FULL_TIMES, LASTS, momentOver, nowShowing, SIZES, stageIsUp, SUSPENSE, takeFirstWin, tapAway, noteFirstWin, seenEnough, type Moment, type MomentKind, type Star } from "./moments";
import { momentWords, OneMoment } from "./MomentStage";

const star = (classId: "gravorn" | "thalune", name: string): Star => ({ classId, parts: DEFAULT_CLASS_PARTS[classId], name });
const skill = { name: "Made-up Horn", art: null, level: 1 };
const MOMENTS: { [Kind in MomentKind]: Extract<Moment, { kind: Kind }> } = {
  discovery: { kind: "discovery", skills: [skill, { ...skill, name: "Made-up Tail" }] },
  level: { kind: "level", skill: "running", name: "Running", level: 12 },
  win: { kind: "win", team: [star("gravorn", "Rok")] },
  catch: { kind: "catch", creature: star("thalune", "Wild Thalune 1"), caught: new Promise(() => {}), onAnswer: () => {} },
  hatch: { kind: "hatch", creature: star("thalune", "Thalune") },
  ex: { kind: "ex", skill, creature: "Rok" },
  boss: { kind: "boss", boss: star("gravorn", "Gravorn") },
  opens: { kind: "opens", id: "somewhere", name: "Somewhere", painting: "/somewhere.png" },
  match: { kind: "match", team: [star("gravorn", "Rok")], against: "Alder" },
  champion: { kind: "champion", name: "Birch" },
};
const kinds = Object.keys(MOMENTS) as MomentKind[];

let down = () => {};
beforeEach(() => {
  down();
  forgetMoments();
  down = stageIsUp();
});
/** Ends what is on the screen, and says what was. */
const next = () => {
  const showing = nowShowing();
  if (showing) momentOver(showing.key);
  return showing?.moment.kind;
};

describe("the line", () => {
  test("two at once wait for each other, and one that is over makes room", () => {
    celebrate(MOMENTS.win);
    celebrate(MOMENTS.ex);
    expect([next(), next(), next()]).toEqual(["win", "ex", undefined]);
  });

  test("what opened comes after what opened it, also when the server said it first", () => {
    const release = fightGoesOn();
    celebrate(MOMENTS.opens);
    expect(nowShowing()).toBeUndefined();
    celebrate(MOMENTS.discovery);
    // A small one is shown during a fight. A big one waits for its end.
    expect(next()).toBe("discovery");
    release();
    celebrate(MOMENTS.boss);
    celebrate(MOMENTS.ex);
    expect([next(), next(), next()]).toEqual(["boss", "ex", "opens"]);
  });

  test("a big one that waited comes by itself when the fight ends another way", async () => {
    const release = fightGoesOn();
    celebrate(MOMENTS.opens);
    release();
    await Promise.resolve();
    expect(next()).toBe("opens");
  });

  test("one tap ends all that a fight brought, but what opened is still told", () => {
    for (const kind of ["boss", "ex", "ex", "opens", "discovery"] as const) celebrate(MOMENTS[kind]);
    tapAway(nowShowing()!.key);
    expect([next(), next(), next()]).toEqual(["discovery", "opens", undefined]);
    celebrate(MOMENTS.opens);
    celebrate(MOMENTS.opens);
    tapAway(nowShowing()!.key);
    expect(nowShowing()).toBeUndefined();
  });

  test("a second one of its kind in the same line is short", () => {
    for (const kind of ["boss", "ex", "ex"] as const) celebrate(MOMENTS[kind]);
    const shorts = Array.from({ length: 3 }, () => {
      const { short } = nowShowing()!;
      next();
      return short;
    });
    expect(shorts).toEqual([false, false, true]);
  });

  test("an old key ends nothing", () => {
    celebrate(MOMENTS.win);
    const { key } = nowShowing()!;
    momentOver(key);
    celebrate(MOMENTS.ex);
    momentOver(key);
    expect(nowShowing()?.moment.kind).toBe("ex");
  });

  test("the first times in full, then short", () => {
    const shorts = Array.from({ length: FULL_TIMES + 2 }, () => {
      celebrate(MOMENTS.hatch);
      const { short } = nowShowing()!;
      next();
      return short;
    });
    expect(shorts).toEqual([...Array<boolean>(FULL_TIMES).fill(false), true, true]);
  });

  test("without a stage nothing is held back, and a stage that goes answers who still waits", () => {
    const onAnswer = vi.fn();
    expect(celebrate({ ...MOMENTS.catch, onAnswer })).toBe(true);
    down();
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(celebrate(MOMENTS.catch)).toBe(false);
    down = () => {};
  });

  test("a wild fight opens in full the first times, and short after that", () => {
    expect([1, 2, 3, 4, 5].map(() => seenEnough("opening"))).toEqual([false, false, false, true, true]);
  });

  test("whether a boss was never beaten before is asked once", () => {
    noteFirstWin(true);
    expect([takeFirstWin(), takeFirstWin()]).toEqual([true, false]);
  });
});

describe("how long and how big", () => {
  test("small ones take about a second, and later ones are always shorter", () => {
    for (const kind of kinds) {
      const [first, later] = LASTS[kind];
      expect(later, kind).toBeLessThan(first);
      expect(first, kind).toBeLessThanOrEqual(SIZES[kind] === "small" ? 1700 : SIZES[kind] === "medium" ? 3000 : 5000);
      expect(later, kind).toBeLessThanOrEqual(2400);
    }
    expect(SUSPENSE[1] + LASTS.catch[1]).toBeLessThan(1600);
  });
});

describe("what is shown", () => {
  const draw = (kind: MomentKind, short = false) => renderToStaticMarkup(<OneMoment showing={{ key: 1, moment: MOMENTS[kind], short }} />);

  test("only medium and big ones take the tap, and a win that is known by now does not", () => {
    for (const kind of kinds) expect(draw(kind).includes("data-covers"), kind).toBe(SIZES[kind] !== "small");
    expect(draw("win", true)).not.toContain("data-covers");
    expect(draw("win", true)).not.toContain("Victory");
  });

  test("each one says in words what it is, on the screen and for a screen reader", () => {
    const words: Record<MomentKind, string[]> = {
      discovery: ["Discovered", "2 skills"],
      level: ["Running 12"],
      win: ["Victory"],
      catch: [],
      hatch: ["Thalune"],
      ex: ["Made-up Horn EX", "Rok"],
      boss: ["Gravorn", "Beaten for the first time"],
      opens: ["Somewhere", "is open", "/somewhere.png"],
      match: ["Victory", "Alder"],
      champion: ["Birch", "Champion"],
    };
    for (const kind of kinds) {
      for (const word of words[kind]) expect(draw(kind), kind).toContain(word);
      if (kind !== "catch") expect(momentWords(MOMENTS[kind]).length, kind).toBeGreaterThan(5);
    }
    // Nobody knows yet, so nothing says it.
    expect(draw("catch")).not.toMatch(/Caught|got away/);
  });
});

test("only transform and opacity move, and without motion everything stands still", () => {
  const css = renderToStaticMarkup(<MomentStyles />);
  const moving = css.split("\n").filter((line) => line.startsWith("@keyframes"));
  expect(moving.length).toBeGreaterThan(10);
  for (const line of moving) for (const [, property] of line.slice(line.indexOf("{") + 1).matchAll(/([a-z-]+)\s*:/g)) expect(["opacity", "transform"], line).toContain(property);
  expect(css).toMatch(/prefers-reduced-motion: reduce\) { \.anc-mo, \.anc-mo \* { animation: none/);
});

test("the light is the same every time, and everything in it begins before the light goes", () => {
  for (const kind of ["burst", "gather", "drift", "embers"] as const) {
    const scene = lightScene(kind, 60);
    expect(lightScene(kind, 60)).toEqual(scene);
    expect(scene.motes).toHaveLength(60);
    for (const { from } of scene.motes) expect(from).toBeLessThan(0.78);
  }
});
