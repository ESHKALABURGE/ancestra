// What the computer plays to measure a world (#518), cut into small jobs so that several cores can share the work.
//
// Every fight has a fixed seed, so the same world always gives the same counts. A job hands back counts only:
// how often something won, out of how many fights.
import { BODY_PARTS, type BodyPart, type CreatureClass, type CreatureSkill, type Region } from "../../packages/contracts/src/index.ts";
import { STARTING_BATTLE_RULES, type BattleRules } from "../../packages/game-rules/src/battle/battle";
import { STARTING_CLASS_CIRCLE_SETTINGS } from "../../packages/game-rules/src/battle/class-circle";
import { REGION_FAVOUR_PERCENT, rulesForWildFight } from "../../packages/game-rules/src/battle/region-modifier";
import { bossGroup, classesForBoss, type BossEncounter } from "../../packages/game-rules/src/encounter/boss-encounter";
import { makeWildGroup, STARTING_WILD_GROUP_SETTINGS, type EncounterTable, type WildCreature } from "../../packages/game-rules/src/encounter/wild-group";
import { seededRandom, shuffled, type Random } from "../../packages/game-rules/src/random";
import { drawStarter } from "../../packages/game-rules/src/starter";
import { battler, fight, genesOf, type Genes, type Mind, type Skills } from "./fights";
import { effectsThatNeverHappen } from "./effectsHappen";

/** Skills that are strong together: for each creature of a team, the skills it has. The rest of the team is free. */
export type Combination = string[][];

export interface MeasuredWorld {
  classes: CreatureClass[];
  regions: Region[];
  encounterTables: EncounterTable[];
  bosses: BossEncounter[];
  combinations: Combination[];
}

/** A piece of work: fights number `from` up to, but not including, `to`, of one kind. */
export type Job = { from: number; to: number } & (
  | { kind: "mixed" }
  | { kind: "circle"; strong: string; weak: string }
  | { kind: "starter"; classId: string }
  | { kind: "boss" }
  | { kind: "combination"; which: number }
  | { kind: "team"; teams: number[] }
  | { kind: "effects" }
);

/** By name, how many were won and how many were fought. */
export type Tally = Record<string, [won: number, of: number]>;
export const add = (tally: Tally, name: string, won: number, of = 1) => {
  const row = (tally[name] ??= [0, 0]);
  row[0] += won;
  row[1] += of;
};

const CAREFUL: Mind = { kind: "careful" };
const EX_CHANCE = 0.5;
const pick = <T>(items: readonly T[], random: Random): T => items[Math.floor(random() * items.length)];
const three = [0, 1, 2];

