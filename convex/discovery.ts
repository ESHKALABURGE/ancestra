import { BODY_PARTS, type BodyPart, type Creature, type CreatureSkill, type SkillEffect } from "../packages/contracts/src/index.ts";
import { STARTING_BATTLE_RULES } from "../packages/game-rules/src/battle/battle.ts";
import { costOf } from "../packages/game-rules/src/battle/moves.ts";
import type { Stats } from "../packages/game-rules/src/battle/damage.ts";
import { normalEffects, realNumbers, type NumberCause } from "../packages/game-rules/src/battle/real-numbers.ts";
import { STARTING_BATTLE_SETTINGS } from "../packages/game-rules/src/battle/settings.ts";
import { PLAIN_ATTACK_ID, type Battle, type BattleEvent, type BattleRules, type EffectKind } from "../packages/game-rules/src/battle/state.ts";
import {
  isHidden,
  revealedByOwning,
  STARTING_DISCOVERY_SETTINGS,
  whatIsKnown,
  withDiscovered,
  type Discovered,
  type Known,
} from "../packages/game-rules/src/discovery/discovery.ts";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { NO_LINKS, partLook, skillLook, type PartLook, type PictureLinks, type SkillLook } from "./pictures";
import { skillById } from "./theWorld";

// Undiscovered skills on the server (card #197). The design is docs/design/battle.md section 5 (D-75); section
// numbers below point there. The rules themselves are in packages/game-rules/src/discovery/.
//
// This file is the one place that:
// - saves what a player has discovered (`discover`), and
// - turns a skill into what a browser may be sent: the real card, or a "?" card (`skillCard` and the two
//   functions built on it), and hides any skill an event names that the player has not discovered (`eventsFor`).
// Every view that shows a creature that is not the viewer's own goes through here, so a hidden card can never
// reach a browser (5.4).
//
// What a player knows is their saved list (`discovered` on their row), plus every skill on a creature of
// theirs, plus what everyone knows from the start. The saved list is what makes a discovery last "for good"
// (5.1). The creatures are read as well so that a creature never needs a step of its own to count: a starter,
// or a creature owned before this was built, is known the moment it is the player's, and is written into the
// saved list the next time anything is saved for them. A creature they have released still counts: its row is
// kept, and it was theirs.
//
// Discovery gives nothing (5.5): the only thing ever written here is the `discovered` list on the player's row.

export { revealedByEvents, revealedByOwning } from "../packages/game-rules/src/discovery/discovery.ts";
export type { Discovered, Known };

/** The genes of every creature that is or was this player's, released or not. */
async function genesOwnedBy(ctx: Pick<QueryCtx, "db">, playerId: Id<"players">) {
  const rows = await ctx.db
    .query("creatures")
    .withIndex("by_owner", (q) => q.eq("ownerId", playerId))
    .collect();
  return rows.map((row) => row.genes);
}

/**
 * Everything this player knows, for a view to hide by. It reads and never saves, so a query can call it.
 * Call it once for each viewer and pass the answer to `skillCards` and `eventsFor`.
 */
export async function knownTo(ctx: Pick<QueryCtx, "db">, player: Pick<Doc<"players">, "_id" | "discovered">): Promise<Known> {
  return whatIsKnown(player.discovered, await genesOwnedBy(ctx, player._id), STARTING_DISCOVERY_SETTINGS);
}

/**
 * Saves what a player has discovered, and returns everything they now know.
 *
 * `found` is what they have just seen used: `revealedByEvents(events)` for a fight they are in. Leave it out
 * when they have gained a creature or one of their genes has become EX: every skill on a creature of theirs
 * is added on every call, so it is enough to call this after the creature is saved.
 *
 * The player's row is read again here, so it is safe to call more than once in one step, and with a copy of
 * the player that was loaded earlier. The list only ever grows. It is written once, and only when there is
 * something new. Nothing else is written.
 */
