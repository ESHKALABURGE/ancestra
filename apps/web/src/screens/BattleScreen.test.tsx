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
import { drawnWhole } from "../ui-kit";
import { kitCss } from "../ui-kit/styles";
import { battleNames } from "./battleWords";
import { fightScreenCss } from "./fightScreenStyles";
import { heard, heardButtons } from "./fightTestKit";
import { Aim } from "./MiniCard";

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
  initialLogOpen?: boolean,
) =>
  renderToStaticMarkup(
    <BattleScreen
      view={view}
      onLeave={() => {}}
      startWith={startWith}
      initialInspectedId={initialInspectedId}
      regionModifier={regionModifier}
      initialActiveFx={initialActiveFx}
      initialLogOpen={initialLogOpen}
    />,
  );
const read = heard;
const words = (view: FightView, startWith?: WaitingMove) => read(page(view, startWith));
/** Every button on the page, by the name a screen reader gives it, and whether it can be pressed. */
const buttons = (view: FightView, startWith?: WaitingMove) => heardButtons(page(view, startWith));
/** The buttons that use a move, run away or leave. Looking at a creature and opening the list are left out. */
const choices = (view: FightView, startWith?: WaitingMove) => buttons(view, startWith).filter(({ label }) => !/^(Look at |What happened)/.test(label));
/** A move's button by the name alone: the first word group of its label. */
const nameOnly = (label: string) => label.replace(/(, [^.]*)?\. .*$/, "");
/** The moves that can be pressed right now. */
const ready = (view: FightView, startWith?: WaitingMove) => choices(view, startWith).filter(({ disabled }) => !disabled).map(({ label }) => nameOnly(label));
/** What happened, opened: one row for each turn. */
const log = (view: FightView) => /<div class="anc-pn anc-b-log__sheet">[\s\S]*?(<\/ol>|<\/p>)/.exec(page(view, undefined, null, null, null, true))![0];
/** What it says to somebody who listens. The name of a card is a button there, after the sentence. */
const happened = (view: FightView) => read(log(view));
const cssRule = (selector: string) => {
  const at = fightScreenCss.indexOf(`\n${selector} {`);
  return at < 0 ? "" : fightScreenCss.slice(at + 1, fightScreenCss.indexOf("}", at));
};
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
  upcomingRounds: [1, 1, 1, 1, 2, 2],
  round: 1,
  suddenDeath: { startsAfterRound: 10, share: 0 },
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
const wildLook = (id: string, className: string) => ({ id, classId: `made-up-${className.toLowerCase()}`, className, parts: [] });
const notStarted = (canStart: boolean, runAway: RunAway = CAN_RUN): Waiting => ({
  status: "notStarted",
  encounterId,
  kind: "wild",
  canStart,
  runAway,
  wild: [wildLook("wild-1", "Cedar"), wildLook("wild-2", "Dune")],
});
/** A boss fight that has not started, with what entering it costs. */
const bossNotStarted = (canPay: boolean): Waiting => ({ ...notStarted(true), kind: "boss", wild: undefined, entryCost: { energy: 20, canPay } });

test("a fight that can be fought and has not started offers Fight and Run away, and nothing else", () => {
  const text = words(notStarted(true));
  // They stand there, each with the name of its class, and one that is alone is named in the title.
  expect(text).toContain("Cedar Dune 2 wild creatures! Fight Run away");
  expect(words({ ...notStarted(true), wild: [wildLook("wild-1", "Cedar")] })).toContain("A wild Cedar! Fight Run away");
  expect(page(notStarted(true)).match(/data-wild-id="wild-\d"/g)).toHaveLength(2);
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
  expect(words(going(), { creatureId: "mine-a", skillId: "made-up-lash" })).toContain(paid);
  // And the button itself shows the number, for whoever looks instead of listens.
  expect(page(going()).match(/class="anc-b-cost"[\s\S]*?<\/svg>2</g)).toHaveLength(1);
});

test("a player who cannot pay to run away is not shown the button, and is told why and that they can fight on", () => {
  const why =
    "You cannot run away: it costs 2 energy, and you do not have enough. You can still fight on.";
  const hasRunAway = (view: FightView, startWith?: WaitingMove) => buttons(view, startWith).some((button) => button.label === "Run away");

  const before = notStarted(true, CANNOT_RUN);
  expect(words(before)).toContain(`2 wild creatures! Fight ${why}`);
  // The reason is there to be seen, not only to be heard.
  expect(page(before)).toContain(`<p>${why}</p>`);
  expect(buttons(before)).toEqual([{ label: "Fight", disabled: false }]);

  const during = going({ runAway: CANNOT_RUN });
  expect(words(during)).toContain(why);
  expect(hasRunAway(during)).toBe(false);
  // Every move can still be picked.
  expect(ready(during)).toEqual(["Made-up Lash", "Made-up Wave", "Made-up Mend", "Plain attack", "Rest"]);

  const picked = { creatureId: "mine-a", skillId: "made-up-lash" };
  expect(words(during, picked)).toContain(why);
  expect(hasRunAway(during, picked)).toBe(false);
});

