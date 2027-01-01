import type { WithoutSystemFields } from "convex/server";
import { ConvexError, v } from "convex/values";
import { BODY_PARTS, creatureSchema, type BodyPart, type Creature, type CreatureSkill } from "../packages/contracts/src/index.ts";
import {
  breedOffspring,
  echoOf,
  goldPartsOf,
  goldSoFar,
  partsWantingGold,
  mutationChance,
  MOST_FED,
  rareOfferChance,
  STARTING_INHERITANCE_SETTINGS,
  type Feeding,
  type Genes,
  type Parent,
} from "../packages/game-rules/src/breeding/inheritance.ts";
import { anyMutates, classChances, partChances } from "../packages/game-rules/src/breeding/chances.ts";
import {
  breedRefusal,
  breedsLeft,
  freeNests,
  hatchHours,
  mutationWord,
  type BreedRefusal,
  type MutationWord,
} from "../packages/game-rules/src/breeding/limits.ts";
import {
  classAndPurity,
  STARTING_CREATURE_STAT_SETTINGS,
  WANDERYN_CLASS_ID,
  type ClassAndPurity,
} from "../packages/game-rules/src/creature/class-and-stats.ts";
import { isHidden } from "../packages/game-rules/src/discovery/discovery.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { bossEncounterFor } from "./bossFights";
import { BREEDING_SETTINGS, BREEDING_ENERGY_COST } from "./breedingSettings";
import { classList, regionList, skillById, skillList } from "./theWorld";
import { creatureLocks, levelToUse } from "./creatureLock";
import { regionsOfParents } from "./creatureRegions";
import { WANDERYN_NAME } from "./creatures";
import { discover, knownTo, skillDetails } from "./discovery";
import { echoesOf, EGGS_PER_ECHO, readEcho, ultraOn } from "./echoes";
import { eggSchema } from "./eggShape";
import { recordEnergy } from "./energy";
import { bossPictureFor, pictureLinks, skillLook, type SkillLook } from "./pictures";
import { asOfToday, findPlayer, playerForChange } from "./session";
import { teamOf } from "./team";
import { mustBeFree } from "./walk";
import { testingHelpOn } from "./testingHelp";
import { lockedReason, openRares, requireUnlock, timesBelow, totalLevelOf, UNLOCKS, type LockedTime } from "./unlocks";

// Breeding and hatching (card #58). The design is docs/design/breeding-ex.md; section numbers below point there.
//
// - The browser sends only which two creatures, or which egg. Everything else is decided here.
// - The offspring's genes are rolled once, when breeding starts, and saved with the egg (3.3). Nothing after
//   that rolls again, so waiting, retrying or closing the app cannot change what hatches.
// - An egg has hatched once its time has passed. It stays in its nest until the player collects it (3.3):
//   collecting is what makes the creature and frees the nest. No timer has to fire for an egg to hatch.
// - Breeding opens at a total level, which a player can lose again (D-14). While it is locked no egg can be started
//   and the eggs in the nests pause (D-68). The saved `hatchesAt` never changes: `timerOf` adds the time locked.
// - A creature from a region whose level is lost cannot breed, and an egg whose child would be locked pauses too (#430).

const HOUR = 60 * 60 * 1000;

const NOT_YOURS = "You can only breed creatures you own.";
const UNREADABLE = "One of these creatures has a skill the game does not know, so it cannot breed for now.";
const NO_SUCH_EGG = "That egg is not in your nests. You may have collected it already.";
const NOT_HATCHED = "This egg has not hatched yet.";
const HATCHED_ALREADY = "This egg has hatched already.";
const NO_RUSH = "Eggs cannot be rushed.";
const CHOOSE_GOLD = "Choose the gold parts of this egg first. Only those can hatch rare.";
const ECHO_PART = "That part is for the ultra skill. Choose another part.";

/** Each reason from the breeding rules, as a sentence for the player. */
function sentenceFor(refusal: BreedRefusal, energy: number): string {
  switch (refusal) {
    case "sameCreature":
      return "Choose two different creatures.";
    case "released":
      return "A creature you have released cannot breed.";
    case "noBreedsLeft":
      return `A creature can breed ${BREEDING_SETTINGS.breedsPerCreature} times, and one of these has no breeds left.`;
    case "noFreeNest":
      return `All ${BREEDING_SETTINGS.nests} of your nests are full. Collect a hatched egg to free one.`;
    case "cannotPay":
      return `Breeding costs ${BREEDING_ENERGY_COST} energy and you have ${energy}.`;
  }
}

/** The name a player sees for a class, the Wanderyn included. */
const classNameOf = (classId: string): string =>
  classId === WANDERYN_CLASS_ID ? WANDERYN_NAME : (classList().find((c) => c.id === classId)?.name ?? classId);

