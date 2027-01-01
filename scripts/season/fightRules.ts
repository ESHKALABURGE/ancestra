import { BODY_PARTS } from "../../packages/contracts/src/index.ts";
import { helperRares, rareStep } from "./bossRules";
import { allSkills, withUltras, type Candidate } from "./candidate";
import type { Play } from "./cores";
import { FIGHTS, LIMITS, LUCK, RARE_STEPS, type Range } from "./limits";
import { within } from "./mapRules";
import { CIRCLE, type Job, type Tally } from "./measure";
import type { Finding, RuleName } from "./rules";

/** Wins out of 100, and how far luck alone moves that number. */
export function share(tally: Tally, name: string) {
  const [won, of] = tally[name] ?? [0, 0];
  const p = won / Math.max(1, of);
  return { wins: 100 * p, luck: 100 * Math.sqrt(Math.max(p * (1 - p), 0.25 / Math.max(1, of)) / Math.max(1, of)), of };
}
export type FightCounts = typeof FIGHTS;

/** How many more fights in 100 these skills win together with EX than without, and how far luck alone moves that. */
export function exGain(tally: Tally, ids: readonly string[]) {
  const [ex, normal] = ["true", "false"].map((version) => {
    const rows = ids.map((id) => tally[`ex ${version} ${id}`] ?? [0, 0]);
    return share({ all: [rows.reduce((sum, [won]) => sum + won, 0), rows.reduce((sum, [, of]) => sum + of, 0)] }, "all");
  });
  return { gain: ex.wins - normal.wins, luck: Math.hypot(ex.luck, normal.luck) };
}

/**
 * The fights can be played in two parts, so that a session that is only changing a boss does not wait for the rest. The
 * bosses take most of the time, because a player thinks ahead there. Without a part everything is played.
 */
export type FightPart = "skills" | "bosses";
const OF_THE_BOSSES: readonly RuleName[] = ["boss-winnable", "awakened-winnable"];
export const inPart = (part: FightPart | undefined, ofABoss: boolean) => !part || ofABoss === (part === "bosses");
/** What a part could not have shown is left out of what it found. */
export const findingsOf = (part: FightPart | undefined, findings: Finding[]) => findings.filter(({ rule }) => inPart(part, OF_THE_BOSSES.includes(rule)));

/** All the fights except the search for the strongest team, which needs a second round. */
export const fightJobs = (world: Candidate, fights: FightCounts, part?: FightPart): Job[] => everyJob(world, fights).filter(({ kind }) => inPart(part, kind === "boss"));
const everyJob = (world: Candidate, fights: FightCounts): Job[] => [
  { kind: "effects", from: 0, to: withUltras(world).length },
  { kind: "mixed", from: 0, to: fights.mixed },
  ...CIRCLE.map((pair): Job => ({ kind: "circle", ...pair, from: 0, to: fights.circle })),
  ...world.classes.map(({ id }): Job => ({ kind: "starter", classId: id, from: 0, to: fights.starter })),
  { kind: "boss", which: 0, team: "good", from: 0, to: fights.boss },
  { kind: "boss", which: 1, team: "good", from: 0, to: fights.boss },
  { kind: "boss", which: 1, team: "middle", from: 0, to: fights.boss },
  { kind: "boss", which: 1, team: "late", from: 0, to: fights.boss },
  ...BODY_PARTS.map((part): Job => ({ kind: "ultra", part, from: 0, to: fights.ultra })),
  ...world.combinations.map((_, which): Job => ({ kind: "combination", which, from: 0, to: fights.combination })),
];

/** Lets many random teams fight a little, and the best of them a lot. Returns how often each of the best won. */
export async function strongestTeams(world: Candidate, play: Play, { howMany, first, best, then }: FightCounts["teams"]): Promise<Tally> {
  const inOneGo = 10;
  const groups = Array.from({ length: Math.ceil(howMany / inOneGo) }, (_, i) => Array.from({ length: Math.min(inOneGo, howMany - i * inOneGo) }, (_, k) => i * inOneGo + k));
  const quick = await play(world, groups.map((teams): Job => ({ kind: "team", teams, from: 0, to: first })));
  const strongest = Object.entries(quick).sort(([, a], [, b]) => b[0] / b[1] - a[0] / a[1]).slice(0, best);
  // New opponents, because the best of many were also the luckiest.
  return play(world, strongest.map(([name]): Job => ({ kind: "team", teams: [Number(name.split(" ")[1])], from: first, to: first + then })));
}

