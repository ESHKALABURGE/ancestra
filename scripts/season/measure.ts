// What the computer plays to measure a world (#518), cut into small jobs so that several cores can share the work.
//
// Every fight has a fixed seed, so the same world always gives the same counts. A job hands back counts only:
// how often something won, out of how many fights.
import { BODY_PARTS, type BodyPart, type CreatureClass, type CreatureSkill, type Region } from "../../packages/contracts/src/index.ts";
import { STARTING_BATTLE_RULES, type BattleRules } from "../../packages/game-rules/src/battle/battle";
import { STARTING_CLASS_CIRCLE_SETTINGS } from "../../packages/game-rules/src/battle/class-circle";
import { REGION_FAVOUR_PERCENT, rulesForWildFight } from "../../packages/game-rules/src/battle/region-modifier";
import { MOST_RARE_PARTS } from "../../packages/game-rules/src/creature/rare-parts";
import { bossGroup, bossPlace, classesForBoss, type BossEncounter } from "../../packages/game-rules/src/encounter/boss-encounter";
import { makeWildGroup, STARTING_WILD_GROUP_SETTINGS, type EncounterTable, type WildCreature } from "../../packages/game-rules/src/encounter/wild-group";
import { seededRandom, shuffled, type Random } from "../../packages/game-rules/src/random";
import { drawStarter } from "../../packages/game-rules/src/starter";
import { battler, fight, genesOf, type Genes, type Mind, type Skills } from "./fights";
import type { BattleCreature } from "../../packages/game-rules/src/battle/battle";
import { effectsThatNeverHappen } from "./effectsHappen";

/** Skills that are strong together: for each creature of a team, the skills it has. The rest of the team is free. */
export type Combination = string[][];

export interface MeasuredWorld {
  classes: CreatureClass[];
  ultras: CreatureClass;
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
  | { kind: "boss"; which: number; team: BossTeam }
  | { kind: "ultra"; part: BodyPart }
  | { kind: "combination"; which: number }
  | { kind: "team"; teams: number[] }
  | { kind: "effects" }
);

/**
 * Who fights a boss. The good team of docs/design/battle.md section 3.5 has common and uncommon skills and no EX. The
 * middle one has one rare skill on each creature and half of everything EX, and the late one has as many rare skills as a
 * creature can carry, and everything EX.
 */
export type BossTeam = "good" | "middle" | "late";

/** By name, how many were won and how many were fought. */
export type Tally = Record<string, [won: number, of: number]>;
export const add = (tally: Tally, name: string, won: number, of = 1) => {
  const row = (tally[name] ??= [0, 0]);
  row[0] += won;
  row[1] += of;
};

const CAREFUL: Mind = { kind: "careful" };
const THOUGHTFUL: Mind = { kind: "thoughtful" };
const EX_CHANCE = 0.5;
const pick = <T>(items: readonly T[], random: Random): T => items[Math.floor(random() * items.length)];
const three = [0, 1, 2];