export async function discover(
  ctx: MutationCtx,
  player: Pick<Doc<"players">, "_id">,
  found: readonly Discovered[] = [],
): Promise<Known> {
  const saved = await ctx.db.get(player._id);
  if (!saved) throw new Error("There is no such player.");
  const owned = (await genesOwnedBy(ctx, saved._id)).flatMap(revealedByOwning);
  const discovered = withDiscovered(saved.discovered, [...owned, ...found]);
  if (discovered !== saved.discovered) await ctx.db.patch(saved._id, { discovered: [...discovered] });
  return whatIsKnown(discovered, [], STARTING_DISCOVERY_SETTINGS);
}

const effectsOf = (skill: CreatureSkill, ex: boolean): SkillEffect[] => (ex ? skill.exEffects : skill.effects);

/** What a skill does, in the plain words of its class file. A made-up test skill may have none. */
export interface SkillWords {
  description?: string;
  /** What the EX version adds. Sent only when the skill runs as EX, because that version is discovered separately. */
  exDescription?: string;
}

/** The words that may be sent wherever the skill's name is sent. */
export const skillWords = ({ description, exDescription }: CreatureSkill, ex: boolean): SkillWords => ({
  description,
  ...(ex ? { exDescription } : {}),
});

/**
 * What a browser is told about a skill the viewer may read, wherever it is shown: its name and words, what it does for
 * this creature (the EX version's effects once the gene is EX), whom it hits and how it looks. Its origin story is not
 * here, because a fight does not show it: the screens that do ask for `withOrigin`.
 *
 * Whom it hits and its look are always sent (convex/discovery.test.ts). They are optional here only so that the samples
 * in the screens' own tests may leave them out.
 */
export interface SkillDetails extends SkillWords, Partial<SkillLook> {
  name: string;
  target?: CreatureSkill["target"];
  /** The mana it costs (docs/design/battle.md 7.2). The EX version costs the same. Optional here for the same reason. */
  cost?: number;
  /** With the numbers of the creature that has it, when `skillDetails` was given its stats. */
  effects: SkillEffect[];
}
/**
 * `stats` are those of the creature that has the skill: the numbers are then what it really does with it, against an
 * ordinary Defense (packages/game-rules/src/battle/real-numbers.ts). Without them they are the skill's own.
 */
export const skillDetails = (skill: CreatureSkill, ex: boolean, links: PictureLinks = NO_LINKS, stats?: Stats) => ({
  name: skill.name,
  ...skillWords(skill, ex),
  target: skill.target,
  cost: costOf(skill, STARTING_BATTLE_SETTINGS),
  effects: stats ? normalEffects(stats, effectsOf(skill, ex), STARTING_BATTLE_RULES) : effectsOf(skill, ex),
  ...skillLook(skill, links),
}) satisfies SkillDetails;

/** The same, with where the skill comes from. Only for a player's own creature: its skills are always discovered (5.1). */
export type SkillWithOrigin = SkillDetails & Pick<CreatureSkill, "originStory">;
export const withOrigin = (skill: CreatureSkill, details: SkillDetails): SkillWithOrigin =>
  skill.originStory === undefined ? details : { ...details, originStory: skill.originStory };

/** A skill card the viewer may read in a fight or a draft. The plain attack is not a gene, so it has no look. */
export interface ShownSkillCard extends SkillWords, Partial<SkillLook> {
  /** Never set on a card that is shown. It is here so the two kinds of card can be told apart. */
  hidden?: false;
  skillId: string;
  name: string;
  /** The body part it sits on. Null for the plain attack, which is not a gene. */
  part: BodyPart | null;
  /** True when it is the EX version. `effects` are then the EX version's. */
  ex: boolean;
  target: CreatureSkill["target"];
  /** The mana it costs, 0 for the plain attack. */
  cost: number;
  /** What it does for this creature right now, before chance and luck and against an ordinary Defense. */
  effects: SkillEffect[];
  /** Only while something on the creature changes those numbers: what they normally are, and why they are not. */
  changed?: ChangedNumbers;
}

