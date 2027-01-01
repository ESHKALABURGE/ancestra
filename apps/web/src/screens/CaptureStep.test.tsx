import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { BattleScreen, type FightView } from "./BattleScreen";
import { CaptureStep } from "./CaptureStep";
import { heard, heardButtons } from "./fightTestKit";
import type { CaptureChoice, CaptureCreature, CaptureResult, CaptureView } from "./captureWords";

// The step only shows what the server sends, so the server's answers are stubbed here, one for each question,
// and nothing is sent. It is drawn the way a player meets it: inside the battle screen's result.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

type Me = FunctionReturnType<typeof api.players.me>;
type Battle = Exclude<FightView, { status: "notStarted" }>;
type Fighter = Battle["creatures"][number];

/** What the screen asked about capture, each time it asked. */
let askedAboutCapture: unknown[] = [];
const serverSays = (answers: { capture?: CaptureView | null; me?: Me; creatures?: unknown }) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (name === "capture:view") {
      askedAboutCapture.push(args);
      return answers.capture;
    }
    if (name === "players:me") return answers.me;
    if (name === "creatures:list") return answers.creatures;
    throw new Error(`The screen asked something this test does not answer: ${name}`);
  }) as typeof useQuery);
beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  askedAboutCapture = [];
});

const read = heard;
/** Every button in some markup, by the name a screen reader gives it, but for looking at a fighter and the list of what happened. */
const buttonsIn = (html: string) => heardButtons(html).filter(({ label }) => !/^(Look at |What happened)/.test(label));

// MADE-UP TEST CONTENT, in the shape the server sends.
const encounterId = "encounter-1" as FightView["encounterId"];
const fighter = (id: string, side: Fighter["side"], className: string): Fighter => ({
  id,
  side,
  classId: `made-up-${className.toLowerCase()}`,
  className,
  health: side === "wild" ? 0 : 110,
  fullHealth: 110,
  mana: 5,
  fullMana: 10,
  defeated: side === "wild",
  effects: [],
  skills: [],
});
/** A fight that is over: one creature of the player's against two wild creatures of one class and one of another. */
const fight = (result: Battle["result"]): Battle => ({
  status: "over",
  encounterId,
  kind: "wild",
  creatures: [fighter("mine-a", "player", "Alder"), fighter("wild-1", "wild", "Cedar"), fighter("wild-2", "wild", "Cedar"), fighter("wild-3", "wild", "Dune")],
  turn: null,
  upcomingTurns: [],
  upcomingRounds: [],
  round: 1,
  suddenDeath: { startsAfterRound: 10, share: 0 },
  tieBreakOrder: ["wild-1", "mine-a", "wild-2", "wild-3"],
  eventsFrom: 0,
  events: [],
  eventCount: 0,
  result,
  endedBy: "played",
  exAwards: [],
  runAway: null,
});
const page = (result: Battle["result"] = "win") => renderToStaticMarkup(<BattleScreen view={fight(result)} onLeave={() => {}} />);
/** Only the box with the result: what comes before the two teams on the page. */
const resultBox = (html: string) => html.slice(html.indexOf('<section class="anc-pn anc-b-end__box"'), html.indexOf('<div class="anc-b-arena'));
const resultWords = (result?: Battle["result"]) => read(resultBox(page(result)));
/** While something is undecided, going back means leaving the rest. */
const LEAVE = { label: "Leave", disabled: false };
const BACK = { label: "Back to the map", disabled: false };

/** The choices for one creature. `energy` is what the player has, so the server's `canPay` matches it. */
const choices = (hints: CaptureChoice["hint"][], energy: number): CaptureChoice[] =>
  [5, 10, 20, 40].map((cost, boosts) => ({ boosts, hint: hints[boosts], energy: cost, canPay: cost <= energy }));