/** A creature's class and purity, worked out from its genes (D-22). Null when a gene's skill is not in the class list. */
export function classOf(genes: Creature["genes"]): (ClassAndPurity & { className: string }) | null {
  if (BODY_PARTS.some((part) => skillById().get(genes[part].skillId)?.part !== part)) return null;
  const found = classAndPurity(genes, classList(), STARTING_CREATURE_STAT_SETTINGS);
  return { ...found, className: classNameOf(found.classId) };
}

/** A creature as the inheritance rule reads a parent. Null when its class cannot be worked out. */
function asParent(row: Doc<"creatures">): Parent | null {
  const found = classOf(row.genes);
  if (!found) return null;
  const genes = Object.fromEntries(BODY_PARTS.map((part) => [part, row.genes[part].skillId])) as Genes;
  // The rule counts purity in matching parts, from 0 to 4 (1.2), not as a share.
  return { genes, purity: found.matchingParts, breedCount: row.breedCount };
}

async function eggsOf(ctx: QueryCtx, playerId: Id<"players">) {
  return ctx.db
    .query("eggs")
    .withIndex("by_owner", (q) => q.eq("ownerId", playerId))
    .collect();
}

/** An egg's timer once the times it was paused are left out of it (3.4, D-68). An egg that hatched first stays hatched. */
function timerOf(egg: Doc<"eggs">, locked: LockedTime[]): { hatchesAt: number; pausedWithLeft: number | null } {
  let { hatchesAt } = egg;
  for (const { from, until } of locked) {
    const pausedAt = Math.max(from, egg._creationTime);
    if (pausedAt >= hatchesAt) break;
    if (until === null) return { hatchesAt, pausedWithLeft: hatchesAt - pausedAt };
    hatchesAt += Math.max(0, until - pausedAt);
  }
  return { hatchesAt, pausedWithLeft: null };
}

/** The total level an egg needs to go on: the one for breeding, or for using the child, whichever is higher (world.md 3.6). */
async function levelToHatch(ctx: QueryCtx, egg: Doc<"eggs">): Promise<number> {
  const parents = await Promise.all([...egg.parentIds, ...(egg.fedIds ?? [])].map((id) => ctx.db.get(id)));
  return Math.max(UNLOCKS.breeding.level, ...parents.map((parent) => levelToUse(parent ?? {})));
}

const childLocked = (level: number) => `The creature inside comes from a region you lost. The egg goes on at total level ${level}.`;

/**
 * The nests whose egg would stop its timer if this player removed this entry, lowest first (world.md 3.6). An egg that
 * is paused already, or has hatched and only has to be collected, is left out. Ask it before the entry is removed.
 */
export async function eggsStoppedByRemoving(ctx: QueryCtx, player: Doc<"players">, entry: Doc<"activityLogs">): Promise<number[]> {
  const now = await totalLevelOf(ctx, player);
  const after = await totalLevelOf(ctx, player, entry);
  const nests: number[] = [];
  for (const egg of await eggsOf(ctx, player._id)) {
    const level = await levelToHatch(ctx, egg);
    if (level > now || level <= after) continue;
    if (Date.now() < timerOf(egg, await timesBelow(ctx, player, level)).hatchesAt) nests.push(egg.nest);
  }
  return nests.sort((a, b) => a - b);
}

/** What the server knows about a pair one player wants to breed. */
interface PairRead {
  /** Why they may not breed right now, in plain words. Null when they may. */
  reason: string | null;
  /** The two creatures as parents, when both are this player's own, different and readable. */
  parents: [Parent, Parent] | null;
  /** The nests this player has filled. */
  eggs: Doc<"eggs">[];
}

const part = v.union(v.literal("crown"), v.literal("arms"), v.literal("mantle"), v.literal("tail"));

/** Two creatures, or one and an echo with the part whose ultra skill the egg may get (1.8). */
const pairArgs = { firstId: v.id("creatures"), secondId: v.optional(v.id("creatures")), echo: v.optional(v.object({ id: v.id("echoes"), part })) };
interface PairAsked {
  firstId: Id<"creatures">;
  secondId?: Id<"creatures">;
  echo?: { id: Id<"echoes">; part: BodyPart };
}

const candidate = (row: Doc<"creatures">) => ({ id: row._id as string, breedCount: row.breedCount, released: row.releasedAt !== undefined });

