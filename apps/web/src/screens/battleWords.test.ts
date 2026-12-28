import { expect, test } from "vitest";
import type { BattleEvent, DidNothingReason, EffectKind, RemovedReason } from "../../../../packages/game-rules/src/battle/state.ts";
import {
  battleNames,
  creatureNames,
  EFFECT_NAMES,
  effectOnCreature,
  effectsOnCreature,
  entryCostWords,
  eventSentence,
  resultWords,
  runAwayWords,
  skillCardWords,
  tidy,
  UNKNOWN_CREATURE,
} from "./battleWords";

// MADE-UP TEST CONTENT, in the shape the server sends: two of one class on each side, so names must tell them apart.
const creature = (id: string, side: string, className: string, skills: { skillId: string; name: string }[] = []) => ({
  id,
  side,
  className,
  skills,
});
const CREATURES = [
  creature("mine-a", "player", "Alder", [{ skillId: "made-up-lash", name: "Made-up Lash" }]),
  creature("mine-b", "player", "Birch", [{ skillId: "made-up-mend", name: "Made-up Mend" }]),
  creature("mine-c", "player", "Alder"),
  creature("wild-1", "wild", "Cedar", [{ skillId: "made-up-bite", name: "Made-up Bite" }]),
  creature("wild-2", "wild", "Cedar"),
];
const names = battleNames(CREATURES);
const says = (event: BattleEvent) => eventSentence(event, names);

test("every creature is named by its side, its class and its place on its side", () => {
  expect(creatureNames(CREATURES)).toEqual({
    "mine-a": "Your Alder 1",
    "mine-b": "Your Birch 2",
    "mine-c": "Your Alder 3",
    "wild-1": "Wild Cedar 1",
    "wild-2": "Wild Cedar 2",
  });
});

test("a boss is called by its own name alone, and its helpers keep their places", () => {
  const boss = { ...creature("wild-1", "wild", "Cedar"), name: "Old Test" };
  expect(creatureNames([boss, creature("wild-2", "wild", "Cedar")])).toEqual({ "wild-1": "Old Test", "wild-2": "Wild Cedar 2" });
});

test("two creatures of the same class never share a name, on one side or across the two", () => {
  const same = ["a", "b", "c"].flatMap((id) => [creature(`mine-${id}`, "player", "Alder"), creature(`wild-${id}`, "wild", "Alder")]);
  const given = Object.values(creatureNames(same));
  expect(new Set(given).size).toBe(6);
  expect(given).toContain("Your Alder 2");
  expect(given).toContain("Wild Alder 2");
});

test("the names used for events are the same names, and an id the server never sent still reads as words", () => {
  expect(names.creature("wild-2")).toBe("Wild Cedar 2");
  expect(names.creature("nobody")).toBe(UNKNOWN_CREATURE);
  expect(names.skill("made-up-bite")).toBe("Made-up Bite");
  expect(names.skill("plain-attack")).toBeNull();
});

test("numbers are shown with two decimal places at most", () => {
  expect(tidy(110)).toBe(110);
  expect(tidy(10.349)).toBe(10.35);
});

const ON_A_CREATURE: [EffectKind, number, number | null, string][] = [
  ["shield", 20, 2, "Shield 20, 2 turns left"],
  ["recovery", 8, 3, "Recovery 8 each turn, 3 turns left"],
  ["damageOverTime", 6, 1, "Damage over time 6 each turn, 1 turn left"],
  ["burn", 6, 1, "Burn 6 each turn, 1 turn left"],
  ["poison", 3, 4, "Poison 3 each turn, 4 turns left"],
  ["stun", 0, null, "Stunned"],
  ["provoke", 0, 2, "Provoke, 2 turns left"],
  ["speedUp", 15, 3, "Speed up 15%, 3 turns left"],
  ["speedDown", 20, 1, "Speed down 20%, 1 turn left"],
  ["invisible", 0, 1, "Invisible, 1 turn left"],
  ["empower", 20, 2, "Empower 20%, 2 turns left"],
  ["expose", 15, 2, "Expose 15%, 2 turns left"],
];

test.each(ON_A_CREATURE)("%s of size %d with %s turns left reads as %s", (kind, size, turnsLeft, words) => {
  expect(effectOnCreature({ kind, size, turnsLeft })).toBe(words);
});

test("every effect that can sit on a creature has words", () => {
  expect(ON_A_CREATURE.map(([kind]) => kind).sort()).toEqual(Object.keys(EFFECT_NAMES).sort());
});