const toTry = (id: string, className: string, hints: CaptureChoice["hint"][], energy: number): CaptureCreature => ({
  id,
  classId: `made-up-${className.toLowerCase()}`,
  className,
  attempt: null,
  choices: choices(hints, energy),
  price: { energy: 5, newSkills: 0, unknownSkills: 0, rareSkills: 0 },
});
const tried = (id: string, className: string, attempt: Omit<CaptureResult, "creatureId">): CaptureCreature => ({
  id,
  classId: `made-up-${className.toLowerCase()}`,
  className,
  attempt: { ...attempt, creatureId: attempt.caught ? ("creature-1" as CaptureResult["creatureId"]) : null },
  choices: null,
  price: null,
});
const leftBehind = (id: string, className: string): CaptureCreature => ({
  id,
  classId: `made-up-${className.toLowerCase()}`,
  className,
  attempt: null,
  choices: null,
  price: null,
});
const capture = (creatures: CaptureCreature[], details: Partial<CaptureView> = {}): CaptureView => ({
  encounterId,
  leftBehind: false,
  leftByYou: false,
  boostPrices: [5, 10, 20],
  creatures,
  ...details,
});
const me = (energy: number): Me => ({ displayName: "Made-up player", day: "2026-01-01", energy, energyEndsToday: 0, resetsAt: Date.parse("2026-01-02T03:00:00Z"), totalLevel: 5 });

const TWO_TO_TRY = capture([
  toTry("wild-1", "Cedar", ["Fair", "Good", "Good", "Strong"], 20),
  toTry("wild-2", "Cedar", ["Slim", "Slim", "Fair", "Fair"], 20),
]);

test("after a win the result says what can be done, what a boost is, and how much energy the player has", () => {
  serverSays({ capture: TWO_TO_TRY, me: me(20) });
  const html = page();
  const text = read(resultBox(html));
  expect(text).toContain("Victory Catch them? You have 20 energy.");
  // The rules are one press away, so the creatures and the choices come first on a phone.
  const [, rules] = /<details><summary>How it works<\/summary>([\s\S]*?)<\/details>/.exec(html)!;
  expect(read(rules)).toBe(
    "Each one gets one try. Every try costs energy, caught or not. New and rare skills cost more. A boost can raise the chance, but is never certain. " +
      "From the lowest chance to the highest: Slim, Fair, Good, Strong.",
  );
  expect(askedAboutCapture).toEqual([{ encounterId }]);
});

test("each creature that can be tried has one choice for each number of boosts, with its word and its price", () => {
  serverSays({ capture: TWO_TO_TRY, me: me(20) });
  expect(buttonsIn(page())).toEqual([
    { label: "Try to capture Wild Cedar 1. No boost: Fair, 5 energy", disabled: false },
    { label: "Try to capture Wild Cedar 1. 1 boost: Good, 10 energy", disabled: false },
    { label: "Try to capture Wild Cedar 1. 2 boosts: Good, 20 energy", disabled: false },
    { label: "Try to capture Wild Cedar 1. 3 boosts: Strong, 40 energy", disabled: true },
    { label: "Try to capture Wild Cedar 2. No boost: Slim, 5 energy", disabled: false },
    { label: "Try to capture Wild Cedar 2. 1 boost: Slim, 10 energy", disabled: false },
    { label: "Try to capture Wild Cedar 2. 2 boosts: Fair, 20 energy", disabled: false },
    { label: "Try to capture Wild Cedar 2. 3 boosts: Fair, 40 energy", disabled: true },
    LEAVE,
  ]);
  // What can be seen says the same: the boosts as lit gems, the word, and the price.
  const seen = [...page().matchAll(/<span class="anc-cap__boosts" aria-hidden="true">([\s\S]*?)<\/span><span class="anc-cap__hint">(\w+)<\/span><span class="anc-cap__price">([\s\S]*?)<\/span>/g)];
  expect(seen.slice(0, 4).map(([, gems, word, price]) => [gems.match(/data-lit/g)?.length ?? 0, word, price.replace(/<svg[\s\S]*?<\/svg>/g, "")])).toEqual([
    [0, "Fair", "5"],
    [1, "Good", "10"],
    [2, "Good", "20"],
    [3, "Strong", "40"],
  ]);
});

