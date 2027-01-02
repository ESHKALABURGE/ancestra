import { ConvexError, v } from "convex/values";
import { BODY_PARTS, type Creature, type CreatureClass, type EncounterResult } from "../packages/contracts/src/index.ts";
import {
  LARGEST_TEAM,
  legalMoves,
  PLAIN_ATTACK_ID,
  REST_ID,
  plainAttack,
  playMove,
  startBattleWithEvents,
  STARTING_BATTLE_RULES,
  suddenDeathShare,
  turnQueueInRounds,
  type Battle,
  type BattleCreature,
  type BattleEvent,
  type BattleRules,
  type EffectKind,
  type Fighter,
  type Move,
} from "../packages/game-rules/src/battle/battle.ts";
import { REGION_FAVOUR_PERCENT, rulesForWildFight } from "../packages/game-rules/src/battle/region-modifier.ts";
import { runAwayOffer, type RunAwayOffer } from "../packages/game-rules/src/battle/running-away.ts";
import { wastedBy, type WastedAim } from "../packages/game-rules/src/battle/wasted.ts";
import { pickWildMove } from "../packages/game-rules/src/battle/wild-picker.ts";
import {
  classAndStats,
  STARTING_CREATURE_STAT_SETTINGS,
  WANDERYN_CLASS_ID,
} from "../packages/game-rules/src/creature/class-and-stats.ts";
import type { WildCreature } from "../packages/game-rules/src/encounter/wild-group.ts";
import type { Random } from "../packages/game-rules/src/random.ts";
import { findRegion } from "../packages/game-rules/src/worldMap.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { savedBattleSchema } from "./battleShape";
import { bossEncounterFor, bossEntryCostFor, bossSideOf, payBossEntry, type BossEntryCost, type BossSide } from "./bossFights";
import { namesOf, WANDERYN_NAME } from "./creatures";
import {
  discover,
  eventsFor,
  knownTo,
  revealedByEvents,
  numbersIn,
  shownSkillCard,
  skillCards,
  skillCardsFromGenes,
  type Known,
  type NumbersInBattle,
  type ShownSkillCard,
  type SkillCard,
} from "./discovery";
import { awardExForFight, exAwardsOf, type ExAwardView } from "./exProgress";
import { usableTeamOf } from "./creatureLock";
import { finishFight, openFight } from "./fightEnd";
import { bossPictureFor, pictureLinks, skillLook, skillsOn, type PartLook, type PictureLinks } from "./pictures";
import { asOfToday, findPlayer, playerForChange } from "./session";
import { WALKING } from "./walkSettings";
import { teamOf } from "./team";
import { classList, encounterTables, isSealed, regionList, skillById } from "./theWorld";
import { classIdOf, encounterTableFor, fightRandom, wildGroupOf, wildId } from "./wildGroup";

export { encounterTableFor, fightRandom } from "./wildGroup";

// The server side of a wild battle (card #103). The designs are docs/design/battle.md (sections 2, 4 and 6) and
// docs/design/world.md section 2; section numbers below point there.
//
// - The server holds the battle. The browser sends only a skill and a target, and is shown only what a player
//   could see. Every result is worked out here by the battle rules in packages/game-rules/src/battle/.
// - The server plays every wild creature (battle.md 2). After the player's move it plays each wild turn that
//   follows, so between two calls it is always one of the player's creatures' turn, or the battle is over.
// - Everything random comes from the seed on the fight's row, as ONE run of numbers for the whole fight. The
//   saved battle remembers how many it has used, so closing and reopening the app carries on from the next
//   number and nothing can be rolled again (battle.md 4.2). The browser sends nothing random.
// - How a fight ended has one home: `outcome` on its row in `encounters`, written only by `finishFight`. A battle
//   can be played only while its fight is open. So when a fight ends any other way, by running away
//   (convex/fights.ts) or at the daily reset (convex/session.ts), its battle stops being playable with it.
// - "Full heal after every fight" (D-29): a creature's Health exists only inside a battle. Nothing about Health,
//   effects or mana is ever written back to a player's creature, and each battle is built new from
//   the creatures' genes, so every creature starts its next fight at full Health with nothing on it.
// - The rules object holds functions, so it is never saved. It is built again on every call from the fight's
//   region (`rulesForFight`).
// - EX progress (#59, docs/design/breeding-ex.md section 2): a battle the player wins gives the team's genes
//   their EX points in the same step that ends the fight (`tellTheMapIfOver`), so it happens once and only for
//   a win. The award itself is in convex/exProgress.ts.
// - Running away (#199, battle.md 4.1, world.md 2.1): the player leaves through `fights.runAway`
//   (convex/fights.ts, the map's), which ends the fight as `fled` through `finishFight`. That charges the running
//   cost and refuses a player who cannot pay it. Between two calls it is always the player's turn (see above),
//   so running away is always in place of a move and never in the middle of a wild creature's turn. Before the
//   battle has started there is no wild turn to interrupt, so a player may also turn back then, for the same cost.
//   A fled fight gives nothing: only a win reaches the EX award, and the capture step (#54) must read the
//   fight's `outcome.result` and offer a roll only when it is `win`. The view says whether running away is
//   offered and what it costs (`runAway`), by the same rule that charges it.
// - The daily reset (battle.md 4.2): a fight still open when the player's own day ends is ended as a loss by
//   `moveToToday` (convex/session.ts, the map's), with `endedBy: "reset"`. Its battle stops being playable with
//   it and gives no EX, because only a battle that is played to a win does.
//
// - Undiscovered skills (#197, battle.md 5): a skill of a wild creature that the player has not discovered is
//   sent as a "?" card, and never by its id, name or what it does. A move that is used is discovered in the same
//   step that plays it (`beginBattle` and `move`), so the events and the view that follow already show it.
//   What a player knows, and what a browser may be sent, has one home: convex/discovery.ts.
//
// - Boss fights (#115, battle.md 3): a boss fight is played by this same code and the same rules. Its wild side
//   is a boss entry written out in full, so no group is drawn, and the saved battle says which wild creature is
//   the boss (`bossId`). Starting one takes its entry cost, once. What differs is in convex/bossFights.ts.
//
// Capture is convex/capture.ts (#54).

