// Undiscovered skills: which skills a player has discovered, and which are still a "?" for them (card #197).
// The rules are in docs/design/battle.md section 5 (D-75). Section numbers below point there.
//
// Every body part is a skill. A player discovers a skill, for good, the first time they see its move used in a
// fight they are in, or own a creature that has it (5.1). The EX version of a skill is discovered separately, in
// the same two ways. Until then its card is a "?" for that player (5.2).
//
// This file only answers questions. It saves nothing and sends nothing: the server keeps each player's list and
// decides what a browser is sent (convex/discovery.ts).
import { BODY_PARTS, type BodyPart } from "../../../contracts/src/index.ts";
import { PLAIN_ATTACK_ID, type BattleEvent } from "../battle/state";

/** One thing a player can discover: a skill, and whether it is the EX version. The two versions are discovered separately (5.1). */
export interface Discovered {
  skillId: string;
  ex: boolean;
}

export interface DiscoverySettings {
  /**
   * The skills every player knows from the start, without discovering them (5.4).
   * STAND-IN: whether any are is Jason's to answer (battle.md 5.4). Until he does, there are none. His answer
   * is written here, one entry for each skill and version, and nothing else changes.
   */
  knownToEveryone: readonly Discovered[];
}

/** Starting settings. Nothing is known to everyone until Jason says so (battle.md 5.4). */
export const STARTING_DISCOVERY_SETTINGS: DiscoverySettings = {
  knownToEveryone: [],
};

/** One name for each skill and version, so two lists can be compared. */
const keyOf = ({ skillId, ex }: Discovered) => `${ex ? "ex" : "plain"} ${skillId}`;

/**
 * A player's list with newly discovered skills added at the end. Nothing is ever taken out, and nothing is
 * listed twice. When there is nothing new, the very same list is handed back, so the caller can tell that
 * nothing needs saving.
 */
export function withDiscovered(list: readonly Discovered[], found: readonly Discovered[]): readonly Discovered[] {
  const listed = new Set(list.map(keyOf));
  const added: Discovered[] = [];
  for (const { skillId, ex } of found) {
    const key = keyOf({ skillId, ex });
    if (listed.has(key)) continue;
    listed.add(key);
    added.push({ skillId, ex });
  }
  return added.length === 0 ? list : [...list, ...added];
}

/**
 * The skills a list of battle events reveals to every player in that fight (5.1, "they see its move used").
 *
 * The one event that counts is `skillUsed`: a creature chose a skill and used it. It counts whoever the
 * creature belongs to, and whatever came of it: a move whose every effect did nothing is still a move used.
 * It reveals the version that was used, EX or plain, and not the other one.
 *
 * What does not count:
 * - the plain attack, which every creature has and which is not a part;
 * - a class's own built-in effect (`builtInEffect`), which is not a part either;
 * - a turn lost to Stun, in which no move is used;
 * - every other event that names a skill (a hit, a heal, an effect landing, damage over time). Each one follows
 *   the `skillUsed` of the same skill by the same creature, so it reveals nothing new, and it does not say
 *   which version was used.
 */
export function revealedByEvents(events: readonly BattleEvent[]): Discovered[] {
  const revealed = events.flatMap((event): Discovered[] =>
    event.type === "skillUsed" && event.skillId !== PLAIN_ATTACK_ID ? [{ skillId: event.skillId, ex: event.ex }] : [],
  );
  return [...withDiscovered([], revealed)];
}

/** What these rules read from a creature's five genes. */
export type OwnedGenes = Readonly<Record<BodyPart, Readonly<{ skillId: string; ex: boolean }>>>;

/**
 * The skills owning a creature reveals (5.1, "they own a creature that has it"): the skill on each of its five
 * parts. A gene that is EX reveals the EX version as well as the plain one, because a gene only becomes EX on a
 * creature its player already owns, so they have owned the plain version too.
 */
export function revealedByOwning(genes: OwnedGenes): Discovered[] {
  const revealed = BODY_PARTS.flatMap((part): Discovered[] => {
    const { skillId, ex } = genes[part];
    return ex ? [{ skillId, ex: false }, { skillId, ex: true }] : [{ skillId, ex: false }];
  });
  return [...withDiscovered([], revealed)];
}

/** Everything one player knows, ready to be asked about one skill. Made by `whatIsKnown`, read by `isHidden`. */
export type Known = ReadonlySet<string>;

/**
 * Everything a player knows: their saved list, every skill on a creature of theirs, and what everyone knows
 * from the start (the setting above).
 */
export function whatIsKnown(
  saved: readonly Discovered[],
  owned: readonly OwnedGenes[],
  settings: DiscoverySettings,
): Known {
  return new Set([...settings.knownToEveryone, ...saved, ...owned.flatMap(revealedByOwning)].map(keyOf));
}

/**
 * True when this skill, in this version, is still a "?" for the player. The plain attack is never hidden: it
 * is not a part. A player's own creatures never show a "?" either (5.2), which is for the caller to apply,
 * because only it knows whose creature the skill is on.
 */
export function isHidden(skill: Discovered, known: Known): boolean {
  return skill.skillId !== PLAIN_ATTACK_ID && !known.has(keyOf(skill));
}