/** The same checks for one creature and an echo. The echo has no breeds of its own to run out of: its eggs are counted. */
async function readEchoPair(ctx: QueryCtx, player: Doc<"players">, firstId: Id<"creatures">, asked: NonNullable<PairAsked["echo"]>): Promise<PairRead> {
  const eggs = await eggsOf(ctx, player._id);
  const first = await ctx.db.get(firstId);
  if (!first || first.ownerId !== player._id) return { reason: NOT_YOURS, parents: null, eggs };
  const echo = await readEcho(ctx, player, asked.id);
  const refusal = breedRefusal(
    candidate(first),
    { id: echo._id, breedCount: 0, released: false },
    { eggsInNests: eggs.length, energy: player.energy, energyCost: BREEDING_ENERGY_COST },
    BREEDING_SETTINGS,
  );
  const parent = asParent(first);
  const parents: PairRead["parents"] = parent && [parent, echoOf(parent, ultraOn(asked.part))];
  const reason = (await creatureLocks(ctx, player))(first) ?? (refusal ? sentenceFor(refusal, player.energy) : parents ? null : UNREADABLE);
  return { reason, parents, eggs };
}

/**
 * Checks every limit on a pair (3.1, 3.3, 3.5, 3.6). The query and the mutation both go through here,
 * so the screen is told exactly what the server would do.
 */
async function readPair(ctx: QueryCtx, player: Doc<"players">, { firstId, secondId, echo }: PairAsked): Promise<PairRead> {
  if (echo !== undefined) return readEchoPair(ctx, player, firstId, echo);
  const eggs = await eggsOf(ctx, player._id);
  const first = await ctx.db.get(firstId);
  const second = secondId === undefined ? null : await ctx.db.get(secondId);
  // A creature that does not exist and one that is someone else's get the same answer, so nobody can probe for ids.
  if (!first || !second || first.ownerId !== player._id || second.ownerId !== player._id) {
    return { reason: NOT_YOURS, parents: null, eggs };
  }

  const refusal = breedRefusal(
    candidate(first),
    candidate(second),
    { eggsInNests: eggs.length, energy: player.energy, energyCost: BREEDING_ENERGY_COST },
    BREEDING_SETTINGS,
  );
  const firstParent = asParent(first);
  const secondParent = asParent(second);
  const parents: PairRead["parents"] =
    firstParent && secondParent && refusal !== "sameCreature" ? [firstParent, secondParent] : null;
  const lockOf = await creatureLocks(ctx, player);
  const locked = lockOf(first) ?? lockOf(second);
  if (locked) return { reason: locked, parents, eggs };
  if (refusal) return { reason: sentenceFor(refusal, player.energy), parents, eggs };
  return { reason: parents ? null : UNREADABLE, parents, eggs };
}

/** What the browser may ask for besides the pair. Left out, nothing is fed. */
const feedingArgs = { fed: v.optional(v.array(v.object({ id: v.id("creatures"), part }))), rarePart: v.optional(part), gold: v.optional(v.array(part)) };
interface FeedingAsked {
  fed?: { id: Id<"creatures">; part: BodyPart }[];
  rarePart?: BodyPart;
  /** The gold parts, when the player has to choose them (1.7). */
  gold?: BodyPart[];
}

/** What one player wants to feed to an egg (1.6), or why they may not. */
async function readFeeding(
  ctx: QueryCtx,
  player: Doc<"players">,
  parentIds: Id<"creatures">[],
  { fed = [], rarePart, gold }: FeedingAsked,
  echoPart?: BodyPart,
): Promise<{ reason: string | null; feeding: Feeding }> {
  const no = (reason: string) => ({ reason, feeding: { fed: [], openRares: [] } });
  if (fed.length > MOST_FED) return no(`You can feed at most ${MOST_FED} creatures to one egg.`);
  if (rarePart !== undefined && fed.length === 0) return no("Feed at least one creature to choose a part for a rare skill.");
  if (new Set(fed.map(({ id }) => id)).size !== fed.length) return no("A creature can only be fed once.");
  // The ultra skill of an echo keeps its plain half.
  if (echoPart !== undefined && [...fed.map((one) => one.part), rarePart].includes(echoPart)) return no(ECHO_PART);
  const team = (await teamOf(ctx, player)).map(({ _id }) => _id);
  const lockOf = await creatureLocks(ctx, player);
  const read: Feeding["fed"][number][] = [];
  for (const { id, part } of fed) {
    const row = await ctx.db.get(id);
    if (!row || row.ownerId !== player._id || row.releasedAt !== undefined) return no("You can only feed creatures you own.");
    if (parentIds.includes(id)) return no("A parent cannot be fed to its own egg.");
    if (team.includes(id)) return no("A creature in your team cannot be fed. Take it out of your team first.");
    const locked = lockOf(row);
    if (locked) return no(locked);
    if (!classOf(row.genes)) return no(UNREADABLE);
    read.push({ part, skillId: row.genes[part].skillId });
  }
  // One creature that can never lock has to stay, or a player who loses a level could be left with none to use (3.6).
  if (fed.length > 0) {
    const owned = await ctx.db.query("creatures").withIndex("by_owner", (q) => q.eq("ownerId", player._id)).collect();
    const stays = owned.some((row) => row.releasedAt === undefined && levelToUse(row) === 0 && !fed.some(({ id }) => id === row._id));
    if (!stays && fed.some(({ id }) => levelToUse(owned.find((row) => row._id === id)!) === 0)) return no("Keep at least one creature that you can always use, such as your first one.");
  }
  return { reason: null, feeding: { fed: read, rarePart, gold, echoPart, openRares: await openRares(ctx, player, regionList()) } };
}