/** The two sides of a battle on the map. */
export const PLAYER_SIDE = "player";
export const WILD_SIDE = "wild";
export type BattleSide = typeof PLAYER_SIDE | typeof WILD_SIDE;

/**
 * What the plain attack is called on the screen (creatures.md 4.3). It is not a gene, so no class file names it.
 */
export const PLAIN_ATTACK_NAME = "Plain attack";

/**
 * How many upcoming turns the server sends for the turn order display (battle.md 1.5). Twelve is two turns for
 * each creature in a 3 against 3 battle. It only changes how long a list is, so it is a plain setting, not a
 * rule. How many the screen shows is Jasper's.
 */
export const UPCOMING_TURNS_SENT = 12;

/** When sudden death starts and what it does at the end of the round being played: 0 in a quiet round. */
export interface SuddenDeathView {
  startsAfterRound: number;
  share: number;
}

/** Where a fight is: who comes next, in which round, and how near sudden death is. The same for both kinds of fight. */
export function roundsIn(battle: Battle, rules: BattleRules, going: boolean) {
  const next = going ? turnQueueInRounds(battle, rules, UPCOMING_TURNS_SENT) : [];
  const { suddenDeath } = rules.settings;
  return {
    upcomingTurns: next.map(({ id }) => id),
    upcomingRounds: next.map(({ round }) => round),
    round: battle.round,
    suddenDeath: { startsAfterRound: suddenDeath.startsAfterRound, share: suddenDeathShare(battle.round, suddenDeath) },
  };
}

/** The most wild moves the server plays in a row before it gives up. Sudden death (battle.md 7.4) ends any battle long before. */
const MOST_WILD_MOVES_IN_A_ROW = 1000;

const NOT_IN_A_FIGHT = "You are not in a fight.";
const NOT_STARTED = "This fight has not started yet.";
const FIGHT_OVER = "That fight is over.";
const TURN_OVER = "That turn is over already. Choose again.";
/**
 * Refuses a move that was chosen for an earlier turn. `seen` is how many events the screen knew when the player chose.
 * Without it a move that was sent late over a bad line, or from a second tab, would be played for the next turn.
 * A page from before this was asked sends nothing, and its moves count as they did.
 */
export function mustBeThisTurn(seen: number | undefined, events: readonly BattleEvent[]) {
  if (seen !== undefined && seen !== events.length) throw new ConvexError(TURN_OVER);
}
const NOT_YOUR_TURN = "It is not your creature's turn.";
const NOT_ITS_SKILL = "Your creature does not have that skill.";
const NOT_ENOUGH_MANA = "Your creature does not have enough mana for that skill.";
const TAKES_NO_TARGET = "That skill does not take a target.";
const NEEDS_TARGET = "Choose a target for that skill.";
const NOT_A_TARGET = "That skill cannot be used on that creature right now.";
export const MOVE_NOT_ALLOWED = "That move cannot be played.";
export const NOTHING_TO_FIGHT = "There is nothing to fight here yet.";
/** What starting a boss fight says when no boss has its name, or the boss with that name does not pass its check. */
const NO_BOSS_FIGHTS = "Boss fights cannot be fought yet.";
const NO_TEAM = "You have no creature in your team. Choose your team and come back to this fight, or run away.";
const UNREADABLE_TEAM =
  "One of your team's creatures has a skill the game does not know, so it cannot fight for now. " +
  "Choose a team without it and come back to this fight, or run away.";
/** What `fights.fight` says when the fight has a real battle. Nothing wins a fight without playing it. */
export const MUST_BE_PLAYED = "This fight has to be played. Start the battle to fight it.";

type Genes = Creature["genes"];
type Fight = Doc<"encounters">;

// ---------------------------------------------------------------------------------------------------------------
// What other server code may call
// ---------------------------------------------------------------------------------------------------------------

/** True when this fight can be fought as a real battle. Until then the player can only run away from it. */
export const realBattleCanBeMade = async (fight: Pick<Fight, "kind" | "encounterRef">) =>
  encounterTableFor(fight) !== null || (await bossEncounterFor(fight)) !== null;

/**
 * The EX value of the encounter a fight was fought from: its table's, or its boss entry's. A boss gives its own
 * value like any other encounter, with no bonus (breeding-ex.md 2.2). Null when neither can be read.
 */
