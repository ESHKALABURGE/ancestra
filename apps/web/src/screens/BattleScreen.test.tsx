import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import emberothClass from "../../../../content/classes/emberoth.json";
import noctharnClass from "../../../../content/classes/noctharn.json";
import {
  afterFighterPress,
  afterMovePress,
  BattleScreen,
  fightToShow,
  moveAwaitingTarget,
  parseEventCastBeats,
  resolveBattleBackdrop,
  skillEffectsToMetrics,
  targetShortLabel,
  type BattleRegionModifier,
  type CastBeat,
  type FightView,
  type WaitingMove,
} from "./BattleScreen";
import { kitCss } from "../ui-kit/styles";
import { battleNames } from "./battleWords";
import { battleScreenCss } from "./battleScreenStyles";

// The screen only shows what the server sends, so the server's answer is handed to it here and nothing is sent.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

type Waiting = Extract<FightView, { status: "notStarted" }>;
type Battle = Exclude<FightView, { status: "notStarted" }>;
type Creature = Battle["creatures"][number];
type Card = Creature["skills"][number];
/** A skill card the player may read. A "?" card is `HIDDEN` below. */
type Skill = Extract<Card, { hidden?: false }>;
type Turn = NonNullable<Battle["turn"]>;
type TurnMove = Turn["moves"][number];
type RunAway = NonNullable<Battle["runAway"]>;

const page = (
  view: FightView,
  startWith?: WaitingMove,
  initialInspectedId?: string | null,
  regionModifier?: BattleRegionModifier | null,
  initialActiveFx?: CastBeat | null,
) =>
  renderToStaticMarkup(
    <BattleScreen
      view={view}
      onLeave={() => {}}
      startWith={startWith}
      initialInspectedId={initialInspectedId}
      regionModifier={regionModifier}
      initialActiveFx={initialActiveFx}
    />,
  );
/** The page as a reader sees it: no tags, and one space wherever the markup had a gap. */
const read = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const words = (view: FightView, startWith?: WaitingMove) => read(page(view, startWith));
/** Every button on the page: what it says and whether it can be pressed. */
const buttons = (view: FightView, startWith?: WaitingMove) =>
  [...page(view, startWith).matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].map(([, attributes, label]) => ({
    label,
    disabled: /\sdisabled(=|\s|$)/.test(attributes),
  }));
// MADE-UP TEST CONTENT, in the shape the server sends.
const encounterId = "encounter-1" as FightView["encounterId"];
const skill = (name: string, details: Partial<Skill> = {}): Skill => ({
  skillId: `made-up-${name.toLowerCase()}`,
  name: `Made-up ${name}`,
  part: "arms",
  ex: false,
  target: "oneEnemy",
  effects: [{ effect: "strike", strength: 30 }],
  cost: 2,
  ...details,
});
const creature = (id: string, side: Creature["side"], className: string, details: Partial<Creature> = {}): Creature => ({
  id,
  side,
  classId: `made-up-${className.toLowerCase()}`,
  className,
  health: 110,
  fullHealth: 110,
  mana: 5,
  fullMana: 10,
  defeated: false,
  effects: [],
  skills: [],
  ...details,
});
const LASH = skill("Lash");
const WAVE = skill("Wave", { target: "allEnemies", effects: [{ effect: "sweep", strength: 15 }], ex: true });
const MEND = skill("Mend", { target: "oneAlly", effects: [{ effect: "cleanse" }, { effect: "heal", strength: 15 }] });
const SHELL = skill("Shell", { target: "self", effects: [{ effect: "shield", strength: 25, turns: 2 }], cost: 8 });
const HUSH = skill("Hush", { effects: [{ effect: "stun" }], cost: 7 });
/** A "?" card, as the server sends a skill the player has not discovered: its body part and nothing about the skill. */
const hidden = (creatureId: string, part: Card["part"] & string): Card => ({
  hidden: true,
  key: `hidden:${creatureId}:${part}`,
  part,
});
const PLAIN: TurnMove = {
  skillId: "plain-attack",
  name: "Plain attack",
  part: null,
  cost: 0,
  ex: false,
  target: "oneEnemy",
  effects: [{ effect: "strike", strength: 20 }],
  targets: ["wild-1", "wild-2"],
};
/** Running away as the server offers it, or not. */
const CAN_RUN: RunAway = { offered: true, energy: 2 };
const CANNOT_RUN: RunAway = { offered: false, energy: 2 };
const asMove = (card: Skill, targets: string[] | null): TurnMove => ({ ...card, targets });

/** A fight that is going: two of one class on each side, and it is the first of the player's creatures' turn. */
const going = (details: Partial<Battle> = {}): Battle => ({
  status: "going",
  encounterId,
  kind: "wild",
  creatures: [
    creature("mine-a", "player", "Alder", { skills: [LASH, WAVE, MEND, SHELL, HUSH] }),
    creature("mine-b", "player", "Alder", { health: 64.5 }),
    creature("wild-1", "wild", "Cedar"),
    creature("wild-2", "wild", "Cedar"),
  ],
  turn: {
    creatureId: "mine-a",
    rest: { gives: 2 },
    moves: [asMove(LASH, ["wild-1", "wild-2"]), asMove(WAVE, null), asMove(MEND, ["mine-a", "mine-b"]), PLAIN],
  },
  upcomingTurns: ["mine-a", "wild-2", "mine-b", "wild-1", "mine-a", "wild-2"],
  tieBreakOrder: ["wild-1", "mine-a", "wild-2", "mine-b"],
  eventsFrom: 0,
  events: [],
  eventCount: 0,
  result: null,
  endedBy: null,
  exAwards: [],
  runAway: CAN_RUN,
  ...details,
});
const over = (result: Battle["result"], endedBy: Battle["endedBy"], details: Partial<Battle> = {}): Battle =>
  going({ status: "over", turn: null, upcomingTurns: [], result, endedBy, runAway: null, ...details });
const notStarted = (canStart: boolean, runAway: RunAway = CAN_RUN): Waiting => ({
  status: "notStarted",
  encounterId,
  kind: "wild",
  canStart,
  runAway,
});
/** A boss fight that has not started, with what entering it costs. */
const bossNotStarted = (canPay: boolean): Waiting => ({ ...notStarted(true), kind: "boss", entryCost: { energy: 20, canPay } });

test("a fight that can be fought and has not started offers Fight and Run away, and nothing else", () => {
  const text = words(notStarted(true));
  expect(text).toContain("Wild creatures appear! Fight them, or run away.");
  expect(text).not.toContain("fighting always wins");
  expect(buttons(notStarted(true))).toEqual([
    { label: "Fight", disabled: false },
    { label: "Run away", disabled: false },
  ]);
});

test("running away is offered with what it costs", () => {
  // Before the battle starts, on the player's turn, and while a target is being chosen.
  const paid = "Run away Running away costs 2 energy.";
  expect(words(notStarted(true))).toContain(`Fight ${paid}`);
  expect(words(going())).toContain(paid);
  expect(words(going(), { creatureId: "mine-a", skillId: "made-up-lash" })).toContain(`Choose another move ${paid}`);
});

test("a player who cannot pay to run away is not shown the button, and is told why and that they can fight on", () => {
  const why =
    "You cannot run away: it costs 2 energy, and you do not have enough. You can still fight on.";
  const hasRunAway = (view: FightView, startWith?: WaitingMove) => buttons(view, startWith).some((button) => button.label === "Run away");

  const before = notStarted(true, CANNOT_RUN);
  expect(words(before)).toContain(`Wild creatures appear! Fight them. Fight ${why}`);
  expect(words(before)).not.toContain("or run away");
  expect(buttons(before)).toEqual([{ label: "Fight", disabled: false }]);

  const during = going({ runAway: CANNOT_RUN });
  expect(words(during)).toContain(why);
  expect(hasRunAway(during)).toBe(false);
  // Every move can still be picked.
  expect(buttons(during).filter((button) => !button.disabled).map((button) => button.label)).toEqual([
    "Made-up Lash",
    "Made-up Wave",
    "Made-up Mend",
    "Plain attack",
  ]);

  const picked = { creatureId: "mine-a", skillId: "made-up-lash" };
  expect(words(during, picked)).toContain(`Choose another move ${why}`);
  expect(hasRunAway(during, picked)).toBe(false);
});

