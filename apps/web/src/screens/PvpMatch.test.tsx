import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import emberothClass from "../../../../content/classes/emberoth.json";
import {
  afterFighterPress,
  afterMovePress,
  moveAwaitingTarget,
  PVP_ARENA_BACKDROP_SRC,
  PvpMatch,
  parsePvpCastBeats,
  resolvePvpCastEffect,
  skillEffectsToMetrics,
  targetShortLabel,
  type PvpCastBeat,
  type WaitingMove,
} from "./PvpMatch";
import { heard, heardButtons } from "./fightTestKit";
import type { MatchView } from "./pvpWords";
import {
  ADA,
  asMove,
  BEA,
  hiddenCard,
  HUSH,
  LASH,
  MATCH_NOT_STARTED,
  matchCreature,
  matchGoing,
  matchOnTheirTurn,
  matchOver,
  NOW,
  PLAIN,
  SECOND,
  SHELL,
  WAVE,
  type MatchSkill,
} from "./pvpTestKit";

// The screen only shows what the server sends, so the server's answer is handed to it here and nothing is sent.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

const page = (
  view: MatchView,
  startWith?: WaitingMove,
  onLeave?: () => void,
  initialInspectedId?: string | null,
  initialActiveFx?: PvpCastBeat | null,
  initialLogOpen?: boolean,
) =>
  renderToStaticMarkup(
    <PvpMatch
      view={view}
      now={NOW}
      startWith={startWith}
      onLeave={onLeave}
      initialInspectedId={initialInspectedId}
      initialActiveFx={initialActiveFx}
      initialLogOpen={initialLogOpen}
    />,
  );
const words = (view: MatchView, startWith?: WaitingMove, onLeave?: () => void) => heard(page(view, startWith, onLeave));
/** The choices a player has, without looking at a creature or at what happened. */
const choices = (html: string) => heardButtons(html).filter(({ label }) => !/^(Look at |What happened)/.test(label));
/** The ones that can be pressed, by name only. */
const pressable = (html: string) => choices(html).filter(({ disabled }) => !disabled).map(({ label }) => label.replace(/(, EX)?\..*$/, ""));
/** What the list of what happened says once it is opened. */
const happened = (view: MatchView) => heard(page(view, undefined, undefined, null, null, true));
const GIVE_UP_WARNING = "Giving up forfeits the match: you lose, and Bea takes both wagers, 10 energy from each player.";

test("a match that has not started shows the wager, a Start button, and Give up with what it costs", () => {
  const said = words(MATCH_NOT_STARTED);
  expect(said).toContain("You against Bea");
  expect(said).toContain("2v2. Wager: 10 energy each, already held from both of you. The winner takes both.");
  expect(said).toContain(GIVE_UP_WARNING);
  expect(pressable(page(MATCH_NOT_STARTED))).toEqual(["Start the match", "Give up"]);
});

test("on your turn the screen says whose turn it is, when it ends, and each player's timed-out turns", () => {
  const said = words(matchGoing());
  expect(said).toContain("It is your turn: Your Alder 1 is to move.");
  expect(said).toContain("Each turn has 30 seconds. This turn ends at 14:03:12. 12 seconds left. A turn that runs out of time is skipped.");
  expect(said).toContain("Turns in a row that ran out of time: you 1 of 3, Bea 2 of 3. A player who lets 3 turns in a row run out forfeits the match.");
  expect(said).toContain(GIVE_UP_WARNING);
});

test("on your turn every skill is listed with what it does, and only the moves the server allows can be pressed", () => {
  const html = page(matchGoing());
  const said = heard(html);
  expect(said).toContain("Choose a move.");
  expect(said).toContain("Made-up Lash. Strike, strength 30. Target: one enemy. Costs 2 mana.");
  expect(said).toContain("Made-up Wave, EX. Sweep, strength 15. Target: all enemies. Costs 2 mana.");
  expect(said).toContain("Made-up Shell. Shield 25 for 2 rounds. Target: itself. Not enough mana. It costs 8.");
  expect(said).toContain("Plain attack. Strike, strength 20. Target: one enemy. Costs 0 mana.");
  expect(choices(html)).toEqual([
    { label: "Made-up Lash. Strike, strength 30. Target: one enemy. Costs 2 mana.", disabled: false },
    { label: "Made-up Wave, EX. Sweep, strength 15. Target: all enemies. Costs 2 mana.", disabled: false },
    { label: "Made-up Shell. Shield 25 for 2 rounds. Target: itself. Not enough mana. It costs 8.", disabled: true },
    { label: "Plain attack. Strike, strength 20. Target: one enemy. Costs 0 mana.", disabled: false },
    { label: "Rest. Gives 2 more mana.", disabled: false },
    { label: "Give up", disabled: false },
  ]);
});

