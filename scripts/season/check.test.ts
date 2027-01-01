import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, test } from "vitest";
import type { CreatureSkill, Region } from "../../packages/contracts/src/index.ts";
import { allSkills, type Candidate } from "./candidate";
import { brokenRules, readingFindings } from "./check";
import { addUp, type Play } from "./cores";
import { fightFindings, fightJobs, share } from "./fightRules";
import { FIGHTS, LIMITS } from "./limits";
import { CIRCLE, measurer, type Tally } from "./measure";
import { RULES, type RuleName } from "./rules";
import { suggestCombinations } from "./suggest";
import { makeCandidate, PRACTICE } from "./test.candidate";
import { MOST_TIMES, tune } from "./tune";

// The check of a new season's world (#518). Every rule is shown one world that breaks it, and has to notice.

let world: Candidate;
beforeEach(() => {
  world = structuredClone(good);
});
const good = makeCandidate();
const broken = () => brokenRules(readingFindings(world, PRACTICE));

const skill = (classId: string, part: string, tier: number, place = 0): CreatureSkill =>
  world.classes.find(({ id }) => id === classId)!.skills.filter((one) => one.part === part && one.tier === tier)[place];
const region = (id: string): Region => world.regions.find((one) => one.id === id)!;
const mapAt = (id: string, x: number, y: number) => region(id).maps.find(({ map }) => map.x === x && map.y === y)!;
const table = (id: string) => world.encounterTables.find((one) => one.id === id)! as unknown as Record<string, unknown> & { creatures: { classId: string }[]; rareSkillIds: string[] };
const draw = (id: string, map: [number, number], x: number, y: number, tile: string) => {
  const { tiles } = mapAt(id, ...map);
  tiles[y] = tiles[y].slice(0, x) + tile + tiles[y].slice(x + 1);
};
const everywhere = (id: string, from: string, to: string) => {
  for (const map of region(id).maps) map.tiles = map.tiles.map((row) => row.replaceAll(from, to));
};

test("a world that keeps every rule passes", () => {
  expect(broken()).toEqual([]);
});

