import { describe, expect, test } from "vitest";
import { applyEffect, STARTING_BATTLE_RULES, startBattle, type Battle, type BattleCreature, type BattleRules } from "./battle";
import { seededRandom } from "../random";
import {
  checkClassCircleSettings,
  classCircleAdjustment,
  classMatchUp,
  STARTING_CLASS_CIRCLE_SETTINGS,
  WANDERYN_CLASS_ID,
  type ClassCircleSettings,
} from "./class-circle";
import type { HitToAdjust } from "./damage";
import { EFFECT_DAMAGE_ADJUSTMENTS } from "./effects";
import { creature, eventsOf, of, play, rules as startingRules, rulesWith, testSkill } from "./test-kit";

// These tests are about the circle alone, so each class's own effect (#269) is switched off here:
// a Gravorn's starting shield or a Zephyrn's starting Speed would change who moves first and how
// much Health a hit takes. One test below checks the circle inside the full starting rules.
const rules: BattleRules = {
  ...startingRules,
  damageAdjustments: [...EFFECT_DAMAGE_ADJUSTMENTS, classCircleAdjustment(STARTING_CLASS_CIRCLE_SETTINGS)],
  atBattleStart: [],
  afterTurnThatHit: [],
};
const start = (...creatures: BattleCreature[]): Battle => startBattle(creatures, rules, seededRandom(1));

// The circle and the two numbers are Jason's (#181). The skills and stats here are placeholders.
const CIRCLE = STARTING_CLASS_CIRCLE_SETTINGS.circle;
/** Each of the six pairs: the strong class, then the class it beats. */
const PAIRS = CIRCLE.map((strong, place) => [strong, CIRCLE[(place + 1) % CIRCLE.length]] as const);

// With the placeholder stats a strike of 100 does 100 damage, so the shares are easy to read.
const STRIKE_100 = testSkill("test-strike-100", { target: "oneEnemy", effects: [{ effect: "strike", strength: 100 }] });

/** "me" moves first and can hit "foe". Either may have no class. */
const fight = (myClass: string | undefined, foeClass: string | undefined, mySkill = STRIKE_100) =>
  start(
    creature("me", "left", [mySkill], { speed: 21 }, myClass === undefined ? {} : { classId: myClass }),
    creature("foe", "right", [STRIKE_100], { speed: 20, health: 100000 }, foeClass === undefined ? {} : { classId: foeClass }),
  );
/** The damage of one real hit by "me" on "foe", played through the battle rules. */
const hitFor = (battle: Battle, withRules: BattleRules = rules, skillId = STRIKE_100.id) =>
  eventsOf(play(battle, skillId, "foe", withRules).events, "damage")[0].amount;
/** The share the adjustment gives by itself for a hit by "me" on "foe". */
const shareFor = (
  myClass: string | undefined,
  foeClass: string | undefined,
  settings: ClassCircleSettings = STARTING_CLASS_CIRCLE_SETTINGS,
) => {
  const battle = fight(myClass, foeClass);
  const hit: HitToAdjust = { attacker: of(battle, "me"), target: of(battle, "foe"), battle, skillId: STRIKE_100.id };
  return classCircleAdjustment(settings)(hit);
};
const empowered = (battle: Battle) =>
  applyEffect(battle, "me", { kind: "empower", size: 20, turns: 3, byId: "me", skillId: null }, rules).battle;

describe("the starting class circle", () => {
  test("is Jason's circle and numbers", () => {
    expect(CIRCLE).toEqual(["thalune", "emberoth", "briaroth", "gravorn", "zephyrn", "noctharn"]);
    expect(STARTING_CLASS_CIRCLE_SETTINGS.strongClassAdds).toBe(0.15);
    expect(STARTING_CLASS_CIRCLE_SETTINGS.weakClassLoses).toBe(0.13);
    expect(() => checkClassCircleSettings(STARTING_CLASS_CIRCLE_SETTINGS)).not.toThrow();
  });

  test("has six strong-against pairs, and the last class is strong against the first", () => {
    expect(PAIRS).toEqual([
      ["thalune", "emberoth"],
      ["emberoth", "briaroth"],
      ["briaroth", "gravorn"],
      ["gravorn", "zephyrn"],
      ["zephyrn", "noctharn"],
      ["noctharn", "thalune"],
    ]);
  });
});