test("everything on a creature reads as one line, and so does nothing", () => {
  expect(effectsOnCreature([])).toBe("Nothing on it.");
  expect(
    effectsOnCreature([
      { kind: "shield", size: 20, turnsLeft: 2 },
      { kind: "stun", size: 0, turnsLeft: null },
    ]),
  ).toBe("On it: Shield 20, 2 turns left; Stunned.");
});

const hit = { type: "damage", byId: "mine-a", skillId: "made-up-lash", targetId: "wild-1", lucky: false, absorbed: 0, defeated: false } as const;
const from = { byId: "mine-a", skillId: "made-up-lash" } as const;

/** One sentence for every kind of event the battle rules send, and for each way a kind can read. */
const SENTENCES: [string, BattleEvent, string][] = [
  [
    "a skill used on a target",
    { type: "skillUsed", ...from, ex: false, targetId: "wild-2" },
    "Your Alder 1 used Made-up Lash on Wild Cedar 2.",
  ],
  ["an EX skill", { type: "skillUsed", ...from, ex: true, targetId: "wild-2" }, "Your Alder 1 used Made-up Lash (EX) on Wild Cedar 2."],
  [
    "a skill that takes no target",
    { type: "skillUsed", byId: "mine-b", skillId: "made-up-mend", ex: false, targetId: null },
    "Your Birch 2 used Made-up Mend.",
  ],
  [
    "the plain attack",
    { type: "skillUsed", byId: "wild-1", skillId: "plain-attack", ex: false, targetId: "mine-c" },
    "Wild Cedar 1 used its plain attack on Your Alder 3.",
  ],
  [
    "a skill the screen was not sent",
    { type: "skillUsed", byId: "wild-1", skillId: "made-up-unseen", ex: false, targetId: null },
    "Wild Cedar 1 used a skill.",
  ],
  [
    "a hit",
    { ...hit, amount: 24, healthLost: 24, healthLeft: 86 },
    "Wild Cedar 1 was hit for 24 damage. It has 86 Health left.",
  ],
  [
    "a lucky hit",
    { ...hit, amount: 36, lucky: true, healthLost: 36, healthLeft: 74 },
    "Lucky hit! Wild Cedar 1 was hit for 36 damage. It has 74 Health left.",
  ],
  [
    "a hit a shield took part of",
    { ...hit, amount: 24, absorbed: 10, healthLost: 14, healthLeft: 96 },
    "Wild Cedar 1 was hit for 24 damage. Its shield absorbed 10, so it lost 14 Health. It has 96 Health left.",
  ],
  [
    "a hit a shield took all of",
    { ...hit, amount: 24, absorbed: 24, healthLost: 0, healthLeft: 110 },
    "Wild Cedar 1 was hit for 24 damage. Its shield absorbed all of it. It has 110 Health left.",
  ],
  [
    "a hit that defeats",
    { ...hit, amount: 40, healthLost: 12, healthLeft: 0, defeated: true },
    "Wild Cedar 1 was hit for 40 damage. Wild Cedar 1 is defeated.",
  ],
  [
    "a heal",
    { type: "heal", byId: "mine-b", skillId: "made-up-mend", targetId: "mine-a", amount: 15, healthLeft: 80 },
    "Your Alder 1 was healed for 15 Health. It has 80 Health now.",
  ],
  [
    "an effect landing",
    { type: "effectApplied", ...from, targetId: "wild-1", effect: "speedDown", size: 20, turns: 2 },
    "Wild Cedar 1 now has Speed down 20% for 2 turns.",
  ],
  [
    "a shield landing",
    { type: "effectApplied", byId: "mine-c", skillId: null, targetId: "mine-c", effect: "shield", size: 12, turns: 1 },
    "Your Alder 3 now has Shield 12 for 1 turn.",
  ],
  [
    "a Stun landing",
    { type: "effectApplied", ...from, targetId: "wild-2", effect: "stun", size: 0, turns: null },
    "Wild Cedar 2 is stunned and will lose its next turn.",
  ],
  [
    "an effect landing on a creature that has it",
    { type: "effectRefreshed", ...from, targetId: "wild-1", effect: "damageOverTime", size: 6, turns: 3 },
    "Wild Cedar 1 already had Damage over time. The stronger one stays: Damage over time 6 each turn for 3 turns.",
  ],
  ["an effect running out", { type: "effectExpired", targetId: "mine-a", effect: "empower" }, "Empower on Your Alder 1 wore off."],
  [
    "an effect cleansed",
    { type: "effectRemoved", targetId: "mine-a", effect: "expose", reason: "cleansed", byId: "mine-b", skillId: "made-up-mend" },
    "Expose was cleansed from Your Alder 1.",
  ],
  [
    "an effect cancelled",
    { type: "effectRemoved", targetId: "mine-a", effect: "provoke", reason: "cancelled", byId: "mine-b", skillId: "made-up-mend" },
    "Provoke on Your Alder 1 was cancelled. Invisible and Provoke cannot be on the same creature.",
  ],
  [
    "a shield used up",
    { type: "effectRemoved", targetId: "wild-1", effect: "shield", reason: "usedUp", byId: null, skillId: null },
    "Shield on Wild Cedar 1 is used up.",
  ],
  [
    "Invisible ending on the last creature that can be targeted",
    { type: "effectRemoved", targetId: "wild-2", effect: "invisible", reason: "lastTargetable", byId: null, skillId: null },
    "Invisible on Wild Cedar 2 ended, because it is the last creature on its side that can be targeted.",
  ],
  [
    "a Stun that did nothing",
    { type: "effectDidNothing", ...from, targetId: "wild-1", effect: "stun", reason: "cannotBeStunnedYet" },
    "Stun did nothing: Wild Cedar 1 cannot be stunned again until it has taken a turn.",
  ],
  [
    "Invisible on the last creature that can be targeted",
    { type: "effectDidNothing", ...from, targetId: "mine-a", effect: "invisible", reason: "lastTargetable" },
    "Invisible did nothing: Your Alder 1 is the last creature on its side that can be targeted.",
  ],
  [
    "Invisible too soon",
    { type: "effectDidNothing", ...from, targetId: "mine-a", effect: "invisible", reason: "mustBeSeenFirst" },
    "Invisible did nothing: Your Alder 1 must be seen for a full turn of its own before it can hide again.",
  ],
  [
    "a burn on a creature that already has a stronger one",
    { type: "effectDidNothing", ...from, targetId: "wild-1", effect: "burn", reason: "strongerAlreadyThere" },
    "Burn did nothing: Wild Cedar 1 already has a stronger one.",
  ],
  [
    "a Cleanse with nothing to remove",
    { type: "effectDidNothing", ...from, targetId: "mine-b", effect: "cleanse", reason: "nothingToRemove" },
    "Cleanse did nothing: Your Birch 2 has nothing harmful on it.",
  ],
  [
    "a Heal at full Health",
    { type: "effectDidNothing", ...from, targetId: "mine-b", effect: "heal", reason: "fullHealth" },
    "Heal did nothing: Your Birch 2 is at full Health.",
  ],
  [
    "an effect on a creature already defeated",
    { type: "effectDidNothing", ...from, targetId: "wild-1", effect: "speed", reason: "targetDefeated" },
    "Speed up or down did nothing: Wild Cedar 1 was already defeated.",
  ],
  [
    "a harmful effect with no enemy chosen",
    { type: "effectDidNothing", ...from, targetId: null, effect: "empowerExpose", reason: "noEnemyChosen" },
    "Empower or expose did nothing: it needs an enemy, and no enemy was chosen.",
  ],
  [
    "a class's own effect going off",
    { type: "builtInEffect", byId: "wild-2", effectId: "venom-touch" },
    "Wild Cedar 2's own effect went off: Venom Touch.",
  ],
  ["a turn lost to Stun", { type: "turnLost", creatureId: "wild-2", reason: "stun" }, "Wild Cedar 2 is stunned and lost its turn."],
  [
    "sudden death",
    { type: "suddenDeathDamage", targetId: "mine-a", amount: 9, healthLeft: 41, defeated: false },
    "Sudden death: Your Alder 1 took 9 damage. It has 41 Health left.",
  ],
  [
    "sudden death that defeats",
    { type: "suddenDeathDamage", targetId: "mine-a", amount: 9, healthLeft: 0, defeated: true },
    "Sudden death: Your Alder 1 took 9 damage. Your Alder 1 is defeated.",
  ],
  [
    "damage over time",
    { type: "damageOverTime", ...from, targetId: "wild-1", amount: 6, absorbed: 0, healthLost: 6, healthLeft: 60, defeated: false },
    "Wild Cedar 1 took 6 damage over time. It has 60 Health left.",
  ],
  [
    "burn",
    { type: "damageOverTime", kind: "burn", ...from, targetId: "wild-1", amount: 6, absorbed: 0, healthLost: 6, healthLeft: 60, defeated: false },
    "Wild Cedar 1 took 6 burn damage. It has 60 Health left.",
  ],
  [
    "poison",
    { type: "damageOverTime", kind: "poison", ...from, targetId: "wild-1", amount: 3, absorbed: 0, healthLost: 3, healthLeft: 57, defeated: false },
    "Wild Cedar 1 took 3 poison damage. It has 57 Health left.",
  ],
  [
    "damage over time into a shield",
    { type: "damageOverTime", ...from, targetId: "wild-1", amount: 6, absorbed: 4, healthLost: 2, healthLeft: 64, defeated: false },
    "Wild Cedar 1 took 6 damage over time. Its shield absorbed 4, so it lost 2 Health. It has 64 Health left.",
  ],
  [
    "recovery",
    { type: "recovery", byId: "mine-b", skillId: "made-up-mend", targetId: "mine-b", amount: 8, healthLeft: 98 },
    "Your Birch 2 recovered 8 Health. It has 98 Health now.",
  ],
  ["mana given to a friend", { type: "manaGained", ...from, targetId: "mine-b", amount: 2, manaLeft: 7 }, "Your Birch 2 gained 2 mana. It has 7 mana now."],
  [
    "mana that found a full bar",
    { type: "effectDidNothing", ...from, targetId: "mine-b", effect: "mana", reason: "fullMana" },
    "Mana did nothing: Your Birch 2 already has full mana.",
  ],
  ["Rest", { type: "rested", creatureId: "mine-b", amount: 2, manaLeft: 7 }, "Your Birch 2 rested and gained 2 mana. It has 7 mana now."],
  ["Rest on a full bar", { type: "rested", creatureId: "mine-b", amount: 0, manaLeft: 10 }, "Your Birch 2 rested. Its mana was already full."],
  ["the player's side winning", { type: "ended", winner: "player" }, "The fight is over. Your team won."],
  ["the wild side winning", { type: "ended", winner: "wild" }, "The fight is over. The wild creatures won."],
];

