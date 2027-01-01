import { expect, test } from "vitest";
import type { BattleEvent, DidNothingReason, RemovedReason } from "../../../../packages/game-rules/src/battle/state.ts";
import {
  battleNames,
  creatureNames,
  draftPartWords,
  effectOnCreature,
  effectsOnCreature,
  eventSentence,
  hiddenCardWords,
  isHiddenCard,
  skillCardWords,
  tidy,
  UNKNOWN_CREATURE,
  type HiddenCard,
} from "./matchWords";

// MADE-UP TEST CONTENT, in the shape the server sends. Player A is the one reading, and Bea is player B.
const PARTS = { crown: "Crown", eyes: "Eyes", arms: "Arms", mantle: "Mantle", tail: "Tail" } as const;
const SIDES = { A: "Your", B: "Bea's" };
const HIDDEN: HiddenCard = { hidden: true, key: "hidden:b1:crown", part: "crown" };
const lash = { skillId: "made-up-lash", name: "Made-up Lash" };
const CREATURES = [
  { id: "a1", side: "A", className: "Alder", skills: [lash] },
  { id: "a2", side: "A", className: "Alder", skills: [] },
  { id: "b1", side: "B", className: "Birch", skills: [HIDDEN, { skillId: "made-up-hush", name: "Made-up Hush" }] },
];
const names = battleNames(CREATURES, SIDES);
const say = (event: BattleEvent) => eventSentence(event, names);

test("every creature is named by whose it is, its class and its place on its side", () => {
  expect(creatureNames(CREATURES, SIDES)).toEqual({ a1: "Your Alder 1", a2: "Your Alder 2", b1: "Bea's Birch 1" });
});

test("a side with no words keeps the server's name for it, and a creature the screen was not sent has a stand-in name", () => {
  expect(creatureNames([{ id: "c1", side: "C", className: "Cedar" }], SIDES)).toEqual({ c1: "C Cedar 1" });
  expect(names.creature("nobody")).toBe(UNKNOWN_CREATURE);
  expect(names.side("C")).toBe("C");
});

test("skills are named from the cards the server sent, and a hidden card names nothing", () => {
  expect(names.skill("made-up-lash")).toBe("Made-up Lash");
  expect(names.skill("made-up-hush")).toBe("Made-up Hush");
  expect(names.skill(HIDDEN.key)).toBeNull();
  expect(names.skill("plain-attack")).toBeNull();
});

test("a number is shown with at most two decimal places", () => {
  expect(tidy(10.349)).toBe(10.35);
  expect(tidy(110)).toBe(110);
});

test("each effect on a creature is said with the server's size and turns left", () => {
  expect(effectOnCreature({ kind: "shield", size: 20, turnsLeft: 2 })).toBe("Shield 20, 2 rounds left");
  expect(effectOnCreature({ kind: "recovery", size: 5, turnsLeft: 1 })).toBe("Recovery 5 each round, 1 round left");
  expect(effectOnCreature({ kind: "damageOverTime", size: 4, turnsLeft: 3 })).toBe("Damage over time 4 each round, 3 rounds left");
  expect(effectOnCreature({ kind: "burn", size: 4, turnsLeft: 3 })).toBe("Burn 4 each round, 3 rounds left");
  expect(effectOnCreature({ kind: "poison", size: 4, turnsLeft: 3 })).toBe("Poison 4 each round, 3 rounds left");
  expect(effectOnCreature({ kind: "speedUp", size: 20, turnsLeft: 2 })).toBe("Speed up 20%, 2 rounds left");
  expect(effectOnCreature({ kind: "speedDown", size: 20, turnsLeft: 1 })).toBe("Speed down 20%, 1 round left");
  expect(effectOnCreature({ kind: "empower", size: 15, turnsLeft: 2 })).toBe("Empower 15%, 2 rounds left");
  expect(effectOnCreature({ kind: "expose", size: 15, turnsLeft: 2 })).toBe("Expose 15%, 2 rounds left");
  expect(effectOnCreature({ kind: "provoke", size: 0, turnsLeft: 2 })).toBe("Provoke, 2 rounds left");
  expect(effectOnCreature({ kind: "invisible", size: 0, turnsLeft: 1 })).toBe("Invisible, 1 round left");
  expect(effectOnCreature({ kind: "stun", size: 0, turnsLeft: null })).toBe("Stunned");
});