/** Every number the fights gave, held against its limit. */
export function fightFindings(world: Candidate, tally: Tally): Finding[] {
  const findings: Finding[] = [];
  const say = (rule: RuleName, detail: string) => findings.push({ rule, detail });
  /** An average over so many fights that luck hardly counts. */
  const inside = (rule: RuleName, what: string, wins: number, limit: Range) => {
    if (!within(wins, limit)) say(rule, `${what} wins ${wins.toFixed(1)} in 100, and should win ${limit.join(" to ")}`);
  };
  /** A smaller number of fights, so it has to be outside by more than luck. */
  const surelyInside = (rule: RuleName, what: string, name: string, [least, most]: Range) => {
    const { wins, luck } = share(tally, name);
    if (wins + LUCK * luck < least || wins - LUCK * luck > most) say(rule, `${what} wins ${wins.toFixed(1)} in 100, and should win ${least} to ${most}`);
  };
  const skills = allSkills(world);

  for (const { id } of withUltras(world)) if (tally[`works ${id}`]?.[0] !== 2) say("skills-work", `${id}: one of its effects never happens, normally or in EX`);
  for (const { id } of world.classes) inside("classes-even", id, share(tally, `class ${id}`).wins, LIMITS.classWins);
  for (const { strong, weak } of CIRCLE) inside("class-circle", `${strong} against ${weak}`, share(tally, `circle ${strong}`).wins, LIMITS.strongClassWins);

  for (const [level, limit] of Object.entries(LIMITS.levelWins)) {
    const wins = skills.filter(({ tier }) => tier === Number(level)).map(({ id }) => share(tally, `skill ${id}`).wins);
    inside("level-strength", `an average skill of level ${level}`, wins.reduce((sum, one) => sum + one, 0) / Math.max(1, wins.length), limit);
  }
  for (const { id } of skills) surelyInside("skill-strength", id, `skill ${id}`, LIMITS.skillWins);

  for (const [level, [least, most]] of Object.entries(LIMITS.exWinsMore)) {
    const ofLevel = skills.filter(({ tier }) => tier === Number(level)).map(({ id }) => ({ id, ...exGain(tally, [id]) }));
    const { gain, luck } = exGain(tally, ofLevel.map(({ id }) => id));
    if (gain + luck < least || gain - luck > most) say("ex-strength", `EX on a part of level ${level} wins ${gain.toFixed(1)} more in 100 on average, and should win ${least} to ${most} more`);
    for (const one of ofLevel) if (one.gain - LUCK * one.luck > most) say("ex-strength", `${one.id}: its EX wins ${one.gain.toFixed(1)} more in 100, and should win at most ${most} more`);
  }

  for (const regionId of Object.keys(RARE_STEPS)) {
    const opensFirst = RARE_STEPS[regionId] > 0 ? rareStep(world, regionId, 0) : [];
    const rares = opensFirst.map((id) => ({ id, ...share(tally, `skill ${id}`) })).sort((a, b) => b.wins - a.wins);
    if (rares.length === 0) continue;
    const [best, worst] = [rares[0], rares[rares.length - 1]];
    const { mostApart, leastOverOrdinary } = LIMITS.firstStep;
    if (best.wins - worst.wins - LUCK * Math.hypot(best.luck, worst.luck) > mostApart) say("first-rares", `${regionId}: ${best.id} wins ${(best.wins - worst.wins).toFixed(1)} more in 100 than ${worst.id}, and should win at most ${mostApart} more`);
    const average = (ids: string[]) => ids.reduce((sum, id) => sum + share(tally, `skill ${id}`).wins, 0) / Math.max(1, ids.length);
    const over = average(rares.map(({ id }) => id)) - average(rares.flatMap(({ id }) => {
      const rare = skills.find((skill) => skill.id === id)!;
      return skills.filter((skill) => !skill.rare && skill.classId === rare.classId && skill.part === rare.part).map((skill) => skill.id);
    }));
    if (over < leastOverOrdinary) say("first-rares", `${regionId}: its first rare skills win ${over.toFixed(1)} more in 100 than the ordinary ones in their place, and should win at least ${leastOverOrdinary} more`);
  }

  for (const { id } of world.classes) surelyInside("starters", `a first creature of ${id}`, `starter ${id}`, [LIMITS.leastStarterWins, 100]);
  const [first, awakened] = [0, 1].map((which) => share(tally, `boss ${which} good`).wins);
  inside("boss-winnable", "a good team", first, LIMITS.bossWins);
  inside("awakened-winnable", "a late team", share(tally, "boss 1 late").wins, LIMITS.awakenedWins);
  surelyInside("awakened-winnable", "a middle team", "boss 1 middle", [LIMITS.leastAwakenedMiddleWins, 100]);
  if (awakened >= first) say("awakened-winnable", `a good team beats it ${awakened.toFixed(1)} times in 100, and the first boss ${first.toFixed(1)} times: it should be harder`);
  const strongest = [...rareStep(world, "region-2", 1)].sort((a, b) => share(tally, `skill ${b}`).wins - share(tally, `skill ${a}`).wins).slice(0, LIMITS.strongestNotOnHelpers);
  for (const id of helperRares(world, world.bosses[0]).flat()) if (strongest.includes(id)) say("helper-rares", `${id} is on a helper, and is one of the ${LIMITS.strongestNotOnHelpers} strongest of its step`);

  const { howMany, skills: size, wins } = LIMITS.combinations;
  if (!within(world.combinations.length, howMany)) say("hidden-combinations", `there are ${world.combinations.length}, and should be ${howMany.join(" to ")}`);
  world.combinations.forEach((combination, which) => {
    if (!within(combination.flat().length, size)) say("hidden-combinations", `number ${which + 1} should need ${size.join(" to ")} skills`);
    surelyInside("hidden-combinations", `number ${which + 1}`, `combination ${which}`, wins);
  });
  for (const name of Object.keys(tally).filter((name) => name.startsWith("team "))) surelyInside("strongest-team", name, name, [0, LIMITS.mostWinsOfAnyTeam]);
  return findings;
}