describe("a strong class against a weak class", () => {
  test.each(PAIRS)("%s deals 15% more to %s, and takes 13% less back", (strong, weak) => {
    // The adjustment by itself.
    expect(shareFor(strong, weak)).toBe(0.15);
    expect(shareFor(weak, strong)).toBe(-0.13);
    expect(classMatchUp(strong, weak)).toBe("strong");
    expect(classMatchUp(weak, strong)).toBe("weak");
    // A real hit, played with the starting rules: 100 becomes 115 one way and 87 the other.
    expect(hitFor(fight(strong, weak))).toBe(115);
    expect(hitFor(fight(weak, strong))).toBe(87);
  });

  test("the starting rules, which every fight uses, have it switched on", () => {
    // The battle rules have no wild or PvP mode: both kinds of fight start from these rules.
    expect(STARTING_BATTLE_RULES.damageAdjustments).toHaveLength(EFFECT_DAMAGE_ADJUSTMENTS.length + 2);
    const steady = { ...STARTING_BATTLE_RULES, settings: { ...STARTING_BATTLE_RULES.settings, damageSpread: 0 } };
    expect(hitFor(fight("thalune", "emberoth"), steady)).toBe(115);
    // Without the adjustment, the same hit is unchanged.
    expect(hitFor(fight("thalune", "emberoth"), { ...rules, damageAdjustments: [] })).toBe(100);
  });
});

describe("no advantage", () => {
  test("two classes that are not next to each other in the circle", () => {
    const apart = CIRCLE.flatMap((a, placeA) =>
      CIRCLE.filter((_, placeB) => {
        const steps = (placeB - placeA + CIRCLE.length) % CIRCLE.length;
        return steps !== 0 && steps !== 1 && steps !== CIRCLE.length - 1;
      }).map((b) => [a, b] as const),
    );
    expect(apart).toHaveLength(18);
    for (const [a, b] of apart) {
      expect(shareFor(a, b)).toBe(0);
      expect(classMatchUp(a, b)).toBe("even");
    }
    expect(hitFor(fight("thalune", "briaroth"))).toBe(100);
    expect(hitFor(fight("thalune", "gravorn"))).toBe(100);
    expect(hitFor(fight("thalune", "zephyrn"))).toBe(100);
  });

  test("a class against itself", () => {
    for (const classId of CIRCLE) expect(shareFor(classId, classId)).toBe(0);
    expect(hitFor(fight("emberoth", "emberoth"))).toBe(100);
  });

  test("a Wanderyn that attacks is never strong or weak", () => {
    expect(WANDERYN_CLASS_ID).toBe("wanderyn");
    for (const classId of CIRCLE) {
      expect(shareFor(WANDERYN_CLASS_ID, classId)).toBe(0);
      expect(hitFor(fight(WANDERYN_CLASS_ID, classId))).toBe(100);
    }
  });

  test("a Wanderyn that is hit is never strong or weak", () => {
    for (const classId of CIRCLE) {
      expect(shareFor(classId, WANDERYN_CLASS_ID)).toBe(0);
      expect(hitFor(fight(classId, WANDERYN_CLASS_ID))).toBe(100);
    }
    expect(shareFor(WANDERYN_CLASS_ID, WANDERYN_CLASS_ID)).toBe(0);
  });

  test("a creature with no class", () => {
    for (const classId of CIRCLE) {
      expect(shareFor(undefined, classId)).toBe(0);
      expect(shareFor(classId, undefined)).toBe(0);
    }
    expect(shareFor(undefined, undefined)).toBe(0);
    expect(hitFor(fight(undefined, "emberoth"))).toBe(100);
    expect(hitFor(fight("thalune", undefined))).toBe(100);
  });

  test("a class that is not in the circle", () => {
    expect(shareFor("placeholder-red", "thalune")).toBe(0);
    expect(shareFor("thalune", "placeholder-red")).toBe(0);
    // Class ids are lower case. Anything else is a class the circle does not know.
    expect(shareFor("Thalune", "emberoth")).toBe(0);
    expect(hitFor(fight("placeholder-red", "thalune"))).toBe(100);
  });
});