/** For each rule that needs no fights, one way to break it. */
const BREAKS: Partial<Record<RuleName, () => void>> = {
  "file-classes": () => { world.classes[0].skills = []; },
  "file-pictures": () => { delete skill("emberoth", "arms", 3).rarePictures!.left; },
  "file-regions": () => { region("region-1").maps.pop(); },
  "file-wild": () => { table("region-1-land").sharpness = 7; },
  "file-boss": () => { world.bosses[0].sharpness = 0.1; },
  "content-check": () => { delete region("region-2").maps.find(({ boss }) => boss)!.boss; },
  "classes-same": () => { world.classes[0].bonus = { attack: 11 }; },
  "skill-spread": () => { skill("emberoth", "arms", 1).tier = 2; },
  "skills-new": () => { skill("emberoth", "arms", 1).name = allSkills(PRACTICE)[0].name; },
  "skill-twins": () => {
    const [one, other] = [skill("emberoth", "arms", 1), skill("gravorn", "arms", 1)];
    Object.assign(one, { target: other.target, effects: other.effects, exEffects: other.exEffects });
  },
  "burn-and-poison": () => {
    const burning = allSkills(world).find(({ classId, effects }) => classId === "emberoth" && effects.some(({ effect }) => effect === "damageOverTime"))!;
    for (const effect of [...burning.effects, ...burning.exEffects]) if (effect.effect === "damageOverTime") effect.kind = "poison";
  },
  "ex-extension": () => { const one = skill("emberoth", "arms", 1); one.exEffects = structuredClone(one.effects); },
  "combos": () => { skill("emberoth", "arms", 1).strongerIf = { who: "self", has: "poison", makes: "hit", byPercent: 50 }; },
  "rare-special": () => { for (const one of allSkills(world)) if (one.rare && one.target === "allEnemies") one.target = "oneEnemy"; },
  "words": () => { skill("emberoth", "arms", 1).description = "Hits one enemy for 30 damage."; },
  "ordinary-pictures": () => { skill("emberoth", "arms", 1).artAssetKey = allSkills(PRACTICE).find(({ rare }) => rare)!.id; },
  "rare-picture-names": () => { skill("emberoth", "arms", 3).rarePictures!.card = "sun-arms"; },
  "rare-picture-descriptions": () => { delete world.pictureDescriptions[skill("emberoth", "arms", 3).id]; },
  "regions-same": () => { region("region-1").label = "Elsewhere"; },
  "map-drawing": () => { draw("region-1", [1, 1], 3, 3, "?"); },
  "map-reach": () => { for (const [x, y] of [[6, 6], [7, 6], [8, 6], [6, 7], [8, 7], [6, 8], [7, 8], [8, 8]]) draw("region-1", [1, 1], x, y, "#"); },
  "map-edges": () => { for (let y = 0; y < 15; y += 1) draw("region-1", [1, 1], 14, y, "#"); },
  "map-entrances": () => { mapAt("region-1", 1, 1).sideEntrances.pop(); },
  "map-walked": () => { for (const x of [0, 1, 2]) for (let y = 0; y < 15; y += 1) draw("region-1", [0, 1], x, y, "#"); },
  "island": () => { for (const y of [6, 7, 8]) draw("region-1", [2, 1], 14, y, "."); },
  "tile-types": () => { draw("region-2", [1, 1], 7, 7, "~"); },
  "safe-path": () => { everywhere("region-1", "+", "."); },
  "maps-new": () => { mapAt("region-1", 0, 0).tiles = [...PRACTICE.regions[0].maps.find(({ map }) => map.x === 0 && map.y === 0)!.tiles]; },
  "landmarks": () => { mapAt("region-1", 1, 1).landmarks![0].kind = "crystal_spire"; },
  "wild-fixed": () => { table("region-1-land").captureModifier = 0.9; },
  "wild-classes": () => { table("region-1-land").creatures.pop(); },
  "rare-places": () => { table("region-2-land").rareSkillIds.pop(); },
  "favoured-class": () => { delete table("region-2-land").favouredClassId; },
  "boss-place": () => { region("region-2").maps.find(({ boss }) => boss)!.boss!.tile = { x: 7, y: 12 }; },
  "boss-distance": () => {
    const near = mapAt("region-2", 2, 1);
    const far = region("region-2").maps.find(({ boss }) => boss)!;
    near.boss = { ...far.boss!, tile: { x: 7, y: 8 } };
    delete far.boss;
  },
  "boss-pictures": () => {
    const own = { ...structuredClone(skill("emberoth", "arms", 2)), id: "boss-only", name: "Boss Only", artAssetKey: undefined };
    world.bosses[0] = { ...world.bosses[0], ownSkills: [own] };
    world.bosses[0].creatures[0].genes.arms = { skillId: own.id, ex: false, exPoints: 0 };
  },
  "fights-a-day": () => { everywhere("region-2", ".", "*"); },
  "hidden-combinations": () => { world.combinations[0] = [["no-such-skill"]]; },
};

describe("a world that breaks one rule fails, and the check names that rule", () => {
  test.each(Object.entries(BREAKS))("%s", (rule, change) => {
    change();
    expect(broken()).toContain(rule);
  });
});

/** Counts as they are when every limit is kept. */
const goodCounts = (): Tally => {
  const tally: Tally = { "ex true": [51_000, 100_000], "ex false": [49_000, 100_000], "boss": [500, 1_500] };
  for (const { id, tier } of allSkills(world)) {
    tally[`skill ${id}`] = [[4_800, 5_000, 5_300][tier - 1], 10_000];
    tally[`ex true ${id}`] = [2_550, 5_000];
    tally[`ex false ${id}`] = [2_450, 5_000];
    tally[`works ${id}`] = [2, 2];
  }
  for (const { id } of world.classes) Object.assign(tally, { [`class ${id}`]: [5_000, 10_000], [`starter ${id}`]: [600, 1_000] });
  for (const { strong } of CIRCLE) tally[`circle ${strong}`] = [900, 1_000];
  for (const [i] of world.combinations.entries()) tally[`combination ${i}`] = [650, 1_000];
  return { ...tally, "team 7": [255, 300] };
};
const FIGHT_BREAKS: [RuleName, string, [number, number]][] = [
  ["skills-work", "works ID", [1, 2]],
  ["classes-even", "class emberoth", [5_600, 10_000]],
  ["class-circle", "circle emberoth", [1_000, 1_000]],
  ["class-circle", "circle emberoth", [700, 1_000]],
  ["skill-strength", "skill ID", [6_500, 10_000]],
  ["ex-strength", "ex true ID", [3_300, 5_000]],
  ["ex-strength", "ex true", [55_000, 100_000]],
  ["starters", "starter thalune", [200, 1_000]],
  ["boss-winnable", "boss", [900, 1_500]],
  ["hidden-combinations", "combination 1", [500, 1_000]],
  ["strongest-team", "team 7", [297, 300]],
];

