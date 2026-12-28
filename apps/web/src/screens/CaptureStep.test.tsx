import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { BattleScreen, type FightView } from "./BattleScreen";
import { CaptureStep } from "./CaptureStep";
import type { CaptureChoice, CaptureCreature, CaptureResult, CaptureView } from "./captureWords";

// The step only shows what the server sends, so the server's answers are stubbed here, one for each question,
// and nothing is sent. It is drawn the way a player meets it: inside the battle screen's result.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

type Me = FunctionReturnType<typeof api.players.me>;
type Battle = Exclude<FightView, { status: "notStarted" }>;
type Fighter = Battle["creatures"][number];

/** What the screen asked about capture, each time it asked. */
let askedAboutCapture: unknown[] = [];
const serverSays = (answers: { capture?: CaptureView | null; me?: Me }) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (name === "capture:view") {
      askedAboutCapture.push(args);
      return answers.capture;
    }
    if (name === "players:me") return answers.me;
    throw new Error(`The screen asked something this test does not answer: ${name}`);
  }) as typeof useQuery);
beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  askedAboutCapture = [];
});

/** The page as a reader sees it: no tags, and one space wherever the markup had a gap. */
const read = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
/** Every button in some markup: what it says, its spoken name if it has one, and whether it can be pressed. */
const buttonsIn = (html: string) =>
  [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].map(([, attributes, label]) => ({
    label,
    name: /aria-label="([^"]*)"/.exec(attributes)?.[1],
    disabled: /\sdisabled(=|\s|$)/.test(attributes),
  }));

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
/** Only the result card, as a reader sees it. */
const resultWords = (result?: Battle["result"]) => read(page(result).split("</section>")[0]);
/** While something is undecided, going back means leaving the rest. */
const LEAVE = { label: "Leave the rest and go back to the map", name: undefined, disabled: false };
const BACK = { label: "Back to the map", name: undefined, disabled: false };

/** The choices for one creature. `energy` is what the player has, so the server's `canPay` matches it. */
const choices = (hints: CaptureChoice["hint"][], energy: number): CaptureChoice[] =>
  [0, 5, 15, 35].map((cost, boosts) => ({ boosts, hint: hints[boosts], energy: cost, canPay: cost <= energy }));
const toTry = (id: string, className: string, hints: CaptureChoice["hint"][], energy: number): CaptureCreature => ({
  id,
  classId: `made-up-${className.toLowerCase()}`,
  className,
  attempt: null,
  choices: choices(hints, energy),
});
const tried = (id: string, className: string, attempt: Omit<CaptureResult, "creatureId">): CaptureCreature => ({
  id,
  classId: `made-up-${className.toLowerCase()}`,
  className,
  attempt: { ...attempt, creatureId: attempt.caught ? ("creature-1" as CaptureResult["creatureId"]) : null },
  choices: null,
});
const leftBehind = (id: string, className: string): CaptureCreature => ({
  id,
  classId: `made-up-${className.toLowerCase()}`,
  className,
  attempt: null,
  choices: null,
});
const capture = (creatures: CaptureCreature[], details: Partial<CaptureView> = {}): CaptureView => ({
  encounterId,
  leftBehind: false,
  leftByYou: false,
  boostPrices: [5, 10, 20],
  creatures,
  ...details,
});
const me = (energy: number): Me => ({ displayName: "Made-up player", day: "2026-01-01", energy, resetsAt: Date.parse("2026-01-02T03:00:00Z"), totalLevel: 5 });

const TWO_TO_TRY = capture([
  toTry("wild-1", "Cedar", ["Fair", "Good", "Good", "Strong"], 20),
  toTry("wild-2", "Cedar", ["Slim", "Slim", "Fair", "Fair"], 20),
]);

test("after a win the result says what can be done, what a boost is, and how much energy the player has", () => {
  serverSays({ capture: TWO_TO_TRY, me: me(20) });
  const text = resultWords();
  expect(text).toContain(
    "The fight is over You won. You stay where you are. You can try to capture the wild creatures you beat. Each one gets one try. " +
      "Try the ones you want and leave the rest. You can walk on once you have.",
  );
  expect(text).toContain(
    "Trying with no boost is free. A boost costs energy and can raise the chance, but no number of boosts makes a capture certain. " +
      "The energy is spent whether or not the capture works.",
  );
  expect(text).toContain(
    "The word on each choice is the chance with that many boosts. From lowest to highest: Slim, Fair, Good, Strong. " +
      "Boosts cost 5, then 10, then 20 energy. Each choice shows the total for its boosts. You have 20 energy.",
  );
  expect(askedAboutCapture).toEqual([{ encounterId }]);
});

test("each creature that can be tried has one choice for each number of boosts, with its word and its price", () => {
  serverSays({ capture: TWO_TO_TRY, me: me(20) });
  expect(buttonsIn(page())).toEqual([
    { label: "No boost: Fair, free", name: "Try to capture Wild Cedar 1. No boost: Fair, free", disabled: false },
    { label: "1 boost: Good, 5 energy", name: "Try to capture Wild Cedar 1. 1 boost: Good, 5 energy", disabled: false },
    { label: "2 boosts: Good, 15 energy", name: "Try to capture Wild Cedar 1. 2 boosts: Good, 15 energy", disabled: false },
    { label: "3 boosts: Strong, 35 energy", name: "Try to capture Wild Cedar 1. 3 boosts: Strong, 35 energy", disabled: true },
    { label: "No boost: Slim, free", name: "Try to capture Wild Cedar 2. No boost: Slim, free", disabled: false },
    { label: "1 boost: Slim, 5 energy", name: "Try to capture Wild Cedar 2. 1 boost: Slim, 5 energy", disabled: false },
    { label: "2 boosts: Fair, 15 energy", name: "Try to capture Wild Cedar 2. 2 boosts: Fair, 15 energy", disabled: false },
    { label: "3 boosts: Fair, 35 energy", name: "Try to capture Wild Cedar 2. 3 boosts: Fair, 35 energy", disabled: true },
    LEAVE,
  ]);
});