test("everything on a creature is one line", () => {
  expect(effectsOnCreature([])).toBe("Nothing on it.");
  expect(effectsOnCreature([{ kind: "shield", size: 20, turnsLeft: 2 }, { kind: "stun", size: 0, turnsLeft: null }])).toBe(
    "On it: Shield 20, 2 rounds left; Stunned.",
  );
});

test("a card with hidden set to true is a hidden card, and nothing else is", () => {
  expect(isHiddenCard(HIDDEN)).toBe(true);
  expect(isHiddenCard({ hidden: false, skillId: "made-up-lash" })).toBe(false);
  expect(isHiddenCard(lash)).toBe(false);
});

test("a hidden card says only its body part and a question mark, in a match and in a draft", () => {
  expect(hiddenCardWords(HIDDEN, PARTS)).toBe("Crown: ?");
  expect(skillCardWords(HIDDEN, PARTS)).toBe("Crown: ?");
  expect(draftPartWords(HIDDEN, PARTS)).toBe("Crown: ?");
});

test("a skill card in a match says its part, name, version, what it does and who it is aimed at", () => {
  const card = { name: "Made-up Lash", part: "arms", ex: false, target: "oneEnemy", effects: [{ effect: "strike", strength: 30 }] } as const;
  expect(skillCardWords(card, PARTS)).toBe("Arms: Made-up Lash. Strike, strength 30. Target: one enemy.");
  expect(skillCardWords({ ...card, ex: true, target: "allEnemies" }, PARTS)).toBe(
    "Arms: Made-up Lash (EX). Strike, strength 30. Target: all enemies.",
  );
  expect(skillCardWords({ ...card, description: "It rains." }, PARTS)).toBe("Arms: Made-up Lash. Strike, strength 30. Target: one enemy. It rains.");
  expect(skillCardWords({ ...card, part: null, name: "Plain attack" }, PARTS)).toBe("Plain attack. Strike, strength 30. Target: one enemy.");
});

test("a part in a draft says its skill and what it does, or that the skill is missing", () => {
  const skill = { name: "Made-up Shell", effects: [{ effect: "shield", strength: 25, turns: 2 }] } as const;
  expect(draftPartWords({ part: "mantle", skill, ex: false }, PARTS)).toBe("Mantle: Made-up Shell. Shield 25 for 2 rounds.");
  expect(draftPartWords({ part: "mantle", skill, ex: true }, PARTS)).toBe("Mantle: Made-up Shell (EX). Shield 25 for 2 rounds.");
  const told = { ...skill, description: "It rains.", exDescription: "It pours." };
  expect(draftPartWords({ part: "mantle", skill: told, ex: true }, PARTS)).toBe(
    "Mantle: Made-up Shell (EX). Shield 25 for 2 rounds. It rains. EX: It pours.",
  );
  expect(draftPartWords({ part: "tail", skill: null, ex: false }, PARTS)).toBe(
    "Tail: Unknown skill. This skill is missing from the game right now.",
  );
});

test("a skill being used says who used it, which skill and on whom", () => {
  expect(say({ type: "skillUsed", byId: "a1", skillId: "made-up-lash", ex: false, targetId: "b1" })).toBe(
    "Your Alder 1 used Made-up Lash on Bea's Birch 1.",
  );
  expect(say({ type: "skillUsed", byId: "b1", skillId: "made-up-hush", ex: true, targetId: null })).toBe("Bea's Birch 1 used Made-up Hush (EX).");
  expect(say({ type: "skillUsed", byId: "b1", skillId: "plain-attack", ex: false, targetId: "a2" })).toBe(
    "Bea's Birch 1 used its plain attack on Your Alder 2.",
  );
});