describe("the numbers the fights give are held against the limits", () => {
  test("good numbers pass", () => {
    expect(fightFindings(world, goodCounts())).toEqual([]);
  });
  test.each(FIGHT_BREAKS)("%s: %s is %j", (rule, name, counts) => {
    const tally = { ...goodCounts(), [name.replace("ID", allSkills(world)[0].id)]: counts };
    expect(brokenRules(fightFindings(world, tally))).toEqual([rule]);
  });
  test("level-strength: rare skills that win as often as common ones", () => {
    const tally = goodCounts();
    for (const { id, rare } of allSkills(world)) if (rare) tally[`skill ${id}`] = [4_800, 10_000];
    expect(brokenRules(fightFindings(world, tally))).toEqual(["level-strength"]);
  });
  test("one result just outside a limit is luck, and does not fail a single skill", () => {
    const { id } = allSkills(world)[0];
    expect(fightFindings(world, { ...goodCounts(), [`skill ${id}`]: [62, 100] })).toEqual([]);
  });
});

test("every rule has a test here that breaks it", () => {
  const tested = new Set<string>([...Object.keys(BREAKS), ...FIGHT_BREAKS.map(([rule]) => rule), "level-strength"]);
  expect(Object.keys(RULES).filter((rule) => !tested.has(rule))).toEqual([]);
});

/** Plays on one core, without starting workers. */
const play: Play = async (candidate, jobs) => addUp(jobs.map(measurer(candidate)));
const few = { ...FIGHTS, mixed: 300, circle: 20, starter: 20, boss: 20, combination: 20 };

test("the fights are really played: a class made far too strong is found by them", async () => {
  for (const { effects, exEffects } of world.classes.find(({ id }) => id === "zephyrn")!.skills) {
    for (const effect of [...effects, ...exEffects]) if (["strike", "sweep", "flurry"].includes(effect.effect) && "strength" in effect) effect.strength *= 4;
  }
  const findings = fightFindings(world, await play(world, fightJobs(world, few)));
  expect(findings.filter(({ rule }) => rule === "classes-even").map(({ detail }) => detail.split(" ")[0])).toContain("zephyrn");
}, 30_000);

test("the same world always gives the same numbers, however the work is cut up", async () => {
  const whole = await play(world, [{ kind: "mixed", from: 0, to: 30 }]);
  expect(await play(world, [{ kind: "mixed", from: 17, to: 30 }, { kind: "mixed", from: 0, to: 17 }])).toEqual(whole);
}, 30_000);

test("the practice boss is as hard as a boss should be (docs/design/battle.md section 3.5)", async () => {
  const boss = JSON.parse(readFileSync("content/encounters/region-2-practice-boss.json", "utf8"));
  const tally = await play({ ...world, ...PRACTICE, bosses: [boss] }, [{ kind: "boss", from: 0, to: FIGHTS.boss }]);
  const wins = share(tally, "boss").wins;
  expect(wins).toBeGreaterThanOrEqual(LIMITS.bossWins[0]);
  expect(wins).toBeLessThanOrEqual(LIMITS.bossWins[1]);
}, 60_000);

