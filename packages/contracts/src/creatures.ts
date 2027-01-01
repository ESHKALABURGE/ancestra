import { z } from "zod";

const id = z.string().regex(/^[a-z0-9-]+$/);

/** The four body parts, one gene each (D-23). The eyes belong to the body and are no part. Names from Jason (pull request 190). */
export const BODY_PARTS = ["crown", "arms", "mantle", "tail"] as const;
export const bodyPart = z.enum(BODY_PARTS);
export type BodyPart = z.infer<typeof bodyPart>;

/** Who a skill targets (docs/design/battle.md, the menu of skill effects). */
export const TARGETS = ["oneEnemy", "allEnemies", "oneAlly", "allAllies", "self"] as const;

/** The most mana a creature can hold, so the most a skill can cost (docs/design/battle.md section 7.3). */
export const FULL_MANA = 10;
/** The most mana one use of a skill gives to one creature. */
export const MOST_MANA_GIVEN = 4;

const strength = z.number().positive();
const turns = z.number().int().positive();

/** The menu of skill effects, from Justin (docs/design/battle.md section 7). */
export const skillEffectSchema = z.discriminatedUnion("effect", [
  z.object({ effect: z.literal("strike"), strength }),
  z.object({ effect: z.literal("sweep"), strength }),
  z.object({ effect: z.literal("flurry"), strength, hits: z.number().int().min(2) }),
  z.object({ effect: z.literal("heal"), strength }),
  z.object({ effect: z.literal("shield"), strength, turns }),
  z.object({ effect: z.literal("recovery"), strength, turns }),
  z.object({
    effect: z.literal("damageOverTime"),
    strength,
    turns,
    /** Burn or poison, so the two can sit side by side (#374). Optional until Jason has labelled every skill that has one. */
    kind: z.enum(["burn", "poison"]).optional(),
  }),
  z.object({ effect: z.literal("stun") }),
  z.object({ effect: z.literal("provoke"), turns }),
  z.object({ effect: z.literal("speed"), direction: z.enum(["up", "down"]), strength, turns }),
  z.object({ effect: z.literal("invisible") }),
  z.object({ effect: z.literal("cleanse") }),
  z.object({ effect: z.literal("empowerExpose"), kind: z.enum(["empower", "expose"]), strength, turns }),
  /** Gives mana to the creature itself or to its side. Nothing takes mana away. */
  z.object({ effect: z.literal("mana"), strength: z.number().int().min(1).max(MOST_MANA_GIVEN) }),
]);
export type SkillEffect = z.infer<typeof skillEffectSchema>;

const one = skillEffectSchema;
/** One to four effects. Only a rare skill may have more than `MOST_ORDINARY_EFFECTS` (#373). */
const effects = z.union([z.tuple([one]), z.tuple([one, one]), z.tuple([one, one, one]), z.tuple([one, one, one, one])]);
export const MOST_ORDINARY_EFFECTS = 2;

/** What a combo makes stronger, and the effects on the skill that each one covers. */
export const COMBO_MAKES_STRONGER = {
  hit: ["strike", "sweep", "flurry"],
  heal: ["heal", "recovery"],
  shield: ["shield"],
} as const satisfies Record<string, readonly SkillEffect["effect"][]>;

/**
 * A combo: part of the skill is stronger when something is already true (docs/decisions/2026-12-28-skill-combos.md).
 * It is the same for the normal and the EX version. A key that is not listed here is refused, not ignored.
 */
export const strongerIfSchema = z.strictObject({
  /** Whose effects are looked at: the creature using the skill, or the one it is used on. */
  who: z.enum(["self", "target"]),
  /** The effect that creature must already have. */
  has: z.enum(["burn", "poison", "shield", "recovery", "speedUp", "speedDown", "empower", "expose", "stun", "provoke", "invisible"]),
  /** What gets stronger. The skill's other effects stay as they are. */
  makes: z.enum(["hit", "heal", "shield"]),
  /** How much stronger, in percent: 50 is half as much again. More than 100 is only for a boss's own skills. */
  byPercent: z.number().int().min(1).max(200),
});
export type StrongerIf = z.infer<typeof strongerIfSchema>;