test("a skill that the server does not allow says there is not enough mana for it", () => {
  const view = matchGoing({ turn: { ...matchGoing().turn!, moves: [PLAIN] } });
  expect(words(view)).toContain("Made-up Lash. Strike, strength 30. Target: one enemy. Not enough mana. It costs 2.");
});

test("a move that needs a target waits for one, and the targets are the ones the server allows", () => {
  const html = page(matchGoing(), { creatureId: "a1", skillId: LASH.skillId });
  expect(heard(html)).toContain("Made-up Lash Hits 1 enemy for 30. Choose an enemy.");
  expect(pressable(html).filter((label) => label.startsWith("Target "))).toEqual(["Target Bea's Birch 1 with Made-up Lash", "Target Bea's Birch 2 with Made-up Lash"]);
  // Another move can still be chosen instead.
  expect(pressable(html)).toEqual(expect.arrayContaining(["Made-up Lash", "Made-up Wave", "Plain attack", "Give up"]));
  expect(heard(html)).not.toContain("Choose a move.");
});

test("pressing a move sends it at once when it takes no target, and waits for a target when it needs one", () => {
  expect(afterMovePress("a1", asMove(WAVE, null))).toEqual({ send: { skillId: WAVE.skillId } });
  expect(afterMovePress("a1", asMove(LASH, ["b1"]))).toEqual({ wait: { creatureId: "a1", skillId: LASH.skillId } });
});

test("a waiting move is dropped when the turn has moved on, the move is gone, or it is not your turn", () => {
  const { turn } = matchGoing();
  const waiting = { creatureId: "a1", skillId: LASH.skillId };
  expect(moveAwaitingTarget(turn, waiting)?.targets).toEqual(["b1", "b2"]);
  expect(moveAwaitingTarget(turn, null)).toBeNull();
  expect(moveAwaitingTarget(turn, { creatureId: "a2", skillId: LASH.skillId })).toBeNull();
  expect(moveAwaitingTarget(turn, { creatureId: "a1", skillId: SHELL.skillId })).toBeNull();
  expect(moveAwaitingTarget(turn, { creatureId: "a1", skillId: WAVE.skillId })).toBeNull();
  expect(moveAwaitingTarget(matchOnTheirTurn().turn, { creatureId: "b1", skillId: LASH.skillId })).toBeNull();
  expect(moveAwaitingTarget(null, waiting)).toBeNull();
});

test("on the other player's turn the screen says whose it is by name and shows no moves", () => {
  const html = page(matchOnTheirTurn(), { creatureId: "b1", skillId: HUSH.skillId });
  const said = heard(html);
  expect(said).toContain("It is Bea's turn: Bea's Birch 1 is to move. You can move again when it is one of your creatures' turn.");
  expect(said).toContain("This turn ends at 14:03:12.");
  expect(said).not.toContain("Choose a move.");
  expect(said).not.toContain("Choose an enemy");
  expect(said).toContain("Waiting for Bea Alder is your next one.");
  expect(pressable(html)).toEqual(["Give up"]);
});

test("both sides are shown with Health, what is on each creature, and their skills", () => {
  const html = page(matchGoing());
  const said = heard(html);
  expect(said).toContain("Your team Your Alder 1 Health 110 / 110 Nothing on it.");
  expect(said).toContain("Your Alder 2 Health 40.5 / 110 On it: Shield 20, 2 rounds left.");
  expect(said).toContain("Bea's team Bea's Birch 1 Health 110 / 110 Nothing on it.");
  expect(said).toContain("Bea's Birch 2 Defeated Health 0 / 110");
  expect(said).toContain("Mantle: Made-up Shell. Shield 25 for 2 rounds. Target: itself. Costs 8 mana.");
  expect(said).toContain("Mantle: Made-up Hush. Stun. Target: one enemy.");
  expect(html).toContain('aria-label="Bea&#x27;s Birch 1 Health"');
});