export function measurer(world: MeasuredWorld) {
  const { classes, ultras, encounterTables, regions, bosses, combinations } = world;
  const skills: Skills = new Map(classes.flatMap((one) => one.skills).map((skill) => [skill.id, skill]));
  const withUltras = [...classes, ultras];
  const allSkills: Skills = new Map(withUltras.flatMap((one) => one.skills).map((skill) => [skill.id, skill]));
  const classById = (id: string) => classes.find((one) => one.id === id)!;
  const options = (one: CreatureClass, part: BodyPart, levels?: readonly number[]) =>
    one.skills.filter((skill) => skill.part === part && (!levels || levels.includes(skill.tier)));

  /**
   * A creature with every part of one class, each skill equally likely, and never more rare parts than one can have.
   * `wanted` are skills it has in any case. `rares` asks for exactly so many rare parts.
   */
  const pure = (one: CreatureClass, random: Random, { ex = 0, levels, wanted = [], rares }: { ex?: number; levels?: readonly number[]; wanted?: readonly CreatureSkill[]; rares?: number } = {}): Genes => {
    const chosen = Object.fromEntries(wanted.map((skill) => [skill.part, skill])) as Record<BodyPart, CreatureSkill>;
    let rareParts = wanted.filter(({ rare }) => rare).length;
    for (const part of shuffled(BODY_PARTS, random)) {
      if (chosen[part]) continue;
      const all = options(one, part, levels);
      const allowed = all.filter(({ rare }) => (rares === undefined ? !rare || rareParts < MOST_RARE_PARTS : rare === rareParts < rares));
      chosen[part] = pick(allowed, random);
      rareParts += +chosen[part].rare;
    }
    return genesOf(chosen, () => random() < ex);
  };

  const rulesIn = (regionId: string): BattleRules => {
    const classId = encounterTables.find((table) => table.regionId === regionId && table.favouredClassId)?.favouredClassId;
    const region = regions.find(({ id }) => id === regionId);
    return rulesForWildFight(STARTING_BATTLE_RULES, region?.modifier ?? (classId ? { classId, damagePercent: REGION_FAVOUR_PERCENT } : undefined));
  };

  /** Two teams, both played carefully. The team that is listed first changes from fight to fight. */
  const duel = (left: Genes[], right: Genes[], number: number, random: Random): boolean => {
    const teams = [left.map((genes, i) => battler(`left-${i}`, "left", genes, withUltras, allSkills)), right.map((genes, i) => battler(`right-${i}`, "right", genes, withUltras, allSkills))];
    if (number % 2) teams.reverse();
    return fight(teams.flat(), { left: CAREFUL, right: CAREFUL }, STARTING_BATTLE_RULES, random, seededRandom(number + 500_000_000)).winner === "left";
  };

  /** A team of the player's against wild creatures or a boss, by the rules of that region. */
  const against = (team: Genes[], wild: WildCreature[], how: { regionId: string; sharpness: number; mind: Mind; boss?: BossEncounter }, number: number, random: Random) => {
    const { boss } = how;
    /** Only the boss itself has its own skills and its own mana. Its helpers are creatures like any other. */
    const wildCreature = (genes: Genes, i: number): BattleCreature => {
      if (!boss || i !== bossPlace(boss)) return battler(`wild-${i}`, "wild", genes, classes, skills);
      const withOwn = classesForBoss(classes, boss);
      const made = battler(`wild-${i}`, "wild", genes, withOwn, new Map(withOwn.flatMap((one) => one.skills).map((skill) => [skill.id, skill])));
      return boss.manaGain === undefined ? made : { ...made, manaGain: boss.manaGain };
    };
    const creatures = [...team.map((genes, i) => battler(`player-${i}`, "player", genes, classes, skills)), ...wild.map(({ genes }, i) => wildCreature(genes, i))];
    const styles = Object.fromEntries(wild.map(({ style }, i) => [`wild-${i}`, style]));
    const minds = { player: how.mind, wild: { kind: "wild", sharpness: how.sharpness, styles } as const };
    const { winner, uses } = fight(creatures, minds, rulesIn(how.regionId), random, seededRandom(number + 500_000_000));
    return { won: +(winner === "player"), uses };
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
      add(tally, `starter ${classId}`, against([starter], wild, { regionId: table.regionId, sharpness: table.sharpness, mind: CAREFUL }, number, random).won);
    },
    /** The good team and the way it is played are written in docs/design/battle.md section 3.5. */
    boss: ({ which, team: kind }, number, random, tally) => {
      const boss = bosses[which];
      const skillsOf = { good: { levels: [1, 2] }, middle: { rares: 1, ex: EX_CHANCE }, late: { rares: MOST_RARE_PARTS, ex: 1 } };
      const team = threeClasses(random).map((one) => ({ one, genes: pure(one, random, skillsOf[kind]) }));
      const regionId = regions.find(({ maps }) => maps.some((map) => map.boss?.bossRef === boss.id))!.id;
      const { won, uses } = against(team.map(({ genes }) => genes), bossGroup(boss), { regionId, sharpness: boss.sharpness, mind: THOUGHTFUL, boss }, number, random);
      add(tally, `boss ${which} ${kind}`, won);
      // How often the boss used each of its own skills: its plan should happen about once a fight, or more.
      for (const { id } of boss.ownSkills) add(tally, `boss ${which} ${kind} uses ${id}`, uses.get(`wild-${bossPlace(boss)} ${id}`) ?? 0);
      // How often a team with this class won: no class should be lost against a boss, or sure to beat it.
      for (const { one } of team) add(tally, `boss ${which} ${kind} with ${one.id}`, won);
    },
    /** A team whose first creature has an ultra skill, against the same team with that creature's rare skill there. */
    ultra: ({ part }, number, random, tally) => {
      const [first, ...others] = threeClasses(random);
      const rare = options(first, part, [3])[0];
      const team = [pure(first, random, { wanted: [rare], ex: EX_CHANCE }), ...others.map((one) => pure(one, random, { ex: EX_CHANCE }))];
      const ultra = ultras.skills.find((skill) => skill.part === part)!;
      const withIt = [{ ...team[0], [part]: { ...team[0][part], skillId: ultra.id } }, ...team.slice(1)];
      add(tally, `ultra ${part}`, +duel(withIt, team, number, random));
    },
    combination: ({ which }, number, random, tally) => {
      const wanted = combinations[which];
      const withIt = three.map((place): Genes => {
        const own = (wanted[place] ?? []).map((id) => skills.get(id)!);
        return pure(own.length ? classById(own[0].classId) : pick(classes, random), random, { wanted: own });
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
      // An ultra skill is of no class, so here it is on a creature of the first one.
      const all = withUltras.flatMap((one) => one.skills.map((skill) => ({ one: one === ultras ? classes[0] : one, skill })));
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
