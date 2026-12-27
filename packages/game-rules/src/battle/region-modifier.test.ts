import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { regionSchema } from "../../../contracts/src/index.ts";
import { seededRandom } from "../random";
import { applyEffect, playMove, startBattle, turnQueue, type BattleRules, type HitToAdjust } from "./battle";
import {
  isRegionModifierAdjustment,
  regionModifierAdjustment,
  regionModifierProblems,
  rulesForPvpFight,
  rulesForWildFight,
  WANDERYN_CLASS_ID,
  type RegionModifier,
} from "./region-modifier";
import { creature, eventsOf, of, rules, rulesWith, testSkill } from "./test-kit";

// Every creature, skill, class and stat here is a placeholder, and so is every modifier amount.
// The real class and amount come from a region file. Section numbers are docs/design/battle.md.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy
const FLURRY = "placeholder-red-arms-4"; // Flurry, 3 hits of 18, one enemy
const STRIKE_40 = testSkill("test-strike-40", { target: "oneEnemy", effects: [{ effect: "strike", strength: 40 }] });
const RED = "placeholder-red";
const BLUE = "placeholder-blue";

const stronger: RegionModifier = { classId: RED, damagePercent: 10 };
const weaker: RegionModifier = { classId: RED, damagePercent: -10 };

/** The player's creature and a wild one, each of the given class, or of no class when it is left out. */
function pair(mineClass?: string, wildClass?: string, luck = 0) {
  const classOf = (classId?: string) => (classId === undefined ? {} : { classId });
  return [
    creature("mine", "player", [STRIKE, FLURRY, STRIKE_40], { speed: 21, health: 100000, luck }, classOf(mineClass)),
    creature("wild", "wild", [STRIKE, FLURRY, STRIKE_40], { speed: 20, health: 100000, luck }, classOf(wildClass)),
  ];
}

/**
 * A fight under the given rules. The player's creature hits the wild one, then the wild one hits
 * back, with the same skill. Returns the damage of each hit.
 */
function hits(withRules: BattleRules, mineClass?: string, wildClass?: string, skillId = STRIKE) {
  const battle = startBattle(pair(mineClass, wildClass), withRules, seededRandom(1));
  const first = playMove(battle, { skillId, targetId: "wild" }, withRules, seededRandom(1));
  const second = playMove(first.battle, { skillId, targetId: "mine" }, withRules, seededRandom(1));
  return {
    mine: eventsOf(first.events, "damage").map((hit) => hit.amount),
    wild: eventsOf(second.events, "damage").map((hit) => hit.amount),
  };
}

/** One hit as an adjustment sees it: the creature of one class hitting a creature of another. */
function hitBy(attackerClass?: string, targetClass?: string, attackerId: "mine" | "wild" = "mine"): HitToAdjust {
  const battle =
    attackerId === "mine"
      ? startBattle(pair(attackerClass, targetClass), rules, seededRandom(1))
      : startBattle(pair(targetClass, attackerClass), rules, seededRandom(1));
  const targetId = attackerId === "mine" ? "wild" : "mine";
  return { attacker: of(battle, attackerId), target: of(battle, targetId), battle, skillId: STRIKE };
}

