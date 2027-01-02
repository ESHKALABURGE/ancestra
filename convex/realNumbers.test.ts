/// <reference types="vite/client" />
import { expect, test } from "vitest";
import { BODY_PARTS, type Creature, type SkillEffect } from "../packages/contracts/src/index.ts";
import { applyEffect, startBattle, STARTING_BATTLE_RULES } from "../packages/game-rules/src/battle/battle.ts";
import { rulesForWildFight } from "../packages/game-rules/src/battle/region-modifier.ts";
import { STARTING_DISCOVERY_SETTINGS, whatIsKnown } from "../packages/game-rules/src/discovery/discovery.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { api } from "./_generated/api";
import { asBattleCreature, movesOf, type BattleSide } from "./battles";
import { numbersIn, shownSkillCard, skillCards, type ShownSkillCard } from "./discovery";
import { asDraftCreature } from "./draft";
import { NO_LINKS } from "./pictures";
import { emptyGame, newPlayerWithNothing } from "./test.setup";
import { classList, skillById } from "./theWorld";

// The numbers on a card are what the creature really does. The real classes are used here, because the made-up ones give
// no bonus. How the numbers are worked out has its own tests (packages/game-rules/src/battle/real-numbers.test.ts).
const strengths = (effects: readonly SkillEffect[] = []) => effects.map((effect) => ("strength" in effect ? effect.strength : null));

/** Five parts of one class. The tail is a skill that hits and burns, for a class that has one. */
function pure(classId: string): Creature["genes"] {
  const { skills } = classList().find(({ id }) => id === classId)!;
  const tail = skills.find(({ part, effects }) => part === "tail" && effects[0].effect === "strike" && effects[1]?.effect === "damageOverTime");
  return Object.fromEntries(
    BODY_PARTS.map((part) => [part, { skillId: ((part === "tail" && tail) || skills.find((skill) => skill.part === part)!).id, ex: false, exPoints: 0 }]),
  ) as Creature["genes"];
}
const FIRE = pure("emberoth");
const HIT_AND_BURN = skillById().get(FIRE.tail.skillId)!;
const [hit, burn] = strengths(HIT_AND_BURN.effects) as number[];
/** An Emberoth starts at 105 Attack, and four parts add 30%. */
const FIRE_ATTACK = 136.5;
const own = [hit, burn].map((strength) => Math.round((strength * FIRE_ATTACK) / 100));

test("a creature's cards in the collection have its own numbers, with the skill's own beside them and one reason", async () => {
  const t = emptyGame();
  const tala = await newPlayerWithNothing(t, "tala");
  const give = async (genes: Creature["genes"]) =>
    t.run(async (ctx) => {
      const [player] = await ctx.db.query("players").collect();
      await ctx.db.insert("creatures", { ownerId: player._id, genes, origin: "starter", parentIds: [], breedCount: 0, createdAt: 1 });
    });
  await give(FIRE);
  const [fire] = (await tala.query(api.creatures.list, {}))!;
  const { skill } = fire.parts[3];
  expect(strengths(skill!.effects)).toEqual(own);
  expect(strengths(skill!.basicEffects)).toEqual([hit, burn]);
  if (!fire.readable) throw new Error("It can be read.");
  expect(fire.ownNumbers!.attackBonus).toBe(30);
  const { from, to } = fire.ownNumbers!.example!;
  expect(to).toBe(Math.round((from * FIRE_ATTACK) / 100));

  // A class whose bonus is something else: nothing is said about Attack parts, but its softer hits are still explained.
  await give(pure("gravorn"));
  const stone = (await tala.query(api.creatures.list, {}))!.find((one) => one.readable && one.classId === "gravorn")!;
  if (!stone.readable) throw new Error("It can be read.");
  expect(stone.ownNumbers!.attackBonus).toBe(0);
  expect(stone.ownNumbers!.example!.to).toBeLessThan(stone.ownNumbers!.example!.from);
});

test("the draft shows the same numbers", () => {
  const known = whatIsKnown([], [], STARTING_DISCOVERY_SETTINGS);
  const { parts } = asDraftCreature({ _id: "one", genes: FIRE } as never, { known, own: true });
  const tail = parts[3];
  expect("skill" in tail && strengths(tail.skill?.effects)).toEqual(own);
});