test("a boss fight that has not started says what entering costs, beside the Fight button", () => {
  const boss = bossNotStarted(true);
  const text = words(boss);
  expect(text).toContain("A boss fight");
  expect(text).toContain("A boss and its escorts are here! Fight them, or run away.");
  expect(text).not.toContain("Wild creatures appear!");
  // The cost is said before the button that takes it.
  expect(text).toContain(
    "Fighting this boss costs 20 energy, win or lose. It is taken when you press Fight, and running away does not give it back. Fight Run away",
  );
  expect(buttons(boss)).toEqual([
    { label: "Fight", disabled: false },
    { label: "Run away", disabled: false },
  ]);
  // A wild fight costs nothing to enter, and says nothing about a cost.
  expect(words(notStarted(true))).not.toContain("costs 20 energy");
  expect(words(notStarted(true))).not.toContain("boss");
});

test("a player who cannot pay a boss's entry cost is told so, cannot press Fight, and can still run away", () => {
  const boss = bossNotStarted(false);
  expect(words(boss)).toContain("Fighting this boss costs 20 energy, and you do not have that much. You cannot fight it until you do.");
  expect(buttons(boss)).toEqual([
    { label: "Fight", disabled: true },
    { label: "Run away", disabled: false },
  ]);
});

test("a boss the player has already fought today says when it opens again, and Fight cannot be pressed", () => {
  const boss: Waiting = { ...bossNotStarted(true), entryCost: { energy: 20, canPay: true, opensAgainAt: "03:00" } };
  expect(words(boss)).toContain("You have already fought this boss today. You can fight it again from 03:00, when your next day starts.");
  expect(buttons(boss)).toEqual([
    { label: "Fight", disabled: true },
    { label: "Run away", disabled: false },
  ]);
});

test("in a boss fight the boss is marked among the wild creatures, and nobody is marked in a wild fight", () => {
  const marks = (view: FightView) => [...page(view).matchAll(/<strong>([^<]*)<\/strong>\s*<span[^>]*>Boss<\/span>/g)].map(([, name]) => name);
  expect(marks(going({ kind: "boss", bossId: "wild-2" }))).toEqual(["Wild Cedar 2"]);
  expect(marks(over("win", "played", { kind: "boss", bossId: "wild-1" }))).toEqual(["Wild Cedar 1"]);
  expect(words(going())).not.toContain("Boss");
});

test("only a fight that can really be fought, is being fought or has ended takes the map's place", () => {
  expect(fightToShow(undefined)).toBeNull();
  expect(fightToShow(null)).toBeNull();
  expect(fightToShow(notStarted(false))).toBeNull();
  expect(fightToShow(notStarted(true))).toEqual(notStarted(true));
  expect(fightToShow(going())?.status).toBe("going");
  expect(fightToShow(over("win", "played"))?.status).toBe("over");
});

test("on the player's turn the screen says whose turn it is and lists its moves, each with what it does and who it is aimed at", () => {
  const text = words(going());
  expect(text).toContain("Your Alder 1's turn Choose a move.");
  expect(text).toContain("Made-up Lash Strike, strength 30. Target: one enemy.");
  expect(text).toContain("Made-up Wave EX Sweep, strength 15. Target: all enemies.");
  expect(text).toContain("Made-up Mend Cleanse plus Heal 15. Target: one ally.");
});

test("each move and each discovered wild skill says what it does in its own words, and an EX one what EX adds", () => {
  const drizzle = skill("Drizzle", { description: "It rains." });
  const pour = skill("Pour", { description: "It pours.", exDescription: "It floods.", ex: true });
  const view = going({
    creatures: [creature("mine-a", "player", "Alder", { skills: [drizzle, pour] }), creature("wild-1", "wild", "Cedar", { skills: [pour, hidden("wild-1", "tail")] })],
    turn: { creatureId: "mine-a", rest: { gives: 2 }, moves: [asMove(drizzle, ["wild-1"]), PLAIN] },
  });
  const text = words(view);
  expect(text).toContain("Made-up Drizzle Strike, strength 30. Target: one enemy. Costs 2 mana. It rains. Made-up Pour EX");
  expect(text).toContain("Not enough mana. It costs 2. It pours. EX: It floods. Plain attack");
  expect(text).toContain("Arms: Made-up Pour (EX). Strike, strength 30. Target: one enemy. It pours. EX: It floods. Tail: ?");
});

test("only an EX skill has the EX mark", () => {
  expect(page(going()).match(/anc-badge--ex/g)).toHaveLength(1);
});

test("a skill it cannot pay for says what it costs and cannot be picked", () => {
  const text = words(going());
  expect(text).toContain("Made-up Shell Shield 25 for 2 turns. Target: itself. Not enough mana. It costs 8.");
  expect(text).toContain("Made-up Hush Stun. Target: one enemy. Not enough mana. It costs 7.");
  const pressable = Object.fromEntries(buttons(going()).map((button) => [button.label, !button.disabled]));
  expect(pressable).toEqual({
    "Made-up Lash": true,
    "Made-up Wave": true,
    "Made-up Mend": true,
    "Made-up Shell": false,
    "Made-up Hush": false,
    "Plain attack": true,
    "Run away": true,
  });
});

test("the plain attack is always there, after the creature's own skills", () => {
  const labels = buttons(going()).map((button) => button.label);
  expect(labels).toEqual(["Made-up Lash", "Made-up Wave", "Made-up Mend", "Made-up Shell", "Made-up Hush", "Plain attack", "Run away"]);
  expect(words(going())).toContain("Plain attack Strike, strength 20. Target: one enemy.");
  // Even with no mana for any skill, the plain attack can be pressed.
  const allWaiting = going({ turn: { creatureId: "mine-a", rest: { gives: 2 }, moves: [PLAIN] } });
  expect(buttons(allWaiting).filter((button) => !button.disabled).map((button) => button.label)).toEqual(["Plain attack", "Run away"]);
});

test("pressing a move that takes no chosen target sends it at once, and one that needs a target waits for it", () => {
  expect(afterMovePress("mine-a", asMove(WAVE, null))).toEqual({ send: { skillId: "made-up-wave" } });
  expect(afterMovePress("mine-a", asMove(LASH, ["wild-1"]))).toEqual({ wait: { creatureId: "mine-a", skillId: "made-up-lash" } });
  // One legal target is still the player's to choose: the browser never chooses a target.
  expect(afterMovePress("mine-a", PLAIN)).toEqual({ wait: { creatureId: "mine-a", skillId: "plain-attack" } });
});

test("a move waits for its target only while it is still a move of the creature whose turn it is", () => {
  const { turn } = going();
  const lash = { creatureId: "mine-a", skillId: "made-up-lash" };
  expect(moveAwaitingTarget(turn, lash)?.targets).toEqual(["wild-1", "wild-2"]);
  expect(moveAwaitingTarget(turn, null)).toBeNull();
  expect(moveAwaitingTarget(null, lash)).toBeNull();
  // Picked for another creature, not one of this turn's moves, or a move that takes no target: nothing is waiting.
  expect(moveAwaitingTarget(turn, { creatureId: "mine-b", skillId: "made-up-lash" })).toBeNull();
  expect(moveAwaitingTarget(turn, { creatureId: "mine-a", skillId: "made-up-shell" })).toBeNull();
  expect(moveAwaitingTarget(turn, { creatureId: "mine-a", skillId: "made-up-wave" })).toBeNull();
});

