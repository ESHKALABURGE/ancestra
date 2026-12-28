import { resolve } from "node:path";
import { ALL_MAP_ATMOSPHERES } from "../../apps/web/src/screens/worldLandmarks/registry";
import type { CreatureSkill, SkillEffect } from "../../packages/contracts/src/index.ts";
import type { BossEncounter } from "../../packages/game-rules/src/encounter/boss-encounter";
import { readPractice, type Candidate } from "./candidate";
import { extensions } from "./skillRules";

// FOR TESTS ONLY. NOT REAL GAME CONTENT, and nothing of any real season.
//
// A world that passes every rule that needs no fights, so that a test can break one thing in it at a time. It is the
// practice world with other words, other pictures' names, and a few tiles moved. Nothing here was designed.

const ROOT = resolve(import.meta.dirname, "../..");
export const PRACTICE = readPractice(ROOT);
const BOSS_ID = "stand-in-boss";

/** The practice world has a few skills whose EX changes two things. Here only the first change stays. */
function oneExtension(effects: readonly SkillEffect[], exEffects: readonly SkillEffect[]): SkillEffect[] {
  const { added, grown } = extensions(effects, exEffects);
  if (added.length + grown.length === 1) return [...exEffects];
  let changed = false;
  return exEffects.map((ex, i) => {
    const before = effects[i];
    if (JSON.stringify(before) === JSON.stringify(ex) || !changed) {
      changed ||= JSON.stringify(before) !== JSON.stringify(ex);
      return ex;
    }
    return before;
  });
}

const hex = (number: number) => number.toString(16).padStart(8, "0");
let pictures = 0;
const picture = () => `p-${hex(0xa0000000 + (pictures += 1))}`;

const renamed = (skill: CreatureSkill): CreatureSkill => ({
  ...skill,
  id: `stand-in-${skill.id}`,
  name: `Stand-in ${skill.name}`,
  description: `Stand-in. ${skill.description}`,
  originStory: `Stand-in story of ${skill.name}.`,
  exEffects: oneExtension(skill.effects, skill.exEffects) as CreatureSkill["exEffects"],
  ...(skill.rare
    ? { rarePictures: { card: picture(), part: picture(), ...(skill.part === "arms" ? { left: picture(), right: picture() } : {}) } }
    : { artAssetKey: skill.id }),
});

const SWAP: Record<string, string> = { "=": "#", "#": "=", ".": "*", "*": "." };
/** Swaps some tiles for others that let a player through just as much, so a map is not the practice one. */
function moved(tiles: string[], kept: Set<string>): string[] {
  const grid = tiles.map((row) => [...row]);
  const all = grid.flatMap((row, y) => row.map((tile, x) => ({ x, y, tile }))).filter(({ x, y }) => !kept.has(`${x},${y}`));
  const [blocked, open, wild] = ["=#", ".", "*"].map((kinds) => all.filter(({ tile }) => kinds.includes(tile)));
  // As much wild growth comes as goes, so the number of fights stays the same.
  const pairs = open.slice(0, wild.length).flatMap((one, i) => [one, wild[i]]);
  for (const { x, y, tile } of [...blocked, ...pairs].slice(0, 40)) grid[y][x] = SWAP[tile];
  return grid.map((row) => row.join(""));
}

const lowest = (skills: CreatureSkill[], classId: string, part: string, tier: number) => skills.find((skill) => skill.classId === classId && skill.part === part && skill.tier === tier)!.id;

export function makeCandidate(): Candidate {
  const classes = PRACTICE.classes.map((one) => ({ ...one, skills: one.skills.map(renamed) }));
  const skills = classes.flatMap((one) => one.skills);
  const regions = PRACTICE.regions.map((region) => ({
    ...region,
    ...(region.access.kind === "gated" ? { access: { ...region.access, bossRef: BOSS_ID } } : {}),
    maps: region.maps.map((map) => {
      const landmarks = ALL_MAP_ATMOSPHERES.find(({ regionId, mapX, mapY }) => regionId === region.id && mapX === map.map.x && mapY === map.map.y)!.landmarks.map(({ x, y, kind }) => ({ x, y, kind, label: "A stand-in sight" }));
      return {
        ...map,
        ...(map.boss ? { boss: { ...map.boss, bossRef: BOSS_ID } } : {}),
        landmarks,
        tiles: moved(map.tiles, new Set(landmarks.map(({ x, y }) => `${x},${y}`))),
      };
    }),
  }));
  const boss = {
    id: BOSS_ID,
    sharpness: 0.6,
    captureModifier: 0,
    exValue: 8,
    creatures: ["emberoth", "gravorn", "briaroth"].map((classId, i) => ({
      role: i === 0 ? "boss" : "escort",
      style: ["hunter", "guardian", "disruptor"][i],
      genes: Object.fromEntries(["crown", "eyes", "arms", "mantle", "tail"].map((part) => [part, { skillId: lowest(skills, classId, part, 2), ex: i === 0, exPoints: 0 }])),
    })),
    ownSkills: [],
  } as unknown as BossEncounter;
  return {
    classes,
    regions,
    encounterTables: PRACTICE.encounterTables.map((table) => ({ ...table, rareSkillIds: table.rareSkillIds.map((id) => `stand-in-${id}`) })),
    bosses: [boss],
    combinations: [0, 1, 2].map((i) => [[skills[i * 25].id], [skills[i * 25 + 1].id]]),
    pictureDescriptions: Object.fromEntries(skills.filter(({ rare }) => rare).map(({ id }) => [id, "A stand-in description of a picture that nobody is going to draw."])),
  };
}