const exValueFor = async (fight: Pick<Fight, "kind" | "encounterRef">): Promise<number | null> =>
  ((await bossEncounterFor(fight)) ?? encounterTableFor(fight))?.exValue ?? null;

/** True when this fight has to be played as a real battle: one can be made for it, or one has already started. */
export async function mustBePlayed(ctx: QueryCtx, fight: Fight): Promise<boolean> {
  return (await realBattleCanBeMade(fight)) || (await battleOf(ctx, fight._id)) !== null;
}

/**
 * The rules of a fight on the map: the starting rules, with the modifier of the region it is in (battle.md 6).
 * The class a region favours is named in its encounter tables (6.2), and holds for every fight in the region, a
 * boss's included. A region whose own file sets a modifier uses that one.
 */
export function rulesForFight(fight: Pick<Fight, "position">): BattleRules {
  const region = findRegion(regionList(), fight.position.region);
  const classId = encounterTables().find((table) => table.regionId === region?.id && table.favouredClassId)?.favouredClassId;
  return rulesForWildFight(STARTING_BATTLE_RULES, region?.modifier ?? (classId ? { classId, damagePercent: REGION_FAVOUR_PERCENT } : undefined));
}

/**
 * Whether this player can run away from a fight right now, and what it costs (battle.md 4.1, world.md 2.1).
 * It asks the rule `finishFight` charges and refuses by (convex/fightEnd.ts), with the same settings, so the
 * screen is never offered what the server would refuse. A day that has just ended is counted as ended.
 */
const runAwayOfferFor = (player: Doc<"players">): RunAwayOffer =>
  runAwayOffer(asOfToday(player, Date.now()), { world: regionList(), settings: WALKING });

/** The battle saved for a fight, if it has started. It is kept after the fight ends. */
export const battleOf = (ctx: QueryCtx, encounterId: Id<"encounters">) =>
  ctx.db
    .query("battles")
    .withIndex("by_encounter", (q) => q.eq("encounterId", encounterId))
    .unique();

/** The battle as the battle rules read it. A won fight's EX award is kept beside it for now (convex/exProgress.ts) and is left out. */
export const battleIn = (saved: Pick<Doc<"battles">, "battle">) => readyToPlay(saved.battle as Battle);
/** A battle saved before creatures had mana or before fights ran in rounds: what it lacks is what a battle starts with. */
export const readyToPlay = (battle: Battle): Battle =>
  battle.round !== undefined && battle.fighters.every((fighter) => fighter.mana !== undefined)
    ? battle
    : {
        ...battle,
        round: battle.round ?? 1,
        turnOrder: { ...battle.turnOrder, cyclesFinished: battle.turnOrder.cyclesFinished ?? 0 },
        fighters: battle.fighters.map((fighter) => ({
          ...fighter,
          mana: fighter.mana ?? STARTING_BATTLE_RULES.settings.mana.start,
          roundsUntilItCanHide: fighter.roundsUntilItCanHide ?? 0,
        })),
      };
/** Everything that has happened in a saved battle, oldest first. */
export const eventsIn = (saved: Doc<"battles">) => saved.events as BattleEvent[];

/** The ids of the player's creatures that fought in a battle, in team order. They are the creatures' own ids. */
export const playerCreatureIds = (saved: Pick<Doc<"battles">, "battle">) =>
  battleIn(saved)
    .fighters.filter((fighter) => fighter.side === PLAYER_SIDE)
    .map((fighter) => fighter.id as Id<"creatures">);

/** True when every gene's skill is in the class list for its part, so the creature's class and stats can be worked out. */
export const canBeRead = (genes: Genes) => BODY_PARTS.every((part) => skillById().get(genes[part].skillId)?.part === part);

/** Why these creatures cannot fight as a team, in plain words. Null when they can. */
const teamProblem = (team: Doc<"creatures">[]) =>
  team.length === 0 ? NO_TEAM : team.every((creature) => canBeRead(creature.genes)) ? null : UNREADABLE_TEAM;

/**
 * The creatures that fight for the player.
 *
 * It is the team the map sent with the fight (world.md 2.2), saved on the fight's row when the step was taken,
 * and read through `teamOf` so a creature released since is left out. Changing team after walking into a fight
 * does not change who fights it.
 *
 * The one exception: when the team the map sent cannot fight at all (it is empty, or one of its creatures has a
 * skill the game no longer knows), the player's team as it is now is used instead. Otherwise they could never
 * fight this fight, whatever they did. If that team cannot fight either, they are told why in plain words.
 * The fight stays open: they can choose another team and come back, or run away.
 */
export async function teamForFight(ctx: QueryCtx, player: Doc<"players">, fight: Fight): Promise<Doc<"creatures">[]> {
  const sent = await teamOf(ctx, { ...player, teamIds: fight.teamIds });
  if (teamProblem(sent) === null) return sent.slice(0, LARGEST_TEAM);
  const now = await usableTeamOf(ctx, player);
  const problem = teamProblem(now);
  if (problem) throw new ConvexError(problem);
  return now.slice(0, LARGEST_TEAM);
}