test("a boss fight that has not started says what entering costs, beside the Fight button", () => {
  const boss = bossNotStarted(true);
  const text = words(boss);
  expect(text).toContain("A boss!");
  expect(text).not.toContain("Wild creatures!");
  // The cost is said before the button that takes it.
  expect(text).toContain(
    "It costs 20 energy, win or lose. Fight Run away",
  );
  expect(buttons(boss)).toEqual([
    { label: "Fight", disabled: false },
    { label: "Run away", disabled: false },
  ]);
  // A wild fight costs nothing to enter, and says nothing about a cost.
  expect(words(notStarted(true))).not.toContain("costs 20 energy");
  expect(words(notStarted(true))).not.toMatch(/boss/i);
  expect(page(boss)).toMatch(/Fight<\/span><span class="anc-b-cost" aria-hidden="true"><svg[\s\S]*?<\/svg>20</);
});

test("a player who cannot pay a boss's entry cost is told so, cannot press Fight, and can still run away", () => {
  const boss = bossNotStarted(false);
  expect(words(boss)).toContain("It costs 20 energy. You do not have that much yet.");
  expect(buttons(boss)).toEqual([
    { label: "Fight", disabled: true },
    { label: "Run away", disabled: false },
  ]);
});

test("a boss the player has already fought today says when it opens again, and Fight cannot be pressed", () => {
  const boss: Waiting = { ...bossNotStarted(true), entryCost: { energy: 20, canPay: true, opensAgainAt: "03:00" } };
  expect(words(boss)).toContain("You fought this boss today. You can again from 03:00.");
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
  expect(page(going())).toContain('aria-label="Your Alder 1&#x27;s turn"');
  expect(text).toContain("Alder's turn Choose a move.");
  expect(text).toContain("Made-up Lash. Strike, strength 30. Target: one enemy.");
  expect(text).toContain("Made-up Wave, EX. Sweep, strength 15. Target: all enemies.");
  expect(text).toContain("Made-up Mend. Cleanse plus Heal 15. Target: one ally.");
});

test("each move and each discovered wild skill says what it does in its own words, and an EX one what EX adds", () => {
  const drizzle = skill("Drizzle", { description: "It rains." });
  const pour = skill("Pour", { description: "It pours.", exDescription: "It floods.", ex: true });
  const view = going({
    creatures: [creature("mine-a", "player", "Alder", { skills: [drizzle, pour] }), creature("wild-1", "wild", "Cedar", { skills: [pour, hidden("wild-1", "tail")] })],
    turn: { creatureId: "mine-a", rest: { gives: 2 }, moves: [asMove(drizzle, ["wild-1"]), PLAIN] },
  });
  const text = words(view);
  expect(text).toContain("Made-up Drizzle. Strike, strength 30. Target: one enemy. Costs 2 mana. It rains. Made-up Pour, EX.");
  expect(text).toContain("Not enough mana. It costs 2. It pours. EX: It floods. Plain attack");
  expect(text).toContain("Arms: Made-up Pour (EX). Strike, strength 30. Target: one enemy. It pours. EX: It floods. Costs 2 mana. Tail: ?");
});

test("only an EX skill has the EX mark", () => {
  const html = page(going());
  // Once on the big card and once on the small one a phone shows, both of the one EX skill.
  expect(html.match(/anc-skill-card--ex/g)).toHaveLength(1);
  expect(html.match(/class="anc-mini__ex"/g)).toHaveLength(1);
  expect(buttons(going()).filter(({ label }) => /\bEX\b/.test(label)).map(({ label }) => nameOnly(label))).toEqual(["Made-up Wave"]);
});

test("a skill it cannot pay for says what it costs and cannot be picked", () => {
  const text = words(going());
  expect(text).toContain("Made-up Shell. Shield 25 for 2 rounds. Target: itself. Not enough mana. It costs 8.");
  expect(text).toContain("Made-up Hush. Stun. Target: one enemy. Not enough mana. It costs 7.");
  const pressable = Object.fromEntries(choices(going()).map((button) => [nameOnly(button.label), !button.disabled]));
  expect(pressable).toEqual({
    "Made-up Lash": true,
    "Made-up Wave": true,
    "Made-up Mend": true,
    "Made-up Shell": false,
    "Made-up Hush": false,
    "Plain attack": true,
    Rest: true,
    "Run away": true,
  });
});

test("the plain attack is always there, after the creature's own skills", () => {
  const labels = choices(going()).map((button) => nameOnly(button.label));
  expect(labels).toEqual(["Made-up Lash", "Made-up Wave", "Made-up Mend", "Made-up Shell", "Made-up Hush", "Plain attack", "Rest", "Run away"]);
  expect(words(going())).toContain("Plain attack. Strike, strength 20. Target: one enemy. Costs 0 mana.");
  // Even with no mana for any skill, the plain attack can be pressed.
  const allWaiting = going({ turn: { creatureId: "mine-a", rest: { gives: 2 }, moves: [PLAIN] } });
  expect(ready(allWaiting)).toEqual(["Plain attack", "Rest", "Run away"]);
});