test("after a move that needs a target is picked, the targets the server allows are offered by name", () => {
  const picked = { creatureId: "mine-a", skillId: "made-up-lash" };
  expect(words(going(), picked)).toContain("Your Alder 1's turn Choose a target for Made-up Lash. Wild Cedar 1 Wild Cedar 2 Choose another move");
  expect(buttons(going(), picked)).toEqual([
    { label: "Wild Cedar 1", disabled: false },
    { label: "Wild Cedar 2", disabled: false },
    { label: "Choose another move", disabled: false },
    { label: "Run away", disabled: false },
  ]);
  // Only the targets the server sent are offered: here Provoke has narrowed them to one.
  const narrowed = going({ turn: { creatureId: "mine-a", rest: { gives: 2 }, moves: [asMove(LASH, ["wild-2"]), PLAIN] } });
  expect(buttons(narrowed, picked).map((button) => button.label)).toEqual(["Wild Cedar 2", "Choose another move", "Run away"]);
  // An ally skill offers the player's own creatures.
  expect(buttons(going(), { creatureId: "mine-a", skillId: "made-up-mend" }).map((button) => button.label)).toEqual([
    "Your Alder 1",
    "Your Alder 2",
    "Choose another move",
    "Run away",
  ]);
});

test("the upcoming turn order is always shown, in the server's order, with the creature moving now marked", () => {
  const text = words(going());
  expect(text).toContain("Turn order Your Alder 1 Moving now Wild Cedar 2 Your Alder 2 Wild Cedar 1 Your Alder 1 Wild Cedar 2 Your team");
  expect(text.match(/Moving now/g)).toHaveLength(1);
  // It is also there while a target is being chosen.
  expect(words(going(), { creatureId: "mine-a", skillId: "made-up-lash" })).toContain("Turn order Your Alder 1 Moving now Wild Cedar 2");
});

test("the turn order is whatever the server sends: a new answer after a skill changes it is a new list", () => {
  const changed = going({ upcomingTurns: ["mine-b", "mine-a", "wild-1", "wild-2"], turn: { creatureId: "mine-b", rest: { gives: 2 }, moves: [PLAIN] } });
  expect(words(changed)).toContain("Turn order Your Alder 2 Moving now Your Alder 1 Wild Cedar 1 Wild Cedar 2 ");
  expect(words(changed)).toContain("Your Alder 2's turn");
});

test("two creatures of the same class are named apart, the same way everywhere on the screen", () => {
  const view = going({
    events: [
      { type: "skillUsed", byId: "mine-b", skillId: "plain-attack", ex: false, targetId: "wild-2" },
      { type: "damage", byId: "mine-b", skillId: "plain-attack", targetId: "wild-2", amount: 20, lucky: false, absorbed: 0, healthLost: 20, healthLeft: 90, defeated: false },
    ],
    eventCount: 2,
  });
  const text = words(view);
  for (const name of ["Your Alder 1", "Your Alder 2", "Wild Cedar 1", "Wild Cedar 2"]) expect(text).toContain(name);
  expect(text).toContain("Your team Your Alder 1 Health 110 / 110 Nothing on it. Your Alder 2 Health 64.5 / 110 Nothing on it.");
  expect(text).toContain("Wild creatures Wild Cedar 1 Health 110 / 110 Nothing on it. Wild Cedar 2 ");
  expect(text).toContain("What happened Your Alder 2 used its plain attack on Wild Cedar 2. Wild Cedar 2 was hit for 20 damage. It has 90 Health left.");
});

test("each creature's Health is a bar with its numbers, named for a screen reader", () => {
  const html = page(going());
  expect(html).toContain('aria-label="Your Alder 2 Health"');
  expect(html).toMatch(/role="progressbar" aria-label="Your Alder 2 Health" aria-valuemin="0" aria-valuemax="110" aria-valuenow="64.5"/);
  expect(html.match(/role="progressbar"/g)).toHaveLength(4);
});

test("a defeated creature is marked as defeated", () => {
  const view = going({
    creatures: [
      creature("mine-a", "player", "Alder", { skills: [LASH] }),
      creature("wild-1", "wild", "Cedar", { health: 0, defeated: true }),
      creature("wild-2", "wild", "Cedar"),
    ],
  });
  const text = words(view);
  expect(text).toContain("Wild Cedar 1 Defeated Health 0 / 110");
  expect(text).not.toContain("Wild Cedar 2 Defeated");
  expect(text).not.toContain("Your Alder 1 Defeated");
});

test("what is on a creature is told in plain words", () => {
  const view = going({
    creatures: [
      creature("mine-a", "player", "Alder", {
        skills: [LASH],
        effects: [
          { kind: "shield", size: 20, turnsLeft: 2 },
          { kind: "speedDown", size: 20, turnsLeft: 1 },
        ],
      }),
      creature("wild-1", "wild", "Cedar", { effects: [{ kind: "stun", size: 0, turnsLeft: null }] }),
    ],
  });
  const text = words(view);
  expect(text).toContain("Your Alder 1 Health 110 / 110 On it: Shield 20, 2 turns left; Speed down 20%, 1 turn left.");
  expect(text).toContain("Wild Cedar 1 Health 110 / 110 On it: Stunned.");
});

test("what happened is a list, oldest first and newest last, and says so when nothing has happened", () => {
  expect(words(going())).toContain("What happened Nothing yet.");
  const view = going({
    events: [
      { type: "builtInEffect", byId: "wild-1", effectId: "standing-stones" },
      { type: "effectApplied", byId: "wild-1", skillId: null, targetId: "wild-1", effect: "shield", size: 12, turns: 3 },
      { type: "turnLost", creatureId: "wild-2", reason: "stun" },
    ],
    eventCount: 3,
  });
  expect(words(view)).toContain(
    "What happened Wild Cedar 1's own effect went off: Standing Stones. Wild Cedar 1 now has Shield 12 for 3 turns. Wild Cedar 2 is stunned and lost its turn. ",
  );
  expect(page(view).match(/<li>/g)).toHaveLength(6 + 3);
});

const ENDINGS: [string, Battle["result"], Battle["endedBy"], string][] = [
  ["won", "win", "played", "You won. You stay where you are."],
  ["lost", "loss", "played", "You lost, and woke up at an entrance of this map."],
  ["run from", "fled", "played", "You ran away. You stay where you are."],
  [
    "ended by the daily reset",
    "loss",
    "reset",
    "This fight was still going at your daily reset, so it ended as a loss. You woke up at an entrance of this map.",
  ],
];

test.each(ENDINGS)("a fight that was %s says so, and offers only the way back to the map", (_how, result, endedBy, sentence) => {
  const view = over(result, endedBy, { events: [{ type: "turnLost", creatureId: "wild-2", reason: "stun" }], eventCount: 1 });
  const text = words(view);
  expect(text).toContain(`The fight is over ${sentence} Back to the map`);
  expect(buttons(view)).toEqual([{ label: "Back to the map", disabled: false }]);
  // Nothing is said about running away once the fight is over.
  expect(text).not.toMatch(/run away|running away/i);
  // No move can be picked and there is no turn order once it is over. The two sides and what happened stay up.
  expect(text).not.toContain("Choose a move");
  expect(text).not.toContain("Turn order");
  expect(text).toContain("Your team Your Alder 1");
  expect(text).toContain("What happened Wild Cedar 2 is stunned and lost its turn.");
});

test("the screen has a status line for the server's sentence", () => {
  expect(page(notStarted(true))).toContain('<p role="status"></p>');
  expect(page(going())).toContain('<p role="status"></p>');
});

test("after a win, the result says what each gene earned toward EX", () => {
  const creatureId = "mine-a" as Battle extends { exAwards: (infer Award)[] } ? Award extends { creatureId: infer Id } ? Id : never : never;
  const view = over("win", "played", {
    exAwards: [
      { creatureId, part: "crown", skillId: LASH.skillId, points: 5, exPoints: 45, exPointsNeeded: 100, becameEx: false },
      { creatureId, part: "tail", skillId: "not-listed", points: 10, exPoints: 100, exPointsNeeded: 100, becameEx: true },
    ],
  });
  const text = words(view);
  expect(text).toContain(`Your Alder 1's Crown skill, ${LASH.name}, earned 5 EX points. It has 45 of 100.`);
  expect(text).toContain("Your Alder 1's Tail skill earned 10 EX points and is now EX.");
});