test.each(SENTENCES)("%s is told in a player's words", (_what, event, sentence) => {
  expect(says(event)).toBe(sentence);
});

test("every kind of event, every reason an effect did nothing and every reason one was removed has a sentence here", () => {
  // Each list is typed as a record over the battle rules' own names, so a new one fails type checking until it is added.
  const kinds: Record<BattleEvent["type"], true> = {
    skillUsed: true,
    damage: true,
    heal: true,
    effectApplied: true,
    effectRefreshed: true,
    effectExpired: true,
    effectRemoved: true,
    effectDidNothing: true,
    builtInEffect: true,
    turnLost: true,
    suddenDeathDamage: true,
    damageOverTime: true,
    recovery: true,
    manaGained: true,
    rested: true,
    ended: true,
  };
  const didNothing: Record<DidNothingReason, true> = {
    cannotBeStunnedYet: true,
    lastTargetable: true,
    mustBeSeenFirst: true,
    strongerAlreadyThere: true,
    nothingToRemove: true,
    fullHealth: true,
    fullMana: true,
    targetDefeated: true,
    noEnemyChosen: true,
  };
  const removed: Record<RemovedReason, true> = { cleansed: true, cancelled: true, usedUp: true, lastTargetable: true };
  const told = SENTENCES.map(([, event]) => event);
  expect([...new Set(told.map((event) => event.type))].sort()).toEqual(Object.keys(kinds).sort());
  expect([...new Set(told.flatMap((event) => (event.type === "effectDidNothing" ? [event.reason] : [])))].sort()).toEqual(
    Object.keys(didNothing).sort(),
  );
  expect([...new Set(told.flatMap((event) => (event.type === "effectRemoved" ? [event.reason] : [])))].sort()).toEqual(
    Object.keys(removed).sort(),
  );
});