test("pressing a move that takes no chosen target sends it at once, and one that needs a target waits for it", () => {
  expect(afterMovePress("mine-a", asMove(WAVE, null))).toEqual({ send: { skillId: "made-up-wave" } });
  expect(afterMovePress("mine-a", asMove(LASH, ["wild-1"]))).toEqual({ wait: { creatureId: "mine-a", skillId: "made-up-lash" } });
  // One legal target is still the player's to choose: the browser never chooses a target.
  expect(afterMovePress("mine-a", PLAIN)).toEqual({ wait: { creatureId: "mine-a", skillId: "plain-attack" } });
  // Pressing the picked move again puts it back, and nothing is sent.
  expect(afterMovePress("mine-a", PLAIN, { picked: "plain-attack" })).toEqual({ wait: null });
});

test("on a phone the first press only reads a move, and the second one uses it", () => {
  const phone = { phone: true };
  const wave = asMove(WAVE, null);
  expect(afterMovePress("mine-a", wave, phone)).toEqual({ wait: { creatureId: "mine-a", skillId: "made-up-wave" } });
  expect(afterMovePress("mine-a", wave, { ...phone, picked: "made-up-lash" })).toEqual({ wait: { creatureId: "mine-a", skillId: "made-up-wave" } });
  expect(afterMovePress("mine-a", wave, { ...phone, picked: "made-up-wave" })).toEqual({ send: { skillId: "made-up-wave" } });
  // A move that needs a target never goes by pressing its card twice.
  expect(afterMovePress("mine-a", PLAIN, { ...phone, picked: "plain-attack" })).toEqual({ wait: null });
  // What it does and what to press next are on the screen.
  const text = words(going(), { creatureId: "mine-a", skillId: "made-up-wave" });
  expect(text).toContain("Press it again to use it.");
  expect(text).not.toContain("Choose a move.");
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

test("after a move that needs a target is picked, the targets the server allows are offered by name, on the creatures themselves", () => {
  const targets = (view: FightView, startWith: WaitingMove) => buttons(view, startWith).filter(({ label }) => label.startsWith("Target "));
  const picked = { creatureId: "mine-a", skillId: "made-up-lash" };
  expect(words(going(), picked)).toContain("Made-up Lash Hits 1 enemy for 30. Choose an enemy.");
  expect(targets(going(), picked)).toEqual([
    { label: "Target Wild Cedar 1 with Made-up Lash", disabled: false },
    { label: "Target Wild Cedar 2 with Made-up Lash", disabled: false },
  ]);
  // Every other move stays there to change to, and nobody is a target before a move is picked.
  expect(ready(going(), picked)).toEqual(expect.arrayContaining(["Made-up Lash", "Made-up Wave", "Made-up Mend", "Plain attack", "Run away"]));
  expect(buttons(going()).some(({ label }) => label.startsWith("Target "))).toBe(false);
  // Only the targets the server sent are offered: here Provoke has narrowed them to one.
  const narrowed = going({ turn: { creatureId: "mine-a", rest: { gives: 2 }, moves: [asMove(LASH, ["wild-2"]), PLAIN] } });
  expect(targets(narrowed, picked).map(({ label }) => label)).toEqual(["Target Wild Cedar 2 with Made-up Lash"]);
  // An ally skill offers the player's own creatures.
  expect(targets(going(), { creatureId: "mine-a", skillId: "made-up-mend" }).map(({ label }) => label)).toEqual([
    "Target Your Alder 1 with Made-up Mend",
    "Target Your Alder 2 with Made-up Mend",
  ]);
});

test("the upcoming turn order is always shown, in the server's order, with the creature moving now marked", () => {
  const text = words(going());
  expect(text).toContain("Turn order Your Alder 1 Moving now Wild Cedar 2 Your Alder 2 Wild Cedar 1 Your Alder 1 Wild Cedar 2 Sudden death after round 10 Your team");
  expect(text.match(/Moving now/g)).toHaveLength(1);
  // It is also there while a target is being chosen.
  expect(words(going(), { creatureId: "mine-a", skillId: "made-up-lash" })).toContain("Turn order Your Alder 1 Moving now Wild Cedar 2");
});

test("the strip says which round it is and where the next one starts", () => {
  const html = page(going({ round: 4, upcomingTurns: ["mine-a", "wild-1", "mine-a"], upcomingRounds: [4, 4, 5] }));
  expect(html).toContain('<b class="anc-b-order__round"><span>Round </span>4</b>');
  expect(html.match(/data-round="\d+"/g)).toEqual(['data-round="5"']);
});

test("sudden death is announced before it starts, and then says what it takes", () => {
  const near = (round: number, share = 0) => words(going({ round, upcomingRounds: Array(6).fill(round), suddenDeath: { startsAfterRound: 10, share } }));
  expect(near(3)).toContain("Sudden death after round 10");
  expect(near(10)).toContain("Sudden death next round");
  expect(near(12, 0.1)).toContain("Sudden death: everyone loses 10%");
});

test("the turn order is whatever the server sends: a new answer after a skill changes it is a new list", () => {
  const changed = going({ upcomingTurns: ["mine-b", "mine-a", "wild-1", "wild-2"], turn: { creatureId: "mine-b", rest: { gives: 2 }, moves: [PLAIN] } });
  expect(words(changed)).toContain("Turn order Your Alder 2 Moving now Your Alder 1 Wild Cedar 1 Wild Cedar 2 ");
  expect(page(changed)).toContain('aria-label="Your Alder 2&#x27;s turn"');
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
  expect(text).toContain("Your team Your Alder 1 Health 110 / 110 Nothing on it. Look at Your Alder 1 Your Alder 2 Health 64.5 / 110 Nothing on it. Look at Your Alder 2");
  expect(text).toContain("Wild creatures Wild Cedar 1 Health 110 / 110 Nothing on it. Look at Wild Cedar 1 Wild Cedar 2 ");
  expect(happened(view)).toContain("Your Alder 2 used its plain attack on Wild Cedar 2. Wild Cedar 2 was hit for 20 damage. It has 90 Health left.");
});

test("each creature's Health and mana are bars, named for a screen reader, the wild ones' too", () => {
  const html = page(going());
  expect(html).toContain('aria-label="Your Alder 2 Health"');
  expect(html).toMatch(/role="progressbar" aria-label="Your Alder 2 Health" aria-valuemin="0" aria-valuemax="110" aria-valuenow="64.5"/);
  expect(html.match(/aria-label="[^"]* Health"/g)).toHaveLength(4);
  expect(html).toMatch(/role="progressbar" aria-label="Wild Cedar 1 mana" aria-valuemin="0" aria-valuemax="10" aria-valuenow="5"/);
  expect(html.match(/aria-label="[^"]* mana" aria-valuemin/g)).toHaveLength(4);
  // As many notches as the server says a full bar holds.
  expect(html.match(/--notch:/g)).toHaveLength(4 * 10);
  expect(page(going({ creatures: [creature("mine-a", "player", "Alder", { fullMana: 12 })] })).match(/--notch:/g)).toHaveLength(12);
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
  expect(text).toContain("Your Alder 1 Health 110 / 110 On it: Shield 20, 2 rounds left; Speed down 20%, 1 round left.");
  expect(text).toContain("Wild Cedar 1 Health 110 / 110 On it: Stunned.");
});

test("what happened is a row for every turn, newest first, and says so when nothing has happened", () => {
  // It is closed until somebody opens it, and then nothing of it is on the page.
  expect(words(going())).not.toContain("Nothing yet.");
  expect(page(going())).not.toContain('class="anc-b-turn"');
  expect(happened(going())).toContain("What happened Nothing yet.");
  const view = going({
    events: [
      { type: "builtInEffect", byId: "wild-1", effectId: "standing-stones" },
      { type: "effectApplied", byId: "wild-1", skillId: null, targetId: "wild-1", effect: "shield", size: 12, turns: 3 },
      { type: "skillUsed", byId: "mine-a", skillId: LASH.skillId, ex: false, targetId: "wild-1" },
      { type: "damage", byId: "mine-a", skillId: LASH.skillId, targetId: "wild-1", amount: 30, lucky: false, absorbed: 0, healthLost: 30, healthLeft: 80, defeated: false },
      { type: "turnLost", creatureId: "wild-2", reason: "stun" },
    ],
    eventCount: 5,
  });
  const said = happened(view);
  const inOrder = ["Wild Cedar 2 is stunned and lost its turn.", "Your Alder 1 used Made-up Lash on Wild Cedar 1. Wild Cedar 1 was hit for 30 damage.", "Wild Cedar 1's own effect went off: Standing Stones."];
  const at = inOrder.map((sentence) => said.indexOf(sentence));
  expect(at).not.toContain(-1);
  expect(at).toEqual([...at].sort((a, b) => a - b));
  const html = log(view);
  // Two turns are drawn. What a class does by itself before the first turn is only heard.
  expect(html.match(/class="anc-b-turn"/g)).toHaveLength(2);
  expect(html).toContain('class="anc-b-turn" data-side="player"');
  expect(html).toContain('class="anc-b-turn" data-side="wild"');
  expect(html).toContain('data-kind="stunned"');
  expect(html).toMatch(/<b>-30<\/b>/);
});

test("a fight that has only just begun opens with who goes first, and one that is opened again does not", () => {
  const opens = (view: FightView) => renderToStaticMarkup(<BattleScreen view={view} onLeave={() => {}} justBegun />);
  const sign = (view: FightView) => /<h2 role="status">([^<]*)<\/h2>/.exec(opens(view))?.[1];
  expect(sign(going())).toBe("Your Alder goes first");
  const events: Battle["events"] = [{ type: "skillUsed", byId: "wild-1", skillId: "plain-attack", ex: false, targetId: "mine-a" }];
  // The server has played their turn already. They still go first.
  expect(sign(going({ events, eventCount: 1 }))).toBe("Wild Cedar goes first");
  expect(sign(going({ events, eventCount: 1, kind: "boss", bossId: "wild-1" }))).toBe("The boss goes first");
  expect(page(going())).not.toContain('role="status">Your Alder goes first');
});

const ENDINGS: [string, Battle["result"], Battle["endedBy"], string][] = [
  ["won", "win", "played", "Victory"],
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
  expect(text).toContain(`${sentence} Back to the map`);
  expect(page(view)).toContain('aria-label="The fight is over"');
  expect(text).toContain({ win: "Victory", loss: "Defeat", fled: "You got away" }[result!]);
  expect(choices(view)).toEqual([{ label: "Back to the map", disabled: false }]);
  // Nothing is said about running away once the fight is over.
  expect(text).not.toMatch(/run away|running away/i);
  // No move can be picked and there is no turn order once it is over. The two sides and what happened stay up.
  expect(text).not.toContain("Choose a move");
  expect(text).not.toContain("Turn order");
  expect(text).toContain("Your team Your Alder 1");
  expect(happened(view)).toContain("What happened Wild Cedar 2 is stunned and lost its turn.");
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

test("a wild creature lists its four body parts: a skill the player has not discovered is its part and a ?", () => {
  const bite = skill("Bite", { cost: 2 });
  const gust = skill("Gust", { part: "tail", ex: true, target: "allEnemies", effects: [{ effect: "sweep", strength: 18 }], cost: 2 });
  const view = going({
    creatures: [
      creature("mine-a", "player", "Alder", { skills: [LASH, WAVE, MEND, SHELL, HUSH] }),
      creature("wild-1", "wild", "Cedar", {
        skills: [hidden("wild-1", "crown"), bite, hidden("wild-1", "mantle"), gust],
      }),
      creature("wild-2", "wild", "Cedar", { skills: (["crown", "arms", "mantle", "tail"] as const).map((part) => hidden("wild-2", part)) }),
    ],
  });
  const text = words(view);
  expect(text).toContain(
    "Wild Cedar 1 Health 110 / 110 Nothing on it. Crown: ? Arms: Made-up Bite. Strike, strength 30. Target: one enemy. Costs 2 mana. " +
      "Mantle: ? Tail: Made-up Gust (EX). Sweep, strength 18. Target: all enemies. Costs 2 mana.",
  );
  expect(text).toContain("Wild Cedar 2 Health 110 / 110 Nothing on it. Crown: ? Arms: ? Mantle: ? Tail: ? ");
  // A "?" card has no name to show and nothing to press, and nothing about it is on the page but its part.
  expect(text).not.toMatch(/undefined|null|NaN|hidden:/);
  expect(page(view)).not.toContain("hidden:");
});

test("a player's own creatures never show a ?: their skills are the moves on their turn, each by name", () => {
  const text = words(going());
  expect(text).not.toContain("?");
  expect(page(going(), undefined, "mine-a")).not.toContain("data-mystery");
  expect(text).toContain("Your team Your Alder 1 Health 110 / 110 Nothing on it. Look at Your Alder 1 Your Alder 2 Health");
});

test("a ? card among the creature's own skills, which the server never sends, breaks nothing: every move is still offered", () => {
  const view = going({
    creatures: [creature("mine-a", "player", "Alder", { skills: [hidden("mine-a", "arms"), WAVE] }), creature("wild-1", "wild", "Cedar")],
    turn: { creatureId: "mine-a", rest: { gives: 2 }, moves: [asMove(LASH, ["wild-1"]), asMove(WAVE, null), PLAIN] },
  });
  expect(ready(view)).toEqual(["Made-up Wave", "Made-up Lash", "Plain attack", "Rest", "Run away"]);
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
  expect(happened(after)).toContain("Wild Cedar 1 used Made-up Bite on Your Alder 1. Your Alder 1 was hit for 30 damage. It has 80 Health left.");
  // If an event ever pointed at a "?" card, it would name no skill and show no id.
  const pointing = going({
    creatures: before.creatures,
    events: [{ type: "skillUsed", byId: "wild-1", skillId: "hidden:wild-1:arms", ex: false, targetId: "mine-a" }],
    eventCount: 1,
  });
  expect(happened(pointing)).toContain("Wild Cedar 1 used a skill on Your Alder 1.");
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
      creature("wild-2", "wild", "Cedar", { skills: [hidden("wild-2", "mantle")] }),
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
        skills: [hidden("wild-1", "crown"), bite, hidden("wild-1", "mantle"), gust],
      }),
      creature("wild-2", "wild", "Cedar", {
        skills: [hidden("wild-2", "crown"), hidden("wild-2", "arms"), hidden("wild-2", "mantle"), hidden("wild-2", "tail")],
      }),
    ],
  });

  // Pure figure-click state transitions when not awaiting target:
  expect(afterFighterPress("wild-1", null, null)).toEqual({ inspect: "wild-1" });
  expect(afterFighterPress("wild-2", null, "wild-1")).toEqual({ inspect: "wild-2" });
  expect(afterFighterPress("wild-2", null, "wild-2")).toEqual({ inspect: null });

  // Enemy 1 inspected: displays revealed Bite & Gust (EX) cards alongside 2 MysterySkillCard "?" cards.
  const inspectWild1 = page(view, undefined, "wild-1");
  expect(inspectWild1).toContain('data-inspector="enemy" data-inspected-id="wild-1"');
  expect(inspectWild1).toContain('data-inspect-skill="made-up-bite"');
  expect(inspectWild1).toContain('data-inspect-skill="made-up-gust"');
  expect(inspectWild1.match(/data-mystery="true"/g)).toHaveLength(2);
  expect(inspectWild1).toMatch(/role="dialog" aria-modal="true" aria-label="Wild Cedar 1"/);
  expect(heardButtons(inspectWild1)).toContainEqual({ label: "Close", disabled: false });
  // What a skill does is written out, and a "?" says only that nobody has seen it.
  expect(read(inspectWild1.replaceAll(' aria-hidden="true"', ""))).toContain("Hits all enemies for 18");
  expect(read(inspectWild1)).toContain("Not seen yet");
  expect(inspectWild1).not.toContain("hidden:");

  // Switching to Enemy 2 replaces the inspector with Enemy 2's 4 MysterySkillCard "?" cards.
  const inspectWild2 = page(view, undefined, "wild-2");
  expect(inspectWild2).toContain('data-inspector="enemy" data-inspected-id="wild-2"');
  expect(inspectWild2).not.toContain('data-inspect-skill="made-up-bite"');
  expect(inspectWild2.match(/data-mystery="true"/g)).toHaveLength(4);

  // One of the player's own creatures opens the same way, with the skills it cannot use on this turn.
  const inspectAlly = page(view, undefined, "mine-b");
  expect(inspectAlly).toContain('data-inspector="ally" data-inspected-id="mine-b"');
  expect(inspectAlly).toContain('data-inspect-skill="made-up-mend"');
  expect(inspectAlly).toContain('data-inspect-skill="made-up-shell"');
  expect(inspectAlly).not.toContain('data-mystery="true"');
  expect(heardButtons(inspectAlly)).toContainEqual({ label: "Close", disabled: false });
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
  // It can also be seen who may be hit: that one is ringed, and the others step back.
  const looks = Object.fromEntries([...html.matchAll(/class="(anc-b-figure [^"]*)"[^>]*data-fighter-id="([^"]*)"/g)].map(([, classes, id]) => [id, classes]));
  expect(looks["wild-2"]).toContain("anc-b-figure--targetable");
  expect(looks["wild-1"]).toContain("anc-b-figure--safe");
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
  const emberClaws = skill("Ember Claws", {
    skillId: "ember-claws",
    name: "Ember Claws",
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
        skills: [sunfire, emberClaws, oceanMantle],
      }),
      creature("wild-1", "wild", "Thalune", { classId: "thalune" }),
    ],
    turn: {
      creatureId: "mine-a",
      rest: { gives: 2 },
      moves: [asMove(sunfire, null), asMove(emberClaws, ["wild-1"]), PLAIN],
    },
  });

  const html = page(view, undefined, null, { regionName: "Cinderback", classId: "emberoth", damagePercent: 10 });
  // One screen, on the painting of the region
  expect(html).toContain("anc-b-shell--going");
  expect(html).toContain('data-battle-viewport="true"');
  expect(html).toContain('data-backdrop-id="cinderback"');
  expect(html).toContain('data-backdrop-src="/assets/battle/bg-cinderback.png"');
  expect(html).toContain("/assets/battle/bg-cinderback.png");
  expect(page(notStarted(true))).toContain("anc-b-shell--met");
  expect(page(over("win", "played"))).toContain("anc-b-shell--ended");

  // Collectible SkillCard instances in bottom command dock with illustrated 16-bit artwork & root-class frames
  expect(html).toContain("anc-b-card-hand");
  expect(html).toContain('data-skill-card="true"');
  expect(html).toContain('src="/assets/skill-cards/emberoth/sunfire-halo.png"');
  expect(html).toContain('src="/assets/skill-cards/emberoth/ember-claws.png"');
  expect(html).toContain('src="/assets/skill-cards/thalune/ocean-mantle.png"');
  expect(html).toContain("anc-skill-card--rare");
  expect(html).toContain("anc-skill-card--ex");
  // The plain attack is no card: it is a button next to Rest, with its number.
  expect(html).not.toContain("anc-skill-card--plain");
  expect(html).toMatch(/anc-b-act[\s\S]*?<span>Attack<\/span>/);

  // Floating collapsed top-right Log (N) drawer out of vertical flow
  expect(html).toContain('data-log-drawer="true" data-log-open="false"');
  expect(html).toContain('data-log-toggle="true"');

  // Nothing scrolls while fighting: the page is as tall as the screen, and the stage takes what the moves leave.
  // Only the result scrolls, inside itself, because catching can be longer than a phone.
  expect(fightScreenCss).toMatch(/\.anc-frame:has\(\.anc-b-shell\) \{[^}]*height: 100dvh;[^}]*overflow: hidden;/);
  expect(cssRule(".anc-b-shell")).toContain("grid-template-rows: minmax(0, 1fr) auto;");
  expect(cssRule(".anc-b-arena")).toContain("container-type: size;");
  expect(cssRule(".anc-b-end")).toContain("overflow-y: auto;");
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
        skills: [eclipse, hidden("wild-1", "arms"), hidden("wild-1", "mantle"), hidden("wild-1", "tail")],
      }),
    ],
  });

  const html = page(view, undefined, "wild-1");
  expect(html).toContain('class="anc-over"');
  expect(html).toContain('data-inspector="enemy" data-inspected-id="wild-1"');
  expect(html).toContain('data-inspect-skill="eclipse-crown"');
  expect(html).toContain("anc-skill-card--inspector");
  expect(html).toContain("anc-skill-card--noctharn");
  expect(html).toContain("anc-skill-card--rare");
  expect(html).toContain("anc-skill-card--ex");
  expect(html).toContain('src="/assets/skill-cards/noctharn/eclipse-crown.png"');
  expect(html.match(/anc-skill-card--mystery/g)).toHaveLength(3);
  expect(html.match(/data-mystery="true"/g)).toHaveLength(3);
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
    { kind: "shield", value: "25", sub: "2R", label: "Shield 25 for 2 rounds" },
    { kind: "recovery", value: "+24", sub: "3R", label: "Recovery 24 shared over 3 rounds" },
    { kind: "burn", value: "18", sub: "2R", label: "Burn, strength 18 shared over 2 rounds" },
    { kind: "poison", value: "15", sub: "3R", label: "Poison, strength 15 shared over 3 rounds" },
    { kind: "stun", value: "STUN", label: "Stun" },
    { kind: "provoke", value: "TAUNT", sub: "2R", label: "Provoke for 2 rounds" },
    { kind: "speedUp", value: "+25%", sub: "2R", label: "Speed up 25% for 2 rounds" },
    { kind: "speedDown", value: "-20%", sub: "1R", label: "Speed down 20% for 1 round" },
    { kind: "invisible", value: "STEALTH", label: "Invisible" },
    { kind: "cleanse", value: "CLEANSE", label: "Cleanse" },
    { kind: "empower", value: "+20%", sub: "2R", label: "Empower 20% for 2 rounds" },
    { kind: "expose", value: "-15%", sub: "2R", label: "Expose 15% for 2 rounds" },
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
  const flameCrest = skill("Flame Crest", {
    skillId: "flame-crest",
    name: "Flame Crest",
    part: "crown",
    target: "allEnemies",
    effects: [
      { effect: "sweep", strength: 22 },
      { effect: "damageOverTime", strength: 14, turns: 2 },
    ],
  });
  const midnightBlades = skill("Midnight Blades", {
    skillId: "midnight-blades",
    name: "Midnight Blades",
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
      creature("mine-a", "player", "Emberoth", { classId: "emberoth", skills: [flameCrest] }),
      creature("wild-1", "wild", "Noctharn", {
        classId: "noctharn",
        skills: [midnightBlades, hidden("wild-1", "tail")],
      }),
    ],
    turn: {
      creatureId: "mine-a",
      rest: { gives: 2 },
      moves: [asMove(flameCrest, null), PLAIN],
    },
  });

  const html = page(view, undefined, "wild-1");
  const dock = /data-command-dock="mine-a"[\s\S]*?<\/section>/.exec(html)![0];
  const inspector = html.slice(html.indexOf('data-inspector="enemy"'));
  // Each card wears its class, one line of small pictures with numbers, and few words. The rest is one press away.
  expect(dock).toContain('data-class-emblem-badge="emberoth"');
  expect(dock).toMatch(/data-metric-icon="\w+"[^>]*>(?:<path[^>]*>(?:<\/path>)?)*<\/svg><b>22<\/b>/);
  expect(dock).toMatch(/data-metric-icon="strike"[^>]*>(?:<path[^>]*>(?:<\/path>)?)*<\/svg><b>20<\/b>/);
  expect(dock).toContain("Hits all enemies");

  // A closer look at a wild creature shows the same cards, and a ? for what nobody has seen.
  expect(inspector).toContain('data-class-emblem-badge="noctharn"');
  expect(inspector).toMatch(/3 times/);
  expect(inspector).toMatch(/[Pp]oison/);
  expect(inspector).toContain('data-mystery="true"');

  // Plain Attack uses neutral wanderyn emblem matching its sunlit parchment theme rather than the attacker's class emblem

  expect(read(html)).not.toContain("\u2014");

  // Active PvE fights (both dock cards and large inspector cards + "?" mystery cards) NEVER show origin stories (#501, D-75)
  const flameOrigin = emberothClass.skills.find((s) => s.id === "flame-crest")!.originStory;
  const midnightOrigin = noctharnClass.skills.find((s) => s.id === "midnight-blades")!.originStory;
  expect(html).not.toContain('data-skill-origin="true"');
  expect(html).not.toContain("anc-skill-card__origin");
  expect(html).not.toContain(flameOrigin);
  expect(html).not.toContain(midnightOrigin);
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

