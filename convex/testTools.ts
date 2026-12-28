import type { RegisteredMutation } from "convex/server";
import { ConvexError, v, type ObjectType, type PropertyValidators } from "convex/values";
import {
  BODY_PARTS,
  creatureSchema,
  LIFE_SKILL_IDS,
  tileAt,
  type BodyPart,
  type Creature,
  type CreatureSkill,
  type LifeSkillId,
} from "../packages/contracts/src/index.ts";
import { LARGEST_TEAM } from "../packages/game-rules/src/battle/battle.ts";
import { isHidden, type Known } from "../packages/game-rules/src/discovery/discovery.ts";
import { awardExForWin, STARTING_EX_SETTINGS } from "../packages/game-rules/src/ex/ex-progress.ts";
import { levelFromXp, MAX_LEVEL } from "../packages/game-rules/src/levels.ts";
import { periodOf } from "../packages/game-rules/src/period.ts";
import { sidesToPick } from "../packages/game-rules/src/pvp/draft.ts";
import { randomIndex } from "../packages/game-rules/src/random.ts";
import { neighbour } from "../packages/game-rules/src/walking.ts";
import { findMap, findRegion, mapKey, sameCell } from "../packages/game-rules/src/worldMap.ts";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { classOf } from "./breeding";
import { ROLLOVER } from "./calendar";
import { acceptedChallengeOf } from "./challenges";
import { contestOf } from "./contest";
import { usableTeamOf } from "./creatureLock";
import { discover, knownTo } from "./discovery";
import { draftGoingFor } from "./draft";
import { DRAFT_SETTINGS } from "./draftSettings";
import { TEST_TOOLS } from "./economy";
import { recordEnergy } from "./energy";
import { joining } from "./invites";
import { leaveLockedRegion } from "./lockedRegion";
import { battleInMatch, matchInPlay } from "./matches";
import { MATCH_SETTINGS } from "./matchSettings";
import { dropPhotos } from "./photos";
import { findPlayer, moveToToday, playerForChange } from "./session";
import { classList, regionList, skillById, startPosition } from "./theWorld";
import { testingHelpOn } from "./testingHelp";
import { regionsOpenTo, totalLevelOf, UNLOCKS } from "./unlocks";
import { mustBeFree } from "./walk";

// The test tools: so that a few people can try everything in minutes, not weeks. FOR TESTING.
//
// - They work only while the game is being tried out (`testingHelpOn`, convex/README.md). Every change below is made
//   with `testTool`, which asks that first, every time. In a season the server answers null to `mine` and refuses the
//   rest, and the screens show nothing until `mine` answers.
// - A tool works for whoever is signed in and changes only what is theirs.
// - Whatever the game has a function or a rule for goes through it, so a tool leads to nothing the game cannot reach.

const ONLY_THERE = "This only works while the game is being tried out.";
const A_DAY = 24 * 60 * 60 * 1000;

/** One tool. Whether the tools work is asked before anything else, and `player` is whoever is signed in. */
const testTool = <Args extends PropertyValidators, Answer>(
  args: Args,
  does: (ctx: MutationCtx, player: Doc<"players">, given: ObjectType<Args>) => Promise<Answer>,
): RegisteredMutation<"public", ObjectType<Args>, Promise<Answer>> =>
  mutation({
    args: args as PropertyValidators,
    handler: async (ctx, given): Promise<Answer> => {
      if (!testingHelpOn()) throw new ConvexError(ONLY_THERE);
      return does(ctx, await playerForChange(ctx), given as ObjectType<Args>);
    },
  });

const oneOf = <T>(list: readonly T[]): T => list[randomIndex(Math.random, list.length)];

// ---------------------------------------------------------------------------------------------------------------
// What the page shows
// ---------------------------------------------------------------------------------------------------------------

/** Every boss on the maps, in the order of the maps. */
const bossList = () =>
  regionList().flatMap((region) =>
    region.maps.flatMap(({ map, boss }) => (boss ? [{ region, place: { region: region.cell, map }, tile: boss.tile, bossRef: boss.bossRef }] : [])),
  );

/** The skills a creature may be made of by name: ordinary ones the player has discovered. Never any other. */
const mayChoose = (known: Known) => (skill: CreatureSkill) => !skill.rare && !isHidden({ skillId: skill.id, ex: false }, known);