test("a wild creature lists its five body parts: a skill the player has not discovered is its part and a ?", () => {
  const bite = skill("Bite", { cost: 2 });
  const gust = skill("Gust", { part: "tail", ex: true, target: "allEnemies", effects: [{ effect: "sweep", strength: 18 }], cost: 2 });
  const view = going({
    creatures: [
      creature("mine-a", "player", "Alder", { skills: [LASH, WAVE, MEND, SHELL, HUSH] }),
      creature("wild-1", "wild", "Cedar", {
        skills: [hidden("wild-1", "crown"), hidden("wild-1", "eyes"), bite, hidden("wild-1", "mantle"), gust],
      }),
      creature("wild-2", "wild", "Cedar", { skills: (["crown", "eyes", "arms", "mantle", "tail"] as const).map((part) => hidden("wild-2", part)) }),
    ],
  });
  const text = words(view);
  expect(text).toContain(
    "Wild Cedar 1 Health 110 / 110 Nothing on it. Crown: ? Eyes: ? Arms: Made-up Bite. Strike, strength 30. Target: one enemy. " +
      "Mantle: ? Tail: Made-up Gust (EX). Sweep, strength 18. Target: all enemies.",
  );
  expect(text).toContain("Wild Cedar 2 Health 110 / 110 Nothing on it. Crown: ? Eyes: ? Arms: ? Mantle: ? Tail: ? ");
  // A "?" card has no name to show and nothing to press, and nothing about it is on the page but its part.
  expect(text).not.toMatch(/undefined|null|NaN|hidden:/);
  expect(page(view)).not.toContain("hidden:");
});

test("a player's own creatures never show a ?: their skills are the moves on their turn, each by name", () => {
  const text = words(going());
  expect(text).not.toContain("?");
  expect(text).toContain("Your team Your Alder 1 Health 110 / 110 Nothing on it. Your Alder 2 Health");
});

test("a ? card among the creature's own skills, which the server never sends, breaks nothing: every move is still offered", () => {
  const view = going({
    creatures: [creature("mine-a", "player", "Alder", { skills: [hidden("mine-a", "arms"), WAVE] }), creature("wild-1", "wild", "Cedar")],
    turn: { creatureId: "mine-a", rest: { gives: 2 }, moves: [asMove(LASH, ["wild-1"]), asMove(WAVE, null), PLAIN] },
  });
  expect(buttons(view).map((button) => button.label)).toEqual(["Made-up Wave", "Made-up Lash", "Plain attack", "Run away"]);
  expect(words(view)).not.toMatch(/undefined|null|NaN/);
});

test("a move that has just been discovered reads by its name in what happened, and its card is shown", () => {
  const bite = skill("Bite", { cost: 2 });
  const used: Battle["events"] = [
    { type: "skillUsed", byId: "wild-1", skillId: bite.skillId, ex: false, targetId: "mine-a" },
    { type: "damage", byId: "wild-1", skillId: bite.skillId, targetId: "mine-a", amount: 30, lucky: false, absorbed: 0, healthLost: 30, healthLeft: 80, defeated: false },
  ];
  const before = going({ creatures: [creature("mine-a", "player", "Alder", { skills: [LASH] }), creature("wild-1", "wild", "Cedar", { skills: [hidden("wild-1", "arms")] })] });
  expect(words(before)).toContain("Arms: ?");
  expect(words(before)).not.toContain("Made-up Bite");
  const after = going({
    creatures: [creature("mine-a", "player", "Alder", { skills: [LASH] }), creature("wild-1", "wild", "Cedar", { skills: [bite] })],
    events: used,
    eventCount: 2,
  });
  expect(words(after)).toContain("Arms: Made-up Bite. Strike, strength 30. Target: one enemy.");
  expect(words(after)).toContain("What happened Wild Cedar 1 used Made-up Bite on Your Alder 1. Your Alder 1 was hit for 30 damage. It has 80 Health left.");
  // If an event ever pointed at a "?" card, it would name no skill and show no id.
  const pointing = going({
    creatures: before.creatures,
    events: [{ type: "skillUsed", byId: "wild-1", skillId: "hidden:wild-1:arms", ex: false, targetId: "mine-a" }],
    eventCount: 1,
  });
  expect(words(pointing)).toContain("What happened Wild Cedar 1 used a skill on Your Alder 1.");
  expect(page(pointing)).not.toContain("hidden:");
});

test("the bottom command dock shows only the active attacking creature's skills, not all six fighters' lists", () => {
  const flare = skill("Flare", { part: "crown" });
  const fang = skill("Fang", { part: "arms", cost: 2 });
  const threeVthree = going({
    creatures: [
      creature("mine-a", "player", "Alder", { skills: [LASH, WAVE] }),
      creature("mine-b", "player", "Birch", { skills: [flare, MEND] }),
      creature("mine-c", "player", "Elm", { skills: [SHELL] }),
      creature("wild-1", "wild", "Cedar", { skills: [fang, hidden("wild-1", "crown")] }),
      creature("wild-2", "wild", "Cedar", { skills: [hidden("wild-2", "eyes")] }),
      creature("wild-3", "wild", "Dune", { skills: [hidden("wild-3", "tail")] }),
    ],
    turn: {
      creatureId: "mine-a",
      rest: { gives: 2 },
      moves: [asMove(LASH, ["wild-1", "wild-2", "wild-3"]), asMove(WAVE, null), PLAIN],
    },
  });

  const html = page(threeVthree);
  // 3v3 faceoff arena renders left-facing wild figures and right-facing player figures with no visible enemy inspector open.
  expect(html).toContain('data-arena="3v3-faceoff"');
  expect(html).toContain('data-formation-side="player" data-team-size="3"');
  expect(html).toContain('data-formation-side="wild" data-team-size="3"');
  expect(html).not.toContain('data-inspector="');
  expect(html).toContain('data-command-dock="mine-a"');

  // Extract only the command dock markup to confirm only mine-a's skills are rendered there.
  const dockMatch = /data-command-dock="mine-a"[\s\S]*?<\/section>/.exec(html);
  expect(dockMatch).not.toBeNull();
  const dockText = read(dockMatch![0]);
  expect(dockText).toContain("Made-up Lash");
  expect(dockText).toContain("Made-up Wave");
  expect(dockText).toContain("Plain attack");
  expect(dockText).not.toContain("Made-up Flare");
  expect(dockText).not.toContain("Made-up Mend");
  expect(dockText).not.toContain("Made-up Shell");
  expect(dockText).not.toContain("Made-up Fang");
});

test("clicking an enemy figure opens the Enemy Skill Inspector with revealed skills and ? cards, and clicking another enemy switches it", () => {
  const bite = skill("Bite", { part: "arms", cost: 2 });
  const gust = skill("Gust", { part: "tail", ex: true, target: "allEnemies", effects: [{ effect: "sweep", strength: 18 }], cost: 2 });
  const view = going({
    creatures: [
      creature("mine-a", "player", "Alder", { skills: [LASH, WAVE] }),
      creature("mine-b", "player", "Birch", { skills: [MEND, SHELL] }),
      creature("wild-1", "wild", "Cedar", {
        skills: [hidden("wild-1", "crown"), hidden("wild-1", "eyes"), bite, hidden("wild-1", "mantle"), gust],
      }),
      creature("wild-2", "wild", "Cedar", {
        skills: [hidden("wild-2", "crown"), hidden("wild-2", "eyes"), hidden("wild-2", "arms"), hidden("wild-2", "mantle"), hidden("wild-2", "tail")],
      }),
    ],
  });

  // Pure figure-click state transitions when not awaiting target:
  expect(afterFighterPress("wild-1", null, null)).toEqual({ inspect: "wild-1" });
  expect(afterFighterPress("wild-2", null, "wild-1")).toEqual({ inspect: "wild-2" });
  expect(afterFighterPress("wild-2", null, "wild-2")).toEqual({ inspect: null });

  // Enemy 1 inspected: displays revealed Bite & Gust (EX) cards alongside 3 MysterySkillCard "?" cards.
  const inspectWild1 = page(view, undefined, "wild-1");
  expect(inspectWild1).toContain('data-inspector="enemy" data-inspected-id="wild-1"');
  expect(inspectWild1).toContain('data-inspect-skill="made-up-bite"');
  expect(inspectWild1).toContain('data-inspect-skill="made-up-gust"');
  expect(inspectWild1.match(/data-mystery="true"/g)).toHaveLength(3);
  expect(read(inspectWild1)).toContain("Wild Cedar 1 Enemy skills");
  expect(read(inspectWild1)).toContain("Close");
  expect(inspectWild1).not.toContain("hidden:");

  // Switching to Enemy 2 replaces the inspector with Enemy 2's 5 MysterySkillCard "?" cards.
  const inspectWild2 = page(view, undefined, "wild-2");
  expect(inspectWild2).toContain('data-inspector="enemy" data-inspected-id="wild-2"');
  expect(inspectWild2).not.toContain('data-inspect-skill="made-up-bite"');
  expect(inspectWild2.match(/data-mystery="true"/g)).toHaveLength(5);

  // Clicking a non-active ally opens the Ally Inspector with Inspecting badge and Back to active attacker button.
  const inspectAlly = page(view, undefined, "mine-b");
  expect(inspectAlly).toContain('data-inspector="ally" data-inspected-id="mine-b"');
  expect(inspectAlly).toContain('data-inspect-skill="made-up-mend"');
  expect(inspectAlly).toContain('data-inspect-skill="made-up-shell"');
  expect(read(inspectAlly)).toContain("Inspecting");
  expect(read(inspectAlly)).toContain("Back to active attacker");
});

