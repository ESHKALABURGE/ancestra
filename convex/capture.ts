import type { WithoutSystemFields } from "convex/server";
import { ConvexError, v } from "convex/values";
import { BODY_PARTS, creatureSchema, type Creature } from "../packages/contracts/src/index.ts";
import {
  captureLevel,
  STARTING_CAPTURE_LEVEL_SETTINGS,
  type CaptureLevel,
} from "../packages/game-rules/src/capture/capture-level.ts";
import { capturePrice, type CapturePrice, type SeenPart } from "../packages/game-rules/src/capture/capture-price.ts";
import {
  hintFor,
  MOST_BOOSTS,
  rollCapture,
  STARTING_CAPTURE_SETTINGS,
  type CaptureAttempt,
  type HintWord,
} from "../packages/game-rules/src/capture/capture.ts";
import {
  classAndPurity,
  STARTING_CREATURE_STAT_SETTINGS,
  WANDERYN_CLASS_ID,
} from "../packages/game-rules/src/creature/class-and-stats.ts";
import { gameDay } from "../packages/game-rules/src/day.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { battleIn, battleOf, encounterTableFor, fightRandom, PLAYER_SIDE } from "./battles";
import { bossEncounterFor } from "./bossFights";
import { energyForBoosts, BOOST_ENERGY_COSTS, TRY_ENERGY_COSTS } from "./captureSettings";
import { savedCaptureAttemptSchema } from "./captureShape";
import { classList, skillById, skillList } from "./theWorld";
import { regionsOfFight } from "./creatureRegions";
import { WANDERYN_NAME } from "./creatures";
import { discover, knownTo, skillCardsFromGenes } from "./discovery";
import { recordEnergy } from "./energy";
import { asOfToday, findPlayer, playerForChange } from "./session";

// Capture on the server (card #54). The design is docs/design/capture.md; section numbers below point there.
//
// - After a WIN, each defeated wild creature of the fight can be tried once, in any order the player likes.
//   For each one the player chooses: try, try with boosts, or leave it (1). Leaving it is simply not trying.
// - The browser sends only which creature and how many boosts. The chance, the capture level and the number
//   rolled never leave the server: the browser is sent one word for the chance (4).
// - The roll comes from the fight's own run of random numbers, carried on from where the battle left it (1).
//   The wild creature in place n of its group always gets the n-th number after the battle's last one, so the
//   order of the tries, the boosts, closing the app or calling twice can never give it another number.
// - A wild creature that has been tried has a row in `captureAttempts`. That row is what makes one roll the
//   only roll (1), and it is where the screen reads what happened.
// - Every try costs energy (7): a price for the creature, plus the boosts. It is taken, and recorded, whether or not
//   the capture succeeds (3). The price is worked out from the same cards the player is sent, so it can never say
//   more about a "?" than the card does (`priceFor`).
// - The browser sends the price the player agreed to. If it is not the price now, or a page from before tries had a
//   price sends none, the try is refused and nothing is paid.
// - A caught creature joins the collection with no EX on any gene, whatever it had in the wild (1, D-65). It is
//   "fully healed" with nothing to do: a creature's Health exists only inside a battle (convex/battles.ts).
// - When the chance ends: a capture step left unfinished waits for the player until their daily reset. From
//   then on any creature not yet tried is left behind (1). Walking on or starting another fight does not end it.
// - There is no bad-luck protection and nothing special for a new player (5 and 6): every roll stands alone.
//
// What offers nothing: a fight that was lost, run from or ended by the daily reset; a fight that is not over;
// and a fight with no battle behind it, which has no wild creatures.
//
// A won boss fight (#115, docs/design/battle.md section 3) offers its escorts, by the same roll, with the same
// boosts, under the capture modifier of its boss entry (D-63). It never offers the boss (D-18): the saved battle
// says which wild creature that is (`bossId`), the boss is left out of everything sent to a browser, and a try
// on it is refused. A boss fight whose battle does not say which creature is the boss offers nothing at all.