test("no sentence shows an id, and every sentence ends as a sentence", () => {
  for (const [, event] of SENTENCES) {
    const sentence = says(event);
    expect(sentence).not.toMatch(/mine-|wild-\d|made-up-|plain-attack|venom-touch|undefined|null|NaN/);
    expect(sentence).toMatch(/[.!]$/);
  }
});

test("how a fight ended is told in plain words, with the daily reset named when it ended the fight", () => {
  expect(resultWords("win", "played")).toBe("You won. You stay where you are.");
  expect(resultWords("loss", "played")).toBe("You lost, and woke up at an entrance of this map.");
  expect(resultWords("fled", "played")).toBe("You ran away. You stay where you are.");
  expect(resultWords("loss", "reset")).toBe(
    "This fight was still going at your daily reset, so it ended as a loss. You woke up at an entrance of this map.",
  );
  expect(resultWords(null, null)).toBe("The fight is over.");
});

test("running away says what it costs", () => {
  expect(runAwayWords({ offered: true, energy: 2 })).toBe("Running away costs 2 energy.");
});

test("a boss's entry cost is said in plain words, whether or not the player can pay it", () => {
  expect(entryCostWords({ energy: 20, canPay: true })).toBe(
    "Fighting this boss costs 20 energy, win or lose. It is taken when you press Fight, and running away does not give it back.",
  );
  expect(entryCostWords({ energy: 20, canPay: false })).toBe(
    "Fighting this boss costs 20 energy, and you do not have that much. You cannot fight it until you do.",
  );
  expect(entryCostWords({ energy: 1, canPay: true })).toContain("costs 1 energy,");
  // Once today's fight is used, when the next one opens matters and the cost does not.
  for (const canPay of [true, false]) {
    expect(entryCostWords({ energy: 20, canPay, opensAgainAt: "03:00" })).toBe(
      "You have already fought this boss today. You can fight it again from 03:00, when your next day starts.",
    );
  }
});