test("clicking a legal enemy figure while awaiting target sends the move with that enemy's targetId", () => {
  const picked = { creatureId: "mine-a", skillId: "made-up-lash" };
  const view = going();
  const awaiting = moveAwaitingTarget(view.turn, picked);
  expect(awaiting).not.toBeNull();

  // Clicking a legal target figure directly on the 3v3 stage dispatches play with its targetId.
  expect(afterFighterPress("wild-2", awaiting, null)).toEqual({
    play: { skillId: "made-up-lash", targetId: "wild-2" },
  });
  expect(afterFighterPress("wild-1", awaiting, "wild-2")).toEqual({
    play: { skillId: "made-up-lash", targetId: "wild-1" },
  });

  // Clicking a figure that is NOT a legal target (e.g. Provoke narrowed targets to wild-2 only) never sends an illegal move.
  const provoked = going({ turn: { creatureId: "mine-a", rest: { gives: 2 }, moves: [asMove(LASH, ["wild-2"]), PLAIN] } });
  const provokedAwaiting = moveAwaitingTarget(provoked.turn, picked);
  expect(afterFighterPress("wild-1", provokedAwaiting, null)).toEqual({ inspect: "wild-1" });
  expect(afterFighterPress("wild-2", provokedAwaiting, null)).toEqual({
    play: { skillId: "made-up-lash", targetId: "wild-2" },
  });

  // Rendered arena highlights only legal targets with targetable attributes and accessible targeting labels.
  const html = page(provoked, picked);
  expect(html).toContain('aria-label="Target Wild Cedar 2 with Made-up Lash"');
  expect(html).toContain('data-fighter-btn="wild-2" data-targetable="true"');
  expect(html).not.toContain('data-fighter-btn="wild-1" data-targetable="true"');
  expect(html).toContain("anc-b-figure__reticle");
});

test("battle screen user-facing copy contains zero em dashes", () => {
  const samples = [
    words(notStarted(true)),
    words(bossNotStarted(true)),
    words(going()),
    words(going(), { creatureId: "mine-a", skillId: "made-up-lash" }),
    read(page(going(), undefined, "wild-1")),
    read(page(going(), undefined, "wild-1", { regionName: "Cinderback", classId: "emberoth", damagePercent: 10 })),
    words(over("win", "played")),
  ];
  for (const sample of samples) {
    expect(sample).not.toContain("\u2014");
  }
});

test("resolveBattleBackdrop maps Wakeshore, Cinderback, and Underglow names and canonical content/regions cells to painted 16-bit backdrops", () => {
  expect(resolveBattleBackdrop("Wakeshore")).toEqual({
    id: "wakeshore",
    src: "/assets/battle/bg-wakeshore.png",
    label: "Wakeshore",
  });
  expect(resolveBattleBackdrop("Awakening Coast")).toMatchObject({ id: "wakeshore", src: "/assets/battle/bg-wakeshore.png" });
  expect(resolveBattleBackdrop("Region 1")).toMatchObject({ id: "wakeshore", src: "/assets/battle/bg-wakeshore.png" });
  expect(resolveBattleBackdrop(null, { x: 1, y: 1 })).toMatchObject({ id: "wakeshore", src: "/assets/battle/bg-wakeshore.png" });
  expect(resolveBattleBackdrop(undefined, undefined)).toMatchObject({ id: "wakeshore", src: "/assets/battle/bg-wakeshore.png" });

  expect(resolveBattleBackdrop("Cinderback")).toEqual({
    id: "cinderback",
    src: "/assets/battle/bg-cinderback.png",
    label: "Cinderback",
  });
  expect(resolveBattleBackdrop("Volcano Slopes")).toMatchObject({ id: "cinderback", src: "/assets/battle/bg-cinderback.png" });
  expect(resolveBattleBackdrop("Region 2")).toMatchObject({ id: "cinderback", src: "/assets/battle/bg-cinderback.png" });
  expect(resolveBattleBackdrop(null, { x: 0, y: 1 })).toMatchObject({ id: "cinderback", src: "/assets/battle/bg-cinderback.png" });

  expect(resolveBattleBackdrop("Underglow")).toEqual({
    id: "underglow",
    src: "/assets/battle/bg-underglow.png",
    label: "Underglow",
  });
  expect(resolveBattleBackdrop("Inside the Volcano")).toMatchObject({ id: "underglow", src: "/assets/battle/bg-underglow.png" });
  expect(resolveBattleBackdrop("Region 3")).toMatchObject({ id: "underglow", src: "/assets/battle/bg-underglow.png" });
  expect(resolveBattleBackdrop("locked-region")).toMatchObject({ id: "underglow", src: "/assets/battle/bg-underglow.png" });
  expect(resolveBattleBackdrop(null, { x: 0, y: 0 })).toMatchObject({ id: "underglow", src: "/assets/battle/bg-underglow.png" });

  // Explicit regionName always takes precedence over regionCell.
  expect(resolveBattleBackdrop("Cinderback", { x: 1, y: 1 })).toMatchObject({ id: "cinderback", src: "/assets/battle/bg-cinderback.png" });
  expect(resolveBattleBackdrop("Wakeshore", { x: 0, y: 0 })).toMatchObject({ id: "wakeshore", src: "/assets/battle/bg-wakeshore.png" });
});