describe("the adjustment by itself", () => {
  test("a creature of the named class deals more damage, by the region's amount (6.2)", () => {
    expect(regionModifierAdjustment(stronger)!(hitBy(RED, BLUE))).toBeCloseTo(0.1);
    expect(regionModifierAdjustment({ classId: RED, damagePercent: 25 })!(hitBy(RED, BLUE))).toBeCloseTo(0.25);
  });

  test("a negative amount makes the class deal less damage (6.1: stronger or weaker)", () => {
    expect(regionModifierAdjustment(weaker)!(hitBy(RED, BLUE))).toBeCloseTo(-0.1);
  });

  test("it is the same for the player's creature and a wild one (6.1)", () => {
    const adjustment = regionModifierAdjustment(stronger)!;
    expect(adjustment(hitBy(RED, BLUE, "mine"))).toBe(adjustment(hitBy(RED, BLUE, "wild")));
    expect(adjustment(hitBy(RED, RED, "mine"))).toBe(adjustment(hitBy(RED, RED, "wild")));
  });

  test("a creature of another class, a Wanderyn and a creature with no class are unchanged", () => {
    for (const modifier of [stronger, weaker]) {
      const adjustment = regionModifierAdjustment(modifier)!;
      expect(adjustment(hitBy(BLUE, RED))).toBe(0);
      expect(adjustment(hitBy(WANDERYN_CLASS_ID, RED))).toBe(0);
      expect(adjustment(hitBy(undefined, RED))).toBe(0);
    }
  });

  test("it changes damage dealt only: a creature of the named class takes the same damage as anyone (6.2)", () => {
    expect(regionModifierAdjustment(stronger)!(hitBy(BLUE, RED))).toBe(0);
    expect(regionModifierAdjustment(weaker)!(hitBy(BLUE, RED))).toBe(0);
  });

  test("a region with no modifier gives no adjustment", () => {
    expect(regionModifierAdjustment(undefined)).toBeNull();
  });

  test("changing the region's data afterwards does not change a fight that has started", () => {
    const modifier = { classId: RED, damagePercent: 10 };
    const adjustment = regionModifierAdjustment(modifier)!;
    modifier.classId = BLUE;
    modifier.damagePercent = 90;
    expect(adjustment(hitBy(RED, BLUE))).toBeCloseTo(0.1);
    expect(adjustment(hitBy(BLUE, RED))).toBe(0);
  });
});

describe("a fight in a region with a modifier", () => {
  test("the modifier is added after the adjustments the rules already have", () => {
    const withIt = rulesForWildFight(rules, stronger);
    expect(withIt.damageAdjustments).toHaveLength(rules.damageAdjustments.length + 1);
    expect(withIt.damageAdjustments.slice(0, -1)).toEqual(rules.damageAdjustments);
    expect(isRegionModifierAdjustment(withIt.damageAdjustments.at(-1)!)).toBe(true);
    expect(rules.damageAdjustments.some(isRegionModifierAdjustment)).toBe(false);
  });

  test("every creature of the named class hits harder, the player's own included (6.1)", () => {
    // Strike 30 with 10% more is 33, for both sides.
    expect(hits(rulesForWildFight(rules, stronger), RED, RED)).toEqual({ mine: [33], wild: [33] });
  });

  test("a negative modifier makes both hit less hard", () => {
    // Strike 30 with 10% less is 27, for both sides.
    expect(hits(rulesForWildFight(rules, weaker), RED, RED)).toEqual({ mine: [27], wild: [27] });
  });

  test("only the creature of the named class changes, whichever side it is on", () => {
    expect(hits(rulesForWildFight(rules, stronger), RED, BLUE)).toEqual({ mine: [33], wild: [30] });
    expect(hits(rulesForWildFight(rules, stronger), BLUE, RED)).toEqual({ mine: [30], wild: [33] });
    expect(hits(rulesForWildFight(rules, weaker), RED, BLUE)).toEqual({ mine: [27], wild: [30] });
    expect(hits(rulesForWildFight(rules, weaker), BLUE, RED)).toEqual({ mine: [30], wild: [27] });
  });

  test("a creature of another class, a Wanderyn and a creature with no class are unchanged", () => {
    for (const modifier of [stronger, weaker]) {
      const withIt = rulesForWildFight(rules, modifier);
      expect(hits(withIt, BLUE, BLUE)).toEqual({ mine: [30], wild: [30] });
      expect(hits(withIt, WANDERYN_CLASS_ID, WANDERYN_CLASS_ID)).toEqual({ mine: [30], wild: [30] });
      expect(hits(withIt, undefined, undefined)).toEqual({ mine: [30], wild: [30] });
    }
  });

  test("every hit of a skill is changed", () => {
    // Three hits of 18, each with 10% more: 19.8, rounded to 20.
    expect(hits(rulesForWildFight(rules, stronger), RED, BLUE, FLURRY)).toEqual({ mine: [20, 20, 20], wild: [18, 18, 18] });
  });

  test("it never changes a stat, so Speed and turn order are the same everywhere (6.2)", () => {
    const withIt = rulesForWildFight(rules, stronger);
    expect(withIt.turnOrder).toBe(rules.turnOrder);
    expect(withIt.damage).toBe(rules.damage);
    expect(withIt.settings).toBe(rules.settings);
    const plain = startBattle(pair(RED, RED), rules, seededRandom(1));
    const inRegion = startBattle(pair(RED, RED), withIt, seededRandom(1));
    expect(inRegion).toEqual(plain);
    expect(turnQueue(inRegion, withIt, 12)).toEqual(turnQueue(plain, rules, 12));
  });
});

