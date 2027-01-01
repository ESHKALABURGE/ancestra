// PLACEHOLDER CONTENT. NOT REAL GAME CONTENT.
//
// One made-up boss group built from the placeholder classes: the plain stand-in boss that boss fights are
// built and tested with, so nobody meets the real one early (docs/design/battle.md section 3.5, card #115).
// Nothing here was designed: the creatures, the styles and every number are invented, and none of it says
// anything about the real boss, which is written once, sealed, and read by nobody.
//
// Nothing a player sees may ever use this file.
import { BODY_PARTS, type Creature, type CreatureSkill } from "../../../contracts/src/index.ts";
import { STARTING_BATTLE_SETTINGS } from "../battle/settings.ts";
import type { BossEncounter } from "../encounter/boss-encounter";

type Genes = Creature["genes"];

/** Four genes: skill number 1 of one placeholder class on every part, with the changes given. */
function placeholderGenes(colour: "red" | "blue" | "green", change: Partial<Record<keyof Genes, string>> = {}): Genes {
  return Object.fromEntries(
    BODY_PARTS.map((part) => [part, { skillId: change[part] ?? `placeholder-${colour}-${part}-1`, ex: false, exPoints: 0 }]),
  ) as Genes;
}

/** The mana a creature gains each turn, so the boss can use its own skill on every one of them. */
const EVERY_TURN = STARTING_BATTLE_SETTINGS.mana.eachTurn;

/**
 * The one skill only the placeholder boss carries. No placeholder class has it, so no creature a player could
 * own can either. It is a plain attack on every enemy, built from the menu of skill effects like any skill.
 */
export const PLACEHOLDER_BOSS_SKILL: CreatureSkill = {
  id: "placeholder-boss-arms-1",
  name: "Placeholder Boss Arms 1",
  classId: "placeholder-red",
  part: "arms",
  tier: 3,
  rare: true,
  cost: EVERY_TURN,
  target: "allEnemies",
  effects: [{ effect: "sweep", strength: 20 }],
  exEffects: [{ effect: "sweep", strength: 24 }],
};

/**
 * The placeholder boss: a red boss with one skill of its own, and two escorts that each carry one of the
 * placeholder rare skills, the way real escorts carry the rare genes (battle.md 3.2).
 */
export const PLACEHOLDER_BOSS: BossEncounter = {
  id: "placeholder-boss",
  sharpness: 0.5,
  captureModifier: 0,
  exValue: 5,
  creatures: [
    { role: "boss", style: "hunter", genes: placeholderGenes("red", { arms: PLACEHOLDER_BOSS_SKILL.id }) },
    { role: "escort", style: "guardian", genes: placeholderGenes("blue", { mantle: "placeholder-blue-mantle-5" }) },
    { role: "escort", style: "disruptor", genes: placeholderGenes("green", { tail: "placeholder-green-tail-3" }) },
  ],
  ownSkills: [PLACEHOLDER_BOSS_SKILL],
};