/** One battle skill, which is also one visible body part (D-23). */
export const creatureSkillSchema = z
  .object({
    id,
    classId: id,
    part: bodyPart,
    name: z.string().min(1),
    /** What the skill does, in plain words for the player. Optional, so placeholder skills can leave it out. */
    description: z.string().min(1).optional(),
    /** What the EX version adds, in plain words. */
    exDescription: z.string().min(1).optional(),
    /** Where the skill comes from: a short story, flavor only. Optional, so files without one still pass. */
    originStory: z.string().min(1).optional(),
    /**
     * The picture it uses, by file name, when that is not its own id (#520). For a sealed world, whose ordinary skills
     * reuse the body parts of the practice world. Left out, its id names its picture.
     */
    artAssetKey: id.optional(),
    /**
     * The secret pictures of a sealed world's skill, by the names they are kept under in the server's private storage
     * (convex/pictures.ts). The names say nothing about the skill. Every skill has a card of its own. Only a rare one has
     * a body part of its own as well, and its arms are also cut into a left and a right hand.
     */
    rarePictures: z.strictObject({ card: id, part: id.optional(), left: id.optional(), right: id.optional() }).optional(),
    /** A whole number; 1 is the most common. The levels are Jason's (#136). */
    tier: z.number().int().min(1),
    /** A rare skill is found only in particular regions (D-28). */
    rare: z.boolean(),
    target: z.enum(TARGETS),
    /**
     * The mana it costs, the same for its EX version. Every file in content/classes/ says it: the content check
     * refuses one that does not. Left out on a skill made before mana, its rarity decides (`costOf` in the battle rules).
     */
    cost: z.number().int().min(0).max(FULL_MANA).optional(),
    effects,
    /** The slightly stronger EX version (D-25). */
    exEffects: effects,
    /** A combo, on the few skills that have one. */
    strongerIf: strongerIfSchema.optional(),
  })
  .superRefine((skill, ctx) => {
    if (skill.strongerIf) {
      const { who, makes } = skill.strongerIf;
      const problem = (message: string) => ctx.addIssue({ code: "custom", path: ["strongerIf"], message: `${skill.id}: ${message}` });
      const covered: readonly string[] = COMBO_MAKES_STRONGER[makes];
      if (![skill.effects, skill.exEffects].every((list) => list.some(({ effect }) => covered.includes(effect)))) {
        problem(`its combo makes a ${makes} stronger, so both versions need one`);
      }
      // The heal or shield lands on the user, and no single enemy was chosen to look at.
      if (who === "target" && skill.target === "allEnemies" && makes !== "hit") {
        problem(`a skill on every enemy has no one target that could make its ${makes} stronger`);
      }
    }
    if (skill.rare) return;
    for (const list of ["effects", "exEffects"] as const) {
      if (skill[list].length > MOST_ORDINARY_EFFECTS) {
        const message = `${skill.id} is not rare, so it may have at most ${MOST_ORDINARY_EFFECTS} effects`;
        ctx.addIssue({ code: "custom", path: [list], message });
      }
    }
  });
export type CreatureSkill = z.infer<typeof creatureSkillSchema>;

/** One class file in content/classes/. */
export const creatureClassSchema = z
  .object({
    id,
    name: z.string().min(1),
    theme: z.string().min(1),
    /** STAND-IN for #18: a named list, so Jason can change the stats without changing this shape. */
    bonus: z.record(z.string(), z.number()),
    skills: z.array(creatureSkillSchema),
  })
  .refine((c) => c.skills.every((skill) => skill.classId === c.id), {
    message: "Every skill in a class file must belong to that class",
  });
export type CreatureClass = z.infer<typeof creatureClassSchema>;

/** One gene of one creature: which skill it is, and how far it is towards EX (D-65). */
export const geneSchema = z.object({ skillId: z.string(), ex: z.boolean(), exPoints: z.number().min(0) });
export type Gene = z.infer<typeof geneSchema>;

/** The longest name a player can give a creature, in letters. The same as a player's own name. */
export const LONGEST_CREATURE_NAME = 24;

/**
 * One creature a player owns. Its class, purity and stats are worked out from its genes (D-22) and never saved,
 * so they can never disagree with them.
 */
export const creatureSchema = z
  .object({
    ownerId: z.string(),
    /** The name its owner gave it (#375). Left out until they give one. Never empty or only spaces. */
    name: z.string().trim().min(1).max(LONGEST_CREATURE_NAME).optional(),
    genes: z.object({ crown: geneSchema, arms: geneSchema, mantle: geneSchema, tail: geneSchema }),
    origin: z.enum(["starter", "captured", "bred"]),
    /** Both parents of a bred creature; empty for any other. */
    parentIds: z.union([z.tuple([]), z.tuple([z.string(), z.string()])]),
    /**
     * The ids of the regions it comes from (#429): the one it was caught in, or every region its parents come from.
     * Empty for a starter creature and its line. Left out only on a creature saved before #429 and not filled in yet.
     */
    regionIds: z.array(z.string().min(1)).optional(),
    /** How many times it has bred (pull request 214). */
    breedCount: z.number().int().min(0),
    createdAt: z.number(),
    /** Set when the player lets it go. The row is kept, so its offspring still know their parent. */
    releasedAt: z.number().optional(),
    /** A rare skill its owner may put on one part, or pass (breeding-ex.md 1.6). Left out when there is nothing to answer. */
    rareOffer: z.object({ part: bodyPart, skillId: z.string() }).optional(),
  })
  .refine((c) => (c.origin === "bred") === (c.parentIds.length === 2), {
    message: "A bred creature has two parents, and any other has none",
    path: ["parentIds"],
  })
  .refine((c) => !c.regionIds || c.origin === "bred" || c.regionIds.length === (c.origin === "captured" ? 1 : 0), {
    message: "A captured creature comes from one region, and a starter creature from none",
    path: ["regionIds"],
  })
  .refine((c) => !c.regionIds || new Set(c.regionIds).size === c.regionIds.length, {
    message: "A creature names each of its regions once",
    path: ["regionIds"],
  });
export type Creature = z.infer<typeof creatureSchema>;