describe("the class of the skill makes no difference", () => {
  const skillOf = (classId: string) => ({ ...STRIKE_100, id: `test-${classId}-strike`, classId });

  test("a creature using a skill from another class still attacks as its own class", () => {
    const emberothSkill = skillOf("emberoth");
    // A Thalune with an Emberoth skill is still strong against an Emberoth.
    expect(hitFor(fight("thalune", "emberoth", emberothSkill), rules, emberothSkill.id)).toBe(115);
    // It gains nothing against a Briaroth, which an Emberoth would beat.
    expect(hitFor(fight("thalune", "briaroth", emberothSkill), rules, emberothSkill.id)).toBe(100);
    // It loses nothing against a Thalune, which beats an Emberoth.
    expect(hitFor(fight("thalune", "thalune", emberothSkill), rules, emberothSkill.id)).toBe(100);
    // And it is still weak against a Noctharn.
    expect(hitFor(fight("thalune", "noctharn", emberothSkill), rules, emberothSkill.id)).toBe(87);
  });

  test("every skill class gives the same hit", () => {
    for (const skillClass of [...CIRCLE, WANDERYN_CLASS_ID]) {
      const skill = skillOf(skillClass);
      expect(hitFor(fight("gravorn", "zephyrn", skill), rules, skill.id)).toBe(115);
      expect(hitFor(fight("zephyrn", "gravorn", skill), rules, skill.id)).toBe(87);
      expect(hitFor(fight(undefined, "zephyrn", skill), rules, skill.id)).toBe(100);
    }
  });
});

describe("with Empower on the same hit", () => {
  const multiply = rulesWith({ combineAdjustments: "multiply" });

  test("under the starting setting the shares are added", () => {
    expect(rules.settings.combineAdjustments).toBe("add");
    // 15% and 20% make 35% more: 100 becomes 135.
    expect(hitFor(empowered(fight("thalune", "emberoth")))).toBe(135);
    // 13% less and 20% more make 7% more: 100 becomes 107.
    expect(hitFor(empowered(fight("emberoth", "thalune")))).toBe(107);
  });

  test("under the other setting each is applied on top of the last", () => {
    // 100 x 1.15 x 1.2 = 138.
    expect(hitFor(empowered(fight("thalune", "emberoth")), multiply)).toBe(138);
    // 100 x 0.87 x 1.2 = 104.4, rounded to 104.
    expect(hitFor(empowered(fight("emberoth", "thalune")), multiply)).toBe(104);
  });
});