/**
 * A creature as it enters a battle. Its class and stats are worked out from its genes here and never saved on it (D-22).
 * `classes` is left out for every creature but a boss, which is read with its own skills added (convex/bossFights.ts).
 */
export function asBattleCreature(id: string, side: BattleSide, genes: Genes, classes: readonly CreatureClass[] = classList()): BattleCreature {
  const { classId, matchingParts, stats, teamHealingShare } = classAndStats(genes, classes, STARTING_CREATURE_STAT_SETTINGS);
  const skills =
    classes === classList() ? skillById() : new Map(classes.flatMap((creatureClass) => creatureClass.skills).map((skill) => [skill.id, skill]));
  return {
    id,
    side,
    stats,
    skills: BODY_PARTS.map((part) => skills.get(genes[part].skillId)!),
    exSkillIds: BODY_PARTS.filter((part) => genes[part].ex).map((part) => genes[part].skillId),
    classId,
    matchingParts,
    teamHealingShare,
  };
}

/** A battle while one call works on it. */
interface Played {
  battle: Battle;
  events: BattleEvent[];
}

/**
 * Plays every wild turn that comes next, until it is one of the player's creatures' turn or the battle is over
 * (battle.md 2.2). A Guardian needs to know who last hit its side, so the picker is given everything that has
 * happened in the fight: the saved events and the ones from this call.
 */
function playWildTurns(played: Played, wild: Doc<"battles">["wild"], sharpness: number, rules: BattleRules, random: Random) {
  for (let moves = 0; played.battle.winner === null; moves += 1) {
    const chooser = wild.find((creature) => creature.id === played.battle.actorId);
    if (!chooser) return;
    if (moves >= MOST_WILD_MOVES_IN_A_ROW) throw new Error("The wild side has not stopped moving.");
    const move = pickWildMove(played.battle, rules, { style: chooser.style, sharpness }, random, {
      eventsSoFar: played.events,
    });
    const result = playMove(played.battle, move, rules, random);
    played.battle = result.battle;
    played.events.push(...result.events);
  }
}

/**
 * Tells the map how the battle ended, once, if it has (world.md 2.3), and gives a win its EX points in the same
 * step (breeding-ex.md 2.1). Returns the result and what the win gave, or null while the battle goes on.
 *
 * `finishFight` refuses a fight that already has an outcome, so neither can happen twice for one fight.
 * `random` is the fight's own run of numbers, carried on from the battle's last one.
 */
async function tellTheMapIfOver(
  ctx: MutationCtx,
  player: Doc<"players">,
  fight: Fight,
  ended: { battleId: Id<"battles">; battle: Battle; random: ReturnType<typeof fightRandom> },
): Promise<{ result: "win" | "loss"; exAwards: ExAwardView[] } | null> {
  const { battleId, battle, random } = ended;
  if (battle.winner === null) return null;
  const result = battle.winner === PLAYER_SIDE ? ("win" as const) : ("loss" as const);
  await finishFight(ctx, player, fight, result, "played");
  if (result !== "win") return { result, exAwards: [] };

  // The encounter's EX value is on its table, or on its boss entry (2.2). A fight with neither gives nothing.
  const exAwards = await awardExForFight(ctx, player, {
    creatureIds: playerCreatureIds({ battle }),
    exValue: await exValueFor(fight),
    random: random.next,
  });
  if (exAwards.length > 0) {
    await ctx.db.patch(battleId, { exAwards, randomDraws: random.used() });
  }
  return { result, exAwards };
}

/**
 * Starts the battle of a fight against this wild group, plays any wild turns that come before the player's
 * first, and saves it. A boss fight passes its boss's group and sharpness, and `boss`: which creature of the
 * group is the boss, and the class list it is read with (`bossSideOf` in convex/bossFights.ts).
 *
 * `random` is the fight's own run of numbers (`fightRandom`), already used to draw the group if one was drawn.
 * Call it once for a fight: check `battleOf` first.
 */
export async function beginBattle(
  ctx: MutationCtx,
  player: Doc<"players">,
  fight: Fight,
  wildSide: {
    team: Doc<"creatures">[];
    group: readonly WildCreature[];
    sharpness: number;
    random: ReturnType<typeof fightRandom>;
    boss?: BossSide["boss"];
  },
): Promise<"win" | "loss" | null> {
  const { team, group, sharpness, random, boss } = wildSide;
  const wild = group.map((creature, index) => ({ id: wildId(index), genes: creature.genes, style: creature.style }));
  const rules = rulesForFight(fight);
  const played: Played = startBattleWithEvents(
    [
      ...team.map((creature) => asBattleCreature(creature._id, PLAYER_SIDE, creature.genes)),
      ...wild.map((creature, place) => {
        if (place !== boss?.place) return asBattleCreature(creature.id, WILD_SIDE, creature.genes);
        const itself = asBattleCreature(creature.id, WILD_SIDE, creature.genes, boss.classes);
        return boss.manaGain === undefined ? itself : { ...itself, manaGain: boss.manaGain };
      }),
    ],
    rules,
    random.next,
  );
  playWildTurns(played, wild, sharpness, rules, random.next);

  const row = {
    encounterId: fight._id,
    playerId: player._id,
    wild,
    sharpness,
    battle: played.battle,
    events: played.events,
    randomDraws: random.used(),
    // Which wild creature is the boss, for a boss fight (D-18). Left out for any other fight.
    ...(boss ? { bossId: wild[boss.place].id } : {}),
  };
  savedBattleSchema.parse(row);
  const battleId = await ctx.db.insert("battles", row);
  // Every move used before the player's first turn is discovered now, with every skill on their own creatures (5.1).
  await discover(ctx, player, revealedByEvents(played.events));
  const end = await tellTheMapIfOver(ctx, player, fight, { battleId, battle: played.battle, random });
  return end?.result ?? null;
}