export function measurer(world: MeasuredWorld) {
  const { classes, encounterTables, regions, bosses, combinations } = world;
  const skills: Skills = new Map(classes.flatMap((one) => one.skills).map((skill) => [skill.id, skill]));
  const classById = (id: string) => classes.find((one) => one.id === id)!;
  const options = (one: CreatureClass, part: BodyPart, levels?: readonly number[]) =>
    one.skills.filter((skill) => skill.part === part && (!levels || levels.includes(skill.tier)));

  /** A creature with every part of one class, each skill equally likely. */
  const pure = (one: CreatureClass, random: Random, { ex = 0, levels }: { ex?: number; levels?: readonly number[] } = {}): Genes =>
    genesOf(Object.fromEntries(BODY_PARTS.map((part) => [part, pick(options(one, part, levels), random)])) as Record<BodyPart, CreatureSkill>, () => random() < ex);

  const rulesIn = (regionId: string): BattleRules => {
    const classId = encounterTables.find((table) => table.regionId === regionId && table.favouredClassId)?.favouredClassId;
    const region = regions.find(({ id }) => id === regionId);
    return rulesForWildFight(STARTING_BATTLE_RULES, region?.modifier ?? (classId ? { classId, damagePercent: REGION_FAVOUR_PERCENT } : undefined));
  };

  /** Two teams, both played carefully. The team that is listed first changes from fight to fight. */
  const duel = (left: Genes[], right: Genes[], number: number, random: Random): boolean => {
    const teams = [left.map((genes, i) => battler(`left-${i}`, "left", genes, classes, skills)), right.map((genes, i) => battler(`right-${i}`, "right", genes, classes, skills))];
    if (number % 2) teams.reverse();
    return fight(teams.flat(), { left: CAREFUL, right: CAREFUL }, STARTING_BATTLE_RULES, random, seededRandom(number + 500_000_000)).winner === "left";
  };

  /** A team of the player's against wild creatures or a boss, by the rules of that region. */
  const against = (team: Genes[], wild: WildCreature[], how: { regionId: string; sharpness: number; mind: Mind; wildClasses?: CreatureClass[] }, number: number, random: Random): boolean => {
    const wildSkills: Skills = how.wildClasses ? new Map(how.wildClasses.flatMap((one) => one.skills).map((skill) => [skill.id, skill])) : skills;
    const creatures = [
      ...team.map((genes, i) => battler(`player-${i}`, "player", genes, classes, skills)),
      ...wild.map(({ genes }, i) => battler(`wild-${i}`, "wild", genes, how.wildClasses ?? classes, wildSkills)),
    ];
    const styles = Object.fromEntries(wild.map(({ style }, i) => [`wild-${i}`, style]));
    const minds = { player: how.mind, wild: { kind: "wild", sharpness: how.sharpness, styles } as const };
    return fight(creatures, minds, rulesIn(how.regionId), random, seededRandom(number + 500_000_000)).winner === "player";
  };

  const threeClasses = (random: Random) => shuffled(classes, random).slice(0, 3);
  /** The random teams the strongest one is looked for in: team number n is always the same. */
  const teamNumber = (number: number): Genes[] => {
    const random = seededRandom(number + 900_000_000);
    return three.map(() => pure(pick(classes, random), random));
  };

  const play: { [K in Job["kind"]]: (job: Extract<Job, { kind: K }>, number: number, random: Random, tally: Tally) => void } = {
    mixed: (_job, number, random, tally) => {
      const [left, right] = [threeClasses(random), threeClasses(random)].map((team) => team.map((one) => ({ one, genes: pure(one, random, { ex: EX_CHANCE }) })));
      const leftWon = duel(left.map(({ genes }) => genes), right.map(({ genes }) => genes), number, random);
      for (const [team, won] of [[left, leftWon], [right, !leftWon]] as const) {
        for (const { one, genes } of team) {
          add(tally, `class ${one.id}`, +won);
          for (const part of BODY_PARTS) {
            const { skillId, ex } = genes[part];
            add(tally, `skill ${skillId}`, +won);
            add(tally, `ex ${ex}`, +won);
            add(tally, `ex ${ex} ${skillId}`, +won);
          }
        }
      }
    },
    circle: ({ strong, weak }, number, random, tally) => {
      const [left, right] = [strong, weak].map((id) => three.map(() => pure(classById(id), random)));
      add(tally, `circle ${strong}`, +duel(left, right, number, random));
    },
    starter: ({ classId }, number, random, tally) => {
      const table = encounterTables.find(({ id }) => id === "region-1-land")!;
      const starter = genesOf(drawStarter(classById(classId), random));
      const wild = makeWildGroup(table, classes, { ...STARTING_WILD_GROUP_SETTINGS, rareSkillChance: 0 }, random);
      add(tally, `starter ${classId}`, +against([starter], wild, { regionId: table.regionId, sharpness: table.sharpness, mind: CAREFUL }, number, random));
    },
    /** The good team and the way it is played are written in docs/design/battle.md section 3.5. */
    boss: (_job, number, random, tally) => {
      const boss = bosses[0];
      const team = threeClasses(random).map((one) => pure(one, random, { levels: [1, 2] }));
      const regionId = regions.find(({ maps }) => maps.some((map) => map.boss?.bossRef === boss.id))!.id;
      const how = { regionId, sharpness: boss.sharpness, mind: CAREFUL, wildClasses: classesForBoss(classes, boss) };
      add(tally, "boss", +against(team, bossGroup(boss), how, number, random));
    },
    combination: ({ which }, number, random, tally) => {
      const wanted = combinations[which];
      const withIt = three.map((place): Genes => {
        const own = (wanted[place] ?? []).map((id) => skills.get(id)!);
        const genes = pure(own.length ? classById(own[0].classId) : pick(classes, random), random);
        for (const skill of own) genes[skill.part] = { ...genes[skill.part], skillId: skill.id };
        return genes;
      });
      // The same three creatures, with other skills of the same classes and levels in place of the combination.
      const without = withIt.map((genes, place) => {
        const copy = { ...genes };
        for (const id of wanted[place] ?? []) {
          const skill = skills.get(id)!;
          const others = options(classById(skill.classId), skill.part).filter((other) => other.id !== id && other.rare === skill.rare);
          copy[skill.part] = { ...genes[skill.part], skillId: (others.length ? pick(others, random) : skill).id };
        }
        return copy;
      });
      add(tally, `combination ${which}`, +duel(withIt, without, number, random));
    },
    team: ({ teams }, number, random, tally) => {
      const others = threeClasses(random).map((one) => pure(one, random));
      for (const team of teams) add(tally, `team ${team}`, +duel(teamNumber(team), others, number, random));
    },
    effects: (_job, number, _random, tally) => {
      const all = classes.flatMap((one) => one.skills.map((skill) => ({ one, skill })));
      const { one, skill } = all[number];
      for (const ex of [false, true]) add(tally, `works ${skill.id}`, +(effectsThatNeverHappen(classes, one, skill, ex).length === 0));
    },
  };

  return (job: Job): Tally => {
    const tally: Tally = {};
    for (let number = job.from; number < job.to; number += 1) (play[job.kind] as (...args: unknown[]) => void)(job, number, seededRandom(number + 1), tally);
    return tally;
  };
}

/** Who is strong against whom: each class with the one after it in the circle. */
export const CIRCLE = STARTING_CLASS_CIRCLE_SETTINGS.circle.map((strong, i, all) => ({ strong, weak: all[(i + 1) % all.length] }));
