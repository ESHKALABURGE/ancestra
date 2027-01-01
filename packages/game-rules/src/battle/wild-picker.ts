// How a wild creature chooses its move and target (card #100).
// The rules are in docs/design/battle.md section 2. Section numbers below point there.
//
// The server plays every wild creature. A player never has a move chosen for them (D-16), so this
// is never used for a player's creature. Wild creatures never run away (4.1), so the answer is
// always a move.
//
// The creature tries every move it could make in its head, with the battle's own functions (`tryMove`), and weighs
// what each one would do. Its style says what it cares about, and its sharpness how much of all this it notices.
// The numbers of both are in wild-mind.ts.
//
// It knows only what a player in its place could see on the battle screen: which creatures are standing, their class,
// their Health and mana, the effects on them, the upcoming turn order (1.5) and what has happened so far. An enemy's
// other stats and its skills are taken out before it starts to think (`asSeen`), so nothing below can read them.
import { COMBO_MAKES_STRONGER, type SkillEffect } from "../../../contracts/src/index.ts";
import { STARTING_CREATURE_STAT_SETTINGS } from "../creature/class-and-stats";
import type { Random } from "../random";
import { tryMove } from "./battle";
import { costOf, legalTargets, skillInForce, type BattleSkill } from "./moves";
import {
  DAMAGE_OVER_TIME_KINDS,
  effectOn,
  fighterOf,
  living,
  otherSide,
  PLAIN_ATTACK_ID,
  REST_ID,
  type ActiveEffect,
  type Battle,
  type BattleEvent,
  type BattleRules,
  type EffectKind,
  type Fighter,
  type Move,
} from "./state";
import { upcomingTurns } from "./turn-order";
import { caresOf, mindAt, noticedBy, SMALL_SKILL_MANA, WILD_STYLES, type WildCares, type WildNotice, type WildStyle } from "./wild-mind";

export { WILD_STYLES, type WildStyle };

/** How one wild creature behaves. Both come from its encounter table or boss entry (2.1, 2.3). */
export interface WildBehaviour {
  style: WildStyle;
  /** From 0 to 1: how well it thinks (2.1). */
  sharpness: number;
}

/** What the picker may be given beyond the battle itself. */
export interface WildPickerExtras {
  /**
   * Everything that has happened in the battle so far, oldest first: the events from every
   * `playMove`. Only a Guardian reads it, to find the enemy that last hit its side (2.3).
   */
  eventsSoFar?: readonly BattleEvent[];
}

/** What a creature expects of a fight, in shares of a creature's full Health. Rough on purpose, and to be tuned. */
const EXPECT = {
  /** The strength of an ordinary hit. */
  ordinaryStrength: 30,
  /** Defeating somebody is worth this on top of the Health it takes, and a little more when they were next to move. */
  finishing: 0.7,
  finishingInTime: 0.1,
  /** What an ordinary creature does with one turn. A stun, a slow and an Empower are worth a part of it. */
  oneTurn: 0.15,
  /** More for every mana the stunned creature holds, because it could have done more with that turn. */
  oneTurnForEachMana: 0.005,
  /** A burn, a poison or a shield may end before it has done everything it could. */
  overTime: 0.72,
  /** An effect that makes hits stronger or weaker is counted for this many turns at most. */
  turnsCounted: 3,
  /** Taking off a shield is worth this much of taking the same Health. */
  shieldTaken: 0.5,
  /** The next turn may never come, so it counts for a little less than this one. */
  nextTurn: 0.65,
  /** Mana given to a friend, for each point, and what it is worth when the friend holds too little for one of its skills. */
  manaForFriend: 0.04,
  manaForFriendWhoWaits: 0.1,
  /** How much more it likes to aim at the enemy its style favours. */
  favourite: 0.4,
  /** How much more it likes to aim at an enemy that is hurt already, when it works with its friends. */
  together: 0.25,
};

/** Tried in its head, a move has no luck: no lucky hit, and nothing that only has a chance to happen. */
const NO_LUCK: Random = () => 0.999999;

/** One thing the creature could do: a skill or the plain attack, with its target. */
interface Option {
  skill: BattleSkill;
  move: Move;
  cost: number;
}