/** Whose time is running out: this player's in a match or a draft. Null when nobody waits for them alone. */
async function clockOf(ctx: QueryCtx, player: Doc<"players">, now: number) {
  const match = await matchInPlay(ctx, player._id);
  if (match) return match.turnPlayerId === player._id ? { kind: "match" as const, match } : null;
  const draft = await draftGoingFor(ctx, player._id, now);
  const you = draft?.playerAId === player._id ? "A" : "B";
  const waiting = draft ? sidesToPick(draft, DRAFT_SETTINGS) : [];
  return draft && waiting.length === 1 && waiting[0] === you ? { kind: "draft" as const, draft } : null;
}

/**
 * What the test tools can do for the signed-in player. Null on every server but the test server, and that is how the
 * screens know to show none of them.
 */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    if (!testingHelpOn()) return null;
    const player = await findPlayer(ctx);
    if (!player) return null;
    const total = await totalLevelOf(ctx, player);
    const xp = await xpRows(ctx, player);
    const choosable = mayChoose(await knownTo(ctx, player));
    return {
      energy: TEST_TOOLS.energyPerPress,
      /** Whether somebody who starts over needs the invite code to come back. */
      needsCode: joining() === "code",
      /** What a total level opens, and whether this player is there. */
      opens: Object.entries(UNLOCKS).map(([id, { name, level }]) => ({ id, name, level, reached: total >= level })),
      lifeSkills: xp.map(({ lifeSkillId, xp }) => ({ id: lifeSkillId, level: levelFromXp(xp).level })),
      classes: classList().map(({ id, name }) => ({ id, name })),
      /** What a creature can be made of: only ordinary skills this player has discovered. */
      skills: classList().flatMap(({ name, skills }) =>
        skills.filter(choosable).map((skill) => ({ skillId: skill.id, name: skill.name, part: skill.part, className: name })),
      ),
      /** Named by their region only. A boss is asked for by its place in this list. */
      bosses: bossList().map(({ region, bossRef }) => ({ region: region.label, beaten: player.bossesBeaten.includes(bossRef) })),
      /** Whether the player's own time to move or to pick is running. */
      clock: (await clockOf(ctx, player, Date.now()))?.kind ?? null,
    };
  },
});

// ---------------------------------------------------------------------------------------------------------------
// Energy and levels
// ---------------------------------------------------------------------------------------------------------------

export const energy = testTool({}, async (ctx, player) => {
  await ctx.db.patch(player._id, { energy: player.energy + TEST_TOOLS.energyPerPress });
  await recordEnergy(ctx, player, { earned: TEST_TOOLS.energyPerPress });
});

interface SkillXp {
  lifeSkillId: LifeSkillId;
  row: Doc<"playerLifeSkills"> | undefined;
  xp: number;
}
async function xpRows(ctx: QueryCtx, player: Doc<"players">): Promise<SkillXp[]> {
  const rows = await ctx.db
    .query("playerLifeSkills")
    .withIndex("by_player_skill", (q) => q.eq("playerId", player._id))
    .collect();
  return LIFE_SKILL_IDS.map((lifeSkillId) => {
    const row = rows.find((one) => one.lifeSkillId === lifeSkillId);
    return { lifeSkillId, row, xp: row?.xp ?? 0 };
  });
}
async function saveXp(ctx: MutationCtx, player: Doc<"players">, { lifeSkillId, row, xp }: SkillXp) {
  if (row) await ctx.db.patch(row._id, { xp });
  else if (xp > 0) await ctx.db.insert("playerLifeSkills", { playerId: player._id, lifeSkillId, xp });
}
/** Just enough XP for the next level. Null at the highest one. */
function atNextLevel(xp: number): number | null {
  const { xpIntoLevel, xpForNextLevel } = levelFromXp(xp);
  return xpForNextLevel === null ? null : xp + xpForNextLevel - xpIntoLevel;
}

/**
 * Gives a player just enough XP to reach a total level. The lowest skill goes up first, one level at a time. XP they
 * already have is kept, so it never lowers a level.
 */
