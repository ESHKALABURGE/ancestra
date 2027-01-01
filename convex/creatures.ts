import { ConvexError, v } from "convex/values";
import {
  BODY_PARTS,
  LONGEST_CREATURE_NAME,
  type BodyPart,
  type Creature,
  type CreatureSkill,
  type SkillEffect,
} from "../packages/contracts/src/index.ts";
import type { Stats } from "../packages/game-rules/src/battle/damage.ts";
import {
  attackBonusPercent,
  classAndStats,
  STARTING_CREATURE_STAT_SETTINGS,
  WANDERYN_CLASS_ID,
} from "../packages/game-rules/src/creature/class-and-stats.ts";
import { STARTING_EX_SETTINGS } from "../packages/game-rules/src/ex/ex-progress.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { classList, gameClasses, skillById } from "./theWorld";
import { creatureLocks } from "./creatureLock";
import { isHidden } from "../packages/game-rules/src/discovery/discovery.ts";
import { knownTo, skillDetails, withOrigin, type SkillDetails, type SkillWithOrigin } from "./discovery";
import { pictureLinks, skillsOn, type PictureLinks } from "./pictures";
import { findPlayer, playerForChange } from "./session";
import { teamOf } from "./team";

/** What a creature of no class is called (docs/design/creatures.md section 1.3). */
export const WANDERYN_NAME = "Wanderyn";

/** One body part of a creature in the collection. */
export interface CollectionPart {
  part: BodyPart;
  skillId: string;
  /**
   * The skill on this part, with what it does for this creature, how it looks and where it comes from.
   * `basicEffects` has the skill's own numbers, for where it is shown as a skill and not as this creature's. Left out
   * when they are the same.
   * Null when the class list has no such skill for this part.
   */
  skill: (SkillWithOrigin & { basicEffects?: SkillEffect[] }) | null;
  ex: boolean;
  exPoints: number;
  /** The points a gene needs to become EX. */
  exPointsNeeded: number;
}

interface Listed {
  id: Id<"creatures">;
  /** The name the player gave it. Left out until they give one. */
  name?: string;
  origin: Creature["origin"];
  /** The four parts, in body-part order: crown, arms, mantle, tail. */
  parts: CollectionPart[];
  /** Why the player cannot use it now, with the total level it needs (convex/creatureLock.ts). Null when they can. */
  locked: string | null;
  /** Its place in the player's team: 1 for the first creature, then 2, then 3. Null when it is not in the team. */
  teamPosition: number | null;
  /** A rare skill that came with it when it hatched, for the player to take or pass. Left out when there is none. */
  rareOffer?: { part: BodyPart; skillId: string; skill: SkillDetails };
}