test("the upcoming turn order is the server's, with the creature moving now marked", () => {
  expect(words(matchGoing())).toContain("Turn order Your Alder 1 Moving now Bea's Birch 1 Your Alder 2 Your Alder 1");
});

test("what happened is a row for every turn, newest first, a turn skipped because time ran out included", () => {
  const view = matchGoing({
    eventsFrom: 4,
    events: [
      { type: "skillUsed", byId: "b1", skillId: HUSH.skillId, ex: false, targetId: "a2" },
      { type: "turnLost", creatureId: "a1", reason: "timedOut" },
      { type: "skillUsed", byId: "b1", skillId: "plain-attack", ex: false, targetId: "a1" },
    ],
    eventCount: 7,
  });
  const said = happened(view);
  const at = ["Bea's Birch 1 used its plain attack on Your Alder 1.", "Time ran out, so Your Alder 1's turn was skipped.", "Bea's Birch 1 used Made-up Hush on Your Alder 2."].map((sentence) => said.indexOf(sentence));
  expect(at).not.toContain(-1);
  expect(at).toEqual([...at].sort((a, b) => a - b));
  expect(happened(matchGoing())).toContain("What happened Nothing yet.");
});

test("a match you won by playing it out says so, what happened to the wagers, and what a match never gives", () => {
  const html = page(matchOver(), undefined, () => {});
  const said = heard(html);
  expect(html).toContain('aria-label="Your match against Bea is over"');
  expect(said).toContain("Victory");
  expect(said).toContain("You won. Every one of Bea's creatures was defeated.");
  expect(said).toContain("You took both wagers, 10 energy from each player. Like all energy, it is gone at your next daily reset.");
  expect(said).toContain("Every creature is back at full Health. A PvP match gives no EX and no capture.");
  expect(choices(html)).toEqual([{ label: "Back to the lobby", disabled: false }]);
  expect(said).not.toContain("Choose a move.");
  expect(said).not.toContain("Turn order");
});

test("a match you lost by playing it out says the other player took the wagers", () => {
  const said = words(matchOver({ winnerId: BEA.playerId, loserId: ADA.playerId, youWon: false }));
  expect(said).toContain("Bea won. Every one of your creatures was defeated. Bea took both wagers, 10 energy from each player.");
});

test("a match that ended because a player gave up says who", () => {
  const lost = { how: "forfeited", winnerId: BEA.playerId, loserId: ADA.playerId, youWon: false } as const;
  expect(words(matchOver({ ...lost, forfeitedBy: [{ playerId: ADA.playerId, reason: "gaveUp" }] }))).toContain(
    "You gave up. That is a forfeit, so Bea won. Bea took both wagers, 10 energy from each player.",
  );
  expect(words(matchOver({ how: "forfeited", forfeitedBy: [{ playerId: BEA.playerId, reason: "gaveUp" }] }))).toContain(
    "Bea gave up. That is a forfeit, so you won. You took both wagers, 10 energy from each player.",
  );
});

test("a match that ended because a player's turns timed out says so with the server's number", () => {
  const view = matchOver({ how: "forfeited", forfeitedBy: [{ playerId: BEA.playerId, reason: "timedOut" }] });
  expect(words(view)).toContain("Bea let 3 turns in a row run out of time. That is a forfeit, so you won.");
  expect(words({ ...view, timedOutTurnsToForfeit: 4 })).toContain("Bea let 4 turns in a row run out of time.");
});

test("a match that ended before its first turn, because a player could not field a team, has no board to show", () => {
  const view = matchOver(
    { how: "forfeited", winnerId: BEA.playerId, loserId: ADA.playerId, youWon: false, forfeitedBy: [{ playerId: ADA.playerId, reason: "cannotField" }] },
    { creatures: [], tieBreakOrder: [] },
  );
  const html = page(view);
  const said = heard(html);
  expect(said).toContain("You could not field a full team when the match was to start. That is a forfeit, so Bea won.");
  expect(happened(view)).toContain("What happened No turn was played.");
  expect(html).not.toContain("data-fighter-id");
});