const NO_WON_FIGHT = "You have no won fight to capture from.";
const NOT_YOUR_FIGHT = "That fight is not yours.";
const NOT_OVER = "That fight is not over yet.";
const NOT_WON = "You can only capture after a fight you won.";
const BOSS_NOT_CAPTURED = "The boss cannot be captured. Only its escorts can.";
const NOTHING_TO_CAPTURE = "There was nothing to capture in that fight.";
const LEFT_BEHIND = "Those creatures were left behind when your day ended.";
const YOU_LEFT_THEM = "You left those creatures. They cannot be tried any more.";
const NOT_IN_THE_FIGHT = "That creature was not in this fight.";
const ALREADY_TRIED = "You have already tried to capture that creature. Each one gets one try.";
const WRONG_BOOSTS = `A capture takes from 0 to ${MOST_BOOSTS} boosts.`;
const OLD_PAGE = "A try costs energy now. Reload the game to see the price.";
const priceChanged = (cost: number) => `That try costs ${cost} energy now. Nothing was spent.`;
const cannotPay = (cost: number, energy: number) => `That try costs ${cost} energy and you have ${energy}.`;

type Genes = Creature["genes"];
type Fight = Doc<"encounters">;

/** One wild creature of a won fight that can be tried. Nothing here but `id`, `classId` and `className` is ever sent. */
interface Capturable {
  /** Its id inside the battle. */
  id: string;
  /** Its place in the fight's wild group, counted from 0. It decides which of the fight's random numbers is its roll. */
  place: number;
  genes: Genes;
  classId: string;
  className: string;
  /** Its capture level, from how many of its parts are rare (docs/design/creatures.md section 5). Never sent. */
  level: CaptureLevel;
}

/** What one fight offers to capture, or why it offers nothing. */
type CaptureStep = (
  | { offers: false; reason: string }
  | {
      offers: true;
      saved: Doc<"battles">;
      /** The capture modifier of the encounter table or boss entry the fight was fought from (2). Never sent. */
      modifier: number;
      /** Every wild creature that can be tried. In a boss fight these are escorts only, never the boss. */
      creatures: Capturable[];
      /** The tries already made in this fight. */
      attempts: Doc<"captureAttempts">[];
      /** True once the player's day has ended since the win: what was not tried has been left behind (1). */
      leftBehind: boolean;
    }
) & {
  /** In a won boss fight, the id inside the battle of the boss, which is never among `creatures` (D-18). Never sent. */
  bossId?: string;
};

/** True when every gene's skill is in the class list for its part, so the creature's class and level can be worked out. */
const canBeRead = (genes: Genes) => BODY_PARTS.every((part) => skillById().get(genes[part].skillId)?.part === part);

/**
 * True when the fight ended on an earlier day of this player's than today (D-78). `player` is the player as of
 * today. The fight's day is worked out from when it ended and the player's reset time as it is now.
 */
const endedBeforeToday = (player: Doc<"players">, fight: Fight) =>
  fight.outcome !== undefined && gameDay(fight.outcome.endedAt, player.timeZone, player.resetTime) < player.day;

/**
 * Reads what one of this player's own fights offers to capture. The query and the mutation both go through
 * here, so the screen is told exactly what the server would do. `player` is the player as of today.
 */