test("a choice the player cannot pay for cannot be pressed and says why, and the others say nothing", () => {
  serverSays({ capture: TWO_TO_TRY, me: me(20) });
  const text = resultWords();
  expect(text).toContain(
    "Wild Cedar 1 No boost: Fair, free 1 boost: Good, 5 energy 2 boosts: Good, 15 energy 3 boosts: Strong, 35 energy " +
      "You do not have enough energy: it costs 35 and you have 20. Wild Cedar 2 No boost: Slim, free",
  );
  expect(text.match(/You do not have enough energy/g)).toHaveLength(2);
});

test("whether a choice can be paid for is the server's word, not the browser's sum", () => {
  // The server says no to one boost, though the energy the screen was last told about would cover it.
  const view = capture([{ ...toTry("wild-1", "Cedar", ["Fair", "Good", "Good", "Strong"], 0) }]);
  serverSays({ capture: view, me: me(50) });
  expect(buttonsIn(page()).map((button) => button.disabled)).toEqual([false, true, true, true, false]);
  // While the player's energy is still loading, the reason is told without it and no energy line is shown.
  serverSays({ capture: view, me: undefined });
  const text = resultWords();
  expect(text).toContain("1 boost: Good, 5 energy You do not have enough energy. 2 boosts");
  expect(text).not.toContain("You have ");
});

test("a creature that was caught says so, what went on it, and that it is now with the player's creatures", () => {
  serverSays({
    capture: capture([tried("wild-1", "Cedar", { boosts: 2, energySpent: 15, caught: true }), toTry("wild-2", "Cedar", ["Slim", "Slim", "Fair", "Fair"], 5)]),
    me: me(5),
  });
  const text = resultWords();
  expect(text).toContain("Wild Cedar 1 Caught You caught Wild Cedar 1! You tried with 2 boosts, for 15 energy. It is now with your creatures. Wild Cedar 2 No boost");
  // The one that was tried has no choices left; the other still has all of its own.
  expect(buttonsIn(page()).map((button) => button.name ?? button.label)).toEqual([
    "Try to capture Wild Cedar 2. No boost: Slim, free",
    "Try to capture Wild Cedar 2. 1 boost: Slim, 5 energy",
    "Try to capture Wild Cedar 2. 2 boosts: Fair, 15 energy",
    "Try to capture Wild Cedar 2. 3 boosts: Fair, 35 energy",
    LEAVE.label,
  ]);
  expect(text).toContain("You can try to capture the wild creatures you beat.");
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
    "You won. You stay where you are. There is nothing left to capture from this fight. " +
      "Wild Cedar 1 Caught You caught Wild Cedar 1! You tried with no boost, for no energy. It is now with your creatures. " +
      "Wild Cedar 2 Got away Wild Cedar 2 got away. You tried with 1 boost, for 5 energy. Back to the map",
  );
  expect(text).not.toContain("You can try to capture");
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
    "There is nothing left to capture from this fight. Wild Cedar 1 Got away Wild Cedar 1 got away. You tried with no boost, for no energy. " +
      "Wild Cedar 2 Left behind Wild Cedar 2 was left behind when your day ended. " +
      "Wild Dune 3 Left behind Wild Dune 3 was left behind when your day ended. Back to the map",
  );
  expect(buttonsIn(page())).toEqual([BACK]);
});

test("when the server says the fight offers nothing to capture, or has not answered yet, there is no capture step at all", () => {
  for (const answer of [null, undefined]) {
    serverSays({ capture: answer, me: me(40) });
    expect(resultWords()).toBe(" The fight is over You won. You stay where you are. Back to the map ");
    expect(buttonsIn(page())).toEqual([BACK]);
  }
});

test.each(["loss", "fled"] as const)("a fight that ended as %s has no capture step, and the server is not even asked", (result) => {
  serverSays({ capture: TWO_TO_TRY, me: me(40) });
  const text = resultWords(result);
  expect(text).toContain("The fight is over");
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
  const [result, ...rest] = html.split("</section>");
  const battle = read(rest.join(" "));
  for (const name of ["Wild Cedar 2", "Wild Dune 3"]) {
    expect(read(result)).toContain(name);
    expect(battle).toContain(`${name} Defeated`);
  }
  expect(read(result)).not.toContain("Wild Cedar 1");
  expect(read(result)).toContain("You caught Wild Dune 3!");
  expect(buttonsIn(html)[0].name).toBe("Try to capture Wild Cedar 2. No boost: Fair, free");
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
      { id: "wild-mixed", classId: "thalune", className: "Thalune", attempt: null, choices: choices(["Fair", "Good", "Good", "Strong"], 20) },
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
  expect(withCustom).toContain("anc-creature-avatar__ex");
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
      { id: "wild-1", classId: "thalune", className: "Thalune", attempt: null, choices: choices(["Fair", "Good", "Good", "Strong"], 20) },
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
  const captureSection = html.split("</section>")[0];
  expect(captureSection).toContain("/assets/creatures/emberoth/crown/sunfire-halo.png");
  expect(captureSection).toContain("/assets/creatures/noctharn/arms/eclipse-scythes.png");
  expect(captureSection).toContain("anc-creature-avatar__ex");
  expect(captureSection).not.toContain("/assets/creatures/thalune/crown/dew-drops.png");
});