test("a skill the player may not read is called a skill, and nothing breaks", () => {
  expect(say({ type: "skillUsed", byId: "b1", skillId: HIDDEN.key, ex: false, targetId: "a1" })).toBe("Bea's Birch 1 used a skill on Your Alder 1.");
});

test("a hit says the damage, what a shield took, and what is left", () => {
  const hit = { type: "damage", byId: "a1", skillId: "made-up-lash", targetId: "b1", amount: 30, lucky: false, absorbed: 0, healthLost: 30, healthLeft: 80, defeated: false } as const;
  expect(say(hit)).toBe("Bea's Birch 1 was hit for 30 damage. It has 80 Health left.");
  expect(say({ ...hit, lucky: true })).toBe("Lucky hit! Bea's Birch 1 was hit for 30 damage. It has 80 Health left.");
  expect(say({ ...hit, absorbed: 10, healthLost: 20, healthLeft: 90 })).toBe(
    "Bea's Birch 1 was hit for 30 damage. Its shield absorbed 10, so it lost 20 Health. It has 90 Health left.",
  );
  expect(say({ ...hit, absorbed: 30, healthLost: 0, healthLeft: 110 })).toBe(
    "Bea's Birch 1 was hit for 30 damage. Its shield absorbed all of it. It has 110 Health left.",
  );
  expect(say({ ...hit, healthLeft: 0, defeated: true })).toBe("Bea's Birch 1 was hit for 30 damage. Bea's Birch 1 is defeated.");
});

test("healing and recovery say the Health restored and the Health now", () => {
  expect(say({ type: "heal", byId: "a1", skillId: null, targetId: "a2", amount: 15.456, healthLeft: 100 })).toBe(
    "Your Alder 2 was healed for 15.46 Health. It has 100 Health now.",
  );
  expect(say({ type: "recovery", byId: "a1", skillId: null, targetId: "a1", amount: 5, healthLeft: 60 })).toBe(
    "Your Alder 1 recovered 5 Health. It has 60 Health now.",
  );
});

test("an effect landing, being renewed and wearing off each have a sentence", () => {
  const on = { byId: "a1", skillId: "made-up-lash", targetId: "b1" };
  expect(say({ type: "effectApplied", ...on, effect: "shield", size: 20, turns: 3 })).toBe("Bea's Birch 1 now has Shield 20 for 3 rounds.");
  expect(say({ type: "effectApplied", ...on, effect: "stun", size: 0, turns: null })).toBe("Bea's Birch 1 is stunned and will lose its next turn.");
  expect(say({ type: "effectRefreshed", ...on, effect: "speedDown", size: 20, turns: 1 })).toBe(
    "Bea's Birch 1 already had Speed down. The stronger one stays: Speed down 20% for 1 round.",
  );
  expect(say({ type: "effectExpired", targetId: "b1", effect: "provoke" })).toBe("Provoke on Bea's Birch 1 wore off.");
});

test("every reason an effect leaves early has a sentence", () => {
  const removed = (reason: RemovedReason) => say({ type: "effectRemoved", targetId: "a1", effect: "invisible", reason, byId: null, skillId: null });
  const sentences: Record<RemovedReason, string> = {
    cleansed: "Invisible was cleansed from Your Alder 1.",
    cancelled: "Invisible on Your Alder 1 was cancelled. Invisible and Provoke cannot be on the same creature.",
    usedUp: "Invisible on Your Alder 1 is used up.",
    lastTargetable: "Invisible on Your Alder 1 ended, because it is the last creature on its side that can be targeted.",
  };
  for (const [reason, sentence] of Object.entries(sentences)) expect(removed(reason as RemovedReason)).toBe(sentence);
});