describe("a boost to wild creatures alone is impossible (6.3)", () => {
  test("the rules for a fight are made from the rules and the modifier, and nothing names a side", () => {
    expect(rulesForWildFight).toHaveLength(2);
    expect(regionModifierAdjustment).toHaveLength(1);
  });

  test("a modifier that tries to name a side still changes both sides", () => {
    const wildOnly = { classId: RED, damagePercent: 10, side: "wild" } as RegionModifier;
    expect(hits(rulesForWildFight(rules, wildOnly), RED, RED)).toEqual({ mine: [33], wild: [33] });
  });

  test("when the wild creature gets it, the player's creature of that class gets exactly the same", () => {
    for (const damagePercent of [10, 35, -10, -60]) {
      const { mine, wild } = hits(rulesForWildFight(rules, { classId: RED, damagePercent }), RED, RED);
      expect(wild).not.toEqual([30]);
      expect(mine).toEqual(wild);
    }
  });
});

describe("a fight with no modifier", () => {
  test("the same rules come back, and nothing changes", () => {
    expect(rulesForWildFight(rules, undefined)).toBe(rules);
    expect(hits(rulesForWildFight(rules, undefined), RED, RED)).toEqual({ mine: [30], wild: [30] });
  });
});

describe("PvP never has a modifier (6.1)", () => {
  test("the rules for a PvP fight are the rules it was given", () => {
    expect(rulesForPvpFight(rules)).toBe(rules);
    expect(hits(rulesForPvpFight(rules), RED, RED)).toEqual({ mine: [30], wild: [30] });
  });

  test("it takes no region, and one that is passed in anyway is ignored", () => {
    expect(rulesForPvpFight).toHaveLength(1);
    // @ts-expect-error A PvP fight cannot be given a modifier: the function has no place for one.
    const forced = rulesForPvpFight(rules, stronger);
    expect(forced).toBe(rules);
    expect(hits(forced, RED, RED)).toEqual({ mine: [30], wild: [30] });
  });

  test("rules that were built for a region lose that region's modifier", () => {
    for (const modifier of [stronger, weaker]) {
      const inRegion = rulesForWildFight(rules, modifier);
      const pvp = rulesForPvpFight(inRegion);
      expect(pvp.damageAdjustments).toEqual(rules.damageAdjustments);
      expect(hits(pvp, RED, RED)).toEqual({ mine: [30], wild: [30] });
      // The region's own rules are left as they were.
      expect(inRegion.damageAdjustments.some(isRegionModifierAdjustment)).toBe(true);
    }
  });
});

describe("with another adjustment on the same hit", () => {
  /** The player's creature, empowered by 20 percent, uses Strike 40 on the wild one. */
  function empoweredStrike(withRules: BattleRules, luck = 0) {
    const battle = startBattle(pair(RED, BLUE, luck), withRules, seededRandom(1));
    const empowered = applyEffect(battle, "mine", { kind: "empower", size: 20, turns: 3, byId: "mine", skillId: null }, withRules);
    const result = playMove(empowered.battle, { skillId: "test-strike-40", targetId: "wild" }, withRules, seededRandom(1));
    return eventsOf(result.events, "damage")[0];
  }

  test("they are added together, as the starting setting says", () => {
    expect(rules.settings.combineAdjustments).toBe("add");
    // Strike 40 with +20% and +10%: 40 x 1.3 = 52.
    expect(empoweredStrike(rulesForWildFight(rules, stronger)).amount).toBe(52);
    // Strike 40 with +20% and -10%: 40 x 1.1 = 44.
    expect(empoweredStrike(rulesForWildFight(rules, weaker)).amount).toBe(44);
  });

  test("when the setting says one on top of the other, the modifier follows it", () => {
    const onTop = rulesWith({ combineAdjustments: "multiply" });
    // 40 x 1.2 x 1.1 = 52.8, and 40 x 1.2 x 0.9 = 43.2.
    expect(empoweredStrike(rulesForWildFight(onTop, stronger)).amount).toBe(53);
    expect(empoweredStrike(rulesForWildFight(onTop, weaker)).amount).toBe(43);
  });

  test("a lucky hit is still applied after it", () => {
    // 40 x 1.3 x 1.5 = 78.
    expect(empoweredStrike(rulesForWildFight(rules, stronger), 1)).toMatchObject({ amount: 78, lucky: true });
  });
});