describe("the circle and both numbers are settings", () => {
  const rulesFor = (settings: ClassCircleSettings): BattleRules => ({
    ...rules,
    damageAdjustments: [classCircleAdjustment(settings)],
  });

  test("changing the two numbers changes the damage", () => {
    const bigger = { ...STARTING_CLASS_CIRCLE_SETTINGS, strongClassAdds: 0.5, weakClassLoses: 0.25 };
    expect(shareFor("thalune", "emberoth", bigger)).toBe(0.5);
    expect(shareFor("emberoth", "thalune", bigger)).toBe(-0.25);
    expect(hitFor(fight("thalune", "emberoth"), rulesFor(bigger))).toBe(150);
    expect(hitFor(fight("emberoth", "thalune"), rulesFor(bigger))).toBe(75);
  });

  test("each number can be changed on its own, down to nothing", () => {
    const oneWay = { ...STARTING_CLASS_CIRCLE_SETTINGS, weakClassLoses: 0 };
    expect(hitFor(fight("thalune", "emberoth"), rulesFor(oneWay))).toBe(115);
    expect(hitFor(fight("emberoth", "thalune"), rulesFor(oneWay))).toBe(100);
  });

  test("changing the order of the circle changes who beats whom", () => {
    const turnedRound = { ...STARTING_CLASS_CIRCLE_SETTINGS, circle: [...CIRCLE].reverse() };
    expect(hitFor(fight("thalune", "emberoth"), rulesFor(turnedRound))).toBe(87);
    expect(hitFor(fight("emberoth", "thalune"), rulesFor(turnedRound))).toBe(115);
    expect(classMatchUp("thalune", "emberoth", turnedRound)).toBe("weak");
  });

  test("a circle can have other classes in it", () => {
    const three = { circle: ["red", "blue", "green"], strongClassAdds: 0.1, weakClassLoses: 0.1 };
    expect(hitFor(fight("red", "blue"), rulesFor(three))).toBe(110);
    expect(hitFor(fight("green", "red"), rulesFor(three))).toBe(110);
    expect(hitFor(fight("red", "green"), rulesFor(three))).toBe(90);
    expect(hitFor(fight("thalune", "emberoth"), rulesFor(three))).toBe(100);
  });

  test("a changed setting does not reach an adjustment that is already made", () => {
    const circle = [...CIRCLE];
    const adjustment = classCircleAdjustment({ ...STARTING_CLASS_CIRCLE_SETTINGS, circle });
    circle.reverse();
    const battle = fight("thalune", "emberoth");
    expect(adjustment({ attacker: of(battle, "me"), target: of(battle, "foe"), battle, skillId: STRIKE_100.id })).toBe(0.15);
  });
});

describe("a circle that makes no sense is refused", () => {
  const broken = (change: Partial<ClassCircleSettings>) => ({ ...STARTING_CLASS_CIRCLE_SETTINGS, ...change });
  const refused = (change: Partial<ClassCircleSettings>, message: string) => {
    expect(() => checkClassCircleSettings(broken(change))).toThrow(message);
    expect(() => classCircleAdjustment(broken(change))).toThrow(message);
    expect(() => classMatchUp("thalune", "emberoth", broken(change))).toThrow(message);
  };

  test("the same class twice", () => {
    refused({ circle: ["thalune", "emberoth", "briaroth", "thalune"] }, "thalune is in the class circle twice");
  });

  test("fewer than three classes", () => {
    refused({ circle: [] }, "at least 3 classes");
    refused({ circle: ["thalune"] }, "at least 3 classes");
    refused({ circle: ["thalune", "emberoth"] }, "at least 3 classes");
  });

  test("a class with no id", () => {
    refused({ circle: ["thalune", "", "briaroth"] }, "needs an id");
  });

  test("a Wanderyn in the circle", () => {
    refused({ circle: [...CIRCLE, WANDERYN_CLASS_ID] }, "A Wanderyn is never strong or weak");
  });

  test("a share below zero, above one, or not a number", () => {
    for (const share of [-0.01, 1.01, Number.NaN, Number.POSITIVE_INFINITY]) {
      refused({ strongClassAdds: share }, "The share a strong class adds must be from 0 to 1");
      refused({ weakClassLoses: share }, "The share a weak class loses must be from 0 to 1");
    }
  });

  test("shares at the edges are allowed", () => {
    expect(() => checkClassCircleSettings(broken({ strongClassAdds: 0, weakClassLoses: 0 }))).not.toThrow();
    expect(() => checkClassCircleSettings(broken({ strongClassAdds: 1, weakClassLoses: 1 }))).not.toThrow();
  });
});