/** What an option is worth now, and what the same skill would be worth on a later turn. */
interface Weighed extends Option {
  now: number;
  /** The mana it would hold afterwards. */
  left: number;
  /** On a later turn. A move that finishes somebody can only do that once. */
  later: number;
  /** On a later turn when it was used the turn before: a burn or a shield is then still there. */
  again: number;
  /** The part of `later` that the skill's own combo would make stronger. */
  comboPart: number;
  /** The effects it would newly put on somebody. */
  puts: { kind: EffectKind; onId: string }[];
}

/** What the creature choosing has in front of it, and in mind. */
interface Seen {
  battle: Battle;
  rules: BattleRules;
  actor: Fighter;
  cares: WildCares;
  notices: Record<WildNotice, boolean>;
  /** The enemy it would rather aim at. */
  favouriteId: string | null;
  /** The enemy whose turn is the first to come. */
  nextEnemyId: string | null;
  /** For each creature on its side, how many enemies move before it does. */
  enemyTurnsBefore: Map<string, number>;
}

/**
 * Chooses the move of the wild creature whose turn it is (2.2):
 *   1. Sees what it notices this turn, by its sharpness.
 *   2. Tries every skill on every legal target in its head, and weighs what it would do by what its style cares about.
 *   3. Adds what it could still do on its next turns with the mana it would have left, when it thinks about saving.
 *   4. Takes the best. Resting is one of the choices when it thinks about saving.
 *
 * The move is always one `playMove` accepts. The battle passed in is not changed. Everything
 * random comes from `random`, so the same battle and seed always give the same move.
 */
export function pickWildMove(
  battle: Battle,
  rules: BattleRules,
  wild: WildBehaviour,
  random: Random,
  extras: WildPickerExtras = {},
): Move {
  if (battle.winner !== null || battle.actorId === null) throw new Error("The battle is over.");
  if (!WILD_STYLES.includes(wild.style)) throw new Error(`There is no wild style called ${String(wild.style)}.`);
  if (!(wild.sharpness >= 0 && wild.sharpness <= 1)) throw new Error("Sharpness is a number from 0 to 1.");

  const mind = mindAt(wild.sharpness);
  const seen = lookAround(battle, rules, caresOf(wild.style, random), noticedBy(mind, random), extras.eventsSoFar ?? []);
  const { mana } = rules.settings;
  const inMind = boardInMind(seen);
  // The skills it cannot pay for yet are weighed too, because it may want to save up for one. A judgement can be a
  // little off, by one number for each option.
  const weighed = everyOption(battle, rules).map((option) => {
    const judged = weigh(seen, inMind, option);
    const mistake = 1 + mind.misjudges * (2 * random() - 1);
    return { ...judged, now: judged.now * mistake, later: judged.later * mistake, again: judged.again * mistake };
  });

  const { notices } = seen;
  const uses = notices.bigSkills ? seen.actor.mana : Math.min(seen.actor.mana, SMALL_SKILL_MANA);
  const payable = weighed.filter((option) => option.cost <= uses);
  const ahead = notices.saving ? planner(seen, weighed, mind.turnsAhead) : () => 0;
  let best = payable[0];
  let most = -Infinity;
  for (const option of payable) {
    const total = option.now + ahead(option.left, option);
    if (total > most) [best, most] = [option, total];
  }
  const restGives = Math.min(mana.rest, mana.full - seen.actor.mana);
  if (notices.saving && restGives > 0 && ahead(seen.actor.mana + restGives, null) > most) return { skillId: REST_ID };
  return best.move;
}

/** Every skill of the creature and the plain attack, each on every target it may choose. The plain attack is always there, and last. */
function everyOption(battle: Battle, rules: BattleRules): Option[] {
  const actor = fighterOf(battle, battle.actorId!);
  const costs = [...actor.skills.map((skill) => ({ id: skill.id, cost: costOf(skill, rules.settings) })), { id: PLAIN_ATTACK_ID, cost: 0 }];
  return costs.flatMap(({ id, cost }) => {
    const skill = skillInForce(actor, id, rules);
    const targets = legalTargets(battle, id);
    if (targets === null) return [{ skill, cost, move: { skillId: id } }];
    return targets.map((targetId) => ({ skill, cost, move: { skillId: id, targetId } }));
  });
}

