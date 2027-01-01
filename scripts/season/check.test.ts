import { beforeEach, describe, expect, test } from "vitest";
import type { CreatureSkill, Region } from "../../packages/contracts/src/index.ts";
import { STARTING_BATTLE_SETTINGS } from "../../packages/game-rules/src/battle/settings";
import economy from "../../content/economy.json";
import { allSkills, withUltras, type Candidate } from "./candidate";
import { brokenRules, readingFindings } from "./check";
import { addUp, type Play } from "./cores";
import { fightFindings, fightJobs, findingsOf, share } from "./fightRules";
import { FIGHTS, LIMITS, RARE_STEPS } from "./limits";
import { CIRCLE, measurer, type Tally } from "./measure";
import { pictureOrders } from "./pictureList";
import { RULES, type RuleName } from "./rules";
import { suggestCombinations } from "./suggest";
import { makeCandidate, PRACTICE } from "./test.candidate";
import { asWritten, MOST_TIMES, rememberTuning, tune, type TunedNumbers } from "./tune";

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
const table = (id: string) => world.encounterTables.find((one) => one.id === id)! as unknown as Record<string, unknown> & { creatures: { classId: string }[]; rareSkillIds: string[]; homes: { classIds: string[]; skillIds: string[]; rareSkillIds: string[] }[] };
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
  "file-ultras": () => { world.ultras.skills.pop(); },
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
  "ex-same": () => { const one = skill("emberoth", "arms", 1); one.exEffects = [one.effects[0]]; },
  "ex-common": () => { const one = skill("emberoth", "arms", 1); one.exEffects = structuredClone(one.effects); },
  "ex-uncommon": () => { const one = skill("emberoth", "arms", 2); one.exEffects = structuredClone(one.effects); },
  "ex-rare": () => { const one = skill("emberoth", "arms", 3); one.exEffects = structuredClone(one.effects); },
  "ex-words": () => { skill("emberoth", "arms", 3).exDescription = "It does more."; },
  "combos": () => { skill("emberoth", "arms", 1).strongerIf = { who: "self", has: "poison", makes: "hit", byPercent: 50 }; },
  "rare-special": () => { for (const one of allSkills(world)) if (one.rare && one.target === "allEnemies") one.target = "oneEnemy"; },
  "words": () => { skill("emberoth", "arms", 1).description = "Hits one enemy for 30 damage."; },
  "ordinary-parts": () => { skill("emberoth", "arms", 1).artAssetKey = allSkills(PRACTICE).find(({ rare }) => rare)!.id; },
  "picture-names": () => { skill("emberoth", "arms", 1).rarePictures!.card = "sun-arms"; },
  "picture-descriptions": () => { delete world.pictureDescriptions[skill("emberoth", "arms", 1).id]; },
  "class-answers": () => { const one = skill("emberoth", "mantle", 2); Object.assign(one, { target: "self", effects: [{ effect: "heal", strength: 20 }] }); },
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
  // Every rare skill is still there, but the second step has two of one class and none of another.
  "rare-places": () => { const list = table("region-2-land").rareSkillIds; [list[0], list[7]] = [list[7], list[0]]; },
  "homes": () => { table("region-2-land").homes[0].classIds = ["emberoth"]; },
  "favoured-class": () => { delete table("region-2-land").favouredClassId; },
  "boss-place": () => { region("region-2").maps.find(({ boss }) => boss)!.boss!.tile = { x: 7, y: 12 }; },
  "boss-distance": () => {
    const near = mapAt("region-2", 2, 1);
    const far = region("region-2").maps.find(({ boss }) => boss)!;
    near.boss = { ...far.boss!, tile: { x: 7, y: 8 } };
    delete far.boss;
  },
  "boss-names": () => { world.bosses[0].name = "Poison Crab"; },
  "boss-pictures": () => { world.bosses[1].picture = "p-00000000"; },
  "boss-helpers": () => { world.bosses[0].creatures[1].genes.tail.skillId = skill("gravorn", "tail", 3).id; },
  "awakened-boss": () => { delete world.bosses[1].awakened; },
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
  const tally: Tally = { "boss 0 good": [500, 1_500], "boss 1 good": [200, 1_500], "boss 1 middle": [200, 1_500], "boss 1 late": [500, 1_500] };
  for (const { id } of withUltras(world)) tally[`works ${id}`] = [2, 2];
  const carried = world.bosses[0].creatures.flatMap(({ genes }) => Object.values(genes).map(({ skillId }) => skillId));
  for (const { id, tier } of allSkills(world)) {
    // The rare skills on the helpers are a little weaker than the others of their step.
    tally[`skill ${id}`] = [[4_800, 5_000, 5_300][tier - 1] - (carried.includes(id) && tier === 3 ? 20 : 0), 10_000];
    tally[`ex true ${id}`] = [[2_525, 2_550, 2_600][tier - 1], 5_000];
    tally[`ex false ${id}`] = [[2_500, 2_450, 2_430][tier - 1], 5_000];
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
  ["starters", "starter thalune", [200, 1_000]],
  ["boss-winnable", "boss 0 good", [900, 1_500]],
  ["awakened-winnable", "boss 1 late", [100, 1_500]],
  ["awakened-winnable", "boss 1 good", [550, 1_500]],
  ["awakened-winnable", "boss 1 middle", [60, 1_500]],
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
  test("level-strength and first-rares: rare skills that win as often as common ones", () => {
    const tally = goodCounts();
    for (const { id, rare } of allSkills(world)) if (rare) tally[`skill ${id}`] = [4_800, 10_000];
    for (const id of table("region-2-land").rareSkillIds.slice(6, 8)) tally[`skill ${id}`] = [4_850, 10_000];
    expect(brokenRules(fightFindings(world, tally)).filter((rule) => rule !== "helper-rares")).toEqual(["level-strength", "first-rares"]);
  });
  test("first-rares: one of the six that open first is much better than another", () => {
    const [one, other] = table("region-2-land").rareSkillIds;
    const tally = { ...goodCounts(), [`skill ${one}`]: [5_750, 10_000] as [number, number], [`skill ${other}`]: [4_850, 10_000] as [number, number] };
    expect(brokenRules(fightFindings(world, tally))).toEqual(["first-rares"]);
  });
  test("helper-rares: a helper carries one of the two strongest of its step", () => {
    const rare = skill("gravorn", "crown", 3).id;
    expect(world.bosses[0].creatures.some(({ genes }) => genes.crown.skillId === rare)).toBe(true);
    expect(brokenRules(fightFindings(world, { ...goodCounts(), [`skill ${rare}`]: [5_400, 10_000] }))).toEqual(["helper-rares"]);
  });
  test("ex-strength: EX on rare skills that is worth no more than on common ones", () => {
    const tally = goodCounts();
    for (const { id, rare } of allSkills(world)) if (rare) tally[`ex true ${id}`] = [2_440, 5_000];
    expect(brokenRules(fightFindings(world, tally))).toEqual(["ex-strength"]);
  });
  test("one result just outside a limit is luck, and does not fail a single skill", () => {
    const { id } = allSkills(world)[0];
    expect(fightFindings(world, { ...goodCounts(), [`skill ${id}`]: [62, 100] })).toEqual([]);
  });
});