async function captureStepOf(ctx: QueryCtx, player: Doc<"players">, fight: Fight): Promise<CaptureStep> {
  if (!fight.outcome) return { offers: false, reason: NOT_OVER };
  // A fight ended by the daily reset is always a loss, so this covers it too.
  if (fight.outcome.result !== "win") return { offers: false, reason: NOT_WON };
  const saved = await battleOf(ctx, fight._id);
  // The capture modifier is on the encounter the fight was fought from: its table, or its boss entry (2).
  const source = (await bossEncounterFor(fight)) ?? encounterTableFor(fight);
  // No battle: no wild creatures. No table or boss entry: the modifier it was fought under can no longer be read.
  if (!saved || !source || battleIn(saved).winner !== PLAYER_SIDE) return { offers: false, reason: NOTHING_TO_CAPTURE };
  // A boss can never be captured (D-18). The saved battle of a boss fight says which wild creature it is. If it
  // does not, the boss cannot be told from its escorts, so nothing is offered.
  const bossId = fight.kind === "boss" ? saved.bossId : undefined;
  if (fight.kind === "boss" && bossId === undefined) return { offers: false, reason: NOTHING_TO_CAPTURE };

  const fighters = battleIn(saved).fighters;
  const creatures = saved.wild.flatMap((wild, place): Capturable[] => {
    // The boss is left out here, before anything else is read, so nothing built from this list can ever hold it.
    if (wild.id === bossId) return [];
    // Only a defeated creature can be captured (1). After a win that is every wild creature.
    const defeated = fighters.find((fighter) => fighter.id === wild.id)?.defeated === true;
    // A creature with a skill taken out of the game since the fight has no capture level, so it cannot be tried.
    if (!defeated || !canBeRead(wild.genes)) return [];
    const { classId } = classAndPurity(wild.genes, classList(), STARTING_CREATURE_STAT_SETTINGS);
    const className =
      classId === WANDERYN_CLASS_ID ? WANDERYN_NAME : (classList().find((c) => c.id === classId)?.name ?? classId);
    const level = captureLevel(wild.genes, skillList(), STARTING_CAPTURE_LEVEL_SETTINGS);
    return [{ id: wild.id, place, genes: wild.genes, classId, className, level }];
  });
  if (creatures.length === 0) return { offers: false, reason: NOTHING_TO_CAPTURE, bossId };

  const attempts = await ctx.db
    .query("captureAttempts")
    .withIndex("by_encounter_wild", (q) => q.eq("encounterId", fight._id))
    .collect();
  return {
    offers: true,
    saved,
    modifier: source.captureModifier,
    creatures,
    attempts,
    leftBehind: endedBeforeToday(player, fight),
    bossId,
  };
}

/**
 * The last fight this player won today that offers something to capture, tried or not. Null when there is none.
 * `player` is the player as of today.
 */
async function lastCaptureStep(ctx: QueryCtx, player: Doc<"players">) {
  const newestFirst = ctx.db
    .query("battles")
    .withIndex("by_player", (q) => q.eq("playerId", player._id))
    .order("desc");
  for await (const saved of newestFirst) {
    const fight = await ctx.db.get(saved.encounterId);
    if (!fight || fight.playerId !== player._id || !fight.outcome) continue;
    // Battles are read newest first, so everything from here on ended before today too.
    if (endedBeforeToday(player, fight)) return null;
    const step = await captureStepOf(ctx, player, fight);
    if (step.offers) return { fight, step };
  }
  return null;
}

/**
 * The won fight whose capture step is waiting for this player, or null. It waits while the player's last won
 * fight of today still has a wild creature they have neither tried nor left. Until they decide they cannot walk
 * on (1, card #344): `move` in convex/walk.ts asks this. At their daily reset it stops waiting.
 * `player` is the player as of today.
 */
export async function captureWaiting(ctx: QueryCtx, player: Doc<"players">): Promise<Id<"encounters"> | null> {
  const last = await lastCaptureStep(ctx, player);
  if (!last || !last.step.offers || last.step.saved.leftTheRestAt !== undefined) return null;
  const { creatures, attempts } = last.step;
  return creatures.some((creature) => !attempts.some((made) => made.wildId === creature.id)) ? last.fight._id : null;
}

/** The capture rule's own description of one try. For the server only. */
const asAttempt = (creature: Capturable, modifier: number, boosts: number): CaptureAttempt => ({
  difficulty: creature.level,
  modifier,
  boosts,
});