test("fighters are about as tall as each other, so nobody is tiny, and the boss is larger, standing on their feet", () => {
  for (const [who, scale] of Object.entries({ gravorn: 1.04, briaroth: 1.15, emberoth: 1.08, noctharn: 1.05, thalune: 1.08, zephyrn: 1.2, wanderyn: 1.2 })) {
    expect(fightScreenCss).toContain(`.anc-b-figure--${who} { --anc-class-scale: ${scale}; }`);
  }
  expect(fightScreenCss).toContain(".anc-b-figure--boss { --anc-class-scale: 1; --anc-boss-scale: 1.25;");
  // A tall crown stays under the bars.
  expect(cssRule(".anc-b-figure")).toContain("--scale: calc(min(var(--anc-class-scale, 1), 1 / max(0.5, var(--anc-reach, 1))) * var(--anc-boss-scale, 1));");
  // Both sides are one diagonal that mirrors the other.
  expect(cssRule(".anc-b-figure--player")).toContain("left: var(--in);");
  expect(cssRule(".anc-b-figure--wild")).toContain("right: var(--in);");
  expect(cssRule(".anc-b-figure__sprite")).toContain("transform: scale(var(--fit, 1));");
  expect(cssRule(".anc-b-figure__sprite")).toContain("transform-origin: center bottom;");
});