const { plainStats, plainLuckyHitChance } = STARTING_CREATURE_STAT_SETTINGS;

/** The battle as this side sees it. An enemy keeps only what the screen shows; the rest is an ordinary creature's. */
function asSeen(battle: Battle, side: string): Battle {
  return {
    ...battle,
    fighters: battle.fighters.map((fighter) => {
      if (fighter.side === side) return fighter;
      const { matchingParts: _parts, exSkillIds: _ex, teamHealingShare: _healing, manaGain: _gain, ...shown } = fighter;
      return { ...shown, skills: [], stats: { ...plainStats, luck: plainLuckyHitChance, health: fighter.stats.health } };
    }),
  };
}

function lookAround(real: Battle, rules: BattleRules, cares: WildCares, notices: Seen["notices"], eventsSoFar: readonly BattleEvent[]): Seen {
  const battle = asSeen(real, fighterOf(real, real.actorId!).side);
  const actor = fighterOf(battle, battle.actorId!);
  const friends = living(battle, actor.side);
  const enemies = living(battle, otherSide(battle, actor.side));
  const isEnemy = (id: string) => enemies.some((enemy) => enemy.id === id);
  // Two cycles of the order that the screen shows (1.5) always hold every creature (1.2).
  const turns = upcomingTurns(real.turnOrder, rules.turnOrder, 4 * (friends.length + enemies.length));
  const nextEnemyId = turns.find(isEnemy) ?? null;
  const choosable = (legalTargets(real, PLAIN_ATTACK_ID) ?? []).map((id) => fighterOf(battle, id));
  const weakest = choosable.reduce<Fighter | null>((least, enemy) => (least && least.health <= enemy.health ? least : enemy), null);
  const favourites = { weakest: weakest?.id ?? null, whoHitUs: lastToHit(battle, actor.side, eventsSoFar), nextToMove: nextEnemyId };
  return {
    battle,
    rules: { ...rules, settings: { ...rules.settings, damageSpread: 0 } },
    actor,
    cares,
    notices,
    favouriteId: favourites[cares.favourite],
    nextEnemyId,
    enemyTurnsBefore: new Map(
      friends.map(({ id }) => [id, turns.slice(0, turns.includes(id) ? turns.indexOf(id) : undefined).filter(isEnemy).length]),
    ),
  };
}

/** The enemy that most recently hit this side, if the events show one. Damage over time is not a hit. */
function lastToHit(battle: Battle, side: string, events: readonly BattleEvent[]): string | null {
  const sideOf = (id: string) => battle.fighters.find((fighter) => fighter.id === id)?.side;
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (event.type === "damage" && sideOf(event.targetId) === side && sideOf(event.byId) !== side) return event.byId;
  }
  return null;
}

/** The battle and the rules as the creature pictures them. What it does not notice is left out, so it tries its moves without it. */
function boardInMind({ battle, rules, notices }: Seen): { battle: Battle; rules: BattleRules } {
  const fighters = battle.fighters.map((fighter) => ({
    ...fighter,
    ...(!notices.alreadyThere && { effects: [], cannotBeStunned: false }),
    ...(!notices.strength && { skills: fighter.skills.map(({ strongerIf: _combo, ...skill }) => skill) }),
  }));
  return { battle: { ...battle, fighters }, rules: notices.strength ? rules : { ...rules, damageAdjustments: [] } };
}