test("every rule has a test here that breaks it", () => {
  const tested = new Set<string>([...Object.keys(BREAKS), ...FIGHT_BREAKS.map(([rule]) => rule), "level-strength", "first-rares", "helper-rares"]);
  expect(Object.keys(RULES).filter((rule) => !tested.has(rule))).toEqual([]);
});

/** Plays on one core, without starting workers. */
const play: Play = async (candidate, jobs) => addUp(jobs.map(measurer(candidate)));
const few = { ...FIGHTS, mixed: 300, circle: 20, starter: 20, boss: 2, combination: 20, ultra: 20 };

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

test("a boss fight is played with the boss's own skills, and by both kinds of team", async () => {
  const jobs = (["good", "middle", "late"] as const).map((team) => ({ kind: "boss", which: 1, team, from: 0, to: 2 }) as const);
  const tally = await play(world, [...jobs]);
  expect([tally["boss 1 good"][1], tally["boss 1 middle"][1], tally["boss 1 late"][1]]).toEqual([2, 2, 2]);
  // And it is counted for each of the three classes of the team.
  const withAClass = Object.entries(tally).filter(([name]) => name.startsWith("boss 1 good with "));
  expect(withAClass.reduce((sum, [, [, of]]) => sum + of, 0)).toBe(6);
}, 60_000);