/**
 * What one try costs this player before boosts, for any creature of a fight. It reads the skill cards the player is
 * sent and never the creature behind them: a "?" card goes in as unknown, whatever is under it (battle.md 5).
 * A skill is new when none of the creatures they have now has it, so one they released counts as new again.
 */
async function priceFor(ctx: QueryCtx, player: Doc<"players">): Promise<(creature: Capturable) => CapturePrice> {
  const known = await knownTo(ctx, player);
  const rows = await ctx.db
    .query("creatures")
    .withIndex("by_owner", (q) => q.eq("ownerId", player._id))
    .collect();
  const has = new Set(rows.filter((row) => row.releasedAt === undefined).flatMap(({ genes }) => BODY_PARTS.map((part) => genes[part].skillId)));
  return (creature) =>
    capturePrice(
      skillCardsFromGenes(known, creature, false).map((card): SeenPart =>
        card.hidden ? "unknown" : { rare: skillById().get(card.skillId)!.rare, isNew: !has.has(card.skillId) },
      ),
      TRY_ENERGY_COSTS,
    );
}

/** One number of boosts the player may choose for a creature, as the capture screen shows it. */
export interface CaptureChoice {
  /** How many boosts: 0 for a plain try, up to the most allowed. */
  boosts: number;
  /** The one word for the chance with this many boosts (4). The chance itself is never sent. */
  hint: HintWord;
  /** What the try costs with this many boosts, in energy. Send it back as `price`. */
  energy: number;
  /** True when the player has that much energy right now. */
  canPay: boolean;
}

/** What happened when a creature was tried. */
export interface CaptureResult {
  boosts: number;
  /** The energy the try and its boosts cost. It was spent whether or not the capture succeeded (3). */
  energySpent: number;
  caught: boolean;
  /** The creature in the player's collection that it became. Null when the capture failed. */
  creatureId: Id<"creatures"> | null;
}

/** One wild creature of a won fight, as the capture screen shows it. */
export interface CaptureCreatureView {
  /** Its id inside the battle, the same one `battles.view` uses. Send it back to try the capture. */
  id: string;
  /** The id of its class, or `WANDERYN_CLASS_ID`. */
  classId: string;
  /** The name of its class, or "Wanderyn". */
  className: string;
  /** What happened when it was tried. Null while it has not been tried. */
  attempt: CaptureResult | null;
  /**
   * What the player may choose: one entry for each number of boosts, from none to the most allowed, in order.
   * Null once it has been tried, left, or left behind.
   */
  choices: CaptureChoice[] | null;
  /** What a try without boosts costs this player and why, from what they can see of the creature. Null when `choices` is. */
  price: CapturePrice | null;
}

/** Everything the capture screen is told about one won fight. */
export interface CaptureView {
  encounterId: Id<"encounters">;
  /** True once the player's day has ended since the win. Creatures that were not tried can no longer be. */
  leftBehind: boolean;
  /** True once the player chose to leave the creatures they had not tried (`leaveRest`). They cannot be tried now. */
  leftByYou: boolean;
  /** What each boost costs in energy by itself: the first, then the second, then the third. */
  boostPrices: number[];
  /**
   * Every wild creature of the fight that can be captured, in the order they stood in the battle. In a boss
   * fight these are its escorts: the boss is never listed.
   */
  creatures: CaptureCreatureView[];
}

/**
 * The capture screen's one question: what a won fight offers to capture, and what has been tried.
 *
 * With no `encounterId` it is the last fight the signed-in player won today that offers anything. With one, it
 * is that fight, if it is theirs: the screen passes the id the battle gave it. Null when nobody is signed in,
 * there is no such fight, it is someone else's, or it offers nothing (it was not won, it had no real battle, or
 * it was a boss fight with no escort to capture).
 *
 * Closing and reopening the app is only asking this again.
 *
 * Never sent: the chance, the capture level, the table's capture modifier, the number rolled, the seed, or a
 * wild creature's genes. What else a player may see of a wild creature is `battles.view`'s to decide.
 */