/** A creature whose class, purity and stats could be worked out from its genes. */
export interface ReadableCreature extends Listed {
  readable: true;
  /** The id of its class, or `WANDERYN_CLASS_ID`. */
  classId: string;
  /** The name of its class, or "Wanderyn". */
  className: string;
  /** How many of the four parts come from its class. 0 for a Wanderyn. */
  matchingParts: number;
  /** The share of the four parts that match, from 0 to 1. */
  purity: number;
  /** The five stats. `luck` is the chance of a lucky hit, from 0 to 1. */
  stats: Stats;
  /** The share of the damage it deals that heals its team, from 0 to 1. Above 0 only for a Thalune. */
  teamHealingShare: number;
  /**
   * Why the damage on its cards is not what the same skill does elsewhere: how much its class raises its Attack, in
   * percent (0 when it does not), and one number of its own skills as it is written and as this creature does it.
   * `example` is null when every number is the same.
   */
  ownNumbers?: { attackBonus: number; example: { from: number; to: number } | null };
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
  locked: string | null,
  links: PictureLinks,
): CollectionCreature {
  const skillOf = (part: BodyPart) => {
    const found = skills.get(row.genes[part].skillId);
    return found?.part === part ? found : undefined;
  };
  const known = BODY_PARTS.every(skillOf) ? classAndStats(row.genes, classList(), STARTING_CREATURE_STAT_SETTINGS) : null;
  const parts = BODY_PARTS.map((part): CollectionPart => {
    const gene = row.genes[part];
    const skill = skillOf(part);
    return {
      part,
      skillId: gene.skillId,
      skill: skill ? { ...withOrigin(skill, skillDetails(skill, gene.ex, links, known?.stats)), ...basicOf(skill, gene.ex, known?.stats) } : null,
      ex: gene.ex,
      exPoints: gene.exPoints,
      exPointsNeeded: STARTING_EX_SETTINGS.pointsNeeded,
    };
  });
  const offered = row.rareOffer && skills.get(row.rareOffer.skillId);
  const rareOffer = offered && { part: offered.part, skillId: offered.id, skill: skillDetails(offered, false, links, known?.stats) };
  const listed: Listed = { id: row._id, name: row.name, origin: row.origin, parts, locked, teamPosition, ...(rareOffer && { rareOffer }) };
  if (!known) return { ...listed, readable: false };

  const { classId, matchingParts, purity, stats, teamHealingShare } = known;
  const className =
    classId === WANDERYN_CLASS_ID ? WANDERYN_NAME : (classList().find((c) => c.id === classId)?.name ?? classId);
  const ownNumbers = { attackBonus: attackBonusPercent(known, STARTING_CREATURE_STAT_SETTINGS), example: firstOwnNumber(parts) };
  return { ...listed, readable: true, classId, className, matchingParts, purity, stats, teamHealingShare, ownNumbers };
}

/** The skill's own numbers, when this creature does something else with it. */
function basicOf(skill: CreatureSkill, ex: boolean, stats: Stats | undefined): { basicEffects?: SkillEffect[] } {
  const basic = skillDetails(skill, ex).effects;
  const own = skillDetails(skill, ex, undefined, stats).effects;
  return own.some((effect, place) => strengthOf(effect) !== strengthOf(basic[place])) ? { basicEffects: basic } : {};
}
const strengthOf = (effect: SkillEffect | undefined) => (effect && "strength" in effect ? effect.strength : null);

/** The first number on its cards that is this creature's own: what is written on the skill, and what it does with it. */
function firstOwnNumber(parts: readonly CollectionPart[]): { from: number; to: number } | null {
  for (const { skill } of parts) {
    for (const [place, effect] of (skill?.effects ?? []).entries()) {
      const [from, to] = [strengthOf(skill?.basicEffects?.[place]), strengthOf(effect)];
      if (from !== null && to !== null && from !== to) return { from, to };
    }
  }
  return null;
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
    const skills = skillById();
    const team = (await teamOf(ctx, player)).map((row) => row._id);
    const lockOf = await creatureLocks(ctx, player);
    /** 1, 2 or 3 for a creature in the team, and null for any other. */
    const teamPosition = (row: Doc<"creatures">) => (team.includes(row._id) ? team.indexOf(row._id) + 1 : null);
    const kept = rows.filter((row) => row.releasedAt === undefined);
    // Owning a creature is one way to discover its skills (D-75), so nothing on these is ever hidden.
    const links = await pictureLinks(player, [...skillsOn(kept), ...kept.flatMap(({ rareOffer }) => skills.get(rareOffer?.skillId ?? "") ?? [])], await knownTo(ctx, player));
    return kept
      .sort((a, b) => b.createdAt - a.createdAt || b._creationTime - a._creationTime)
      .map((row) => asListed(row, skills, teamPosition(row), lockOf(row), links));
  },
});

/** A skill the player has discovered, on whichever creature they saw it. */
export interface DiscoveredSkill {
  skillId: string;
  part: BodyPart;
  /** True when only the EX version was discovered: then it is that one's card. */
  ex: boolean;
  skill: SkillDetails;
}

/** What the player knows of all the skills there are (docs/design/battle.md 5.4). */
export interface SkillBook {
  discovered: DiscoveredSkill[];
  /**
   * How many skills each class has for each body part, discovered or not. This is all that is said about a skill the
   * player has not discovered: nothing here tells which one is missing, or that a rare one is.
   */
  count: Record<string, Record<BodyPart, number>>;
}