test("one part of the fights can be played alone, and says nothing about the other", async () => {
  const kinds = (part?: "skills" | "bosses") => new Set(fightJobs(world, few, part).map(({ kind }) => kind));
  expect([...kinds("bosses")]).toEqual(["boss"]);
  expect(kinds("skills").has("boss")).toBe(false);
  expect(new Set([...kinds("bosses"), ...kinds("skills")])).toEqual(kinds());
  // Nothing was won, so every rule about a fight is broken.
  const rules = (part?: "skills" | "bosses") => brokenRules(findingsOf(part, fightFindings(world, {})));
  expect(rules("bosses")).toEqual(["boss-winnable", "awakened-winnable"]);
  expect([...rules("skills"), ...rules("bosses")].sort()).toEqual([...rules()].sort());
});

test("rare skills open in as many steps as the levels in content/economy.json say", () => {
  const { rareSkillSteps } = economy.totalLevelUnlocks as { rareSkillSteps: Record<string, number[]> };
  expect(Object.fromEntries(Object.keys(RARE_STEPS).map((id) => [id, (rareSkillSteps[id] ?? []).length]))).toEqual(RARE_STEPS);
});

describe("EX follows the level of the skill", () => {
  const only = (part: string, tier: number, effects: object[], exEffects: object[], exDescription = "It also lasts longer.") => {
    const one = skill("emberoth", part, tier);
    Object.assign(one, { target: "oneEnemy", effects, exEffects, exDescription });
    return readingFindings(world, PRACTICE).some(({ rule, detail }) => rule.startsWith("ex-") && detail.startsWith(one.id));
  };
  const strike = (strength: number) => ({ effect: "strike", strength });
  const slow = (strength: number, turns: number) => ({ effect: "speed", direction: "down", strength, turns });
  test.each([
    ["a common hit that grows by 15 in 100", 1, [strike(20)], [strike(23)], false],
    ["a common hit that grows by more", 1, [strike(20)], [strike(24)], true],
    ["a very small number that grows by 1", 1, [strike(4)], [strike(5)], false],
    ["a common skill that lasts longer", 1, [slow(20, 2)], [slow(22, 3)], true],
    ["an uncommon one that lasts one round longer, and grows a little", 2, [slow(20, 2)], [slow(23, 3)], false],
    ["an uncommon one that lasts two rounds longer", 2, [slow(20, 2)], [slow(20, 4)], true],
    ["an uncommon one that only grows", 2, [slow(20, 2)], [slow(23, 2)], true],
    ["an uncommon one that slows a little for a short time", 2, [strike(20)], [strike(20), slow(15, 2)], false, "It slows too."],
    ["an uncommon one that slows a lot", 2, [strike(20)], [strike(20), slow(30, 2)], true, "It slows too."],
    ["a rare one with a new effect", 3, [strike(40)], [strike(50), slow(30, 3)], false, "It slows too."],
    ["a rare one with only bigger numbers", 3, [strike(40)], [strike(50)], true],
  ] as [string, number, object[], object[], boolean, string?][])("%s", (_what, tier, effects, exEffects, isWrong, words) => {
    expect(only("mantle", tier, effects, exEffects, words)).toBe(isWrong);
  });
});

test("the locked list has 108 cards, 28 body parts and the boss, and the common cards come first", () => {
  const orders = pictureOrders(world);
  const count = (is: (order: (typeof orders)[number]) => boolean) => orders.filter(is).length;
  expect([orders.length, count(({ what }) => what === "card"), count(({ what }) => what === "part"), count(({ what }) => what === "boss")]).toEqual([137, 108, 28, 1]);
  expect(orders.map(({ number }) => number)).toEqual(orders.map((_, i) => i + 1));
  expect(orders.slice(0, 48).every(({ level, what }) => level === "common" && what === "card")).toBe(true);
  expect([...new Set(orders.map(({ level }) => level))]).toEqual(["common", "uncommon", "rare", "ultra", "boss", undefined]);
  const files = orders.flatMap((order) => Object.values(order.files));
  expect([files.length, new Set(files).size]).toEqual([151, 151]);
  for (const { what, does, description, effects } of orders) expect(Boolean(description) && (what === "boss" || Boolean(does && effects))).toBe(true);
});