// ---------------------------------------------------------------------------------------------------------------
// What the browser may ask for
// ---------------------------------------------------------------------------------------------------------------

/**
 * Starts the battle of the signed-in player's open fight. It is safe to call again: a fight that has a battle
 * keeps it, and nothing is drawn twice. The browser sends nothing.
 */
export const start = mutation({
  args: {},
  handler: async (ctx): Promise<{ encounterId: Id<"encounters"> }> => {
    const player = await playerForChange(ctx);
    const fight = await openFight(ctx, player._id);
    if (!fight) throw new ConvexError(NOT_IN_A_FIGHT);
    return startBattleOf(ctx, player, fight);
  },
});

/** Starts the battle of an open fight, once. A boss's tile starts its fight with this too (convex/bossTile.ts). */
export async function startBattleOf(ctx: MutationCtx, player: Doc<"players">, fight: Fight): Promise<{ encounterId: Id<"encounters"> }> {
  if (await battleOf(ctx, fight._id)) return { encounterId: fight._id };

  if (fight.kind === "boss") {
    // A boss fight (battle.md 3): the group is written out in the boss entry, so nothing about it is drawn.
    // The fight's seed still gives everything random in the battle.
    const boss = await bossEncounterFor(fight);
    if (!boss) throw new ConvexError(NO_BOSS_FIGHTS);
    const team = await teamForFight(ctx, player, fight);
    // The entry cost is taken here, once, when the battle starts, and never given back (3.3, 4.1). It is the
    // last thing that can refuse, so nobody pays for a battle that did not start.
    const paid = await payBossEntry(ctx, player, fight.encounterRef);
    await beginBattle(ctx, paid, fight, { team, ...bossSideOf(boss), random: fightRandom(fight.seed) });
    return { encounterId: fight._id };
  }
  // The creatures the player has been looking at since the fight appeared (convex/wildGroup.ts).
  const drawn = await wildGroupOf(ctx, player, fight);
  if (!drawn) throw new ConvexError(NOTHING_TO_FIGHT);
  const team = await teamForFight(ctx, player, fight);
  await beginBattle(ctx, player, fight, { team, group: drawn.group, sharpness: drawn.table.sharpness, random: drawn.random });
  return { encounterId: fight._id };
}

/** Why the creature whose turn it is may not play this move, in plain words. Null when it may. */
export function moveRefusal(battle: Battle, rules: BattleRules, actor: Fighter, chosen: Move): string | null {
  // Rest is always allowed (battle.md 7.2).
  if (chosen.skillId === REST_ID) return chosen.targetId === undefined ? null : TAKES_NO_TARGET;
  const known = chosen.skillId === PLAIN_ATTACK_ID || actor.skills.some((skill) => skill.id === chosen.skillId);
  if (!known) return NOT_ITS_SKILL;
  const legal = legalMoves(battle, rules).find((candidate) => candidate.skillId === chosen.skillId);
  if (!legal) return NOT_ENOUGH_MANA;
  if (legal.targets === null) return chosen.targetId === undefined ? null : TAKES_NO_TARGET;
  if (chosen.targetId === undefined) return NEEDS_TARGET;
  return legal.targets.includes(chosen.targetId) ? null : NOT_A_TARGET;
}

/**
 * Plays the move the player chose for their creature whose turn it is, then every wild turn that follows.
 * The browser sends only the skill and, when the skill needs one, the target. To rest it sends "rest" as the skill.
 * Returns what happened.
 */