const known = whatIsKnown([], [], STARTING_DISCOVERY_SETTINGS);
const CHEER = [...skillById().values()].find(({ effects, target }) => target !== "oneEnemy" && effects.some((effect) => effect.effect === "empowerExpose" && effect.kind === "empower"))!;
/** The same genes with the skill that makes a creature stronger on its own part. */
const cheering = { ...FIRE, [CHEER.part]: { skillId: CHEER.id, ex: false, exPoints: 0 } } as Creature["genes"];
const battleOf = () => startBattle([asBattleCreature("mine", "player", cheering), asBattleCreature("wild-1", "wild", cheering)], STARTING_BATTLE_RULES, seededRandom(1));
const empowered = (id: string) => applyEffect(battleOf(), id, { kind: "empower", size: 20, turns: 2, byId: id, skillId: CHEER.id }, STARTING_BATTLE_RULES).battle;
const cardOn = (battle: ReturnType<typeof battleOf>, id: string, side: BattleSide, rules = STARTING_BATTLE_RULES) =>
  skillCards(known, battle.fighters.find((one) => one.id === id)!, side === "player", undefined, numbersIn(battle, rules, known, "player"));

test("in a fight a card has the creature's own numbers, and says nothing about them while nothing changes them", () => {
  const tail = cardOn(battleOf(), "mine", "player")[3] as ShownSkillCard;
  const { stats } = asBattleCreature("mine", "player", cheering);
  expect(strengths(tail.effects)).toEqual([hit, burn].map((strength) => Math.round((strength * stats.attack) / 100)));
  expect(tail).not.toHaveProperty("changed");
  // Apart from the numbers it is the card of the skill.
  expect({ ...tail, effects: [] }).toEqual({ ...shownSkillCard(HIT_AND_BURN, false), effects: [] });
});

test("while Empower is on it, the card says what is normal and why it is not, with the skill's name, on the move as well", () => {
  const battle = { ...empowered("mine"), actorId: "mine" };
  const normal = (cardOn(battleOf(), "mine", "player")[3] as ShownSkillCard).effects;
  const tail = cardOn(battle, "mine", "player")[3] as ShownSkillCard;
  expect(tail.changed).toEqual({ normal, causes: [{ kind: "empower", percent: 20, skill: CHEER.name }] });
  expect((strengths(tail.effects)[0] ?? 0) > (strengths(normal)[0] ?? 0)).toBe(true);
  const moves = movesOf(battle, STARTING_BATTLE_RULES, battle.fighters[0], NO_LINKS, numbersIn(battle, STARTING_BATTLE_RULES, known, "player"));
  expect(moves.at(-1)).toMatchObject({ skillId: "plain-attack", cost: 0, changed: { causes: [{ kind: "empower", percent: 20 }] } });
});

test("a move says what of it would do nothing right now, and says nothing about it while all of it works", () => {
  const moveOf = (battle: ReturnType<typeof battleOf>) =>
    movesOf({ ...battle, actorId: "mine" }, STARTING_BATTLE_RULES, { ...battle.fighters[0], mana: 10 }, NO_LINKS, numbersIn(battle, STARTING_BATTLE_RULES, known, "player")).find(({ skillId }) => skillId === HIT_AND_BURN.id)!;
  const full = (battle: ReturnType<typeof battleOf>) => ({ ...battle, fighters: battle.fighters.map((one) => ({ ...one, mana: 10 })) });
  expect(moveOf(full(battleOf()))).not.toHaveProperty("wasted");
  const burning = applyEffect(full(battleOf()), "wild-1", { kind: "burn", size: 999, turns: 2, byId: "mine", skillId: null }, STARTING_BATTLE_RULES).battle;
  expect(moveOf(burning).wasted).toMatchObject([{ aimedAt: "wild-1", whole: false, effects: [{ onId: "wild-1", reason: "strongerAlreadyThere" }] }]);
});

test("a region that makes the class weaker is a cause too", () => {
  const rules = rulesForWildFight(STARTING_BATTLE_RULES, { classId: "emberoth", damagePercent: -10 });
  const tail = cardOn(battleOf(), "mine", "player", rules)[3] as ShownSkillCard;
  expect(tail.changed?.causes).toEqual([{ kind: "region", percent: -10 }]);
});

test("a skill the viewer has not discovered is never named as a cause, and its card stays a ?", () => {
  const numbers = numbersIn(empowered("wild-1"), STARTING_BATTLE_RULES, known, "player");
  expect(numbers("wild-1", HIT_AND_BURN.id).changed?.causes).toEqual([{ kind: "empower", percent: 20 }]);
  const cards = cardOn(empowered("wild-1"), "wild-1", "wild");
  expect(cards.every((card) => card.hidden)).toBe(true);
  expect(JSON.stringify(cards)).not.toMatch(/strength|changed/);
});