/** Tries an option on the board the creature has in mind, and weighs everything that happened. */
function weigh(seen: Seen, inMind: { battle: Battle; rules: BattleRules }, option: Option): Weighed {
  const { actor } = seen;
  // A skill it cannot pay for yet is tried as if it could.
  const mana = Math.max(actor.mana, option.cost);
  const before: Battle = { ...inMind.battle, fighters: inMind.battle.fighters.map((one) => (one.id === actor.id ? { ...one, mana } : one)) };
  const { battle: after, events } = tryMove(before, option.move, inMind.rules, NO_LUCK);
  const combo = option.skill.strongerIf;
  // A combo that works already cannot be set up any more.
  const judged = combo && (combo.who === "self" ? [actor.id] : option.move.targetId === undefined ? [] : [option.move.targetId]);
  const works = judged?.some((id) => effectOn(fighterOf(before, id), combo!.has));
  const covered: readonly string[] = combo && !works ? COMBO_MAKES_STRONGER[combo.makes] : [];
  const total: Weighed = { ...option, now: 0, later: 0, again: 0, comboPart: 0, puts: [], left: fighterOf(after, actor.id).mana };

  for (const event of events) {
    switch (event.type) {
      case "damage": {
        const { now, later } = hitWorth(seen, before, event);
        total.now += now;
        total.later += later;
        total.again += later;
        if (covered.includes("strike")) total.comboPart += later;
        break;
      }
      case "heal": {
        const worth = helpWorth(seen, event.targetId, event.amount);
        total.now += worth;
        // By then it may not be needed any more.
        total.later += worth / 2;
        total.again += worth / 2;
        if (covered.includes("heal")) total.comboPart += worth / 2;
        break;
      }
      case "manaGained": {
        // Its own mana is counted by what it can do with it, in `planner`.
        if (event.targetId === actor.id) break;
        const friend = fighterOf(seen.battle, event.targetId);
        const waits = seen.notices.friends && friend.skills.some((skill) => costOf(skill, seen.rules.settings) > friend.mana);
        const worth = event.amount * (waits ? EXPECT.manaForFriendWhoWaits : EXPECT.manaForFriend);
        total.now += worth;
        total.later += worth;
        total.again += worth;
        break;
      }
      case "effectApplied":
      case "effectRefreshed": {
        const { targetId, effect: kind, size, turns } = event;
        const had = effectOn(fighterOf(before, targetId), kind);
        const gained = Math.max(0, effectWorth(seen, targetId, { kind, size, turnsLeft: turns }) - (had ? effectWorth(seen, targetId, had) : 0));
        total.now += gained;
        total.later += gained;
        if (covered.includes(kind)) total.comboPart += gained;
        if (event.type === "effectApplied") total.puts.push({ kind, onId: targetId });
        break;
      }
      case "effectRemoved": {
        const had = event.reason === "cleansed" ? effectOn(fighterOf(before, event.targetId), event.effect) : undefined;
        if (had) total.now += effectWorth(seen, event.targetId, had) * seen.cares.help;
        break;
      }
    }
  }
  if (seen.notices.friends) total.now += setUpForFriends(seen, total.puts);
  return total;
}

const shareOf = (fighter: Fighter, amount: number) => amount / fighter.stats.health;

/** What one hit on an enemy is worth. */
function hitWorth(seen: Seen, before: Battle, hit: Extract<BattleEvent, { type: "damage" }>): { now: number; later: number } {
  const { cares, notices } = seen;
  const enemy = fighterOf(before, hit.targetId);
  const liking = cares.hurt * likingOf(seen, enemy);
  const whole = shareOf(enemy, Math.min(hit.amount, enemy.stats.health)) * liking;
  // Somebody who does not notice how little Health is left counts the whole hit.
  if (!notices.finishing) return { now: whole, later: whole };
  const finishing = hit.defeated ? (EXPECT.finishing + (enemy.id === seen.nextEnemyId ? EXPECT.finishingInTime : 0)) * cares.finish : 0;
  return { now: shareOf(enemy, hit.healthLost + hit.absorbed * EXPECT.shieldTaken) * liking + finishing, later: whole };
}

/** How gladly it aims at this enemy: its style's favourite, and for a team player the one that is already hurt. */
function likingOf({ favouriteId, notices }: Seen, enemy: Fighter): number {
  const hurt = 1 - enemy.health / enemy.stats.health;
  return 1 + (enemy.id === favouriteId ? EXPECT.favourite : 0) + (notices.friends ? EXPECT.together * hurt : 0);
}

/** An ordinary hit on this creature, in points of Health. */
const ordinaryHit = (fighter: Fighter) => (EXPECT.ordinaryStrength * plainStats.attack) / fighter.stats.defense;