export const move = mutation({
  args: { skillId: v.string(), targetId: v.optional(v.string()), seen: v.optional(v.number()) },
  handler: async (
    ctx,
    { skillId, targetId, seen: sawEvents },
  ): Promise<{
    encounterId: Id<"encounters">;
    /** The number of the first event below, counting every event of the fight from 0. */
    eventsFrom: number;
    /** Everything that happened because of this move, in order: the move itself, then the wild turns. */
    events: BattleEvent[];
    /** How the fight ended, if this move ended it. */
    result: "win" | "loss" | null;
    /** What a win added to the team's genes, one entry for each creature that earned. Empty unless this move won the fight. */
    exAwards: ExAwardView[];
  }> => {
    const player = await playerForChange(ctx);
    const fight = await openFight(ctx, player._id);
    if (!fight) {
      const last = await ctx.db
        .query("battles")
        .withIndex("by_player", (q) => q.eq("playerId", player._id))
        .first();
      throw new ConvexError(last ? FIGHT_OVER : NOT_IN_A_FIGHT);
    }
    const saved = await battleOf(ctx, fight._id);
    if (!saved) throw new ConvexError(NOT_STARTED);
    const battle = battleIn(saved);
    const actor = battle.fighters.find((fighter) => fighter.id === battle.actorId);
    if (battle.winner !== null || !actor) throw new ConvexError(FIGHT_OVER);
    if (actor.side !== PLAYER_SIDE) throw new ConvexError(NOT_YOUR_TURN);
    const before = eventsIn(saved);
    mustBeThisTurn(sawEvents, before);

    const rules = rulesForFight(fight);
    const chosen: Move = targetId === undefined ? { skillId } : { skillId, targetId };
    const refusal = moveRefusal(battle, rules, actor, chosen);
    if (refusal) throw new ConvexError(refusal);

    const random = fightRandom(fight.seed, saved.randomDraws);
    let played: Played;
    try {
      const result = playMove(battle, chosen, rules, random.next);
      played = { battle: result.battle, events: [...before, ...result.events] };
    } catch (error) {
      // The battle rules have the last word on what is legal. Their own messages name ids, so the player gets a
      // plain sentence and the rules' own message goes to the server log, but never for a sealed world.
      console.error(isSealed() ? MOVE_NOT_ALLOWED : error);
      throw new ConvexError(MOVE_NOT_ALLOWED);
    }
    playWildTurns(played, saved.wild, saved.sharpness, rules, random.next);

    await ctx.db.patch(saved._id, { battle: played.battle, events: played.events, randomDraws: random.used() });
    // A move that is used is discovered in the same step (5.3), so the events sent back already show it.
    const known = await discover(ctx, player, revealedByEvents(played.events));
    const end = await tellTheMapIfOver(ctx, player, fight, { battleId: saved._id, battle: played.battle, random });
    return {
      encounterId: fight._id,
      eventsFrom: before.length,
      events: eventsFor(known, played.battle.fighters, PLAYER_SIDE, played.events.slice(before.length)),
      result: end?.result ?? null,
      exAwards: end?.exAwards ?? [],
    };
  },
});

/** One skill as the battle screen shows it, when the player may read it. Its shape has one home: convex/discovery.ts. */
export type BattleSkillView = ShownSkillCard;

/** What Rest would do for the creature whose turn it is (battle.md 7.2). */
export interface RestOffer {
  /** The extra mana it would gain, never past a full bar. */
  gives: number;
}
export const restOffer = (actor: Pick<Fighter, "mana">, { settings: { mana } }: BattleRules): RestOffer => ({
  gives: Math.max(0, Math.min(mana.rest, mana.full - actor.mana)),
});

/**
 * One move of the creature whose turn it is: the card, and whom it may be aimed at. `wasted` is what of it would do
 * nothing right now, for each aim, such as a weaker slow on a creature that has a stronger one (battle.md 7.3). Left out
 * when all of it works. It is only a warning: the move may be played all the same.
 */
export type MoveView = BattleSkillView & { targets: string[] | null; wasted?: WastedAim[] };

/** The plain attack as a card, with what this creature does with it. */
export const plainAttackCard = (rules: BattleRules, creatureId: string, numbers: NumbersInBattle): BattleSkillView => ({
  skillId: PLAIN_ATTACK_ID,
  name: PLAIN_ATTACK_NAME,
  part: null,
  ex: false,
  cost: 0,
  target: plainAttack(rules.settings).target,
  ...numbers(creatureId, PLAIN_ATTACK_ID),
});

/** What the creature whose turn it is may play: each skill it can pay for, then the plain attack. A PvP match uses it too (convex/matches.ts). */
export function movesOf(battle: Battle, rules: BattleRules, actor: Fighter, links: PictureLinks, numbers: NumbersInBattle): MoveView[] {
  return legalMoves(battle, rules).map(({ skillId, targets }) => {
    const own = actor.skills.find((skill) => skill.id === skillId);
    const skill = own
      ? shownSkillCard(own, actor.exSkillIds?.includes(skillId) ?? false, links, numbers(actor.id, skillId))
      : plainAttackCard(rules, actor.id, numbers);
    const wasted = wastedBy(battle, { skillId, targets }, rules);
    return { ...skill, targets, ...(wasted.length > 0 && { wasted }) };
  });
}

/** One creature as the battle screen shows it. */
export interface BattleCreatureView {
  /** Its id inside the battle. For the player's creature this is the creature's own id. */
  id: string;
  side: BattleSide;
  /** The name the player gave it, or a boss's own. Left out until they give one, and for every other wild creature. */
  name?: string;
  classId: string;
  className: string;
  /** Health left, and its full Health. */
  health: number;
  fullHealth: number;
  /** The mana it holds, and what a full bar holds (battle.md 7.2). Sent for every creature, the wild ones too. */
  mana: number;
  fullMana: number;
  defeated: boolean;
  /** What is on it right now. `turnsLeft` is null for an effect with no timer (Stun). */
  effects: { kind: EffectKind; size: number; turnsLeft: number | null }[];
  /**
   * Its four skills, in body-part order: crown, arms, mantle, tail.
   *
   * The player's own creature: every card can be read, each with the mana it costs. A wild creature: a skill the
   * player has discovered can be read, and any other is a "?" card that says only which body part it is, and not
   * what it costs (battle.md 5.2).
   */
  skills: SkillCard[];
}