test("every reason an effect did nothing has a sentence", () => {
  const nothing = (reason: DidNothingReason, targetId: string | null = "b1") =>
    say({ type: "effectDidNothing", byId: "a1", skillId: "made-up-lash", targetId, effect: "stun", reason });
  const sentences: Record<DidNothingReason, string> = {
    cannotBeStunnedYet: "Stun did nothing: Bea's Birch 1 cannot be stunned again until it has taken a turn.",
    lastTargetable: "Stun did nothing: Bea's Birch 1 is the last creature on its side that can be targeted.",
    mustBeSeenFirst: "Stun did nothing: Bea's Birch 1 must be seen for a full turn of its own before it can hide again.",
    strongerAlreadyThere: "Stun did nothing: Bea's Birch 1 already has a stronger one.",
    nothingToRemove: "Stun did nothing: Bea's Birch 1 has nothing harmful on it.",
    fullHealth: "Stun did nothing: Bea's Birch 1 is at full Health.",
    fullMana: "Stun did nothing: Bea's Birch 1 already has full mana.",
    targetDefeated: "Stun did nothing: Bea's Birch 1 was already defeated.",
    noEnemyChosen: "Stun did nothing: it needs an enemy, and no enemy was chosen.",
  };
  for (const [reason, sentence] of Object.entries(sentences)) expect(nothing(reason as DidNothingReason)).toBe(sentence);
  expect(nothing("fullHealth", null)).toBe("Stun did nothing: the target is at full Health.");
});

test("a class's own effect is named in words", () => {
  expect(say({ type: "builtInEffect", byId: "b1", effectId: "venom-touch" })).toBe("Bea's Birch 1's own effect went off: Venom Touch.");
});

test("a turn lost to Stun and a turn skipped because time ran out are told apart", () => {
  expect(say({ type: "turnLost", creatureId: "a1", reason: "stun" })).toBe("Your Alder 1 is stunned and lost its turn.");
  expect(say({ type: "turnLost", creatureId: "b1", reason: "timedOut" })).toBe("Time ran out, so Bea's Birch 1's turn was skipped.");
});

test("damage at the start of a turn says what it was and what is left", () => {
  expect(say({ type: "suddenDeathDamage", targetId: "a1", amount: 12, healthLeft: 40, defeated: false })).toBe(
    "Sudden death: Your Alder 1 took 12 damage. It has 40 Health left.",
  );
  expect(say({ type: "suddenDeathDamage", targetId: "a1", amount: 12, healthLeft: 0, defeated: true })).toBe(
    "Sudden death: Your Alder 1 took 12 damage. Your Alder 1 is defeated.",
  );
  expect(
    say({ type: "damageOverTime", byId: "b1", skillId: null, targetId: "a2", amount: 4, absorbed: 1, healthLost: 3, healthLeft: 50, defeated: false }),
  ).toBe("Your Alder 2 took 4 damage over time. Its shield absorbed 1, so it lost 3 Health. It has 50 Health left.");
  for (const kind of ["burn", "poison"] as const) {
    expect(
      say({ type: "damageOverTime", kind, byId: "b1", skillId: null, targetId: "a2", amount: 4, absorbed: 0, healthLost: 4, healthLeft: 50, defeated: false }),
    ).toBe(`Your Alder 2 took 4 ${kind} damage. It has 50 Health left.`);
  }
});

test("the end of the battle says whose team won, for either side", () => {
  expect(say({ type: "ended", winner: "A" })).toBe("The battle is over. Your team won.");
  expect(say({ type: "ended", winner: "B" })).toBe("The battle is over. Bea's team won.");
});

test("a creature with a name of its own is called by it, with its class, and two with the same name are still told apart", () => {
  const twins = ["b1", "b2"].map((id) => ({ id, side: "B", name: "Mossy", className: "Birch", skills: [] }));
  expect(creatureNames(twins, SIDES)).toEqual({ b1: "Bea's Mossy (Birch) 1", b2: "Bea's Mossy (Birch) 2" });
  expect(eventSentence({ type: "turnLost", creatureId: "b2", reason: "timedOut" }, battleNames(twins, SIDES))).toBe(
    "Time ran out, so Bea's Mossy (Birch) 2's turn was skipped.",
  );
});