test("a wild creature shows the skills the player has seen, and a ? for each one nobody has", () => {
  serverSays({ capture: capture([toTry("wild-1", "Cedar", ["Fair", "Good", "Good", "Strong"], 20)]), me: me(20) });
  const html = renderToStaticMarkup(
    <CaptureStep
      encounterId={encounterId}
      nameOf={() => "Wild Cedar 1"}
      sending={false}
      send={() => {}}
      onLeave={() => {}}
      wildSkillsById={{
        "wild-1": [
          { hidden: true, key: "hidden:wild-1:crown", part: "crown" },
          { skillId: "made-up-bite", name: "Made-up Bite", part: "arms", ex: true, cost: 2, target: "oneEnemy", effects: [{ effect: "strike", strength: 30 }], ...({ rarity: "uncommon" } as object) },
        ],
      }}
    />,
  );
  // Each is a button, and its words come with a press.
  expect([...html.matchAll(/<button type="button" aria-label="([^"]*)" aria-expanded="false">/g)].map(([, label]) => label)).toEqual(["Crown: ?", "Made-up Bite, uncommon, EX"]);
  expect(html).not.toContain("hidden:");
  // The unknown one gives nothing away, its rarity neither.
  const [unknown, known] = [...html.matchAll(/<li><button[^>]*aria-expanded[^>]*>([\s\S]*?)<\/li>/g)].map(([, inside]) => inside);
  expect(unknown).not.toContain("anc-rarity");
  expect(known).toContain("anc-rarity");
});

test("a choice the player cannot pay for cannot be pressed and says why, and the others say nothing", () => {
  serverSays({ capture: TWO_TO_TRY, me: me(20) });
  const text = resultWords();
  expect(text).toContain(
    "Try to capture Wild Cedar 1. 3 boosts: Strong, 40 energy You do not have enough energy: it costs 40 and you have 20. " +
      "Wild Cedar 2 Your chance A try costs 5 energy: nothing new. Try to capture Wild Cedar 2. No boost: Slim, 5 energy",
  );
  expect(text.match(/You do not have enough energy/g)).toHaveLength(2);
});

test("the price of a try says why in a few marks, and a player who cannot pay any is told so and can leave", () => {
  const dear = { ...toTry("wild-1", "Cedar", ["Slim", "Fair", "Good", "Good"], 0), price: { energy: 35, newSkills: 3, unknownSkills: 2, rareSkills: 2 } };
  serverSays({ capture: capture([dear]), me: me(-5) });
  const text = resultWords();
  expect(text).toContain("Your chance A try costs 35 energy: 3 new, 2 unknown, 2 rare.");
  expect([...page().matchAll(/<i aria-hidden="true">([^<]+)<\/i>/g)].map(([, mark]) => mark)).toEqual(["3 new", "2 ?", "2 rare"]);
  expect(text).toContain("Not enough energy.");
  expect(buttonsIn(page()).filter(({ disabled }) => !disabled)).toEqual([LEAVE]);
  // Somebody who can pay for a try, but not for a boost, is not told to go.
  serverSays({ capture: capture([toTry("wild-1", "Cedar", ["Slim", "Fair", "Good", "Good"], 5)]), me: me(5) });
  expect(resultWords()).not.toContain("Not enough energy.");
});

test("whether a choice can be paid for is the server's word, not the browser's sum", () => {
  // The server says no to one boost, though the energy the screen was last told about would cover it.
  const view = capture([{ ...toTry("wild-1", "Cedar", ["Fair", "Good", "Good", "Strong"], 0) }]);
  serverSays({ capture: view, me: me(50) });
  expect(buttonsIn(page()).map((button) => button.disabled)).toEqual([true, true, true, true, false]);
  // While the player's energy is still loading, the reason is told without it and no energy line is shown.
  serverSays({ capture: view, me: undefined });
  const text = resultWords();
  expect(text).toContain("1 boost: Good, 10 energy You do not have enough energy. Try to capture Wild Cedar 1. 2 boosts");
  expect(text).not.toContain("You have ");
});

test("a creature that was caught says so, what went on it, and that it is now with the player's creatures", () => {
  serverSays({
    capture: capture([tried("wild-1", "Cedar", { boosts: 2, energySpent: 15, caught: true }), toTry("wild-2", "Cedar", ["Slim", "Slim", "Fair", "Fair"], 5)]),
    me: me(5),
  });
  const text = resultWords();
  expect(text).toContain("Wild Cedar 1 Caught It is with your creatures now. Wild Cedar 2 Your chance A try costs 5 energy: nothing new. Try to capture");
  // The one that was tried has no choices left; the other still has all of its own.
  expect(buttonsIn(page()).map((button) => button.label)).toEqual([
    "Try to capture Wild Cedar 2. No boost: Slim, 5 energy",
    "Try to capture Wild Cedar 2. 1 boost: Slim, 10 energy",
    "Try to capture Wild Cedar 2. 2 boosts: Fair, 20 energy",
    "Try to capture Wild Cedar 2. 3 boosts: Fair, 40 energy",
    LEAVE.label,
  ]);
  expect(text).toContain("Catch them?");
});

test("a caught creature can join the team at once, while there is room", () => {
  const mine = (id: string, teamPosition: number | null) => ({ id, teamPosition, locked: null });
  const view = capture([tried("wild-1", "Cedar", { boosts: 0, energySpent: 0, caught: true })]);
  const offered = (creatures: unknown) => {
    serverSays({ capture: view, me: me(5), creatures });
    return buttonsIn(page()).map(({ label }) => label);
  };
  expect(offered([mine("starter", 1), mine("creature-1", null)])).toEqual(["Add to team", BACK.label]);
  expect(offered([mine("a", 1), mine("b", 2), mine("c", 3), mine("creature-1", null)])).toEqual([BACK.label]);
  expect(offered([mine("starter", 1), mine("creature-1", 2)])).toEqual([BACK.label]);
  expect(resultWords()).toContain("It is in your team now.");
});

test("a creature that got away says so and what went on it, and once every creature is tried nothing is left to choose", () => {
  serverSays({
    capture: capture([
      tried("wild-1", "Cedar", { boosts: 0, energySpent: 0, caught: true }),
      tried("wild-2", "Cedar", { boosts: 1, energySpent: 5, caught: false }),
    ]),
    me: me(15),
  });
  const text = resultWords();
  expect(text).toContain(
    "Victory Wild Cedar 1 Caught It is with your creatures now. Wild Cedar 2 Got away 5 energy spent. Back to the map",
  );
  expect(text).not.toContain("Catch them?");
  expect(buttonsIn(page())).toEqual([BACK]);
});

test("a fight left behind says what was tried and that the rest was left behind, with nothing to press", () => {
  serverSays({
    capture: capture(
      [tried("wild-1", "Cedar", { boosts: 0, energySpent: 0, caught: false }), leftBehind("wild-2", "Cedar"), leftBehind("wild-3", "Dune")],
      { leftBehind: true },
    ),
    me: me(40),
  });
  const text = resultWords();
  expect(text).toContain(
    "Wild Cedar 1 Got away " +
      "Wild Cedar 2 Left behind Wild Cedar 2 was left behind when your day ended. " +
      "Wild Dune 3 Left behind Wild Dune 3 was left behind when your day ended. Back to the map",
  );
  expect(buttonsIn(page())).toEqual([BACK]);
});

test("when the server says the fight offers nothing to capture, or has not answered yet, there is no capture step at all", () => {
  for (const answer of [null, undefined]) {
    serverSays({ capture: answer, me: me(40) });
    expect(resultWords()).toBe("Victory Back to the map");
    expect(buttonsIn(page())).toEqual([BACK]);
  }
});

test.each(["loss", "fled"] as const)("a fight that ended as %s has no capture step, and the server is not even asked", (result) => {
  serverSays({ capture: TWO_TO_TRY, me: me(40) });
  const text = resultWords(result);
  expect(text).toContain(result === "loss" ? "Defeat" : "You got away");
  expect(text).not.toContain("capture");
  expect(text).not.toContain("boost");
  expect(buttonsIn(page(result))).toEqual([BACK]);
  expect(askedAboutCapture).toEqual([]);
});

test("each creature is called what the battle screen called it, by its own id", () => {
  // The server offers only the second and third wild creatures. They keep the places they had in the fight.
  serverSays({
    capture: capture([toTry("wild-2", "Cedar", ["Fair", "Fair", "Fair", "Fair"], 40), tried("wild-3", "Dune", { boosts: 0, energySpent: 0, caught: true })]),
    me: me(40),
  });
  const html = page();
  const result = resultBox(html);
  const battle = read(html.slice(html.indexOf('<div class="anc-b-arena')));
  for (const name of ["Wild Cedar 2", "Wild Dune 3"]) {
    expect(read(result)).toContain(name);
    expect(battle).toContain(`${name} Defeated`);
  }
  expect(read(result)).not.toContain("Wild Cedar 1");
  expect(read(result)).toContain("Wild Dune 3 Caught");
  expect(buttonsIn(html)[0].label).toBe("Try to capture Wild Cedar 2. No boost: Fair, 5 energy");
});

test("while a try is on its way the step says the roll is being made, and nothing can be pressed", () => {
  // The player can pay for every choice here, so only the sending can be what stops a press.
  const affordable = capture([
    toTry("wild-1", "Cedar", ["Fair", "Good", "Good", "Strong"], 40),
    toTry("wild-2", "Cedar", ["Slim", "Slim", "Fair", "Fair"], 40),
  ]);
  serverSays({ capture: affordable, me: me(40) });
  const step = (sending: boolean) =>
    renderToStaticMarkup(<CaptureStep encounterId={encounterId} nameOf={(id) => `Named ${id}`} sending={sending} send={() => {}} onLeave={() => {}} />);
  expect(read(step(true))).toContain("Making the roll…");
  expect(buttonsIn(step(true))).toHaveLength(9);
  expect(buttonsIn(step(true)).every((button) => button.disabled)).toBe(true);
  expect(read(step(false))).not.toContain("Making the roll…");
  expect(buttonsIn(step(false)).every((button) => !button.disabled)).toBe(true);
  // The names are the ones handed in, not names of its own.
  expect(read(step(false))).toContain("Named wild-1");
});

test("the step never shows a number for the chance", () => {
  serverSays({
    capture: capture([
      toTry("wild-1", "Cedar", ["Fair", "Good", "Good", "Strong"], 40),
      tried("wild-2", "Cedar", { boosts: 1, energySpent: 5, caught: false }),
    ]),
    me: me(40),
  });
  expect(resultWords()).not.toMatch(/%|percent|chance of|rolled a/i);
});

test("while something is undecided the only way back is to leave the rest, and once it is decided the way back is plain", () => {
  serverSays({ capture: capture([toTry("wild-1", "Cedar", ["Fair", "Good", "Good", "Strong"], 0)]), me: me(0) });
  expect(buttonsIn(page()).at(-1)).toEqual(LEAVE);
  expect(resultWords()).not.toContain("Back to the map");
  serverSays({ capture: capture([tried("wild-1", "Cedar", { boosts: 0, energySpent: 0, caught: true })]), me: me(0) });
  expect(buttonsIn(page())).toEqual([BACK]);
});

test("a creature the player chose to leave says so, not that their day ended", () => {
  serverSays({ capture: capture([leftBehind("wild-1", "Cedar")], { leftByYou: true }), me: me(0) });
  expect(resultWords()).toContain("Wild Cedar 1 Left You left Wild Cedar 1.");
  expect(resultWords()).not.toContain("your day ended");
  expect(buttonsIn(page())).toEqual([BACK]);
});

test("CaptureStep renders passed custom wild battle parts instead of default class parts", () => {
  serverSays({
    capture: capture([
      { id: "wild-mixed", classId: "thalune", className: "Thalune", attempt: null, choices: choices(["Fair", "Good", "Good", "Strong"], 20), price: null },
    ]),
    me: me(20),
  });

  const customParts = {
    "wild-mixed": [
      { skillId: "sunfire-halo", classId: "emberoth" as const, part: "crown" as const, ex: true },
      { skillId: "eclipse-scythes", classId: "noctharn" as const, part: "arms" as const, ex: false },
    ],
  };

  const withCustom = renderToStaticMarkup(
    <CaptureStep
      encounterId={encounterId}
      nameOf={() => "Wild Thalune 1"}
      sending={false}
      send={() => {}}
      onLeave={() => {}}
      wildPartsById={customParts}
    />,
  );
  expect(withCustom).toContain("/assets/creatures/emberoth/crown/sunfire-halo.png");
  expect(withCustom).toContain("/assets/creatures/noctharn/arms/eclipse-scythes.png");
  expect(withCustom).toMatch(/sunfire-halo\.png"[^>]*anc-creature__layer--ex|anc-creature__layer--ex[^>]*sunfire-halo\.png/);
  expect(withCustom).not.toContain("/assets/creatures/thalune/crown/dew-drops.png");

  // Without wildPartsById, standalone CaptureStep falls back cleanly to default class parts.
  const fallback = renderToStaticMarkup(
    <CaptureStep encounterId={encounterId} nameOf={() => "Wild Thalune 1"} sending={false} send={() => {}} onLeave={() => {}} />,
  );
  expect(fallback).toContain("/assets/creatures/thalune/crown/dew-drops.png");
  expect(fallback).not.toContain("sunfire-halo");
});

test("BattleScreen passes the wild creatures' actual resolved battle parts into CaptureStep after a win", () => {
  serverSays({
    capture: capture([
      { id: "wild-1", classId: "thalune", className: "Thalune", attempt: null, choices: choices(["Fair", "Good", "Good", "Strong"], 20), price: null },
    ]),
    me: me(20),
  });
  const wonFightWithMixedWild: Battle = {
    ...fight("win"),
    creatures: [
      fighter("mine-a", "player", "Alder"),
      {
        id: "wild-1",
        side: "wild",
        classId: "thalune",
        className: "Thalune",
        health: 0,
        fullHealth: 110,
        mana: 5,
        fullMana: 10,
        defeated: true,
        effects: [],
        skills: [
          {
            skillId: "sunfire-halo",
            name: "Sunfire Halo",
            part: "crown",
            ex: true,
            target: "allEnemies",
            effects: [{ effect: "sweep", strength: 22 }],
            cost: 2,
          },
          {
            skillId: "eclipse-scythes",
            name: "Eclipse Scythes",
            part: "arms",
            ex: false,
            target: "oneEnemy",
            effects: [{ effect: "strike", strength: 30 }],
            cost: 2,
          },
        ],
      },
    ],
  };

  const html = renderToStaticMarkup(<BattleScreen view={wonFightWithMixedWild} onLeave={() => {}} />);
  const captureSection = resultBox(html);
  expect(captureSection).toContain("/assets/creatures/emberoth/crown/sunfire-halo.png");
  expect(captureSection).toContain("/assets/creatures/noctharn/arms/eclipse-scythes.png");
  // The EX skill is marked, on its small picture.
  expect(captureSection).toContain("anc-square--ex");
  expect(captureSection).not.toContain("/assets/creatures/thalune/crown/dew-drops.png");
});