test("a match both players forfeited says nobody won and each got their own wager back", () => {
  const view = matchOver(
    {
      how: "forfeited",
      winnerId: null,
      loserId: null,
      youWon: null,
      forfeitedBy: [{ playerId: ADA.playerId, reason: "cannotField" }, { playerId: BEA.playerId, reason: "cannotField" }],
    },
    { creatures: [] },
  );
  expect(words(view)).toContain(
    "You could not field a full team when the match was to start. Bea could not field a full team when the match was to start. " +
      "Both of you forfeited at the same moment, so nobody won. Each of you got your own 10 energy back.",
  );
});

test("a result with no way back has no button at all", () => {
  expect(choices(page(matchOver()))).toEqual([]);
});

test("each move, and each skill of both sides that may be read, says what it does in its own words, and an EX one what EX adds", () => {
  const drizzle = { ...LASH, description: "It rains." };
  const pour = { ...HUSH, ex: true, description: "It pours.", exDescription: "It floods." };
  const view = matchGoing({
    creatures: [matchCreature("a1", "A", "Alder", { skills: [drizzle] }), matchCreature("b1", "B", "Birch", { skills: [pour] })],
    turn: { ...matchGoing().turn!, moves: [asMove(drizzle, ["b1"]), PLAIN] },
  });
  const said = words(view);
  expect(said).toContain("Made-up Lash. Strike, strength 30. Target: one enemy. Costs 2 mana. It rains. Plain attack");
  // The creature whose turn it is says its skills in the hand, and in its team while somebody else moves.
  expect(words({ ...view, turn: matchOnTheirTurn().turn } as MatchView)).toContain("Arms: Made-up Lash. Strike, strength 30. Target: one enemy. It rains. Costs 2 mana.");
  expect(said).toContain("Mantle: Made-up Hush (EX). Stun. Target: one enemy. It pours. EX: It floods.");
});

test("a skill the server sends as a hidden card is drawn as its part and a question mark, and nothing breaks", () => {
  const hidden = hiddenCard("b1", "crown") as unknown as MatchSkill;
  const view = matchOnTheirTurn({
    creatures: [matchCreature("a1", "A", "Alder"), matchCreature("b1", "B", "Birch", { skills: [hidden, HUSH] })],
    events: [{ type: "skillUsed", byId: "b1", skillId: "hidden:b1:crown", ex: false, targetId: "a1" }],
  });
  const said = words(view);
  expect(said).toContain("Bea's Birch 1 Health 110 / 110 Nothing on it. Crown: ? Mantle: Made-up Hush. Stun. Target: one enemy.");
  expect(happened(view)).toContain("Bea's Birch 1 used a skill on Your Alder 1.");
});

test("a hidden card on the creature whose turn it is never becomes a move, and the server's moves are still offered", () => {
  const hidden = hiddenCard("a1", "crown") as unknown as MatchSkill;
  const view = matchGoing({ creatures: [matchCreature("a1", "A", "Alder", { skills: [hidden, LASH] }), matchCreature("b1", "B", "Birch")] });
  expect(pressable(page(view))).toEqual(["Made-up Lash", "Made-up Wave", "Plain attack", "Rest", "Give up"]);
});

test("every number on the match is the server's: the size, the wager, the seconds a turn has and the count that forfeits", () => {
  const said = words(matchGoing({ size: 3, wager: 4, turnSeconds: 20, timedOutTurnsToForfeit: 5, timedOutTurnsInARow: { A: 0, B: 4 } }));
  expect(said).toContain("3v3. Wager: 4 energy each");
  expect(said).toContain("Each turn has 20 seconds.");
  expect(said).toContain("you 0 of 5, Bea 4 of 5. A player who lets 5 turns in a row run out forfeits the match.");
  expect(said).toContain("Bea takes both wagers, 4 energy from each player.");
  expect(said).not.toContain("30 seconds");
});

test("when you are player B your creatures are still yours and come first", () => {
  const view = matchGoing({ youAre: "B", playerA: BEA, playerB: ADA });
  const said = words(view);
  expect(said).toContain("Your team Your Birch 1");
  expect(said).toContain("Bea's team Bea's Alder 1");
  expect(said).toContain("you 2 of 3, Bea 1 of 3.");
});