describe("a modifier that makes no sense is refused", () => {
  const nonsense: [string, unknown, string][] = [
    ["an empty class id", { classId: "", damagePercent: 10 }, "names no class"],
    ["a class id of spaces", { classId: "  ", damagePercent: 10 }, "names no class"],
    ["a missing class id", { damagePercent: 10 }, "names no class"],
    ["the Wanderyn as its class", { classId: WANDERYN_CLASS_ID, damagePercent: 10 }, "Wanderyn"],
    ["an amount that is not a number", { classId: RED, damagePercent: Number.NaN }, "not a number"],
    ["an amount with no end", { classId: RED, damagePercent: Number.POSITIVE_INFINITY }, "not a number"],
    ["an amount written as text", { classId: RED, damagePercent: "10" }, "not a number"],
    ["a missing amount", { classId: RED }, "not a number"],
    ["an amount of 0", { classId: RED, damagePercent: 0 }, "changes nothing"],
  ];

  test.each(nonsense)("%s", (_name, modifier, problem) => {
    const bad = modifier as RegionModifier;
    expect(regionModifierProblems(bad)).toHaveLength(1);
    expect(regionModifierProblems(bad)[0]).toContain(problem);
    expect(() => regionModifierAdjustment(bad)).toThrow("makes no sense");
    expect(() => rulesForWildFight(rules, bad)).toThrow(problem);
  });

  test("everything wrong with it is listed", () => {
    expect(regionModifierProblems({ classId: "", damagePercent: 0 })).toHaveLength(2);
  });

  test("a good modifier, and a region with none, have no problems", () => {
    expect(regionModifierProblems(stronger)).toEqual([]);
    expect(regionModifierProblems(weaker)).toEqual([]);
    expect(regionModifierProblems(undefined)).toEqual([]);
  });

  test("section 6 sets no largest or smallest amount, so none is enforced", () => {
    expect(regionModifierProblems({ classId: RED, damagePercent: 400 })).toEqual([]);
    expect(regionModifierProblems({ classId: RED, damagePercent: -400 })).toEqual([]);
    expect(regionModifierProblems({ classId: RED, damagePercent: 0.5 })).toEqual([]);
  });

  test("a fight cannot carry two region modifiers: a region has one (6.1)", () => {
    const inRegion = rulesForWildFight(rules, stronger);
    expect(() => rulesForWildFight(inRegion, weaker)).toThrow("already carry a region modifier");
    expect(() => rulesForWildFight(inRegion, undefined)).toThrow("already carry a region modifier");
  });
});

describe("the real region files", () => {
  const regions = readdirSync("content/regions")
    .filter((name) => name.endsWith(".json"))
    .map((name) => regionSchema.parse(JSON.parse(readFileSync(`content/regions/${name}`, "utf8"))));

  test("every region's modifier passes the checker, and a fight can start there", () => {
    expect(regions.length).toBeGreaterThan(0);
    for (const region of regions) {
      expect([region.id, regionModifierProblems(region.modifier)]).toEqual([region.id, []]);
      const fightRules = rulesForWildFight(rules, region.modifier);
      expect(fightRules.damageAdjustments.some(isRegionModifierAdjustment)).toBe(region.modifier !== undefined);
    }
  });

  test("the starting region has none (6.2)", () => {
    const startingRegion = regions.find((region) => region.id === "region-1")!;
    expect(startingRegion.modifier).toBeUndefined();
    expect(rulesForWildFight(rules, startingRegion.modifier)).toBe(rules);
  });
});