export async function giveXpUpTo(ctx: MutationCtx, player: Doc<"players">, totalLevel: number) {
  const skills = await xpRows(ctx, player);
  const levelOf = ({ xp }: SkillXp) => levelFromXp(xp).level;
  for (let total = await totalLevelOf(ctx, player); total < totalLevel; total += 1) {
    const lowest = skills.reduce((a, b) => (levelOf(b) < levelOf(a) ? b : a));
    const next = atNextLevel(lowest.xp);
    if (next === null) throw new ConvexError(`Every skill is at its highest level at total level ${total}.`);
    lowest.xp = next;
  }
  for (const skill of skills) await saveXp(ctx, player, skill);
}

/** Up to the total level where something opens. */
export const reachLevel = testTool({ opens: v.string() }, async (ctx, player, { opens }) => {
  if (!Object.hasOwn(UNLOCKS, opens)) throw new ConvexError("Nothing like that opens at a total level.");
  const { name, level } = UNLOCKS[opens as keyof typeof UNLOCKS];
  if ((await totalLevelOf(ctx, player)) >= level) throw new ConvexError(`You already have the level for ${name.toLowerCase()}.`);
  await giveXpUpTo(ctx, player, level);
});

/** One real-life skill up by some levels, and never above the highest. */
export const raiseSkill = testTool({ lifeSkillId: v.string(), levels: v.number() }, async (ctx, player, { lifeSkillId, levels }) => {
  const skill = (await xpRows(ctx, player)).find((one) => one.lifeSkillId === lifeSkillId);
  if (!skill) throw new ConvexError("There is no such skill.");
  if (!Number.isInteger(levels) || levels < 1 || levels > MAX_LEVEL) throw new ConvexError(`Give a whole number of levels, from 1 to ${MAX_LEVEL}.`);
  if (atNextLevel(skill.xp) === null) throw new ConvexError("That skill is at its highest level.");
  for (let up = 0; up < levels; up += 1) skill.xp = atNextLevel(skill.xp) ?? skill.xp;
  await saveXp(ctx, player, skill);
});

// ---------------------------------------------------------------------------------------------------------------
// Creatures
// ---------------------------------------------------------------------------------------------------------------

/** One part of a creature of the player's own becomes EX, by the rule a won fight goes by. */
export const makeEx = testTool({ creatureId: v.id("creatures"), bodyPart: v.string() }, async (ctx, player, { creatureId, bodyPart }) => {
  const creature = await ctx.db.get(creatureId);
  if (!creature || creature.ownerId !== player._id || creature.releasedAt !== undefined) throw new ConvexError("That is not one of your creatures.");
  const part = BODY_PARTS.find((one) => one === bodyPart);
  if (!part) throw new ConvexError("There is no such body part.");
  const gene = creature.genes[part];
  if (gene.ex) throw new ConvexError("That skill is EX already.");
  const { team } = awardExForWin([{ id: creatureId, genes: { [part]: gene } }], STARTING_EX_SETTINGS.pointsNeeded, STARTING_EX_SETTINGS, Math.random);
  await ctx.db.patch(creatureId, { genes: { ...creature.genes, [part]: { skillId: gene.skillId, ...exOnly(team[0].genes[part]) } } });
  await discover(ctx, player);
});
const exOnly = ({ ex, exPoints }: { ex: boolean; exPoints: number }) => ({ ex, exPoints });

type Skills = Record<BodyPart, CreatureSkill>;

/** Adds a creature as a capture does (convex/capture.ts): no EX, and from the region the player stands in. */
async function addCreature(ctx: MutationCtx, player: Doc<"players">, skills: Skills): Promise<string | null> {
  const genes = Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: skills[part].id, ex: false, exPoints: 0 }])) as Creature["genes"];
  const made = {
    ownerId: player._id,
    genes,
    origin: "captured" as const,
    parentIds: [],
    regionIds: [findRegion(regionList(), player.position.region)!.id],
    breedCount: 0,
    createdAt: Date.now(),
  };
  creatureSchema.parse(made);
  await ctx.db.insert("creatures", made);
  await discover(ctx, player);
  return classOf(genes)?.className ?? null;
}

const partChoices = v.object({
  crown: v.optional(v.string()),
  eyes: v.optional(v.string()),
  arms: v.optional(v.string()),
  mantle: v.optional(v.string()),
  tail: v.optional(v.string()),
});