/** How long this pair's egg takes, in hours, from the rarity of the parents' eight genes (3.4). */
function hatchHoursFor([first, second]: [Parent, Parent]): number {
  const levels = [first, second].flatMap((parent) => BODY_PARTS.map((part) => skillById().get(parent.genes[part])!.tier));
  return hatchHours(levels, BREEDING_SETTINGS);
}

/** One parent of an egg. A parent released after breeding is still named here (3.6). */
export interface EggParent {
  id: Id<"creatures">;
  /** True when the player has let it go since. It no longer shows in their collection. */
  released: boolean;
  /** The name the player gave it. Left out if they never did. */
  name?: string;
  /** The name of its class, or "Wanderyn". Null when it cannot be worked out. */
  className: string | null;
}

/** One of a player's nests. */
export interface Nest {
  /** The nest's number, counted from 1. */
  nest: number;
  /** The egg in it, or null when the nest is free. What is inside an egg is never sent before it is collected. */
  egg: {
    id: Id<"eggs">;
    /** The two parents, in the order the player chose them. Null in the place of an echo. */
    parents: [EggParent, EggParent | null];
    /**
     * When it hatches, as a time in milliseconds. The screen counts down to this with its own clock.
     * Whether an egg may be collected is still decided by the server, in `collect`.
     */
    hatchesAt: number;
    /** While the egg is paused, how long it still needs once the player has the level again, in milliseconds. Null when it is not paused. */
    pausedWithLeft: number | null;
    /** Why it is paused, in plain words, with the total level it needs. Null when it is not. */
    pausedReason: string | null;
  } | null;
}

/** Everything the breeding screen shows before a pair is chosen. */
export interface BreedingView {
  /** Why breeding is locked for this player, naming the total level it needs. Null when it is open. */
  locked: string | null;
  /** Every nest in number order, free or not. */
  nests: Nest[];
  freeNests: number;
  /** What one egg costs in energy (3.5). */
  energyCost: number;
  /** Whether an egg can be rushed now, for testing (convex/testingHelp.ts). */
  rushHatch: boolean;
  /** How many times one creature can breed in its life, for "3 of 5 left" (3.1). */
  breedsPerCreature: number;
  /** How many breeds each of the player's creatures has left. Released creatures are left out. */
  creatures: { id: Id<"creatures">; breedsLeft: number }[];
  /** The player's echoes that have eggs left, with the ultra skill each part can get (1.8). Empty for a player who never won one. */
  echoes: { id: Id<"echoes">; eggsLeft: number; mostEggs: number; /** The picture of the boss it is of: a file name, or a link in a sealed world (`bossPictureFor`). */ picture?: string; ultras: { part: BodyPart; skillId: string; skill: ReturnType<typeof skillDetails> }[] }[];
}

/**
 * The signed-in player's nests and how many breeds each of their creatures has left.
 * Null when nobody is signed in or they have no player yet. Nobody can ask for another player's nests.
 */