test("active battle renders zero-scroll viewport container, painted region backdrop, bigger sprites, floating log, and collectible SkillCards", () => {
  const sunfire = skill("Sunfire Halo", {
    skillId: "sunfire-halo",
    name: "Sunfire Halo",
    part: "crown",
    ex: true,
    effects: [{ effect: "sweep", strength: 25 }],
    target: "allEnemies",
  });
  const flameWhip = skill("Flame Whip", {
    skillId: "flame-whip",
    name: "Flame Whip",
    part: "arms",
    effects: [{ effect: "strike", strength: 30 }],
  });
  const oceanMantle = skill("Ocean Mantle", {
    skillId: "ocean-mantle",
    name: "Ocean Mantle",
    part: "mantle",
    target: "self",
    effects: [{ effect: "shield", strength: 28, turns: 2 }],
    cost: 8,
  });

  const view = going({
    creatures: [
      creature("mine-a", "player", "Emberoth", {
        classId: "emberoth",
        skills: [sunfire, flameWhip, oceanMantle],
      }),
      creature("wild-1", "wild", "Thalune", { classId: "thalune" }),
    ],
    turn: {
      creatureId: "mine-a",
      rest: { gives: 2 },
      moves: [asMove(sunfire, null), asMove(flameWhip, ["wild-1"]), PLAIN],
    },
  });

  const html = page(view, undefined, null, { regionName: "Cinderback", classId: "emberoth", damagePercent: 10 });
  // Zero-scroll viewport shell + painted region backdrop
  expect(html).toContain("anc-b-shell--viewport");
  expect(html).toContain('data-battle-viewport="true"');
  expect(html).toContain('data-backdrop-id="cinderback"');
  expect(html).toContain('data-backdrop-src="/assets/battle/bg-cinderback.png"');
  expect(html).toContain("/assets/battle/bg-cinderback.png");
  // Pre-battle also uses the zero-scroll viewport backdrop shell, while ended battle allows clean capture scrolling
  expect(page(notStarted(true))).toContain("anc-b-shell--viewport");
  expect(page(over("win", "played"))).toContain("anc-b-shell--ended");
  expect(page(over("win", "played"))).not.toContain("anc-b-shell--viewport");

  // Collectible SkillCard instances in bottom command dock with illustrated 16-bit artwork & root-class frames
  expect(html).toContain("anc-b-card-hand");
  expect(html).toContain('data-skill-card="true"');
  expect(html).toContain("anc-skill-card--dock");
  expect(html).toContain('src="/assets/skill-cards/emberoth/sunfire-halo.png"');
  expect(html).toContain('src="/assets/skill-cards/emberoth/flame-whip.png"');
  expect(html).toContain('src="/assets/skill-cards/thalune/ocean-mantle.png"');
  expect(html).toContain("anc-skill-card--rare");
  expect(html).toContain("anc-skill-card--ex");
  expect(html).toContain("anc-skill-card--plain");
  expect(html).toContain("Needs 8 mana");

  // Floating collapsed top-right Log (N) drawer out of vertical flow
  expect(html).toContain('data-log-drawer="true" data-log-open="false"');
  expect(html).toContain('data-log-toggle="true"');
  expect(html).toContain("Log (0)");

  // Stylesheet enforces zero-scroll viewport lock, dedicated topbar/log columns, grounded 3v3 floor stagger, bigger sprite scaling, and zero CSS tile grid on arena
  expect(battleScreenCss).toContain(".anc-frame__main:has(> .anc-b-shell--viewport)");
  expect(battleScreenCss).toContain('"topbar log"');
  expect(battleScreenCss).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
  expect(battleScreenCss).toContain("calc(100dvh - 56px)");
  expect(battleScreenCss).toContain("calc(100dvh - 116px)");
  expect(battleScreenCss).toContain("clamp(128px, 19vh, 184px)");
  expect(battleScreenCss).toContain("clamp(108px, 16vh, 148px)");
  expect(battleScreenCss).toContain("clamp(76px, 21vw, 108px)");
  expect(battleScreenCss).not.toContain("anc-b-arena__scenery");
  expect(read(html)).not.toContain("\u2014");
});

test("BattleScreen reads current region from walk:here when regionModifier is absent and falls back safely to Wakeshore", () => {
  vi.mocked(useQuery).mockReturnValueOnce({
    regionLabel: "Underglow",
    position: { region: { x: 0, y: 0 }, map: { x: 0, y: 0 }, tile: { x: 0, y: 0 } },
  } as never);
  const underglowHtml = page(going());
  expect(underglowHtml).toContain('data-backdrop-id="underglow"');
  expect(underglowHtml).toContain("/assets/battle/bg-underglow.png");

  vi.mocked(useQuery).mockImplementationOnce(() => {
    throw new Error("walk:here not mocked");
  });
  const fallbackHtml = page(going());
  expect(fallbackHtml).toContain('data-backdrop-id="wakeshore"');
  expect(fallbackHtml).toContain("/assets/battle/bg-wakeshore.png");
});

test("Enemy Skill Inspector renders matching collectible SkillCard art and MysteryBattleCard ? slots in a floating overlay", () => {
  const eclipse = skill("Eclipse Crown", {
    skillId: "eclipse-crown",
    name: "Eclipse Crown",
    part: "crown",
    ex: true,
    target: "oneEnemy",
    effects: [{ effect: "stun" }],
    cost: 2,
  });
  const view = going({
    creatures: [
      creature("mine-a", "player", "Emberoth", { classId: "emberoth", skills: [LASH] }),
      creature("wild-1", "wild", "Noctharn", {
        classId: "noctharn",
        skills: [eclipse, hidden("wild-1", "eyes"), hidden("wild-1", "arms"), hidden("wild-1", "mantle"), hidden("wild-1", "tail")],
      }),
    ],
  });

  const html = page(view, undefined, "wild-1");
  expect(html).toContain("anc-b-inspector-backdrop");
  expect(html).toContain('data-inspector="enemy" data-inspected-id="wild-1"');
  expect(html).toContain('data-inspect-skill="eclipse-crown"');
  expect(html).toContain("anc-skill-card--inspector");
  expect(html).toContain("anc-skill-card--noctharn");
  expect(html).toContain("anc-skill-card--rare");
  expect(html).toContain("anc-skill-card--ex");
  expect(html).toContain('src="/assets/skill-cards/noctharn/eclipse-crown.png"');
  expect(html.match(/anc-skill-card--mystery/g)).toHaveLength(4);
  expect(html.match(/data-mystery="true"/g)).toHaveLength(4);
  expect(html).toContain(">?<");
  expect(html).not.toContain("hidden:");
  expect(read(html)).not.toContain("\u2014");
});

test("skillEffectsToMetrics and targetShortLabel convert every SkillEffect variant and target into 16-bit SkillCard metrics", () => {
  expect(targetShortLabel("oneEnemy")).toBe("1 Enemy");
  expect(targetShortLabel("allEnemies")).toBe("All Enemies");
  expect(targetShortLabel("oneAlly")).toBe("1 Ally");
  expect(targetShortLabel("allAllies")).toBe("All Allies");
  expect(targetShortLabel("self")).toBe("Self");

  const converted = skillEffectsToMetrics([
    { effect: "strike", strength: 30 },
    { effect: "sweep", strength: 18 },
    { effect: "flurry", strength: 36, hits: 3 },
    { effect: "heal", strength: 22 },
    { effect: "shield", strength: 25, turns: 2 },
    { effect: "recovery", strength: 24, turns: 3 },
    { effect: "damageOverTime", kind: "burn", strength: 18, turns: 2 },
    { effect: "damageOverTime", kind: "poison", strength: 15, turns: 3 },
    { effect: "stun" },
    { effect: "provoke", turns: 2 },
    { effect: "speed", direction: "up", strength: 25, turns: 2 },
    { effect: "speed", direction: "down", strength: 20, turns: 1 },
    { effect: "invisible" },
    { effect: "cleanse" },
    { effect: "empowerExpose", kind: "empower", strength: 20, turns: 2 },
    { effect: "empowerExpose", kind: "expose", strength: 15, turns: 2 },
  ]);

  expect(converted).toEqual([
    { kind: "strike", value: "30", label: "Strike, strength 30" },
    { kind: "sweep", value: "18", sub: "ALL", label: "Sweep, strength 18" },
    { kind: "flurry", value: "36", sub: "3x", label: "Flurry, strength 36 shared over 3 hits" },
    { kind: "heal", value: "+22", label: "Heal 22" },
    { kind: "shield", value: "25", sub: "2T", label: "Shield 25 for 2 turns" },
    { kind: "recovery", value: "+24", sub: "3T", label: "Recovery 24 shared over 3 turns" },
    { kind: "burn", value: "18", sub: "2T", label: "Burn, strength 18 shared over 2 turns" },
    { kind: "poison", value: "15", sub: "3T", label: "Poison, strength 15 shared over 3 turns" },
    { kind: "stun", value: "STUN", label: "Stun" },
    { kind: "provoke", value: "TAUNT", sub: "2T", label: "Provoke for 2 turns" },
    { kind: "speedUp", value: "+25%", sub: "2T", label: "Speed up 25% for 2 turns" },
    { kind: "speedDown", value: "-20%", sub: "1T", label: "Speed down 20% for 1 turn" },
    { kind: "invisible", value: "STEALTH", label: "Invisible" },
    { kind: "cleanse", value: "CLEANSE", label: "Cleanse" },
    { kind: "empower", value: "+20%", sub: "2T", label: "Empower 20% for 2 turns" },
    { kind: "expose", value: "-15%", sub: "2T", label: "Expose 15% for 2 turns" },
  ]);

  // Untagged legacy damageOverTime infers burn for Emberoth, poison for Noctharn, and dot otherwise
  // (Briaroth thorns are neither burn nor poison), while always honoring an explicit server effect.kind first.
  expect(skillEffectsToMetrics([{ effect: "damageOverTime", strength: 16, turns: 2 }], "emberoth")[0]?.kind).toBe("burn");
  expect(skillEffectsToMetrics([{ effect: "damageOverTime", strength: 16, turns: 2 }], "noctharn")[0]?.kind).toBe("poison");
  expect(skillEffectsToMetrics([{ effect: "damageOverTime", strength: 16, turns: 2 }], "briaroth")[0]?.kind).toBe("dot");
  expect(skillEffectsToMetrics([{ effect: "damageOverTime", strength: 16, turns: 2 }], "gravorn")[0]?.kind).toBe("dot");
  expect(skillEffectsToMetrics([{ effect: "damageOverTime", kind: "poison", strength: 16, turns: 2 }], "emberoth")[0]?.kind).toBe("poison");
});