/**
 * A creature with the parts the player names. A part they leave open is drawn from what they have discovered, of the
 * class they chose if they chose one. So this never shows them a skill they have not met.
 */
export const makeCreature = testTool({ classId: v.optional(v.string()), parts: partChoices }, async (ctx, player, { classId, parts }) => {
  const from = classId === undefined ? classList() : classList().filter(({ id }) => id === classId);
  if (from.length === 0) throw new ConvexError("There is no such class.");
  const choosable = mayChoose(await knownTo(ctx, player));
  const skills = Object.fromEntries(
    BODY_PARTS.map((part) => {
      const asked = parts[part];
      if (asked !== undefined) {
        const skill = skillById().get(asked);
        // One answer for every other skill, so nobody can find out here which ones there are.
        if (!skill || skill.part !== part || !choosable(skill)) throw new ConvexError("Choose from the skills you have discovered.");
        return [part, skill];
      }
      const pool = from.flatMap((each) => each.skills).filter((skill) => skill.part === part && choosable(skill));
      if (pool.length === 0) throw new ConvexError(`You have not met enough of ${from.length === 1 ? from[0].name : "these skills"} yet. Choose the parts, or let it surprise you.`);
      return [part, oneOf(pool)];
    }),
  ) as Skills;
  return { className: await addCreature(ctx, player, skills) };
});

/** Five ordinary parts of one class. With `rare` one of them is a rare one. */
function surprise(rare: boolean): Skills {
  const classes = classList().filter(({ skills }) => !rare || skills.some((skill) => skill.rare));
  if (classes.length === 0) throw new ConvexError("There are no rare skills in this world.");
  const { skills } = oneOf(classes);
  const drawn = Object.fromEntries(BODY_PARTS.map((part) => [part, oneOf(skills.filter((skill) => skill.part === part && !skill.rare))])) as Skills;
  const special = rare ? oneOf(skills.filter((skill) => skill.rare)) : null;
  return special ? { ...drawn, [special.part]: special } : drawn;
}

/** A creature nobody chose. It can have skills the player has not met, as a wild one can, so it does not say what came. */
export const surpriseMe = testTool({ rare: v.boolean() }, async (ctx, player, { rare }) => {
  await addCreature(ctx, player, surprise(rare));
});

/** Makes the team three, with surprises if the player owns too few. For PvP and tournaments with a new player. */
export const fillTeam = testTool({}, async (ctx, player) => {
  const team = (await usableTeamOf(ctx, player)).map(({ _id }) => _id);
  if (team.length === LARGEST_TEAM) throw new ConvexError("Your team is full already.");
  while (team.length < LARGEST_TEAM) {
    await addCreature(ctx, player, surprise(false));
    const newest = await ctx.db
      .query("creatures")
      .withIndex("by_owner", (q) => q.eq("ownerId", player._id))
      .order("desc")
      .first();
    team.push(newest!._id);
  }
  await ctx.runMutation(api.team.choose, { creatureIds: team });
});

// ---------------------------------------------------------------------------------------------------------------
// The boss
// ---------------------------------------------------------------------------------------------------------------

function bossAt(place: number) {
  const boss = bossList()[place];
  if (!boss) throw new ConvexError("There is no such boss.");
  return boss;
}

/** Puts the player on a tile next to a boss, from where one step leads onto it. Its region has to be open to them. */
export const visitBoss = testTool({ boss: v.number() }, async (ctx, player, { boss: which }) => {
  const { region, place, tile } = bossAt(which);
  await mustBeFree(ctx, player);
  if (!(await regionsOpenTo(ctx, player))(region)) throw new ConvexError("The region of that boss is not open to you yet.");
  const beside = (["down", "left", "right", "up"] as const)
    .map((direction) => neighbour({ ...place, tile }, direction))
    .find((at) => at && sameCell(at.region, place.region) && sameCell(at.map, place.map) && tileAt(findMap(regionList(), at), at.tile).walk);
  if (!beside) throw new ConvexError("There is no free tile next to that boss.");
  const key = mapKey(beside);
  await ctx.db.patch(player._id, { position: beside, visitedMaps: player.visitedMaps.includes(key) ? player.visitedMaps : [...player.visitedMaps, key] });
});