export const nests = query({
  args: {},
  handler: async (ctx): Promise<BreedingView | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const eggs = await eggsOf(ctx, player._id);
    const locked = await lockedReason(ctx, player, "breeding");
    // Eggs that need the same level pause at the same times, so each level is looked up once.
    const levels = new Map(await Promise.all(eggs.map(async (egg) => [egg._id, await levelToHatch(ctx, egg)] as const)));
    const lockedTimes = new Map(
      await Promise.all([...new Set(levels.values())].map(async (level) => [level, await timesBelow(ctx, player, level)] as const)),
    );
    const owned = await ctx.db
      .query("creatures")
      .withIndex("by_owner", (q) => q.eq("ownerId", player._id))
      .collect();

    const parentOf = async (id: Id<"creatures">): Promise<EggParent> => {
      const row = owned.find((creature) => creature._id === id) ?? (await ctx.db.get(id));
      // A released creature's row is kept, so a parent is always found. If one ever were not, it is as good as released.
      if (!row) return { id, released: true, className: null };
      return { id, released: row.releasedAt !== undefined, name: row.name, className: classOf(row.genes)?.className ?? null };
    };
    // An egg always shows, even one in a nest numbered above the setting after the setting was lowered.
    const numbers = new Set(eggs.map((egg) => egg.nest));
    for (let nest = 1; nest <= BREEDING_SETTINGS.nests; nest += 1) numbers.add(nest);
    const listed = [...numbers]
      .sort((a, b) => a - b)
      .map(async (nest): Promise<Nest> => {
        const egg = eggs.find((candidate) => candidate.nest === nest);
        if (!egg) return { nest, egg: null };
        const [firstId, secondId] = egg.parentIds;
        const level = levels.get(egg._id)!;
        const timer = timerOf(egg, lockedTimes.get(level)!);
        const pausedReason = timer.pausedWithLeft === null ? null : (locked ?? childLocked(level));
        return { nest, egg: { id: egg._id, parents: [await parentOf(firstId), egg.echoId === undefined ? await parentOf(secondId) : null], ...timer, pausedReason } };
      });

    const echoes = await echoesOf(ctx, player._id);
    const ultras = echoes.length === 0 ? [] : BODY_PARTS.map(ultraOn);
    const links = await pictureLinks(player, ultras, await knownTo(ctx, player));

    const pictureOf = async ({ encounterId }: Doc<"echoes">) => {
      const fight = await ctx.db.get(encounterId);
      return fight ? bossPictureFor(player, await bossEncounterFor(fight), encounterId) : undefined;
    };
    const pictures = await Promise.all(echoes.map(pictureOf));

    return {
      locked,
      nests: await Promise.all(listed),
      freeNests: freeNests(eggs.length, BREEDING_SETTINGS),
      energyCost: BREEDING_ENERGY_COST,
      rushHatch: testingHelpOn(),
      breedsPerCreature: BREEDING_SETTINGS.breedsPerCreature,
      creatures: owned
        .filter((row) => row.releasedAt === undefined)
        .map((row) => ({ id: row._id, breedsLeft: breedsLeft(row.breedCount, BREEDING_SETTINGS) })),
      echoes: echoes.map(({ _id, eggsLeft }, place) => ({
        id: _id,
        eggsLeft,
        mostEggs: EGGS_PER_ECHO,
        ...(pictures[place] !== undefined && { picture: pictures[place] }),
        ultras: ultras.map((skill) => ({ part: skill.part, skillId: skill.id, skill: skillDetails(skill, false, links) })),
      })),
    };
  },
});

/** What the breeding screen shows for one chosen pair, before the player pays. */
export interface PairCheck {
  mayBreed: boolean;
  /** Why not, in plain words. Null when they may. */
  reason: string | null;
  /** What the egg costs in energy (3.5). */
  energyCost: number;
  /** How long the egg takes, in hours (3.4). Null unless both creatures are the player's own, different and readable. */
  hatchHours: number | null;
  /** The one word for the mutation chance (3.2). The numbers are in `preview`. Null when `hatchHours` is. */
  mutationChance: MutationWord | null;
}

/**
 * Whether the signed-in player may breed these two creatures right now, with the cost, the hatch time and
 * the mutation word. Null when nobody is signed in or they have no player yet.
 */
export const pair = query({
  args: pairArgs,
  handler: async (ctx, asked): Promise<PairCheck | null> => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const read = await readPair(ctx, asOfToday(saved, Date.now()), asked);
    const { parents } = read;
    const reason = (await lockedReason(ctx, saved, "breeding")) ?? read.reason;
    return {
      mayBreed: reason === null,
      reason,
      energyCost: BREEDING_ENERGY_COST,
      hatchHours: parents && hatchHoursFor(parents),
      mutationChance:
        parents && mutationWord(mutationChance(parents[0], parents[1], STARTING_INHERITANCE_SETTINGS), BREEDING_SETTINGS),
    };
  },
});

/** A skill as the preview shows it: what it is called and how it looks. */
export interface PreviewSkill {
  skillId: string;
  name: string;
  look: SkillLook;
}

/** What one part of the egg could get, before the player pays. A fed creature is told apart from the parents. */
export interface PreviewPart {
  part: BodyPart;
  /** The skill of each parent, or the one they share. */
  parents: (PreviewSkill & { from: "first" | "second" | "both" | "fed"; percent: number })[];
  /** What a mutation could bring that neither parent has, or what takes the place of a rare skill on a part that is not gold. Null when there is nothing. */
  other: {
    percent: number;
    /** Those of them the player has discovered. */
    known: PreviewSkill[];
    /**
     * Whether the player has not discovered every skill there is of these classes for this part. It counts them all, as
     * the skill book does, so it never tells that one of them is rare or out of reach.
     */
    undiscovered: boolean;
  } | null;
}

