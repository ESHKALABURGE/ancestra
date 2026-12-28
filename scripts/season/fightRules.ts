import { allSkills, type Candidate } from "./candidate";
import type { Play } from "./cores";
import { FIGHTS, LIMITS, LUCK, type Range } from "./limits";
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

/** All the fights except the search for the strongest team, which needs a second round. */
export const fightJobs = (world: Candidate, fights: FightCounts): Job[] => [
  { kind: "effects", from: 0, to: allSkills(world).length },
  { kind: "mixed", from: 0, to: fights.mixed },
  ...CIRCLE.map((pair): Job => ({ kind: "circle", ...pair, from: 0, to: fights.circle })),
  ...world.classes.map(({ id }): Job => ({ kind: "starter", classId: id, from: 0, to: fights.starter })),
  { kind: "boss", from: 0, to: fights.boss },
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

  for (const { id } of skills) if (tally[`works ${id}`]?.[0] !== 2) say("skills-work", `${id}: one of its effects never happens, normally or in EX`);
  for (const { id } of world.classes) inside("classes-even", id, share(tally, `class ${id}`).wins, LIMITS.classWins);
  for (const { strong, weak } of CIRCLE) inside("class-circle", `${strong} against ${weak}`, share(tally, `circle ${strong}`).wins, LIMITS.strongClassWins);

  for (const [level, limit] of Object.entries(LIMITS.levelWins)) {
    const wins = skills.filter(({ tier }) => tier === Number(level)).map(({ id }) => share(tally, `skill ${id}`).wins);
    inside("level-strength", `an average skill of level ${level}`, wins.reduce((sum, one) => sum + one, 0) / Math.max(1, wins.length), limit);
  }
  for (const { id } of skills) surelyInside("skill-strength", id, `skill ${id}`, LIMITS.skillWins);

  const more = share(tally, "ex true").wins - share(tally, "ex false").wins;
  if (!within(more, LIMITS.exWinsMore)) say("ex-strength", `EX wins ${more.toFixed(1)} more in 100 on average, and should win ${LIMITS.exWinsMore.join(" to ")} more`);
  for (const { id } of skills) {
    const [ex, normal] = [share(tally, `ex true ${id}`), share(tally, `ex false ${id}`)];
    const gain = ex.wins - normal.wins;
    if (gain - LUCK * Math.hypot(ex.luck, normal.luck) > LIMITS.mostExWinsMore) say("ex-strength", `${id}: its EX wins ${gain.toFixed(1)} more in 100, and should win at most ${LIMITS.mostExWinsMore} more`);
  }

  for (const { id } of world.classes) surelyInside("starters", `a first creature of ${id}`, `starter ${id}`, [LIMITS.leastStarterWins, 100]);
  inside("boss-winnable", "a good team", share(tally, "boss").wins, LIMITS.bossWins);

  const { howMany, skills: size, wins } = LIMITS.combinations;
  if (!within(world.combinations.length, howMany)) say("hidden-combinations", `there are ${world.combinations.length}, and should be ${howMany.join(" to ")}`);
  world.combinations.forEach((combination, which) => {
    if (!within(combination.flat().length, size)) say("hidden-combinations", `number ${which + 1} should need ${size.join(" to ")} skills`);
    surelyInside("hidden-combinations", `number ${which + 1}`, `combination ${which}`, wins);
  });
  for (const name of Object.keys(tally).filter((name) => name.startsWith("team "))) surelyInside("strongest-team", name, name, [0, LIMITS.mostWinsOfAnyTeam]);
  return findings;
}
