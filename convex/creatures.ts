import { BODY_PARTS, type BodyPart, type Creature, type CreatureSkill, type SkillEffect } from "../packages/contracts/src/index.ts";
import type { Stats } from "../packages/game-rules/src/battle/damage.ts";
import {
  classAndStats,
  STARTING_CREATURE_STAT_SETTINGS,
  WANDERYN_CLASS_ID,
} from "../packages/game-rules/src/creature/class-and-stats.ts";
import { STARTING_EX_SETTINGS } from "../packages/game-rules/src/ex/ex-progress.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { CLASSES } from "./classes";
import { skillWords, type SkillWords } from "./discovery";
import { findPlayer } from "./session";
import { teamOf } from "./team";

/** What a creature of no class is called (docs/design/creatures.md section 1.3). */
export const WANDERYN_NAME = "Wanderyn";

/** One body part of a creature in the collection. */
export interface CollectionPart {
  part: BodyPart;
  skillId: string;
  /**
   * The skill on this part, with what it does for this creature: the EX version's effects once the gene is EX.
   * Null when the class list has no such skill for this part.
   */
  skill: ({ name: string; effects: SkillEffect[] } & SkillWords) | null;
  ex: boolean;
  exPoints: number;
  /** The points a gene needs to become EX. */
  exPointsNeeded: number;
}

interface Listed {
  id: Id<"creatures">;
  origin: Creature["origin"];
  /** The five parts, in body-part order: crown, eyes, arms, mantle, tail. */
  parts: CollectionPart[];
  /** Its place in the player's team: 1 for the first creature, then 2, then 3. Null when it is not in the team. */
  teamPosition: number | null;
}

/** A creature whose class, purity and stats could be worked out from its genes. */
export interface ReadableCreature extends Listed {
  readable: true;
  /** The id of its class, or `WANDERYN_CLASS_ID`. */
  classId: string;
  /** The name of its class, or "Wanderyn". */
  className: string;
  /** How many of the five parts come from its class. 0 for a Wanderyn. */
  matchingParts: number;
  /** The share of the five parts that match, from 0 to 1. */
  purity: number;
  /** The five stats. `luck` is the chance of a lucky hit, from 0 to 1. */
  stats: Stats;
  /** The share of the damage it deals that heals its team, from 0 to 1. Above 0 only for a Thalune. */
  teamHealingShare: number;
}

/**
 * A creature with a gene whose skill is not in the class list for that part, for example a skill taken out of
 * the game after the creature was saved. It is still listed, so the player can see it is safe, but nothing
 * can be worked out for it until its skill is back.
 */
export interface UnreadableCreature extends Listed {
  readable: false;
}

export type CollectionCreature = ReadableCreature | UnreadableCreature;

/** A saved creature as the collection shows it. Class, purity and stats are worked out here, on every read (D-22). */
function asListed(
  row: Doc<"creatures">,
  skills: ReadonlyMap<string, CreatureSkill>,
  teamPosition: number | null,
): CollectionCreature {
  const parts = BODY_PARTS.map((part): CollectionPart => {
    const gene = row.genes[part];
    const found = skills.get(gene.skillId);
    const skill = found?.part === part ? found : undefined;
    return {
      part,
      skillId: gene.skillId,
      skill: skill ? { name: skill.name, ...skillWords(skill, gene.ex), effects: gene.ex ? skill.exEffects : skill.effects } : null,
      ex: gene.ex,
      exPoints: gene.exPoints,
      exPointsNeeded: STARTING_EX_SETTINGS.pointsNeeded,
    };
  });
  const listed: Listed = { id: row._id, origin: row.origin, parts, teamPosition };
  if (parts.some((part) => part.skill === null)) return { ...listed, readable: false };

  const { classId, matchingParts, purity, stats, teamHealingShare } = classAndStats(
    row.genes,
    CLASSES,
    STARTING_CREATURE_STAT_SETTINGS,
  );
  const className =
    classId === WANDERYN_CLASS_ID ? WANDERYN_NAME : (CLASSES.find((c) => c.id === classId)?.name ?? classId);
  return { ...listed, readable: true, classId, className, matchingParts, purity, stats, teamHealingShare };
}

/**
 * The signed-in player's own creatures that they have not released, newest first.
 * Null when nobody is signed in or they have no player yet. Nobody can ask for another player's creatures:
 * the owner is always whoever is asking.
 */
export const list = query({
  args: {},
  handler: async (ctx): Promise<CollectionCreature[] | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const rows = await ctx.db
      .query("creatures")
      .withIndex("by_owner", (q) => q.eq("ownerId", player._id))
      .collect();
    const skills = new Map(CLASSES.flatMap((creatureClass) => creatureClass.skills).map((skill) => [skill.id, skill]));
    const team = (await teamOf(ctx, player)).map((row) => row._id);
    /** 1, 2 or 3 for a creature in the team, and null for any other. */
    const teamPosition = (row: Doc<"creatures">) => (team.includes(row._id) ? team.indexOf(row._id) + 1 : null);
    return rows
      .filter((row) => row.releasedAt === undefined)
      .sort((a, b) => b.createdAt - a.createdAt || b._creationTime - a._creationTime)
      .map((row) => asListed(row, skills, teamPosition(row)));
  },
});