/** Marks a boss beaten, or not beaten any more: then it can be fought at once, and what it opened closes again. */
export const markBoss = testTool({ boss: v.number(), beaten: v.boolean() }, async (ctx, player, { boss: which, beaten }) => {
  const { bossRef } = bossAt(which);
  await mustBeFree(ctx, player);
  const others = player.bossesBeaten.filter((one) => one !== bossRef);
  await ctx.db.patch(player._id, { bossesBeaten: beaten ? [...others, bossRef] : others });
  await leaveLockedRegion(ctx, player._id);
});

// ---------------------------------------------------------------------------------------------------------------
// The day, and the time in a match
// ---------------------------------------------------------------------------------------------------------------

const dayBefore = (day: string) => new Date(Date.parse(day) - A_DAY).toISOString().slice(0, 10);

/**
 * Ends the player's day now. Everything they did is moved back by one day, as if they had done it a day earlier, and
 * then the game ends the day itself (`moveToToday`): energy is cleared, an open fight is lost and every daily task opens
 * again. What belongs to two players stays where it is: their matches, and with them the energy wagered today. Eggs keep
 * their time too. They have a button of their own.
 */
export const endDay = testTool({}, async (ctx, player) => {
  const logs = await ctx.db
    .query("activityLogs")
    .withIndex("by_player_day", (q) => q.eq("playerId", player._id))
    .collect();
  for (const { _id, day, rhythm, loggedAt, removedAt, swaps } of logs) {
    const earlier = dayBefore(day);
    await ctx.db.patch(_id, {
      day: earlier,
      period: periodOf(earlier, rhythm, ROLLOVER),
      loggedAt: loggedAt - A_DAY,
      ...(removedAt === undefined ? {} : { removedAt: removedAt - A_DAY }),
      ...(swaps ? { swaps: swaps.map(({ at, xp }) => ({ at: at - A_DAY, xp })) } : {}),
    });
  }
  const days = await ctx.db
    .query("playerDays")
    .withIndex("by_player_day", (q) => q.eq("playerId", player._id))
    .collect();
  for (const { _id, day } of days) await ctx.db.patch(_id, { day: dayBefore(day) });
  for (const { _id, startedAt, outcome } of await fightsOf(ctx, player)) {
    await ctx.db.patch(_id, { startedAt: startedAt - A_DAY, ...(outcome ? { outcome: { ...outcome, endedAt: outcome.endedAt - A_DAY } } : {}) });
  }
  await ctx.db.patch(player._id, {
    day: dayBefore(player.day),
    ...(player.closedRegions ? { closedRegions: player.closedRegions.map(({ regionId, until }) => ({ regionId, until: until - A_DAY })) } : {}),
  });
  await moveToToday(ctx, (await ctx.db.get(player._id))!);
});

const fightsOf = (ctx: QueryCtx, player: Doc<"players">) =>
  ctx.db
    .query("encounters")
    .withIndex("by_player_outcome", (q) => q.eq("playerId", player._id))
    .collect();

/**
 * Lets the player's OWN time run out at once, in a match or in a draft, to see what the game then does. It does nothing
 * to the other player's time, and is refused while both have to pick.
 */
export const runOutMyTime = testTool({}, async (ctx, player) => {
  const now = Date.now();
  const clock = await clockOf(ctx, player, now);
  if (!clock) throw new ConvexError("Your time is not running: it is not your turn, or you both still have to pick.");
  if (clock.kind === "draft") {
    await ctx.db.patch(clock.draft._id, { pickBy: now });
    await ctx.runMutation(api.draft.check, {});
    return;
  }
  const { match } = clock;
  await ctx.db.patch(match._id, { turnBeganAt: now - MATCH_SETTINGS.turnSeconds * 1000 });
  await ctx.runMutation(internal.matchTimer.turnRanOut, { matchId: match._id, turn: battleInMatch(match)!.turnsStarted });
});

// ---------------------------------------------------------------------------------------------------------------
// Starting over
// ---------------------------------------------------------------------------------------------------------------

