import lockedRegion from "../content/regions/locked-region.json";
import region1 from "../content/regions/region-1.json";
import region2 from "../content/regions/region-2.json";
import { BODY_PARTS, type Creature, type CreatureSkill } from "../packages/contracts/src/index.ts";
import { costOf } from "../packages/game-rules/src/battle/moves.ts";
import { STARTING_BATTLE_SETTINGS } from "../packages/game-rules/src/battle/settings.ts";
import type { BossEncounter } from "../packages/game-rules/src/encounter/boss-encounter.ts";
import type { EncounterTable } from "../packages/game-rules/src/encounter/wild-group.ts";
import { PLACEHOLDER_BOSS } from "../packages/game-rules/src/placeholders/placeholder-boss.ts";
import { TEST_CLASSES } from "./test.classes";

// FOR TESTS ONLY. NOT REAL GAME CONTENT, and nothing of any real season.
//
// A made-up world to seal with a key made in the test (#520). Everything that must stay secret has the word "hushed" in
// it, in its id and in its name, so a test can search everything a browser was sent for that one word. The map layouts
// are the practice world's own, except that the boss stands on another map. Nothing here was designed.

/** The word in everything of this world that a player has to find first. */
export const SECRET = /hushed/i;

/** The names of the body parts an ordinary skill reuses. They look like the practice world's: real words, but not the skill's. */
const pictureOf = ({ classId, part, id }: CreatureSkill) => `old-${classId.split("-")[1]}-${part}-${id.split("-").at(-1)}`;

let made = 0;
const withPicture = (skill: CreatureSkill): CreatureSkill => {
  const name = (what: string) => `p${(made += 1)}-${what}`;
  if (!skill.rare) return { ...skill, artAssetKey: pictureOf(skill), rarePictures: { card: name("a") } };
  return { ...skill, rarePictures: { card: name("a"), part: name("b"), ...(skill.part === "arms" ? { left: name("c"), right: name("d") } : {}) } };
};

const classes = TEST_CLASSES.map((one) => ({
  ...one,
  // A class's own name and story are public, so they do not have the word in them.
  id: one.id.replace("placeholder", "season"),
  name: one.name.replace("Placeholder", "Season"),
  skills: one.skills.map((skill) => withPicture({ ...skill, cost: costOf(skill, STARTING_BATTLE_SETTINGS), originStory: `Placeholder story of ${skill.name}.` })),
}));

/** One wild creature, always of the class "season-blue", which has a rare mantle skill. */
export const SEALED_TABLE: EncounterTable = {
  id: "region-1-land",
  // Region 2 has rare skills, which open in steps. The fights of these tests ask for this table by its id.
  regionId: "region-2",
  sharpness: 0,
  captureModifier: 0,
  exValue: 5,
  exGenes: 0,
  groupSizes: [{ size: 1, weight: 1 }],
  creatures: [{ classId: "season-blue", style: "guardian", weight: 1 }],
  rareSkillIds: ["placeholder-blue-mantle-5"],
};

/** The map the boss stands on here, and in the practice world. Both are in region 2. */
export const SEALED_BOSS_MAP = { x: 2, y: 2 };
const BOSS_REF = "placeholder-warden";

const regions = [region1, region2, lockedRegion].map((region) => ({
  ...region,
  ...(region.access.kind === "gated" ? { access: { ...region.access, bossRef: BOSS_REF } } : {}),
  maps: region.maps.map((map) => {
    const { boss: _practiceBoss, ...rest } = map as typeof map & { boss?: unknown };
    const here = region.id === "region-2" && map.map.x === SEALED_BOSS_MAP.x && map.map.y === SEALED_BOSS_MAP.y;
    return {
      ...rest,
      ...(here ? { boss: { tile: map.entrance, bossRef: BOSS_REF } } : {}),
      landmarks: [{ x: map.map.x, y: map.map.y, kind: "sun_shrine_arch", label: `Placeholder sight of ${region.id} ${map.map.x} ${map.map.y}` }],
    };
  }),
}));

/** A sealed boss is held to the real limits. The placeholder boss fits them with EX helpers and a weaker skill of its own. */
const boss: BossEncounter = {
  ...PLACEHOLDER_BOSS,
  id: BOSS_REF,
  picture: "p0-boss",
  exValue: 8,
  creatures: PLACEHOLDER_BOSS.creatures.map((creature) =>
    creature.role === "boss"
      ? creature
      : { ...creature, genes: Object.fromEntries(BODY_PARTS.map((part) => [part, { ...creature.genes[part], ex: true }])) as Creature["genes"] },
  ),
  ownSkills: PLACEHOLDER_BOSS.ownSkills.map((skill) =>
    withPicture({ ...skill, rare: false, effects: [{ effect: "sweep", strength: 15 }], exEffects: [{ effect: "sweep", strength: 18 }] }),
  ),
};

/** One ultra skill for each part, made from the rare skills above. */
const ultras = {
  ...classes[0],
  id: "ultra",
  name: "Ultra",
  skills: BODY_PARTS.map((part) =>
    withPicture({ ...classes[0].skills[0], id: `placeholder-ultra-${part}`, name: `Placeholder Ultra ${part}`, classId: "ultra", part, tier: 3, rare: true, artAssetKey: undefined, originStory: undefined }),
  ),
};

/** Every class id is public, and every other made-up word is secret. */
const secretly = <T>(content: T): T =>
  JSON.parse(
    JSON.stringify(content)
      .replaceAll(/placeholder-(red|blue|green)"/g, 'season-$1"')
      .replaceAll("placeholder", "hushed")
      .replaceAll("Placeholder", "Hushed"),
  ) as T;

/** The world as the season's secret session would hand it to the seal tool. */
export const MADE_UP_WORLD = secretly({ classes, ultras, regions, encounterTables: [SEALED_TABLE], bosses: [boss] });

/** A skill of this world, by its made-up practice name, such as "blue-mantle-5". */
export const sealedSkill = (short: string): CreatureSkill =>
  MADE_UP_WORLD.classes.flatMap(({ skills }) => skills).find(({ id }) => id === `hushed-${short}`)!;

/** Five genes of one class of this world: the first skill of each part, with the changes given. */
export const sealedGenes = (colour: string, change: Partial<Record<keyof Creature["genes"], string>> = {}) =>
  Object.fromEntries(
    BODY_PARTS.map((part) => [part, { skillId: `hushed-${change[part] ?? `${colour}-${part}-1`}`, ex: false, exPoints: 0 }]),
  ) as Creature["genes"];