test("BattleScreen wires visual metric icons, class emblems, Plain Attack art/metrics, and Inspector metrics cleanly with zero em dashes", () => {
  const furnaceHorns = skill("Furnace Horns", {
    skillId: "furnace-horns",
    name: "Furnace Horns",
    part: "crown",
    target: "allEnemies",
    effects: [
      { effect: "sweep", strength: 22 },
      { effect: "damageOverTime", strength: 14, turns: 2 },
    ],
  });
  const venomClaws = skill("Venom Claws", {
    skillId: "venom-claws",
    name: "Venom Claws",
    part: "arms",
    target: "oneEnemy",
    effects: [
      { effect: "flurry", strength: 28, hits: 3 },
      { effect: "damageOverTime", kind: "poison", strength: 12, turns: 2 },
    ],
    cost: 2,
  });

  const view = going({
    creatures: [
      creature("mine-a", "player", "Emberoth", { classId: "emberoth", skills: [furnaceHorns] }),
      creature("wild-1", "wild", "Noctharn", {
        classId: "noctharn",
        skills: [venomClaws, hidden("wild-1", "tail")],
      }),
    ],
    turn: {
      creatureId: "mine-a",
      rest: { gives: 2 },
      moves: [asMove(furnaceHorns, null), PLAIN],
    },
  });

  const html = page(view, undefined, "wild-1");
  // Bottom dock renders root-class skin, class emblem medallion, metric icons (sweep + burn + plain strike), and target pills
  expect(html).toContain('data-has-metrics="true"');
  expect(html).toContain('data-skill-metrics="true"');
  expect(html).toContain('data-class-emblem-badge="emberoth"');
  expect(html).toContain('data-metric-kind="sweep"');
  expect(html).toContain('data-metric-kind="burn"');
  expect(html).toContain('data-metric-kind="strike"');
  expect(html).toContain('src="/assets/skill-cards/common/plain-attack.png"');
  expect(html).toContain("All Enemies");
  expect(html).toContain("1 Enemy");

  // Floating Enemy Inspector also renders full dark Noctharn skin + flurry + poison visual metrics alongside ? mystery card
  expect(html).toContain('data-class-emblem-badge="noctharn"');
  expect(html).toContain('data-metric-kind="flurry"');
  expect(html).toContain('data-metric-kind="poison"');
  expect(html).toContain("3x");
  expect(html).toContain('data-mystery="true"');

  // Plain Attack uses neutral wanderyn emblem matching its sunlit parchment theme rather than the attacker's class emblem
  expect(html).toContain('data-class-emblem-badge="wanderyn"');

  // Seamless full-bleed stage wraps both 3v3 arena and translucent overlay dock (no opaque beige bottom panel)
  expect(html).toContain('data-seamless-stage="true"');
  expect(html).toContain('data-overlay-dock="true"');
  expect(html).toContain("anc-b-dock__bar-bg");
  expect(battleScreenCss).toContain("rgba(26, 18, 12, 0.78)");
  expect(battleScreenCss).toContain("backdrop-filter: blur(6px)");
  // Rear and foreground fighters sit solidly grounded on the stone courtyard path with lower-center cue pill above the dock
  expect(battleScreenCss).toContain("transform: translateY(-20px)");
  expect(battleScreenCss).toContain("bottom: 4px");
  expect(read(html)).not.toContain("\u2014");

  // Active PvE fights (both dock cards and large inspector cards + "?" mystery cards) NEVER show origin stories (#501, D-75)
  const furnaceOrigin = emberothClass.skills.find((s) => s.id === "furnace-horns")!.originStory;
  const venomOrigin = noctharnClass.skills.find((s) => s.id === "venom-claws")!.originStory;
  expect(html).not.toContain('data-skill-origin="true"');
  expect(html).not.toContain("anc-skill-card__origin");
  expect(html).not.toContain(furnaceOrigin);
  expect(html).not.toContain(venomOrigin);
});

test("parseEventCastBeats wires each cast beat to its generic battle effectType and effectKind cleanly", () => {
  const burnSkill = skill("Ember Flare", {
    skillId: "ember-flare",
    name: "Ember Flare",
    effects: [{ effect: "damageOverTime", kind: "burn", strength: 16, turns: 2 }],
  });
  const creatures = [
    creature("mine-a", "player", "Emberoth", { classId: "emberoth", skills: [LASH, WAVE, MEND, SHELL, burnSkill] }),
    creature("wild-1", "wild", "Thalune", { classId: "thalune", skills: [hidden("wild-1", "crown")] }),
    creature("wild-2", "wild", "Gravorn", { classId: "gravorn" }),
  ];
  const names = battleNames(creatures);
  let seq = 0;

  const beats = parseEventCastBeats(
    [
      { type: "skillUsed", byId: "mine-a", skillId: WAVE.skillId, ex: true, targetId: null },
      { type: "damage", byId: "mine-a", skillId: WAVE.skillId, targetId: "wild-1", amount: 15, lucky: false, absorbed: 0, healthLost: 15, healthLeft: 95, defeated: false },
      { type: "skillUsed", byId: "mine-a", skillId: MEND.skillId, ex: false, targetId: "mine-a" },
      { type: "skillUsed", byId: "mine-a", skillId: burnSkill.skillId, ex: false, targetId: "wild-1" },
      { type: "skillUsed", byId: "mine-a", skillId: "plain-attack", ex: false, targetId: "wild-1" },
      // Hidden wild skill infers its animation cleanly from visible battle events (never leaks hidden card data).
      { type: "skillUsed", byId: "wild-1", skillId: "hidden:wild-1:crown", ex: false, targetId: "mine-a" },
      { type: "effectApplied", byId: "wild-1", skillId: "hidden:wild-1:crown", targetId: "mine-a", effect: "stun", size: 0, turns: null },
    ],
    creatures,
    names,
    () => {
      seq += 1;
      return seq;
    },
  );

  expect(beats.map((beat) => ({ skillName: beat.skillName, effectType: beat.effectType, effectKind: beat.effectKind, direction: beat.direction }))).toEqual([
    { skillName: "Made-up Wave", effectType: "sweep", effectKind: undefined, direction: "to-right" },
    { skillName: "Made-up Mend", effectType: "cleanse", effectKind: undefined, direction: "to-right" },
    { skillName: "Ember Flare", effectType: "dot", effectKind: "burn", direction: "to-right" },
    { skillName: "Plain attack", effectType: "strike", effectKind: undefined, direction: "to-right" },
    { skillName: "Skill", effectType: "stun", effectKind: undefined, direction: "to-left" },
  ]);
});