test("once a turn's time has passed by this clock the screen says the server skips it", () => {
  const late = heard(renderToStaticMarkup(<PvpMatch view={matchGoing()} now={NOW + 13 * SECOND} />));
  expect(late).toContain("This turn ends at 14:03:12. The time is up, so the server skips this turn.");
});

test("on your turn moves render collectible root-class SkillCards with emblems, art, EX shimmer, and visual metric icons", () => {
  const sunfire: MatchSkill = {
    skillId: "sunfire-halo",
    name: "Sunfire Halo",
    part: "crown",
    ex: true,
    target: "oneEnemy",
    effects: [
      { effect: "strike", strength: 28 },
      { effect: "damageOverTime", kind: "burn", strength: 18, turns: 2 },
    ],
    cost: 2,
    description: "Scorches one foe with radiant fire.",
  };
  const scythes: MatchSkill = {
    skillId: "eclipse-scythes",
    name: "Eclipse Scythes",
    part: "arms",
    ex: false,
    target: "allEnemies",
    effects: [
      { effect: "sweep", strength: 16 },
      { effect: "damageOverTime", kind: "poison", strength: 24, turns: 3 },
    ],
    cost: 2,
  };
  const halo: MatchSkill = {
    skillId: "ocean-halo",
    name: "Ocean Halo",
    part: "mantle",
    ex: false,
    target: "allAllies",
    effects: [
      { effect: "cleanse" },
      { effect: "shield", strength: 25, turns: 2 },
    ],
    cost: 8,
  };
  const view = matchGoing({
    creatures: [
      matchCreature("a1", "A", "Emberoth", { classId: "emberoth", skills: [sunfire, scythes, halo] }),
      matchCreature("b1", "B", "Thalune", { classId: "thalune" }),
    ],
    turn: {
      ...matchGoing().turn!,
      moves: [asMove(sunfire, ["b1"]), asMove(scythes, null), PLAIN],
    },
  });
  const html = page(view);

  expect(html).toContain('data-skill-card="true"');
  expect(html).toContain("anc-skill-card--emberoth");
  expect(html).toContain("anc-skill-card--noctharn");
  expect(html).toContain("anc-skill-card--thalune");
  expect(html).toContain("anc-skill-card--plain");
  expect(html).toContain("anc-skill-card--ex");
  expect(html).toContain("anc-skill-card--rare");
  expect(html).toContain('data-class-emblem="emberoth"');
  expect(html).toContain('data-class-emblem="noctharn"');
  expect(html).toContain('data-class-emblem="thalune"');
  expect(html).toContain('src="/assets/skill-cards/emberoth/sunfire-halo.png"');
  expect(html).toContain('src="/assets/skill-cards/noctharn/eclipse-scythes.png"');
  expect(html).toContain('src="/assets/skill-cards/thalune/ocean-halo.png"');
  expect(html).toContain('src="/assets/skill-cards/common/plain-attack.png"');
  // The words a card has room for, the numbers on its badge, and everything it does for those who listen or point.
  expect(html).toContain("<b>28</b>");
  const said = heard(html);
  expect(said).toContain("Sunfire Halo, rare, EX. Strike, strength 28 plus Burn, strength 18 shared over 2 rounds. Target: one enemy. Costs 2 mana. Scorches one foe with radiant fire.");
  expect(said).toContain("Eclipse Scythes, rare. Sweep, strength 16 plus Poison, strength 24 shared over 3 rounds. Target: all enemies.");
  expect(said).toContain("Not enough mana. It costs 8.");
  expect(html).not.toContain("\u2014");
});