/** The skills side of the collection. It reads the list of what was discovered (convex/discovery.ts) and saves nothing. */
export const skillBook = query({
  args: {},
  handler: async (ctx): Promise<SkillBook | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const known = await knownTo(ctx, player);
    // The ultra skills have no page. Nothing but a fight or an echo ever tells of them.
    const all = gameClasses().flatMap(({ skills }) => skills);
    const versionOf = ({ id }: CreatureSkill) => [false, true].find((ex) => !isHidden({ skillId: id, ex }, known));
    const seen = all.flatMap((skill) => {
      const ex = versionOf(skill);
      return ex === undefined ? [] : [{ skill, ex }];
    });
    const links = await pictureLinks(player, seen.map(({ skill }) => skill), known);
    return {
      discovered: seen.map(({ skill, ex }) => ({ skillId: skill.id, part: skill.part, ex, skill: skillDetails(skill, ex, links) })),
      count: Object.fromEntries(
        gameClasses().map(({ id, skills }) => [
          id,
          Object.fromEntries(BODY_PARTS.map((part) => [part, skills.filter((skill) => skill.part === part).length])) as Record<BodyPart, number>,
        ]),
      ),
    };
  },
});

const NOT_YOURS = "You can only name your own creatures.";
const RELEASED = "You have released that creature, so it cannot be named.";
const TOO_LONG = `Use a name of at most ${LONGEST_CREATURE_NAME} letters.`;
export const HIDDEN_CHARACTERS = "A name has to be one line, with no hidden characters.";
const KEPT_CHARACTERS = "A name cannot have a question mark or round brackets in it.";

/** Control characters, line breaks, and marks that cannot be seen, such as one that turns the text around. */
export const NOT_ALLOWED = /[\p{C}\p{Zl}\p{Zp}]/u;
/**
 * What the screens themselves say things with: "?" is a skill the player has not discovered (docs/design/battle.md
 * 5.2), and the class stands in brackets after a name. A name with one of these could pass for either.
 */
const KEPT_FOR_THE_SCREENS = /[?()\u061F\u2753\u2754]/u;
/** Everything that takes up no ink: spaces, and letters that are drawn as nothing. */
export const BLANK = /[\s\p{Default_Ignorable_Code_Point}\u2800]/gu;

/**
 * Gives one of the signed-in player's creatures a name, changes it, or takes it away: a name with nothing to see
 * in it means no name. The browser sends what was typed, and everything is checked here.
 */
export const rename = mutation({
  args: { creatureId: v.id("creatures"), name: v.string() },
  handler: async (ctx, { creatureId, name: typed }): Promise<void> => {
    const player = await playerForChange(ctx);
    const creature = await ctx.db.get(creatureId);
    // A creature that does not exist and one that is someone else's get the same answer, so nobody can probe for ids.
    if (!creature || creature.ownerId !== player._id) throw new ConvexError(NOT_YOURS);
    if (creature.releasedAt !== undefined) throw new ConvexError(RELEASED);
    if (NOT_ALLOWED.test(typed)) throw new ConvexError(HIDDEN_CHARACTERS);
    // Read in its plainest form too, so a wide or small "?" counts as one.
    if (KEPT_FOR_THE_SCREENS.test(typed.normalize("NFKC"))) throw new ConvexError(KEPT_CHARACTERS);
    const name = typed.trim();
    if (name.length > LONGEST_CREATURE_NAME) throw new ConvexError(TOO_LONG);
    await ctx.db.patch(creatureId, { name: name.replace(BLANK, "") === "" ? undefined : name });
  },
});

/**
 * The names these creatures have now, by id. One with no name is left out. A battle and a match read names here
 * each time they are shown and never save them, so one that was saved before names existed works the same.
 */
export async function namesOf(ctx: Pick<QueryCtx, "db">, ids: readonly Id<"creatures">[]): Promise<Map<string, string>> {
  const rows = await Promise.all(ids.map((id) => ctx.db.get(id)));
  return new Map(rows.flatMap((row) => (row?.name === undefined ? [] : [[row._id, row.name] as const])));
}