export const view = query({
  args: { encounterId: v.optional(v.id("encounters")) },
  handler: async (ctx, { encounterId }): Promise<CaptureView | null> => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const player = asOfToday(saved, Date.now());

    let found: { fight: Fight; step: CaptureStep } | null;
    if (encounterId) {
      const fight = await ctx.db.get(encounterId);
      found = fight && fight.playerId === player._id ? { fight, step: await captureStepOf(ctx, player, fight) } : null;
    } else {
      found = await lastCaptureStep(ctx, player);
    }
    if (!found || !found.step.offers) return null;
    const { fight, step } = found;
    const leftByYou = step.saved.leftTheRestAt !== undefined;
    const priceOf = await priceFor(ctx, player);

    return {
      encounterId: fight._id,
      leftBehind: step.leftBehind,
      leftByYou,
      boostPrices: [...BOOST_ENERGY_COSTS],
      creatures: step.creatures.map((creature): CaptureCreatureView => {
        const tried = step.attempts.find((attempt) => attempt.wildId === creature.id);
        const price = priceOf(creature);
        const choices: CaptureChoice[] = [];
        // The word for every number of boosts is sent before the player pays, so they can see whether a boost moves it (4).
        for (let boosts = 0; boosts <= MOST_BOOSTS; boosts += 1) {
          const energy = price.energy + energyForBoosts(boosts);
          choices.push({
            boosts,
            hint: hintFor(asAttempt(creature, step.modifier, boosts), STARTING_CAPTURE_SETTINGS),
            energy,
            canPay: player.energy >= energy,
          });
        }
        return {
          id: creature.id,
          classId: creature.classId,
          className: creature.className,
          attempt: tried
            ? { boosts: tried.boosts, energySpent: tried.energySpent, caught: tried.caught, creatureId: tried.creatureId ?? null }
            : null,
          ...(tried || step.leftBehind || leftByYou ? { choices: null, price: null } : { choices, price }),
        };
      }),
    };
  },
});

/**
 * Tries to capture one wild creature of a fight the player won: takes the energy for the try and its boosts, makes
 * the creature's one roll, and on a success adds it to the player's collection.
 *
 * The browser sends which creature, how many boosts, and the `price` the player pressed. The price is only compared
 * with the server's own, so it can stop a try and never make one cheaper. With no `encounterId` it is the last fight the
 * player won today, as in `view`; the screen should pass the id `view` gave it.
 */