/**
 * One wild creature before the fight: its class and how its four parts look, which is what anybody standing in front of
 * it sees (5.2). Its skills, numbers and style are not here, and neither is whether a skill is EX.
 */
export interface WildCreatureLook {
  /** The id it will have in the battle. */
  id: string;
  classId: string;
  className: string;
  parts: PartLook[];
}

/** Everything the battle screen is told. */
export type BattleView =
  /**
   * The fight is open and its battle has not started. `canStart` is false when there is nothing real to fight.
   * `runAway` is whether the player can run away now, and what it costs.
   * `entryCost` is what starting the battle of a boss fight costs, whether the player can pay it now, and when
   * the boss opens again if they have had today's fight with it (battle.md 3.3). It is taken when the battle
   * starts. Left out for a wild fight, which costs nothing.
   * `wild` is every wild creature that stands there, as the battle will start with them. Left out when there is nothing
   * to fight, and for a boss fight: nobody sees a boss before the fight (3.5).
   */
  | { status: "notStarted"; encounterId: Id<"encounters">; kind: Fight["kind"]; canStart: boolean; runAway: RunAwayOffer; entryCost?: BossEntryCost; wild?: WildCreatureLook[] }
  | {
      status: "going" | "over";
      encounterId: Id<"encounters">;
      kind: Fight["kind"];
      /** In a boss fight, the id of the wild creature that is the boss: one of `creatures`. Left out for a wild fight. */
      bossId?: string;
      /** The boss's own picture, when it has one: a file name, or a link in a sealed world (`bossPictureFor`). */
      bossPicture?: string;
      /** True when it is the awakened boss: it is drawn with a glow of its own. */
      bossAwakened?: true;
      /** True when this win left the player an echo (convex/echoes.ts). */
      echoWon?: true;
      /** The player's creatures in team order, then the wild creatures. */
      creatures: BattleCreatureView[];
      /**
       * Whose turn it is, and what they may play: each skill it can pay for and the plain attack. `targets` are
       * the creatures it may be aimed at, or null when the skill takes no chosen target. Null once the fight is over.
       * `rest` is the other thing it may always do: send "rest" as the skill, with no target. `gives` is the mana it
       * would gain by it, 0 when its bar is full.
       * While the fight is going it is always one of the player's creatures.
       */
      turn: { creatureId: string; moves: MoveView[]; rest: RestOffer } | null;
      /** The creature moving now, then the turns after it if nothing else changes (battle.md 1.5). Empty once over. */
      upcomingTurns: string[];
      /** The round each of those turns is in, in the same order, so the screen can show where the next round starts. */
      upcomingRounds: number[];
      /** The round being played, from 1: it ends once everybody still standing has had a turn (battle.md 1.2). */
      round: number;
      /** The last round without sudden death, and the share of its full Health each creature loses at the end of this one (7.4). */
      suddenDeath: SuddenDeathView;
      /** Who goes first when everything else is tied. Drawn once, and shown to both sides (battle.md 1.3). */
      tieBreakOrder: string[];
      /** The number of the first event below, counting every event of the fight from 0. */
      eventsFrom: number;
      /** What has happened, oldest first: from the start, or from the number the browser passed. */
      events: BattleEvent[];
      /** How many events the fight has had so far. Pass it back as `sinceEvent` to be sent only what is new. */
      eventCount: number;
      /** How the fight ended, and whether it was played out or lost at the daily reset. Both null while it is going. */
      result: EncounterResult | null;
      endedBy: "played" | "reset" | null;
      /** What a win added to the team's genes, one entry for each creature that earned. Empty unless the fight was won. */
      exAwards: ExAwardView[];
      /**
       * Whether the player can run away now, in place of a move, and what it costs (battle.md 4.1). The screen
       * shows the choice only when `offered` is true. Null once the fight is over.
       */
      runAway: RunAwayOffer | null;
    };

export const classNameOf = (classId: string) =>
  classId === WANDERYN_CLASS_ID ? WANDERYN_NAME : (classList().find((c) => c.id === classId)?.name ?? classId);

/** One creature as this player may see it. `known` is everything the player has discovered, and `name` is its own name, if it has one. */
function creatureView(fighter: Fighter, known: Known, name: string | undefined, links: PictureLinks, numbers: NumbersInBattle): BattleCreatureView {
  const own = fighter.side === PLAYER_SIDE;
  // A wild creature's skill is sent only if the player has discovered it. Any other is sent as a "?" card, so
  // neither it nor what it costs can be read out of the page.
  const skills = skillCards(known, fighter, own, links, numbers);
  const classId = fighter.classId ?? WANDERYN_CLASS_ID;
  return {
    id: fighter.id,
    side: fighter.side as BattleSide,
    name,
    classId,
    className: classNameOf(classId),
    health: fighter.health,
    fullHealth: fighter.stats.health,
    mana: fighter.mana,
    fullMana: STARTING_BATTLE_RULES.settings.mana.full,
    defeated: fighter.defeated,
    effects: fighter.effects.map(({ kind, size, turnsLeft }) => ({ kind, size, turnsLeft })),
    skills,
  };
}