test("PvP SkillCard metric conversion covers all battle effects and MysteryBattleCard renders for hidden enemy skills", () => {
  expect(targetShortLabel("oneEnemy")).toBe("1 Enemy");
  expect(targetShortLabel("allEnemies")).toBe("All Enemies");
  expect(targetShortLabel("oneAlly")).toBe("1 Ally");
  expect(targetShortLabel("allAllies")).toBe("All Allies");
  expect(targetShortLabel("self")).toBe("Self");

  expect(
    skillEffectsToMetrics(
      [
        { effect: "strike", strength: 30 },
        { effect: "sweep", strength: 18 },
        { effect: "flurry", strength: 24, hits: 3 },
        { effect: "heal", strength: 22 },
        { effect: "shield", strength: 25, turns: 2 },
        { effect: "recovery", strength: 18, turns: 3 },
        { effect: "damageOverTime", kind: "burn", strength: 15, turns: 2 },
        { effect: "damageOverTime", kind: "poison", strength: 20, turns: 3 },
        { effect: "stun" },
        { effect: "provoke", turns: 2 },
        { effect: "speed", direction: "up", strength: 20, turns: 2 },
        { effect: "speed", direction: "down", strength: 15, turns: 2 },
        { effect: "invisible" },
        { effect: "cleanse" },
        { effect: "empowerExpose", kind: "empower", strength: 25, turns: 2 },
        { effect: "empowerExpose", kind: "expose", strength: 20, turns: 2 },
      ],
      "emberoth",
    ).map(({ kind, value, sub }) => ({ kind, value, sub })),
  ).toEqual([
    { kind: "strike", value: "30", sub: undefined },
    { kind: "sweep", value: "18", sub: "ALL" },
    { kind: "flurry", value: "24", sub: "3x" },
    { kind: "heal", value: "+22", sub: undefined },
    { kind: "shield", value: "25", sub: "2R" },
    { kind: "recovery", value: "+18", sub: "3R" },
    { kind: "burn", value: "15", sub: "2R" },
    { kind: "poison", value: "20", sub: "3R" },
    { kind: "stun", value: "STUN", sub: undefined },
    { kind: "provoke", value: "TAUNT", sub: "2R" },
    { kind: "speedUp", value: "+20%", sub: "2R" },
    { kind: "speedDown", value: "-15%", sub: "2R" },
    { kind: "invisible", value: "STEALTH", sub: undefined },
    { kind: "cleanse", value: "CLEANSE", sub: undefined },
    { kind: "empower", value: "+25%", sub: "2R" },
    { kind: "expose", value: "-20%", sub: "2R" },
  ]);

  const hidden = hiddenCard("b1", "crown") as unknown as MatchSkill;
  const view = matchOnTheirTurn({
    creatures: [matchCreature("a1", "A", "Alder"), matchCreature("b1", "B", "Birch", { skills: [hidden, HUSH] })],
  });
  const closedHtml = page(view);
  expect(heard(closedHtml)).toContain("Crown: ? Mantle: Made-up Hush.");
  expect(closedHtml).not.toContain("data-inspector=");

  // A closer look at an enemy shows its known skills as cards and the others as a "?".
  const inspectedHtml = page(view, undefined, undefined, "b1");
  expect(inspectedHtml).toContain('data-inspector="enemy"');
  expect(inspectedHtml).toContain('data-inspected-id="b1"');
  expect(inspectedHtml).toContain('data-inspect-skill="made-up-hush"');
  expect(inspectedHtml).toContain("anc-skill-card--mystery");
  expect(inspectedHtml).toContain('data-mystery="true"');
  expect(inspectedHtml).toContain('data-part-slot="crown"');
  expect(inspectedHtml).toContain(">?<");
  expect(inspectedHtml).not.toContain(">Undiscovered<");
  expect(inspectedHtml).not.toContain("\u2014");
});

test("live PvP match uses full-bleed zero-scroll 3v3 arena, floating dock over terrain, Log drawer, and clickable fighter inspector/targeting", () => {
  const view = matchGoing({
    size: 3,
    creatures: [
      matchCreature("a1", "A", "Emberoth", { classId: "emberoth" }),
      matchCreature("a2", "A", "Gravorn", { classId: "gravorn" }),
      matchCreature("a3", "A", "Thalune", { classId: "thalune" }),
      matchCreature("b1", "B", "Noctharn", { classId: "noctharn" }),
      matchCreature("b2", "B", "Zephyrn", { classId: "zephyrn" }),
      matchCreature("b3", "B", "Briaroth", { classId: "briaroth" }),
    ],
  });
  const html = page(view);

  expect(html).toContain('data-battle-viewport="true"');
  expect(html).toContain('data-kind="pvp"');
  expect(html).toContain('data-arena="3v3-faceoff"');
  expect(html).toContain(PVP_ARENA_BACKDROP_SRC);
  expect(html).toContain('data-formation-side="player"');
  expect(html).toContain('data-formation-side="wild"');
  expect(html).toContain('data-team-size="3"');
  expect(html).toContain('data-command-dock="a1"');
  expect(html).toContain('data-log-drawer="true" data-log-open="false"');
  expect(html).toContain('data-log-toggle="true"');
  expect(heard(html)).not.toContain("\u2014");

  // Clicking a fighter either fires a waiting target move on legal targets or toggles its floating Skill Inspector.
  const awaitingLash = moveAwaitingTarget(view.turn, { creatureId: "a1", skillId: LASH.skillId });
  expect(afterFighterPress("b1", awaitingLash, null)).toEqual({ play: { skillId: LASH.skillId, targetId: "b1" } });
  expect(afterFighterPress("a2", awaitingLash, null)).toEqual({ inspect: "a2" });
  expect(afterFighterPress("b1", null, null)).toEqual({ inspect: "b1" });
  expect(afterFighterPress("b1", null, "b1")).toEqual({ inspect: null });
});