export const attempt = mutation({
  args: { encounterId: v.optional(v.id("encounters")), wildId: v.string(), boosts: v.number(), price: v.optional(v.number()) },
  handler: async (ctx, { encounterId, wildId, boosts, price }): Promise<CaptureResult & { encounterId: Id<"encounters">; wildId: string }> => {
    const player = await playerForChange(ctx);

    let fight: Fight;
    let step: CaptureStep;
    if (encounterId) {
      const asked = await ctx.db.get(encounterId);
      // A fight that does not exist and one that is someone else's get the same answer, so nobody can probe for ids.
      if (!asked || asked.playerId !== player._id) throw new ConvexError(NOT_YOUR_FIGHT);
      fight = asked;
      step = await captureStepOf(ctx, player, fight);
    } else {
      const last = await lastCaptureStep(ctx, player);
      if (!last) throw new ConvexError(NO_WON_FIGHT);
      ({ fight, step } = last);
    }
    // The boss is never offered, so a try on it by its id is refused in its own words (D-18).
    if (step.bossId !== undefined && wildId === step.bossId) throw new ConvexError(BOSS_NOT_CAPTURED);
    if (!step.offers) throw new ConvexError(step.reason);
    if (step.leftBehind) throw new ConvexError(LEFT_BEHIND);
    if (step.saved.leftTheRestAt !== undefined) throw new ConvexError(YOU_LEFT_THEM);

    const creature = step.creatures.find((candidate) => candidate.id === wildId);
    if (!creature) throw new ConvexError(NOT_IN_THE_FIGHT);
    // Each creature gets one roll, and there is no second try (1).
    if (step.attempts.some((made) => made.wildId === wildId)) throw new ConvexError(ALREADY_TRIED);
    if (!Number.isInteger(boosts) || boosts < 0 || boosts > MOST_BOOSTS) throw new ConvexError(WRONG_BOOSTS);
    // A page from before tries had a price sends none. It is told so, and never charged.
    if (price === undefined) throw new ConvexError(OLD_PAGE);
    const energySpent = (await priceFor(ctx, player))(creature).energy + energyForBoosts(boosts);
    if (price !== energySpent) throw new ConvexError(priceChanged(energySpent));
    if (player.energy < energySpent) throw new ConvexError(cannotPay(energySpent, player.energy));

    // The roll: the fight's own run of numbers, carried on from where the battle left it (1). This creature's
    // number is fixed by its place in the wild group, so nothing the player does can change which one it gets.
    // The battle's own count of numbers used is left as it is.
    const random = fightRandom(fight.seed, step.saved.randomDraws + creature.place);
    const caught = rollCapture(asAttempt(creature, step.modifier, boosts), STARTING_CAPTURE_SETTINGS, random.next);

    const now = Date.now();
    let creatureId: Id<"creatures"> | undefined;
    if (caught) {
      // A captured creature arrives with no EX on any gene, whatever it had in the wild (1, D-65).
      const genes = Object.fromEntries(
        BODY_PARTS.map((part) => [part, { skillId: creature.genes[part].skillId, ex: false, exPoints: 0 }]),
      ) as Genes;
      const made: WithoutSystemFields<Doc<"creatures">> = {
        ownerId: player._id,
        genes,
        origin: "captured",
        parentIds: [],
        regionIds: regionsOfFight(fight),
        breedCount: 0,
        createdAt: now,
      };
      creatureSchema.parse(made);
      creatureId = await ctx.db.insert("creatures", made);
      // Its parts count as discovered from now on (1, D-75). It has no EX, so no EX version is discovered.
      await discover(ctx, player);
    }

    // The energy is spent whether or not the capture succeeded. That is the gamble (3).
    await ctx.db.patch(player._id, { energy: player.energy - energySpent });
    await recordEnergy(ctx, player, { spent: energySpent });

    const row: WithoutSystemFields<Doc<"captureAttempts">> = {
      encounterId: fight._id,
      playerId: player._id,
      wildId,
      boosts,
      energySpent,
      caught,
      ...(creatureId ? { creatureId } : {}),
      triedAt: now,
    };
    savedCaptureAttemptSchema.parse(row);
    await ctx.db.insert("captureAttempts", row);

    return { encounterId: fight._id, wildId, boosts, energySpent, caught, creatureId: creatureId ?? null };
  },
});

/** The won fight whose capture step is waiting for the signed-in player, for the map to show in its place. Null when none is. */
export const waiting = query({
  args: {},
  handler: async (ctx): Promise<Id<"encounters"> | null> => {
    const saved = await findPlayer(ctx);
    return saved && captureWaiting(ctx, asOfToday(saved, Date.now()));
  },
});

/**
 * Leaves every wild creature of a won fight that has not been tried ("leave it", 1), so the player can walk on.
 * It cannot be undone, so the screen asks first. Doing it twice, or when all were tried, changes nothing.
 */
export const leaveRest = mutation({
  args: { encounterId: v.id("encounters") },
  handler: async (ctx, { encounterId }): Promise<null> => {
    const player = await playerForChange(ctx);
    const fight = await ctx.db.get(encounterId);
    if (!fight || fight.playerId !== player._id) throw new ConvexError(NOT_YOUR_FIGHT);
    const step = await captureStepOf(ctx, player, fight);
    if (!step.offers) throw new ConvexError(step.reason);
    if (step.saved.leftTheRestAt === undefined) await ctx.db.patch(step.saved._id, { leftTheRestAt: Date.now() });
    return null;
  },
});