/** Why the numbers on a card are not the creature's normal ones. */
export interface ChangedNumbers {
  normal: SkillEffect[];
  causes: ChangeCause[];
}
/** One thing that changes them, and by how many percent. `skill` is the name of the skill that put it there. */
export type ChangeCause =
  | { kind: "empower"; percent: number; skill?: string }
  | { kind: "combo"; percent: number; has: EffectKind; skill?: string }
  | { kind: "classEffect"; percent: number; effectId: string }
  | { kind: "region"; percent: number };

/**
 * A "?" card: a skill the viewer has not discovered (5.2). It says which body part of the creature it is and how that
 * part looks, and nothing about the skill: no id, no name, no words, no origin story, no version, no target, no effects
 * and no cost. A skill's id is made of readable words, so it would give the name away, and is never sent.
 */
export interface HiddenSkillCard {
  hidden: true;
  /**
   * A stand-in for the skill's id, made only from the creature and the body part. It is the same for as long
   * as the card is hidden, so a screen can use it to tell cards apart, and an event can point at the card.
   */
  key: string;
  part: BodyPart;
  /** How the part looks on the creature, which is never hidden (5.2). Left out when the game does not know the skill. */
  partVisual?: PartLook;
}

export type SkillCard = ShownSkillCard | HiddenSkillCard;

/** The numbers of a card, in place of the ones written on the skill. */
export type CardNumbers = Pick<ShownSkillCard, "effects" | "changed">;
/** What a creature in a battle really does with one of its skills, or with the plain attack, as one viewer may be told it. */
export type NumbersInBattle = (creatureId: string, skillId: string) => CardNumbers;

/**
 * The numbers for every card in one battle. A skill is named as a cause only to a viewer who may read it. One that was
 * used is always discovered (5.3), so this is the last check, as in `eventsFor`.
 */
export const numbersIn =
  (battle: Battle, rules: BattleRules, known: Known, viewerSide: string): NumbersInBattle =>
  (creatureId, skillId) => {
    const { effects, normal, causes } = realNumbers(battle, creatureId, skillId, rules);
    if (causes.length === 0) return { effects };
    const nameOf = (by: { byId: string; skillId: string | null }): { skill?: string } => {
      const user = battle.fighters.find(({ id }) => id === by.byId);
      const skill = user?.skills.find(({ id }) => id === by.skillId);
      const ex = skill !== undefined && (user?.exSkillIds?.includes(skill.id) ?? false);
      return skill && (user?.side === viewerSide || !isHidden({ skillId: skill.id, ex }, known)) ? { skill: skill.name } : {};
    };
    const shown = (cause: NumberCause): ChangeCause => {
      const { percent } = cause;
      if (cause.kind === "empower") return { kind: cause.kind, percent, ...nameOf(cause) };
      if (cause.kind === "combo") return { kind: cause.kind, percent, has: cause.has, ...nameOf(cause) };
      return cause.kind === "classEffect" ? { kind: cause.kind, percent, effectId: cause.effectId } : { kind: cause.kind, percent };
    };
    return { effects, changed: { normal, causes: causes.map(shown) } };
  };

/** The stand-in for the id of a skill the viewer has not discovered. `part` is null when the part cannot be read. */
export const hiddenSkillKey = (creatureId: string, part: BodyPart | null) => `hidden:${creatureId}:${part ?? "unknown"}`;

/** One skill as a card that can be read: the EX version's effects when it runs as EX, with the creature's own numbers. */
export const shownSkillCard = (skill: CreatureSkill, ex: boolean, links?: PictureLinks, numbers?: CardNumbers): ShownSkillCard => ({
  skillId: skill.id,
  part: skill.part,
  ex,
  ...skillDetails(skill, ex, links),
  ...numbers,
});