/**
 * How the wild creatures of a fight look before it starts. A part the player has not discovered goes through the same
 * door as its "?" card in the fight, so its picture is all it gives away (convex/pictures.ts).
 */
async function wildLooks(ctx: QueryCtx, player: Doc<"players">, fight: Fight, group: readonly WildCreature[]): Promise<WildCreatureLook[]> {
  const known = await knownTo(ctx, player);
  const links = await pictureLinks(player, skillsOn(group), known, { kind: "fight", id: fight._id });
  return group.map(({ genes }, place) => {
    const id = wildId(place);
    const classId = classIdOf(genes);
    const parts = skillCardsFromGenes(known, { id, genes }, false, links).map((card): PartLook => {
      if (card.hidden) return card.partVisual ?? { part: card.part, classId, rare: false };
      const { rareArtUrl: _card, ...look } = skillLook(skillById().get(card.skillId)!, links);
      return { part: card.part!, ...look };
    });
    return { id, classId, className: classNameOf(classId), parts };
  });
}

/**
 * The battle screen's one question: the battle of a fight, as far as a player may see it.
 *
 * With no `encounterId` it is the signed-in player's open fight. With one, it is that fight, open or over, if it
 * is theirs: the screen passes the id it was given so it can still show a fight after it has ended. Null when
 * nobody is signed in, there is no such fight, or it is someone else's.
 *
 * Closing and reopening the app is only asking this again.
 *
 * Never sent: the seed, a wild creature's style, the table's sharpness, a wild creature's genes or stats, a wild
 * creature's skill the player has not discovered (battle.md 5: it is sent as a "?" card), any
 * creature's turn bar, or anything else that would let a player work out what
 * the wild side will do or what is about to be rolled.
 */
export const view = query({
  args: { encounterId: v.optional(v.id("encounters")), sinceEvent: v.optional(v.number()) },
  handler: async (ctx, { encounterId, sinceEvent }): Promise<BattleView | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const fight = encounterId ? await ctx.db.get(encounterId) : await openFight(ctx, player._id);
    if (!fight || fight.playerId !== player._id) return null;
    const saved = await battleOf(ctx, fight._id);
    if (!saved) {
      // A fight that ended with no battle (the player ran, or the day was over) has nothing to show.
      if (fight.outcome) return null;
      const drawn = await wildGroupOf(ctx, player, fight);
      return {
        status: "notStarted",
        encounterId: fight._id,
        kind: fight.kind,
        canStart: await realBattleCanBeMade(fight),
        runAway: runAwayOfferFor(player),
        ...(fight.kind === "boss" ? { entryCost: await bossEntryCostFor(ctx, player, fight.encounterRef) } : {}),
        ...(drawn ? { wild: await wildLooks(ctx, player, fight, drawn.group) } : {}),
      };
    }

    const battle = battleIn(saved);
    const events = eventsIn(saved);
    const known = await knownTo(ctx, player);
    const names = await namesOf(ctx, playerCreatureIds(saved));
    // Of the wild side, only a boss can have a name.
    const boss = saved.bossId === undefined ? null : await bossEncounterFor(fight);
    const bossName = boss?.name;
    if (saved.bossId !== undefined && bossName !== undefined) names.set(saved.bossId as Id<"creatures">, bossName);
    const skills = battle.fighters.flatMap((fighter) => fighter.skills);
    const links = await pictureLinks(player, skills, known, { kind: "fight", id: fight._id });
    const bossPicture = await bossPictureFor(player, boss, fight._id);
    // The fight's own row says whether it is over. A fight the player ran from, or lost at the daily reset, is
    // over even though nobody won the battle.
    const going = fight.outcome === undefined && battle.winner === null && battle.actorId !== null;
    const rules = rulesForFight(fight);
    const actor = going ? battle.fighters.find((fighter) => fighter.id === battle.actorId) : undefined;
    const from = Number.isInteger(sinceEvent) ? Math.min(Math.max(sinceEvent!, 0), events.length) : 0;
    const numbers = numbersIn(battle, rules, known, PLAYER_SIDE);
    return {
      status: going ? "going" : "over",
      encounterId: fight._id,
      kind: fight.kind,
      ...(saved.bossId === undefined ? {} : { bossId: saved.bossId }),
      ...(bossPicture ? { bossPicture } : {}),
      ...(boss?.awakened ? { bossAwakened: true as const, ...(fight.outcome?.result === "win" && { echoWon: true as const }) } : {}),
      creatures: battle.fighters.map((fighter) => creatureView(fighter, known, names.get(fighter.id), links, numbers)),
      turn: actor
        ? {
            creatureId: actor.id,
            moves: movesOf(battle, rules, actor, links, numbers),
            rest: restOffer(actor, rules),
          }
        : null,
      ...roundsIn(battle, rules, going),
      tieBreakOrder: [...battle.turnOrder.tieBreakOrder],
      eventsFrom: from,
      events: eventsFor(known, battle.fighters, PLAYER_SIDE, events.slice(from)),
      eventCount: events.length,
      result: fight.outcome?.result ?? null,
      endedBy: fight.outcome?.endedBy ?? null,
      exAwards: exAwardsOf(saved),
      runAway: going ? runAwayOfferFor(player) : null,
    };
  },
});