test("resolvePvpCastEffect maps PvP skill effects, plain attacks, and hidden-skill events to generic battle effect types", () => {
  const poisonSkill: MatchSkill = {
    skillId: "venom-fangs",
    name: "Venom Fangs",
    part: "arms",
    ex: false,
    target: "oneEnemy",
    effects: [{ effect: "damageOverTime", kind: "poison", strength: 15, turns: 2 }],
    cost: 2,
  };
  const hidden = hiddenCard("b1", "crown") as unknown as MatchSkill;
  const creatures = [
    matchCreature("a1", "A", "Noctharn", { classId: "noctharn", skills: [WAVE, SHELL, poisonSkill] }),
    matchCreature("b1", "B", "Thalune", { classId: "thalune", skills: [hidden] }),
  ];

  expect(
    resolvePvpCastEffect([{ type: "skillUsed", byId: "a1", skillId: WAVE.skillId, ex: true, targetId: null }], creatures),
  ).toEqual({ effectType: "sweep" });
  expect(
    resolvePvpCastEffect([{ type: "skillUsed", byId: "a1", skillId: SHELL.skillId, ex: false, targetId: "a1" }], creatures),
  ).toEqual({ effectType: "shield" });
  expect(
    resolvePvpCastEffect([{ type: "skillUsed", byId: "a1", skillId: poisonSkill.skillId, ex: false, targetId: "b1" }], creatures),
  ).toEqual({ effectType: "dot", effectKind: "poison" });
  expect(
    resolvePvpCastEffect([{ type: "skillUsed", byId: "a1", skillId: "plain-attack", ex: false, targetId: "b1" }], creatures),
  ).toEqual({ effectType: "strike" });
  expect(
    resolvePvpCastEffect(
      [
        { type: "skillUsed", byId: "b1", skillId: "hidden:b1:crown", ex: false, targetId: "b1" },
        { type: "effectApplied", byId: "b1", skillId: "hidden:b1:crown", targetId: "b1", effect: "speedUp", size: 20, turns: 2 },
      ],
      creatures,
    ),
  ).toEqual({ effectType: "speed", effectKind: "speedUp" });
  expect(resolvePvpCastEffect([], creatures)).toBeNull();
});

test("live PvP fights show zero skill origins on both dock cards and large inspector cards including ? slots (#501, D-75)", () => {
  const sunfireHalo = emberothClass.skills.find((s) => s.id === "sunfire-halo")!;
  const sparkTuft = emberothClass.skills.find((s) => s.id === "spark-tuft")!;
  const sunfireCard: MatchSkill = {
    ...LASH,
    skillId: "sunfire-halo",
    name: "Sunfire Halo",
    part: "crown",
    target: "allEnemies",
    effects: [{ effect: "damageOverTime", kind: "burn", strength: 22, turns: 2 }],
    cost: 2,
  };
  const sparkCard: MatchSkill = {
    ...LASH,
    skillId: "spark-tuft",
    name: "Spark Tuft",
    part: "crown",
    target: "oneEnemy",
    effects: [{ effect: "empowerExpose", kind: "expose", strength: 75, turns: 3 }],
    cost: 2,
  };

  const view = matchGoing({
    creatures: [
      matchCreature("a1", "A", "Emberoth", { classId: "emberoth", skills: [sunfireCard] }),
      matchCreature("b1", "B", "Emberoth", {
        classId: "emberoth",
        skills: [sparkCard, hiddenCard("b1", "tail")],
      }),
    ],
    turn: {
      side: "A",
      yours: true,
      creatureId: "a1",
      rest: { gives: 2 },
      moves: [asMove(sunfireCard, null), PLAIN],
      beganAt: NOW - 18 * SECOND,
      endsAt: NOW + 12 * SECOND,
    },
  });

  const html = page(view, undefined, undefined, "b1");

  expect(html).toContain('data-card-mode="battle"');
  expect(html).toContain('data-mystery="true"');
  expect(html).not.toContain('data-skill-origin="true"');
  expect(html).not.toContain("anc-skill-card__origin");
  expect(html).not.toContain(sunfireHalo.originStory);
  expect(html).not.toContain(sparkTuft.originStory);
  expect(html).not.toContain("\u2014");
});