test("battleScreenCss pins formations to a single grounded grid row, locks 4:3 proportional cards, and scales fighter classes by lore", () => {
  expect(battleScreenCss).toMatch(/\.anc-frame:has\(\.anc-b-shell--viewport\)\s*\{[^}]*min-height:\s*0;/);
  expect(battleScreenCss).toMatch(
    /\.anc-b-arena\s*\{[^}]*flex:\s*1 1 0;[^}]*min-height:\s*0;[^}]*overflow:\s*hidden;/,
  );
  expect(battleScreenCss).toMatch(/\.anc-b-arena__field\s*\{[^}]*flex:\s*1 1 0;[^}]*min-height:\s*0;[^}]*align-items:\s*stretch;/);
  expect(battleScreenCss).toMatch(/\.anc-b-formation\s*\{[^}]*height:\s*100%;[^}]*justify-content:\s*flex-end;/);
  expect(battleScreenCss).toMatch(/\.anc-b-formation__label\s*\{[^}]*position:\s*absolute;[^}]*top:\s*0;/);
  expect(battleScreenCss).toMatch(
    /\.anc-b-formation__slots--n2\s*>\s*\.anc-b-figure,\s*\.anc-b-formation__slots--n3\s*>\s*\.anc-b-figure\s*\{[^}]*grid-row:\s*1;/,
  );
  expect(battleScreenCss).toMatch(/\.anc-b-deck\s*\{[^}]*flex:\s*0 0 auto;[^}]*padding:\s*4px 14px 10px;/);
  // Centered proportional card hand with height driven by strict 4:3 art
  expect(battleScreenCss).toContain("justify-content: center;");
  expect(battleScreenCss).toContain("flex: 0 1 clamp(104px, min(14.8vw, 19.5dvh), 164px);");
  expect(battleScreenCss).toContain("width: clamp(104px, min(14.8vw, 19.5dvh), 164px);");
  expect(battleScreenCss).toContain("height: auto !important;");
  expect(battleScreenCss).toContain("@media (max-height: 820px)");
  expect(battleScreenCss).toContain("--anc-fighter-size: clamp(86px, 14.5dvh, 122px);");
  expect(battleScreenCss).toContain("@media (max-height: 700px)");
  expect(battleScreenCss).toContain("--anc-fighter-size: clamp(74px, 13dvh, 104px);");
  // Lore-accurate relative creature scales anchored at feet
  expect(battleScreenCss).toContain(".anc-b-figure--gravorn { --anc-class-scale: 1.24; }");
  expect(battleScreenCss).toContain(".anc-b-figure--briaroth { --anc-class-scale: 1.18; }");
  expect(battleScreenCss).toContain(".anc-b-figure--emberoth { --anc-class-scale: 1.15; }");
  expect(battleScreenCss).toContain(".anc-b-figure--noctharn { --anc-class-scale: 0.98; }");
  expect(battleScreenCss).toContain(".anc-b-figure--thalune { --anc-class-scale: 0.92; }");
  expect(battleScreenCss).toContain(".anc-b-figure--zephyrn { --anc-class-scale: 0.85; }");
  expect(battleScreenCss).toContain(".anc-b-figure--wanderyn { --anc-class-scale: 0.82; }");
  expect(battleScreenCss).toContain(".anc-b-figure--boss { --anc-boss-scale: 1.12; }");
  expect(battleScreenCss).toContain("transform: scale(tan(atan2(var(--anc-scaled-fighter-size), 96px)));");
});

test("kitCss locks every skill card illustration window to strict 4:3 with auto card height", () => {
  expect(kitCss).toMatch(/\.anc-skill-card__art\s*\{[^}]*flex:\s*0 0 auto;[^}]*aspect-ratio:\s*4 \/ 3;[^}]*width:\s*100%;[^}]*height:\s*auto;/);
  expect(kitCss).toMatch(/\.anc-skill-card--dock\s*\{[^}]*height:\s*auto;/);
  expect(kitCss).toMatch(/\.anc-skill-card--inspector\s*\{[^}]*flex:\s*0 0 auto;[^}]*height:\s*auto;/);
});

test("BattleScreen marks each battlefield figure with its class modifier for lore-accurate relative scaling", () => {
  const html = page(
    going({
      creatures: [
        creature("p-ember", "player", "Emberoth", { classId: "emberoth" }),
        creature("p-tide", "player", "Thalune", { classId: "thalune" }),
        creature("w-stone", "wild", "Gravorn", { classId: "gravorn" }),
      ],
    }),
  );
  expect(html).toContain("anc-b-figure--emberoth");
  expect(html).toContain('data-fighter-class="emberoth"');
  expect(html).toContain("anc-b-figure--thalune");
  expect(html).toContain('data-fighter-class="thalune"');
  expect(html).toContain("anc-b-figure--gravorn");
  expect(html).toContain('data-fighter-class="gravorn"');
});

test("BattleScreen wires casting lunge, hit-impact / buff-impact recoil, arena shake, canvas VFX, and floating damage/heal popups from server events (#565)", () => {
  const flameWhip = skill("Flame Whip", {
    skillId: "flame-whip",
    name: "Flame Whip",
    part: "arms",
    target: "allEnemies",
    effects: [{ effect: "sweep", strength: 20 }],
  });
  const dewEyes = skill("Dew Eyes", {
    skillId: "dew-eyes",
    name: "Dew Eyes",
    part: "eyes",
    target: "oneAlly",
    effects: [{ effect: "heal", strength: 28 }],
  });
  const view = going({
    creatures: [
      creature("mine-a", "player", "Emberoth", { classId: "emberoth", skills: [flameWhip, dewEyes] }),
      creature("mine-b", "player", "Thalune", { classId: "thalune" }),
      creature("wild-1", "wild", "Gravorn", { classId: "gravorn" }),
    ],
  });
  const names = battleNames(view.creatures);
  let seq = 0;
  const beats = parseEventCastBeats(
    [
      { type: "skillUsed", byId: "mine-a", skillId: "flame-whip", ex: false, targetId: "wild-1" },
      {
        type: "damage",
        byId: "mine-a",
        skillId: "flame-whip",
        targetId: "wild-1",
        amount: 34.4,
        lucky: false,
        absorbed: 0,
        healthLost: 34.4,
        healthLeft: 75.6,
        defeated: false,
      },
      { type: "effectApplied", byId: "mine-a", skillId: "flame-whip", targetId: "wild-1", effect: "burn", size: 12, turns: 2 },
      { type: "skillUsed", byId: "mine-a", skillId: "dew-eyes", ex: false, targetId: "mine-b" },
      { type: "heal", byId: "mine-a", skillId: "dew-eyes", targetId: "mine-b", amount: 28, healthLeft: 110 },
    ],
    view.creatures,
    names,
    () => {
      seq += 1;
      return seq;
    },
  );

  expect(beats).toHaveLength(2);
  expect(beats[0]?.skillId).toBe("flame-whip");
  expect(beats[0]?.partSlot).toBe("arms");
  expect(beats[0]?.popups["wild-1"]).toEqual([
    { text: "-34", tone: "damage" },
    { text: "BURN!", tone: "status" },
  ]);
  expect(beats[1]?.popups["mine-b"]).toEqual([{ text: "+28", tone: "heal" }]);

  const damageHtml = page(view, undefined, null, null, beats[0]);
  expect(damageHtml).toContain("anc-b-figure--casting");
  expect(damageHtml).toContain("anc-b-figure--hit-impact");
  expect(damageHtml).toContain(`anc-b-arena--shake-${beats[0]!.shake}`);
  expect(damageHtml).toContain(`--anc-hit-delay:${beats[0]!.impactMs}ms`);
  expect(damageHtml).toContain("anc-float-pop anc-float-pop--damage");
  expect(damageHtml).toContain(">-34<");
  expect(damageHtml).toContain("anc-float-pop anc-float-pop--status");
  expect(damageHtml).toContain(">BURN!<");
  expect(damageHtml).toContain('<canvas class="anc-vfx-canvas"');
  expect(damageHtml).toContain('data-vfx-recipe="flame-whip"');

  const healHtml = page(view, undefined, null, null, beats[1]);
  expect(healHtml).toContain("anc-b-figure--casting");
  expect(healHtml).toContain("anc-b-figure--buff-impact");
  expect(healHtml).toContain("anc-float-pop anc-float-pop--heal");
  expect(healHtml).toContain(">+28<");
  expect(healHtml).toContain('data-vfx-recipe="dew-eyes"');
});
