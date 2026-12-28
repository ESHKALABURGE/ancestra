import { v } from "convex/values";
import { BODY_PARTS, type BodyPart, type Creature } from "../packages/contracts/src/index.ts";
import { childrenOf, familyOf, partOrigins, type PartOrigin, type Relative, type SkillsOn } from "../packages/game-rules/src/breeding/family.ts";
import { STARTING_DISCOVERY_SETTINGS, whatIsKnown } from "../packages/game-rules/src/discovery/discovery.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { classOf } from "./breeding";
import { pictureLinks, skillLook, skillsOn, type SkillLook } from "./pictures";
import { findPlayer } from "./session";
import { skillById } from "./theWorld";

// The family tree of one creature: everybody it comes from and everybody that comes from it.
//
// - Only the player's own creatures, the released ones included: their rows are kept, so that a line never breaks.
//   Creatures cannot change hands. If a parent ever belongs to somebody else, all that is said is that it does.
// - One request reads the player's own creatures once and nothing more, however large the family is.
// - Every skill on them is discovered, because each of them is or was the player's (docs/design/battle.md 5.1).

/** The most ancestors, and the most descendants, that are sent. Those furthest away are left out first. */
export const LARGEST_FAMILY_SIDE = 400;

interface Placed {
  id: Id<"creatures">;
  side: "self" | "ancestor" | "descendant";
  /** How many generations away, on the longest line between the two and on the shortest. */
  most: number;
  fewest: number;
}

/** A creature in the family that is or was the player's own. */
export interface FamilyMember extends Placed {
  mine: true;
  /** The name the player gave it. Left out if they never did. */
  name?: string;
  /** Its class, or null while a skill of it is not in the game. */
  classId: string | null;
  className: string | null;
  origin: Creature["origin"];
  /** True when the player has let it go. */
  released: boolean;
  createdAt: number;
  /** Its two parents, the first one first. Empty when it was not bred. */
  parentIds: Id<"creatures">[];
  /** How many children it has had. */
  children: number;
  skillIds: SkillsOn;
  /** For each part, which parent has the same one. Null when it was not bred. */
  from: Record<BodyPart, PartOrigin> | null;
}

/** A parent that is somebody else's, or whose row is gone. */
export interface UnknownMember extends Placed {
  mine: false;
}

export interface FamilyView {
  id: Id<"creatures">;
  /** The creature itself first, then the others, the nearest first. */
  members: (FamilyMember | UnknownMember)[];
  /** How every skill in `members` is called and looks, once. One that is not in the game is left out. */
  skills: Record<string, { name: string; part: BodyPart; look: SkillLook }>;
  /** The whole family, also when not everybody is sent. */
  ancestors: number;
  descendants: number;
  /** How many of the descendants the player still has. */
  living: number;
  /** The longest line back, and the longest line on, in generations. */
  back: number;
  on: number;
}

const skillIdsOf = (genes: Doc<"creatures">["genes"]): SkillsOn =>
  Object.fromEntries(BODY_PARTS.map((part) => [part, genes[part].skillId])) as Record<BodyPart, string>;

/** Null when the creature is not the player's, does not exist, or nobody is signed in: the answer is the same. */
export const tree = query({
  args: { creatureId: v.id("creatures") },
  handler: async (ctx, { creatureId }): Promise<FamilyView | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const rows = await ctx.db
      .query("creatures")
      .withIndex("by_owner", (q) => q.eq("ownerId", player._id))
      .collect();
    const own = new Map<string, Doc<"creatures">>(rows.map((row) => [row._id, row]));
    if (!own.has(creatureId)) return null;

    const all = new Map<string, Relative>(rows.map((row) => [row._id, { id: row._id, parentIds: row.parentIds }]));
    const children = childrenOf(all.values());
    const kin = familyOf(creatureId, all, children);
    const side = (wanted: Placed["side"]) => kin.filter((one) => one.side === wanted);
    const [ancestors, descendants] = [side("ancestor"), side("descendant")];
    const sent = [...side("self"), ...ancestors.slice(0, LARGEST_FAMILY_SIDE), ...descendants.slice(0, LARGEST_FAMILY_SIDE)];

    const members = sent.map((one): FamilyMember | UnknownMember => {
      const placed: Placed = { ...one, id: one.id as Id<"creatures"> };
      const row = own.get(one.id);
      if (!row) return { ...placed, mine: false };
      const found = classOf(row.genes);
      const skillIds = skillIdsOf(row.genes);
      const [first, second] = row.parentIds.map((id) => own.get(id)?.genes).map((genes) => (genes ? skillIdsOf(genes) : null));
      return {
        ...placed,
        mine: true,
        name: row.name,
        classId: found?.classId ?? null,
        className: found?.className ?? null,
        origin: row.origin,
        released: row.releasedAt !== undefined,
        createdAt: row.createdAt,
        parentIds: row.parentIds,
        children: children.get(one.id)?.length ?? 0,
        skillIds,
        from: row.parentIds.length === 0 ? null : partOrigins(skillIds, first ?? null, second ?? null),
      };
    });

    const shown = skillsOn(sent.flatMap(({ id }) => own.get(id) ?? []));
    const known = whatIsKnown(player.discovered, rows.map(({ genes }) => genes), STARTING_DISCOVERY_SETTINGS);
    const links = await pictureLinks(player, shown, known);
    return {
      id: creatureId,
      members,
      skills: Object.fromEntries(shown.map((skill) => [skill.id, { name: skill.name, part: skill.part, look: skillLook(skillById().get(skill.id)!, links) }])),
      ancestors: ancestors.length,
      descendants: descendants.length,
      living: descendants.filter(({ id }) => own.get(id)?.releasedAt === undefined).length,
      back: ancestors.at(-1)?.most ?? 0,
      on: descendants.at(-1)?.most ?? 0,
    };
  },
});