test("a boss with a picture of its own is that one picture, and its helpers are built from parts", () => {
  const html = page(going({ kind: "boss", bossId: "w-boss", bossPicture: "boss-region-2", creatures: [creature("p-ember", "player", "Emberoth", { classId: "emberoth" }), creature("w-boss", "wild", "Some Boss", { classId: "emberoth" }), creature("w-stone", "wild", "Gravorn", { classId: "gravorn" })] } as never));
  expect(html).toContain("/bosses/boss-region-2.");
  expect(html.match(/anc-b-figure--boss/g)!.length).toBeGreaterThan(0);
  expect(html).toContain("anc-b-figure--gravorn");
  // In a sealed world its picture is a link to the server.
  expect(drawnWhole("emberoth", "https://server.invalid/picture/abc")[0].whole).toBe("https://server.invalid/picture/abc");
});

test("a card says with dots whether its skill lands on one or on all, and on whose side", () => {
  const dots = (target: "oneEnemy" | "allEnemies" | "self" | "allAllies") => renderToStaticMarkup(<Aim target={target} />);
  expect(dots("oneEnemy").match(/<i>/g)).toHaveLength(1);
  expect(dots("self").match(/<i>/g)).toHaveLength(1);
  expect(dots("allEnemies").match(/<i>/g)).toHaveLength(3);
  expect(dots("allAllies")).toContain('data-aim="allAllies"');
  expect(renderToStaticMarkup(<Aim target={null} />)).toBe("");
});