test("PvpMatch wires casting lunge, hit/buff recoil, arena shake, AAA canvas VFX, and floating damage/heal/shield popups from server events (#565)", () => {
  const emberClaws: MatchSkill = {
    ...LASH,
    skillId: "ember-claws",
    name: "Ember Claws",
    part: "arms",
    target: "allEnemies",
    effects: [{ effect: "sweep", strength: 20 }],
  };
  const dewVeil: MatchSkill = {
    ...SHELL,
    skillId: "dew-veil",
    name: "Dew Veil",
    part: "mantle",
    target: "oneAlly",
    effects: [{ effect: "shield", strength: 25, turns: 2 }],
  };
  const view = matchGoing({
    creatures: [
      matchCreature("a1", "A", "Emberoth", { classId: "emberoth", skills: [emberClaws] }),
      matchCreature("a2", "A", "Thalune", { classId: "thalune", skills: [dewVeil] }),
      matchCreature("b1", "B", "Gravorn", { classId: "gravorn" }),
    ],
  });

  let seq = 0;
  const beats = parsePvpCastBeats(
    [
      { type: "skillUsed", byId: "a1", skillId: "ember-claws", ex: false, targetId: "b1" },
      {
        type: "damage",
        byId: "a1",
        skillId: "ember-claws",
        targetId: "b1",
        amount: 42,
        lucky: false,
        absorbed: 0,
        healthLost: 42,
        healthLeft: 68,
        defeated: false,
      },
      { type: "skillUsed", byId: "a2", skillId: "dew-veil", ex: false, targetId: "a1" },
      { type: "effectApplied", byId: "a2", skillId: "dew-veil", targetId: "a1", effect: "shield", size: 25, turns: 2 },
      { type: "heal", byId: "a2", skillId: "dew-veil", targetId: "a1", amount: 18, healthLeft: 110 },
    ],
    view.creatures,
    "A",
    () => {
      seq += 1;
      return seq;
    },
  );

  expect(beats).toHaveLength(2);
  expect(beats[0]?.popups["b1"]).toEqual([{ text: "-42", tone: "damage" }]);
  expect(beats[1]?.popups["a1"]).toEqual([
    { text: "SHIELD", tone: "shield" },
    { text: "+18", tone: "heal" },
  ]);

  const attackHtml = page(view, undefined, undefined, null, beats[0]);
  expect(attackHtml).toContain("anc-b-figure--casting");
  expect(attackHtml).toContain("anc-b-figure--hit-impact");
  expect(attackHtml).toContain(`anc-b-arena--shake-${beats[0]!.shake}`);
  expect(attackHtml).toContain(`--anc-hit-delay:${beats[0]!.impactMs}ms`);
  expect(attackHtml).toContain("anc-float-pop anc-float-pop--damage");
  expect(attackHtml).toContain(">-42<");
  expect(attackHtml).toContain('<canvas class="anc-vfx-canvas"');
  expect(attackHtml).toContain('data-vfx-recipe="ember-claws"');

  const supportHtml = page(view, undefined, undefined, null, beats[1]);
  expect(supportHtml).toContain("anc-b-figure--casting");
  expect(supportHtml).toContain("anc-b-figure--buff-impact");
  expect(supportHtml).toContain("anc-float-pop anc-float-pop--shield");
  expect(supportHtml).toContain(">SHIELD<");
  expect(supportHtml).toContain("anc-float-pop anc-float-pop--heal");
  expect(supportHtml).toContain(">+18<");
  expect(supportHtml).toContain('data-vfx-recipe="dew-veil"');
});