test("a suggestion starts with the skill that hits harder, and the others make it true", async () => {
  // Made-up results: everything wins 70, so what is suggested depends only on what is tried.
  const seventy: Play = async (_candidate, jobs) => Object.fromEntries(jobs.map((job) => [`combination ${"which" in job ? job.which : 0}`, [700, 1_000]]));
  const payoff = skill("emberoth", "arms", 1);
  payoff.strongerIf = { who: "target", has: "burn", makes: "hit", byPercent: 40 };
  for (const one of allSkills(world)) if (one !== payoff) delete one.strongerIf;
  const suggested = await suggestCombinations(world, seventy);
  expect(suggested.map(({ combination }) => combination[0][0])).toEqual([payoff.id]);
  expect(suggested[0].winsInAHundred).toBe(70);
  const helpers = suggested[0].combination.flat().filter((id) => id !== payoff.id);
  const burns = allSkills(world).filter(({ effects }) => effects.some((effect) => effect.effect === "damageOverTime" && effect.kind === "burn")).map(({ id }) => id);
  expect(helpers.length).toBeGreaterThan(0);
  for (const id of helpers) expect(burns).toContain(id);
});

test("tuning a class that is far too strong never takes a number far from the one that was written", async () => {
  const numbers = ({ classes }: Pick<Candidate, "classes">) =>
    classes.find(({ id }) => id === "thalune")!.skills.flatMap(({ effects }) => effects.map((effect) => ("strength" in effect ? effect.strength : 1)));
  const written = numbers(world);
  const total = (list: number[]) => list.reduce((sum, one) => sum + one, 0);
  // Made-up results: Thalune wins 90 in 100, and only a very big change would bring that down.
  const farTooStrong: Play = async (candidate) => {
    const wins = Math.round(9_000 + 1_500 * Math.log(total(numbers(candidate as Candidate)) / total(written)));
    return { ...goodCounts(), "class thalune": [wins, 10_000] };
  };
  const tuned = numbers(await tune(world, farTooStrong, () => {}));
  expect(total(tuned)).toBeLessThan(total(written));
  tuned.forEach((now, i) => {
    expect(now).toBeGreaterThanOrEqual(Math.floor(written[i] / MOST_TIMES));
    expect(now).toBeLessThanOrEqual(Math.ceil(written[i] * MOST_TIMES));
  });
});

test("a suggested partner can reach the creature the combo looks at", async () => {
  // A creature's shield on itself does nothing for a friend whose skill asks for a shield on its own user.
  const seventy: Play = async (_candidate, jobs) => Object.fromEntries(jobs.map((job) => [`combination ${"which" in job ? job.which : 0}`, [700, 1_000]]));
  const payoff = skill("emberoth", "arms", 1);
  for (const one of allSkills(world)) delete one.strongerIf;
  payoff.strongerIf = { who: "self", has: "shield", makes: "hit", byPercent: 40 };
  // Without a skill of its own that shields it, only friends are left.
  for (const one of world.classes.find(({ id }) => id === "emberoth")!.skills) if (one !== payoff) one.effects = [{ effect: "strike", strength: 20 }];
  // Every other shield goes to its own user, and only two go to a friend.
  const shields = allSkills(world).filter(({ classId, effects }) => classId !== "emberoth" && effects.some(({ effect }) => effect === "shield"));
  const friends = shields.slice(-2).map((one) => Object.assign(one, { target: "oneAlly" }).id);
  for (const one of shields.slice(0, -2)) one.target = "self";
  const [{ combination }] = await suggestCombinations(world, seventy);
  expect(combination).toEqual([[payoff.id], ...friends.map((id) => [id])]);
});

test("two skills that each help the other are suggested once", async () => {
  // Only two skills on their own do well.
  const pairsWin: Play = async ({ combinations }) => Object.fromEntries(combinations.map((one, i) => [`combination ${i}`, [new Set(one.flat()).size === 2 ? 700 : 100, 1_000]]));
  for (const one of allSkills(world)) delete one.strongerIf;
  for (const one of world.classes.find(({ id }) => id === "emberoth")!.skills) one.effects = [{ effect: "strike", strength: 20 }];
  const recovery = { effect: "recovery" as const, strength: 10, turns: 3 };
  const [hits, heals] = [skill("emberoth", "arms", 1), skill("emberoth", "mantle", 1)];
  Object.assign(hits, { target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }, recovery], strongerIf: { who: "self", has: "recovery", makes: "hit", byPercent: 40 } });
  Object.assign(heals, { target: "allAllies", effects: [{ effect: "heal", strength: 10 }, recovery], strongerIf: { who: "target", has: "recovery", makes: "heal", byPercent: 40 } });
  expect(await suggestCombinations(world, pairsWin)).toHaveLength(1);
});