/**
 * The one way a skill on a creature becomes something a browser may be sent: the real card when the viewer has
 * discovered it, in this version, or when the creature is the viewer's own (5.2), and a "?" card otherwise.
 */
export function skillCard(
  known: Known,
  on: { creatureId: string; own: boolean },
  skill: CreatureSkill,
  ex: boolean,
  links?: PictureLinks,
  numbers?: () => CardNumbers,
): SkillCard {
  if (on.own || !isHidden({ skillId: skill.id, ex }, known)) return shownSkillCard(skill, ex, links, numbers?.());
  return { hidden: true, key: hiddenSkillKey(on.creatureId, skill.part), part: skill.part, partVisual: partLook(skill, links) };
}

/** What these functions read from a creature in a battle. A battle's own `Fighter` fits. */
export interface CreatureInBattle {
  id: string;
  side: string;
  skills: readonly CreatureSkill[];
  exSkillIds?: readonly string[];
}

/**
 * The five skill cards of a creature in a battle, as one viewer may see them. `own` is true when the creature
 * is the viewer's own. `links` are the picture links made for this viewer (`pictureLinks` in convex/pictures.ts), and
 * `numbers` what the creatures of this battle really do (`numbersIn`).
 */
export function skillCards(known: Known, creature: CreatureInBattle, own: boolean, links?: PictureLinks, numbers?: NumbersInBattle): SkillCard[] {
  return creature.skills.map((skill) =>
    skillCard(known, { creatureId: creature.id, own }, skill, creature.exSkillIds?.includes(skill.id) ?? false, links, numbers && (() => numbers(creature.id, skill.id))),
  );
}

/**
 * The five skill cards of a saved creature, read from its genes, as one viewer may see them: for a screen that
 * shows a creature outside a battle, such as the PvP draft. A gene whose skill is no longer in the class list
 * for its part has nothing to show, so it is a "?" card for everyone.
 */
export function skillCardsFromGenes(
  known: Known,
  creature: { id: string; genes: Creature["genes"] },
  own: boolean,
  links?: PictureLinks,
): SkillCard[] {
  return BODY_PARTS.map((part): SkillCard => {
    const gene = creature.genes[part];
    const skill = skillById().get(gene.skillId);
    if (skill?.part !== part) return { hidden: true, key: hiddenSkillKey(creature.id, part), part };
    return skillCard(known, { creatureId: creature.id, own }, skill, gene.ex, links);
  });
}

/**
 * A fight's events as one viewer may be sent them. `creatures` are every creature in the fight, and `viewerSide`
 * is the side that is the viewer's own.
 *
 * A skill is discovered the moment it is used (5.3), so once `discover` has been called with the fight's events
 * every skill they name is known, and this changes nothing. It is the last check all the same: if an event
 * names a skill the viewer has not discovered, the id is replaced by the stand-in of its "?" card, and the event
 * no longer says which version was used. What the move did stays (5.2).
 */
export function eventsFor(
  known: Known,
  creatures: readonly CreatureInBattle[],
  viewerSide: string,
  events: readonly BattleEvent[],
): BattleEvent[] {
  return events.map((event): BattleEvent => {
    if (!("skillId" in event) || event.skillId === null || event.skillId === PLAIN_ATTACK_ID) return event;
    const { skillId } = event;
    const user = creatures.find((creature) => creature.id === event.byId);
    if (user?.side === viewerSide) return event;
    const skill = user?.skills.find((candidate) => candidate.id === skillId);
    const ex = user?.exSkillIds?.includes(skillId) ?? false;
    if (skill && !isHidden({ skillId, ex }, known)) return event;
    const standIn = hiddenSkillKey(event.byId ?? "unknown", skill?.part ?? null);
    return event.type === "skillUsed" ? { ...event, skillId: standIn, ex: false } : { ...event, skillId: standIn };
  });
}