test("when running away is not offered, the screen says why and that the player can fight on", () => {
  expect(runAwayWords({ offered: false, energy: 2 })).toBe("You cannot run away: it costs 2 energy, and you do not have enough. You can still fight on.");
});

const PARTS = { crown: "Crown", eyes: "Eyes", arms: "Arms", mantle: "Mantle", tail: "Tail" };

test("a skill card the player may read says its part, its name, what it does and who it is aimed at", () => {
  const lash = { name: "Made-up Lash", part: "arms" as const, ex: false, target: "oneEnemy" as const, effects: [{ effect: "strike" as const, strength: 30 }] };
  expect(skillCardWords(lash, PARTS)).toBe("Arms: Made-up Lash. Strike, strength 30. Target: one enemy.");
  expect(skillCardWords({ ...lash, ex: true, part: "tail" }, PARTS)).toBe("Tail: Made-up Lash (EX). Strike, strength 30. Target: one enemy.");
  expect(skillCardWords({ ...lash, description: "It rains." }, PARTS)).toBe("Arms: Made-up Lash. Strike, strength 30. Target: one enemy. It rains.");
  // The plain attack is not a part, so it has none to name.
  expect(skillCardWords({ ...lash, name: "Plain attack", part: null }, PARTS)).toBe("Plain attack. Strike, strength 30. Target: one enemy.");
});

test("a skill the player has not discovered shows only its body part and a ?", () => {
  expect(skillCardWords({ hidden: true, part: "crown" }, PARTS)).toBe("Crown: ?");
  // Whatever else arrived with a "?" card is never put into words.
  const withMore = { hidden: true as const, part: "tail" as const, key: "hidden:wild-1:tail" };
  expect(skillCardWords(withMore, PARTS)).toBe("Tail: ?");
});

test("a ? card names no skill, and an event that points at one still reads as a sentence", () => {
  const withHidden = battleNames([
    { id: "mine-a", side: "player", className: "Alder", skills: [{ skillId: "made-up-lash", name: "Made-up Lash" }] },
    { id: "wild-1", side: "wild", className: "Cedar", skills: [{ hidden: true }, { skillId: "made-up-bite", name: "Made-up Bite" }] },
  ]);
  expect(withHidden.skill("made-up-bite")).toBe("Made-up Bite");
  expect(withHidden.skill("hidden:wild-1:crown")).toBeNull();
  const sentence = eventSentence({ type: "skillUsed", byId: "wild-1", skillId: "hidden:wild-1:crown", ex: false, targetId: "mine-a" }, withHidden);
  expect(sentence).toBe("Wild Cedar 1 used a skill on Your Alder 1.");
});

test("a creature with a name of its own is called by it, with its class, and two with the same name are still told apart", () => {
  const mossy = (id: string, className: string) => ({ ...creature(id, "player", className), name: "Mossy" });
  const team = [mossy("a", "Alder"), mossy("b", "Alder"), creature("c", "player", "Alder"), creature("wild-1", "wild", "Alder")];
  expect(creatureNames(team)).toEqual({
    a: "Your Mossy (Alder) 1",
    b: "Your Mossy (Alder) 2",
    c: "Your Alder 3",
    "wild-1": "Wild Alder 1",
  });
  expect(eventSentence({ type: "turnLost", creatureId: "b", reason: "stun" }, battleNames(team))).toBe(
    "Your Mossy (Alder) 2 is stunned and lost its turn.",
  );
});