test("a suggestion starts with the skill that hits harder, and the others make it true", async () => {
  // Made-up results: everything wins 70, so what is suggested depends only on what is tried.
  const seventy: Play = async (_candidate, jobs) => Object.fromEntries(jobs.map((job) => [`combination ${"which" in job ? job.which : 0}`, [700, 1_000]]));
  const payoff = skill("emberoth", "arms", 1);
  payoff.strongerIf = { who: "target", has: "burn", makes: "hit", byPercent: 40 };
  for (const one of allSkills(world)) if (one !== payoff) delete one.strongerIf;
  // One other skill of its class sets enemies on fire, and can stand on the same creature.
  Object.assign(skill("emberoth", "tail", 1), { target: "oneEnemy", effects: [{ effect: "damageOverTime", kind: "burn", strength: 10, turns: 3 }] });
  const suggested = await suggestCombinations(world, seventy);
  expect(suggested.map(({ combination }) => combination[0][0])).toEqual([payoff.id]);
  expect(suggested[0].winsInAHundred).toBe(70);
  const helpers = suggested[0].combination.flat().filter((id) => id !== payoff.id);
  const burns = allSkills(world).filter(({ effects }) => effects.some((effect) => effect.effect === "damageOverTime" && effect.kind === "burn")).map(({ id }) => id);
  expect(helpers.length).toBeGreaterThan(0);
  for (const id of helpers) expect(burns).toContain(id);
});

test("tuning a class that is far too strong never takes a number far from the one that was written, however often it is tuned", async () => {
  const numbers = ({ classes }: Pick<Candidate, "classes">) =>
    classes.find(({ id }) => id === "thalune")!.skills.flatMap(({ effects }) => effects.map((effect) => ("strength" in effect ? effect.strength : 1)));
  const written = numbers(world);
  const total = (list: number[]) => list.reduce((sum, one) => sum + one, 0);
  // Made-up results: Thalune wins 90 in 100, and only a very big change would bring that down.
  const farTooStrong: Play = async (candidate) => {
    const wins = Math.round(9_000 + 1_500 * Math.log(total(numbers(candidate as Candidate)) / total(written)));
    return { ...goodCounts(), "class thalune": [wins, 10_000] };
  };
  let last: TunedNumbers = {};
  for (let time = 0; time < 3; time += 1) {
    const first = asWritten(world.classes, last);
    world = await tune(world, farTooStrong, () => {}, first);
    last = rememberTuning(first, world.classes);
    const tuned = numbers(world);
    expect(total(tuned)).toBeLessThan(total(written));
    tuned.forEach((now, i) => {
      expect(now).toBeGreaterThanOrEqual(Math.floor(written[i] / MOST_TIMES));
      expect(now).toBeLessThanOrEqual(Math.ceil(written[i] * MOST_TIMES));
    });
  }
  // A number that somebody changes afterwards counts as written now, and the others do not.
  const place = written.findIndex((number) => number !== 1);
  const byHand = world.classes.find(({ id }) => id === "thalune")!.skills.flatMap(({ effects }) => effects)[place] as { strength: number };
  byHand.strength += 40;
  expect(numbers({ classes: asWritten(world.classes, last) })).toEqual(written.map((number, i) => (i === place ? byHand.strength : number)));
});

test("tuning never takes away what EX makes bigger on a common skill", async () => {
  const common = allSkills(world).filter(({ classId, tier }) => classId === "thalune" && tier === 1);
  // So small that both numbers stop at the same bound.
  for (const one of common) {
    one.effects = [{ effect: "heal", strength: 12 }];
    one.exEffects = [{ effect: "heal", strength: 13 }];
  }
  const farTooStrong: Play = async () => ({ ...goodCounts(), "class thalune": [9_000, 10_000], ...Object.fromEntries(common.map(({ id }) => [`skill ${id}`, [9_000, 10_000]])) });
  const tuned = allSkills(await tune(world, farTooStrong, () => {})).filter(({ id }) => common.some((one) => one.id === id));
  for (const { effects, exEffects } of tuned) expect((exEffects[0] as { strength: number }).strength).toBeGreaterThan((effects[0] as { strength: number }).strength);
});

test("tuning never makes a hit on one enemy weaker than the plain attack", async () => {
  const hits = allSkills(world).filter(({ classId, rare }) => classId === "thalune" && !rare);
  for (const one of hits) {
    one.target = "oneEnemy";
    one.effects = [{ effect: "strike", strength: 14 }];
    one.exEffects = [{ effect: "strike", strength: 16 }];
  }
  const farTooStrong: Play = async () => ({ ...goodCounts(), "class thalune": [9_000, 10_000], ...Object.fromEntries(hits.map(({ id }) => [`skill ${id}`, [9_000, 10_000]])) });
  const tuned = allSkills(await tune(world, farTooStrong, () => {})).filter(({ id }) => hits.some((one) => one.id === id));
  for (const { effects } of tuned) expect((effects[0] as { strength: number }).strength).toBeGreaterThan(STARTING_BATTLE_SETTINGS.plainAttackStrength);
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