/** True when the enemies that move before this friend does could defeat it. */
const inDanger = ({ enemyTurnsBefore }: Seen, friend: Fighter) =>
  friend.health <= ordinaryHit(friend) * Math.max(1, enemyTurnsBefore.get(friend.id) ?? 1);

/** How badly a friend needs help: more when it is hurt, and most when it may fall before it moves again. */
function needOf(seen: Seen, friend: Fighter): number {
  if (!seen.notices.friends && friend.id !== seen.actor.id) return 0.8;
  return 0.5 + 0.8 * (1 - friend.health / friend.stats.health) + (inDanger(seen, friend) ? 0.4 : 0);
}

/** What giving a friend this much Health, or keeping it from losing it, is worth. */
function helpWorth(seen: Seen, friendId: string, health: number): number {
  const friend = fighterOf(seen.battle, friendId);
  return shareOf(friend, health) * needOf(seen, friend) * seen.cares.help;
}

/** What an effect is worth: one that helps a friend for that friend, and one that harms somebody by how much it harms. */
function effectWorth(seen: Seen, onId: string, { kind, size, turnsLeft }: Pick<ActiveEffect, "kind" | "size" | "turnsLeft">): number {
  const { actor, battle, cares } = seen;
  const on = fighterOf(battle, onId);
  const friends = living(battle, actor.side);
  const isFriend = on.side === actor.side;
  const liking = isFriend ? 1 : likingOf(seen, on);
  // The round it lands in is partly over, so it is not counted as a whole turn.
  const wholeRounds = Math.max(0.5, (turnsLeft ?? 1) - 1);
  const percentOfTurns = (size / 100) * EXPECT.oneTurn * Math.min(wholeRounds, EXPECT.turnsCounted);
  if (DAMAGE_OVER_TIME_KINDS.includes(kind)) {
    const all = size * (turnsLeft ?? 1) * EXPECT.overTime;
    return shareOf(on, seen.notices.finishing ? Math.min(all, on.health) : all) * (isFriend ? 1 : cares.hurt) * liking;
  }
  switch (kind) {
    case "stun":
      return (EXPECT.oneTurn + EXPECT.oneTurnForEachMana * on.mana) * (isFriend ? 1 : cares.hinder) * liking;
    case "speedDown":
      return percentOfTurns * (isFriend ? 1 : cares.hinder) * liking;
    case "speedUp":
      return percentOfTurns * cares.hinder;
    case "empower":
      return percentOfTurns * cares.hurt;
    case "expose":
      // Everybody on the side hits harder.
      return percentOfTurns * (isFriend ? 1 : cares.hurt * friends.length) * liking;
    case "shield":
      // It is worth no more than what the enemies are likely to hit it for.
      return helpWorth(seen, onId, Math.min(size, 2 * ordinaryHit(on)) * EXPECT.overTime);
    case "recovery":
      return helpWorth(seen, onId, Math.min(size * (turnsLeft ?? 1), on.stats.health - on.health + ordinaryHit(on)) * EXPECT.overTime);
    case "provoke": {
      // Worth it for a creature that can take the hits better than the friend who needs help most.
      const others = friends.filter((friend) => friend.id !== onId);
      const need = seen.notices.friends ? Math.max(0, ...others.map((friend) => needOf(seen, friend))) : 0.5;
      return others.length === 0 ? 0 : 0.2 * need * (on.health / on.stats.health) * cares.help;
    }
    case "invisible":
      return (inDanger(seen, on) ? 0.35 : 0.12) * cares.help;
    default:
      return 0;
  }
}

/** True when one of these new effects is what a combo of this creature waits for (7.2). */
const setsOff = ({ battle }: Seen, puts: Weighed["puts"], owner: Fighter, combo: NonNullable<BattleSkill["strongerIf"]>) =>
  puts.some(({ kind, onId }) => kind === combo.has && (combo.who === "self" ? onId === owner.id : fighterOf(battle, onId).side !== owner.side));