export interface EggPreview {
  parts: PreviewPart[];
  /**
   * The parts that can hatch rare, at most `most` of them (1.7). `choices` are the parts to choose them from, and is
   * empty when there is nothing to choose: then every part that could hatch rare is gold by itself.
   */
  gold: { parts: BodyPart[]; choices: BodyPart[]; most: number; /** Those of the choices that could hatch ultra. Only one of them can be gold. */ ultras: BodyPart[] };
  /** How likely it is that a mutation changes at least one part. */
  mutationPercent: number;
  /** The parts a rare skill is open for to this player, and how likely it is with what is fed now, in percent. */
  rare: { parts: BodyPart[]; percent: number };
  /** The classes it could be, the likeliest first, with the fewest and the most parts that would match. */
  classes: { classId: string; className: string; percent: number; fewestParts: number; mostParts: number }[];
}

/** Shares that add up to 1 as whole percents that add up to `total`. The largest rests are rounded up. */
export function wholePercents(shares: readonly number[], total = 100): number[] {
  const sum = shares.reduce((all, share) => all + share, 0) || 1;
  const exact = shares.map((share) => (share / sum) * total);
  const whole = exact.map(Math.floor);
  const missing = total - whole.reduce((all, one) => all + one, 0);
  const byRest = exact.map((value, place) => ({ place, rest: value - whole[place]! })).sort((a, b) => b.rest - a.rest);
  for (const { place } of byRest.slice(0, missing)) whole[place]! += 1;
  return whole;
}

/**
 * What an egg of these two could become. It only reads the parents, which the player can see, and never an egg.
 * The chances are whole percents, which is as fine as a player can use. For two parents of one class they can still tell
 * how many ordinary skills a mutation chooses from. They never tell anything about a rare one, because a mutation never
 * brings one. Null when the two cannot be the parents of one egg.
 */
export const preview = query({
  args: { ...pairArgs, ...feedingArgs },
  handler: async (ctx, { firstId, secondId, echo, ...asked }): Promise<EggPreview | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const { parents } = await readPair(ctx, player, { firstId, secondId, echo });
    if (!parents) return null;
    const { feeding } = await readFeeding(ctx, player, secondId === undefined ? [firstId] : [firstId, secondId], asked, echo?.part);
    const wanting = { ...partsWantingGold(...parents, feeding, skillById()), fixed: echo?.part };
    // While the player still chooses, the parts they have chosen so far are gold.
    const gold = goldSoFar(wanting, feeding.gold);
    const goldNow = gold.parts;
    const chances = partChances(...parents, skillList(), STARTING_INHERITANCE_SETTINGS, feeding.fed, goldNow);
    const rares = feeding.openRares.length > 0 ? feeding.openRares : await openRares(ctx, player, regionList());
    const known = await knownTo(ctx, player);
    const isKnown = (skillId: string) => !isHidden({ skillId, ex: false }, known) || !isHidden({ skillId, ex: true }, known);
    const skillOf = (id: string) => skillById().get(id)!;
    const shown = chances.flatMap(({ outcomes }) => outcomes.filter(({ from, skillId }) => from || isKnown(skillId)).map(({ skillId }) => skillOf(skillId)));
    const links = await pictureLinks(player, shown, known);
    const skill = (id: string): PreviewSkill => ({ skillId: id, name: skillOf(id).name, look: skillLook(skillOf(id), links) });

    const parts = chances.map(({ part, outcomes }): PreviewPart => {
      const own = outcomes.filter(({ from }) => from !== null);
      const others = outcomes.filter(({ from }) => from === null);
      const rest = others.reduce((sum, { chance }) => sum + chance, 0);
      // Anything that can happen is at least 1%, so it never reads as impossible.
      const percent = rest === 0 ? 0 : Math.max(1, Math.round(rest * 100));
      const percents = wholePercents(own.map(({ chance }) => chance), 100 - percent);
      const kinds = new Set(own.map(({ skillId }) => skillOf(skillId).classId));
      return {
        part,
        parents: own.map(({ skillId, from }, place) => ({ ...skill(skillId), from: from!, percent: percents[place]! })),
        other:
          percent === 0
            ? null
            : {
                percent,
                known: others.filter(({ skillId }) => isKnown(skillId)).map(({ skillId }) => skill(skillId)),
                undiscovered: skillList().some((one) => one.part === part && kinds.has(one.classId) && !isKnown(one.id)),
              },
      };
    });
    const classes = classChances(...parents, classList(), STARTING_CREATURE_STAT_SETTINGS, STARTING_INHERITANCE_SETTINGS, feeding.fed, goldNow);
    const classPercents = wholePercents(classes.map(({ chance }) => chance));
    return {
      parts,
      gold: { ...gold, ultras: wanting.ultras.filter((one) => gold.choices.includes(one)) },
      mutationPercent: Math.round(anyMutates(chances) * 100),
      rare: {
        parts: BODY_PARTS.filter((part) => rares.some((skill) => skill.part === part)),
        percent: feeding.rarePart !== undefined && !goldNow.includes(feeding.rarePart) ? 0 : Math.round(rareOfferChance(feeding, STARTING_INHERITANCE_SETTINGS) * 100),
      },
      classes: classes.map(({ classId, fewestParts, mostParts }, place) => ({ classId, className: classNameOf(classId), percent: classPercents[place]!, fewestParts, mostParts })),
    };
  },
});