test("a phone on its side is asked to be turned, while a fight goes on and nowhere else", () => {
  expect(page(going())).toContain("Turn your phone upright to fight.");
  expect(fightScreenCss).toContain("@media (orientation: landscape) and (max-height: 480px) and (pointer: coarse)");
});

test("every card in the hand has the same size, whatever its words", () => {
  expect(cssRule(".anc-b-hand")).toContain("repeat(4, var(--card))");
  expect(cssRule(".anc-b-hand .anc-slot")).toMatch(/width: var\(--card\); height: calc\(var\(--card\) \* 1\.365\);/);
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
  const emberClaws = skill("Ember Claws", {
    skillId: "ember-claws",
    name: "Ember Claws",
    part: "arms",
    target: "allEnemies",
    effects: [{ effect: "sweep", strength: 20 }],
  });
  const dewDrops = skill("Dew Drops", {
    skillId: "dew-drops",
    name: "Dew Drops",
    part: "crown",
    target: "oneAlly",
    effects: [{ effect: "heal", strength: 28 }],
  });
  const view = going({
    creatures: [
      creature("mine-a", "player", "Emberoth", { classId: "emberoth", skills: [emberClaws, dewDrops] }),
      creature("mine-b", "player", "Thalune", { classId: "thalune" }),
      creature("wild-1", "wild", "Gravorn", { classId: "gravorn" }),
    ],
  });
  const names = battleNames(view.creatures);
  let seq = 0;
  const beats = parseEventCastBeats(
    [
      { type: "skillUsed", byId: "mine-a", skillId: "ember-claws", ex: false, targetId: "wild-1" },
      {
        type: "damage",
        byId: "mine-a",
        skillId: "ember-claws",
        targetId: "wild-1",
        amount: 34.4,
        lucky: false,
        absorbed: 0,
        healthLost: 34.4,
        healthLeft: 75.6,
        defeated: false,
      },
      { type: "effectApplied", byId: "mine-a", skillId: "ember-claws", targetId: "wild-1", effect: "burn", size: 12, turns: 2 },
      { type: "skillUsed", byId: "mine-a", skillId: "dew-drops", ex: false, targetId: "mine-b" },
      { type: "heal", byId: "mine-a", skillId: "dew-drops", targetId: "mine-b", amount: 28, healthLeft: 110 },
    ],
    view.creatures,
    names,
    () => {
      seq += 1;
      return seq;
    },
  );

  expect(beats).toHaveLength(2);
  expect(beats[0]?.skillId).toBe("ember-claws");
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
  expect(damageHtml).toContain('data-vfx-recipe="ember-claws"');

  const healHtml = page(view, undefined, null, null, beats[1]);
  expect(healHtml).toContain("anc-b-figure--casting");
  expect(healHtml).toContain("anc-b-figure--buff-impact");
  expect(healHtml).toContain("anc-float-pop anc-float-pop--heal");
  expect(healHtml).toContain(">+28<");
  expect(healHtml).toContain('data-vfx-recipe="dew-drops"');
});