/** What these effects are worth because a friend's hit waits for them. A creature knows the skills of its own side. */
function setUpForFriends(seen: Seen, puts: Weighed["puts"]): number {
  const { actor, battle, cares, rules } = seen;
  let worth = 0;
  for (const friend of living(battle, actor.side)) {
    if (friend.id === actor.id) continue;
    for (const skill of friend.skills) {
      const combo = skill.strongerIf;
      if (combo?.makes !== "hit" || costOf(skill, rules.settings) > friend.mana + rules.settings.mana.eachTurn) continue;
      if (!setsOff(seen, puts, friend, combo)) continue;
      const strength = skillInForce(friend, skill.id, rules).effects.reduce((sum, effect) => sum + hitStrength(effect), 0);
      const reached = skill.target === "allEnemies" ? living(battle, otherSide(battle, actor.side)).length : 1;
      worth = Math.max(worth, ((strength * reached) / plainStats.health) * (combo.byPercent / 100) * 0.5 * cares.hurt);
    }
  }
  return worth;
}

const hitStrength = (effect: SkillEffect): number =>
  effect.effect === "strike" || effect.effect === "sweep" || effect.effect === "flurry" ? effect.strength : 0;

/**
 * Looks at the creature's own next turns: what is the most it could still do with this much mana left? The turns past
 * the last one it plans for are counted by the mana it would still hold.
 */
function planner(seen: Seen, weighed: readonly Weighed[], turnsAhead: number) {
  const { actor, battle, rules, notices } = seen;
  const { mana } = rules.settings;
  const gain = actor.manaGain ?? mana.eachTurn;
  const ids = [...new Set(weighed.map((option) => option.skill.id))];
  /** Every skill as it will be after this first move, each on its best target. */
  const afterwards = (first: Weighed | null) =>
    ids.map((id) => {
      const options = weighed.filter((option) => option.skill.id === id);
      const [{ skill, cost }] = options;
      const best = (worth: (option: Weighed) => number) => Math.max(...options.map((option) => worth(option) + setUpBy(first, option)));
      return { id, cost, gives: givesItself(skill), later: best(({ later }) => later), again: best(({ again }) => again) };
    });
  /** How much more an option does because of what the first move put on somebody. */
  const setUpBy = (first: Weighed | null, { skill, move, comboPart }: Weighed): number => {
    const combo = skill.strongerIf;
    if (!first || !combo || comboPart === 0 || !notices.strength) return 0;
    const more = (comboPart * combo.byPercent) / 100;
    if (combo.who === "self") return setsOff(seen, first.puts, actor, combo) ? more : 0;
    const waited = new Set(first.puts.filter(({ kind }) => kind === combo.has).map(({ onId }) => onId));
    if (move.targetId !== undefined) return waited.has(move.targetId) ? more : 0;
    const enemies = living(battle, otherSide(battle, actor.side));
    return (more * enemies.filter(({ id }) => waited.has(id)).length) / enemies.length;
  };
  const plain = afterwards(null);
  const free = Math.max(0, ...plain.filter(({ cost }) => cost === 0).map(({ later }) => later));
  const aManaIsWorth = Math.max(0, ...plain.filter(({ cost }) => cost > 0).map(({ later, cost }) => (later - free) / cost));

  const from = (skills: ReturnType<typeof afterwards>, held: number, lastId: string | null, turns: number): number => {
    if (turns === 0) return aManaIsWorth * held;
    const now = Math.min(mana.full, held + gain);
    let most = EXPECT.nextTurn * from(skills, Math.min(mana.full, now + mana.rest), null, turns - 1);
    for (const { id, cost, gives, later, again } of skills) {
      if (cost > now) continue;
      const left = Math.min(mana.full, now - cost + gives);
      most = Math.max(most, (id === lastId ? again : later) + EXPECT.nextTurn * from(skills, left, id, turns - 1));
    }
    return most;
  };
  return (left: number, first: Weighed | null) => EXPECT.nextTurn * from(first?.puts.length ? afterwards(first) : plain, left, first?.skill.id ?? null, turnsAhead);
}

/** The mana a skill gives the creature using it. One aimed at its friends gives it none (7.3). */
const givesItself = (skill: BattleSkill): number =>
  skill.target === "oneAlly" || skill.target === "allAllies" ? 0 : skill.effects.reduce((sum, effect) => sum + (effect.effect === "mana" ? effect.strength : 0), 0);