/**
 * Starts a breed: takes the energy, uses one breed from each parent and puts an egg in a free nest.
 * The egg's genes are rolled here and never again (3.3).
 */
export const start = mutation({
  args: { ...pairArgs, ...feedingArgs },
  handler: async (ctx, { firstId, secondId, echo, ...asked }): Promise<{ eggId: Id<"eggs">; nest: number; hatchesAt: number }> => {
    const player = await playerForChange(ctx);
    await requireUnlock(ctx, player, "breeding");
    const { reason, parents, eggs } = await readPair(ctx, player, { firstId, secondId, echo });
    if (reason !== null) throw new ConvexError(reason);
    // With no reason to refuse, both creatures were read as parents.
    if (!parents) throw new Error("A pair that may breed must have two readable parents.");
    const [first, second] = parents;
    const { reason: noFeeding, feeding } = await readFeeding(ctx, player, secondId === undefined ? [firstId] : [firstId, secondId], asked, echo?.part);
    if (noFeeding !== null) throw new ConvexError(noFeeding);
    if (!goldPartsOf({ ...partsWantingGold(first, second, feeding, skillById()), fixed: echo?.part }, feeding.gold)) throw new ConvexError(CHOOSE_GOLD);
    const fedIds = (asked.fed ?? []).map(({ id }) => id);
    // A creature that is fed is gone, so none may be in a fight, a draft or a match.
    if (fedIds.length > 0) await mustBeFree(ctx, player);

    // The seed is made here and kept with the egg, so the roll can be checked later and is never made twice.
    const seed = Math.floor(Math.random() * 2 ** 32);
    const offspring = breedOffspring(first, second, skillList(), STARTING_INHERITANCE_SETTINGS, seededRandom(seed), feeding);
    let nest = 1;
    while (eggs.some((egg) => egg.nest === nest)) nest += 1;
    // Real hours from this moment, not from the daily reset (3.4).
    const hatchesAt = Date.now() + Math.round(hatchHoursFor(parents) * HOUR);

    const egg: WithoutSystemFields<Doc<"eggs">> = {
      ownerId: player._id,
      nest,
      // An echo is no creature. Everything the ultra skill does not take comes from the one parent.
      parentIds: [firstId, secondId ?? firstId],
      ...(echo && { echoId: echo.id }),
      genes: offspring.genes,
      seed,
      hatchesAt,
      ...(fedIds.length > 0 && { fedIds }),
      ...(offspring.offer && { offer: offspring.offer }),
    };
    eggSchema.parse(egg);
    const eggId = await ctx.db.insert("eggs", egg);

    // The row of a fed creature is kept, as for any that is released, so its offspring still know their parent (3.6).
    for (const id of fedIds) await ctx.db.patch(id, { releasedAt: Date.now() });
    // Each egg uses one breed from each parent (3.1). The energy is paid now and not given back (3.5).
    await ctx.db.patch(firstId, { breedCount: first.breedCount + 1 });
    if (secondId !== undefined) await ctx.db.patch(secondId, { breedCount: second.breedCount + 1 });
    // And one egg from an echo, which is used up with the last.
    if (echo) await ctx.db.patch(echo.id, { eggsLeft: (await readEcho(ctx, player, echo.id)).eggsLeft - 1 });
    await ctx.db.patch(player._id, { energy: player.energy - BREEDING_ENERGY_COST });
    await recordEnergy(ctx, player, { spent: BREEDING_ENERGY_COST });
    return { eggId, nest, hatchesAt };
  },
});

/**
 * For testing, and only while `testingHelpOn` says so: one of the player's own eggs is ready now, at no cost. It is then
 * collected like any other, so what hatches was still rolled when breeding started. An egg that is paused stays paused.
 */