/** What this player shares with others: drafts, tournaments, and objections to what others ticked. */
async function sharedWithOthers(ctx: QueryCtx, { _id }: Doc<"players">) {
  const asA = await ctx.db.query("drafts").withIndex("by_player_a", (q) => q.eq("playerAId", _id)).collect();
  const asB = await ctx.db.query("drafts").withIndex("by_player_b", (q) => q.eq("playerBId", _id)).collect();
  const tournaments = (await ctx.db.query("tournaments").collect()).filter(({ entrantIds }) => entrantIds.includes(_id));
  const objected = (await ctx.db.query("objections").collect()).some(({ objectorId }) => objectorId === _id);
  const drafts = [...asA, ...asB];
  return {
    any: drafts.length > 0 || tournaments.length > 0 || objected,
    /** The creatures the others still see in those drafts and matches. */
    creatureIds: new Set<Id<"creatures">>(drafts.flatMap(({ picks }) => picks.map(({ creatureId }) => creatureId))),
    playing: tournaments.some(({ state }) => state === "open" || state === "running"),
  };
}

/**
 * The signed-in player as brand new: everything of theirs is deleted, and they make a player again.
 *
 * The errors they ran into stay too, for whoever fixes them. What they share with others stays: a match, a tournament, an objection to somebody else's tick. For somebody who has
 * any, the old player stays too, emptied and without a login, so that the others still see whom they played.
 */
export const startOver = testTool({}, async (ctx, player) => {
  if (joining() === "closed") throw new ConvexError("New players cannot join right now, so you could not come back.");
  const contest = await contestOf(ctx, player._id, Date.now());
  if (contest || (await acceptedChallengeOf(ctx, player._id))) throw new ConvexError("Finish your match first.");
  const shared = await sharedWithOthers(ctx, player);
  if (shared.playing) throw new ConvexError("You are in a tournament. Leave it or cancel it first.");

  const playerId = player._id;
  const logs = await ctx.db.query("activityLogs").withIndex("by_player_day", (q) => q.eq("playerId", playerId)).collect();
  for (const log of logs) {
    await dropPhotos(ctx, log);
    // What others wrote about an entry goes with the entry.
    const about = await ctx.db.query("objections").withIndex("by_log", (q) => q.eq("logId", log._id)).collect();
    for (const { _id } of about) await ctx.db.delete(_id);
  }
  const fights = await fightsOf(ctx, player);
  const tries = await Promise.all(
    fights.map((fight) => ctx.db.query("captureAttempts").withIndex("by_encounter_wild", (q) => q.eq("encounterId", fight._id)).collect()),
  );
  const creatures = await ctx.db.query("creatures").withIndex("by_owner", (q) => q.eq("ownerId", playerId)).collect();
  const rows = [
    ...logs,
    ...fights,
    ...tries.flat(),
    ...creatures.filter(({ _id }) => !shared.creatureIds.has(_id)),
    ...(await ctx.db.query("battles").withIndex("by_player", (q) => q.eq("playerId", playerId)).collect()),
    ...(await ctx.db.query("eggs").withIndex("by_owner", (q) => q.eq("ownerId", playerId)).collect()),
    ...(await ctx.db.query("playerLifeSkills").withIndex("by_player_skill", (q) => q.eq("playerId", playerId)).collect()),
    ...(await ctx.db.query("playerDays").withIndex("by_player_day", (q) => q.eq("playerId", playerId)).collect()),
    ...(await ctx.db.query("presence").withIndex("by_player", (q) => q.eq("playerId", playerId)).collect()),
    ...(await ctx.db.query("heartbeats").withIndex("by_player", (q) => q.eq("playerId", playerId)).collect()),
    // Only offers are left here: one that was accepted is refused above. An offer to or from somebody who is gone lapses.
    ...(await ctx.db.query("challenges").withIndex("by_challenger", (q) => q.eq("challengerId", playerId)).collect()),
    ...(await ctx.db.query("challenges").withIndex("by_challenged", (q) => q.eq("challengedId", playerId)).collect()),
  ];
  for (const { _id } of rows) await ctx.db.delete(_id);

  if (!shared.any) return void (await ctx.db.delete(playerId));
  await ctx.db.patch(playerId, {
    // A login nobody has, so that this one is free for the new player.
    userId: await ctx.db.insert("users", {}),
    energy: 0,
    quietMovesLeft: 0,
    position: startPosition(),
    visitedMaps: [mapKey(startPosition())],
    bossesBeaten: [],
    closedRegions: undefined,
    discovered: [],
    teamIds: [],
  });
});