export const rushHatch = mutation({
  args: { eggId: v.id("eggs") },
  handler: async (ctx, { eggId }): Promise<void> => {
    if (!testingHelpOn()) throw new ConvexError(NO_RUSH);
    const player = await playerForChange(ctx);
    const egg = await ctx.db.get(eggId);
    if (!egg || egg.ownerId !== player._id) throw new ConvexError(NO_SUCH_EGG);
    const level = await levelToHatch(ctx, egg);
    const { hatchesAt, pausedWithLeft } = timerOf(egg, await timesBelow(ctx, player, level));
    if (pausedWithLeft !== null) throw new ConvexError((await lockedReason(ctx, player, "breeding")) ?? childLocked(level));
    if (Date.now() >= hatchesAt) throw new ConvexError(HATCHED_ALREADY);
    // Not "now": a time it was paused before would be added to that again. Before its first moment, none can be.
    await ctx.db.patch(eggId, { hatchesAt: Math.min(egg._creationTime, Date.now()) });
  },
});

/** The creature a player has just collected, with its class and purity worked out (D-22). */
export type Hatched =
  | {
      creatureId: Id<"creatures">;
      readable: true;
      /** The id of its class, or `WANDERYN_CLASS_ID`. */
      classId: string;
      /** The name of its class, or "Wanderyn". */
      className: string;
      /** How many of the four parts come from its class. 0 for a Wanderyn. */
      matchingParts: number;
      /** The share of the four parts that match, from 0 to 1. */
      purity: number;
    }
  /** A skill was taken out of the game while the egg waited. The creature is still made and kept safe. */
  | { creatureId: Id<"creatures">; readable: false };

/**
 * Collects a hatched egg: the creature joins the player's collection and the nest is free again (3.3).
 * The egg is removed in the same step, so a second try finds nothing to collect and can never make a second creature.
 */
export const collect = mutation({
  args: { eggId: v.id("eggs") },
  handler: async (ctx, { eggId }): Promise<Hatched> => {
    const player = await playerForChange(ctx);
    const egg = await ctx.db.get(eggId);
    // An egg that is gone and one that is someone else's get the same answer.
    if (!egg || egg.ownerId !== player._id) throw new ConvexError(NO_SUCH_EGG);
    const now = Date.now();
    const { hatchesAt, pausedWithLeft } = timerOf(egg, await timesBelow(ctx, player, await levelToHatch(ctx, egg)));
    if (pausedWithLeft !== null || now < hatchesAt) throw new ConvexError(NOT_HATCHED);

    // An offspring starts with no EX on any gene, whatever its parents had, and with its two parents recorded (1.3).
    const genes = Object.fromEntries(
      BODY_PARTS.map((part) => [part, { skillId: egg.genes[part], ex: false, exPoints: 0 }]),
    ) as Creature["genes"];
    const creature: WithoutSystemFields<Doc<"creatures">> = {
      ownerId: player._id,
      genes,
      origin: "bred",
      parentIds: egg.parentIds,
      regionIds: regionsOfParents(await Promise.all([...egg.parentIds, ...(egg.fedIds ?? [])].map((id) => ctx.db.get(id)))),
      breedCount: 0,
      createdAt: now,
      ...(egg.offer && { rareOffer: egg.offer }),
    };
    creatureSchema.parse(creature);
    const creatureId = await ctx.db.insert("creatures", creature);
    await ctx.db.delete(eggId);
    // Its parts count as discovered from now on, a mutated part included (docs/design/battle.md 5.1, D-75).
    await discover(ctx, player, egg.offer ? [{ skillId: egg.offer.skillId, ex: false }] : []);

    const found = classOf(genes);
    if (!found) return { creatureId, readable: false };
    const { classId, className, matchingParts, purity } = found;
    return { creatureId, readable: true, classId, className, matchingParts, purity };
  },
});

/**
 * Takes the rare skill that came with a hatched creature, or passes (1.6). It takes the place of the skill on that part and
 * starts without EX. It can be answered once, and waits on the creature until then.
 */
export const answerRare = mutation({
  args: { creatureId: v.id("creatures"), take: v.boolean() },
  handler: async (ctx, { creatureId, take }): Promise<void> => {
    const player = await playerForChange(ctx);
    const creature = await ctx.db.get(creatureId);
    if (!creature || creature.ownerId !== player._id || creature.releasedAt !== undefined) throw new ConvexError("That is not one of your creatures.");
    if (!creature.rareOffer) throw new ConvexError("There is no rare skill to choose here.");
    // A fight goes on with the skills it began with, so nothing changes in the middle of one.
    if (take) await mustBeFree(ctx, player);
    const { part, skillId } = creature.rareOffer;
    const genes = take ? { ...creature.genes, [part]: { skillId, ex: false, exPoints: 0 } } : creature.genes;
    await ctx.db.patch(creatureId, { genes, rareOffer: undefined });
  },
});
