import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// The saved half of packages/contracts. convex/schema.test.ts fails to type check if the two drift apart.
const cell = v.object({ x: v.number(), y: v.number() });
const position = v.object({ region: cell, map: cell, tile: cell });
const lifeSkillId = v.union(
  v.literal("running"),
  v.literal("tennis"),
  v.literal("golf"),
  v.literal("survival"),
  v.literal("cooking"),
  v.literal("strength"),
);
// One gene: which skill it is, and how far it is towards EX (D-65).
const gene = v.object({ skillId: v.string(), ex: v.boolean(), exPoints: v.number() });

/** A rare skill for one part, that came from feeding an egg (docs/design/breeding-ex.md 1.6). */
const rareOffer = v.object({
  part: v.union(v.literal("crown"), v.literal("arms"), v.literal("mantle"), v.literal("tail")),
  skillId: v.string(),
});

export default defineSchema({
  // One row per login. Everything about the login itself is kept by the login service.
  users: defineTable({}),

  players: defineTable({
    userId: v.id("users"),
    displayName: v.string(),
    resetTime: v.string(),
    timeZone: v.string(),
    day: v.string(),
    energy: v.number(),
    // How much of it is left from the day before, and ends with this one. Left out means none.
    energyEndsToday: v.optional(v.number()),
    // Not used any more (#372). It marks a player saved before the change of energy scale, and
    // `energyScale:switchOver` takes it away. Remove this line once that has run on every database.
    movesLeft: v.optional(v.number()),
    quietMovesLeft: v.number(),
    position,
    visitedMaps: v.array(v.string()),
    bossesBeaten: v.array(v.string()),
    // Regions closed to this player for a while, and when each opens again (#335). Left out until the first one.
    closedRegions: v.optional(v.array(v.object({ regionId: v.string(), until: v.number() }))),
    discovered: v.array(v.object({ skillId: v.string(), ex: v.boolean() })),
    teamIds: v.array(v.string()),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  playerDays: defineTable({
    playerId: v.id("players"),
    day: v.string(),
    energyEarned: v.number(),
    energySpent: v.number(),
    energyOwed: v.optional(v.number()),
    // What was left of the energy of the day before, and what was won in a match.
    energyFromBefore: v.optional(v.number()),
  }).index("by_player_day", ["playerId", "day"]),

  // Where each secret picture of a sealed world is in the private file storage (#520, convex/pictures.ts): every card,
  // the body parts of the rare skills, and the boss. `name` is the one the sealed world gives it, and says nothing.
  rarePictures: defineTable({ name: v.string(), storageId: v.id("_storage") }).index("by_name", ["name"]),

  // A creature's class, purity and stats are worked out from its genes and never saved.
  creatures: defineTable({
    ownerId: v.id("players"),
    // The name its owner gave it. Left out until they give one.
    name: v.optional(v.string()),
    genes: v.object({ crown: gene, arms: gene, mantle: gene, tail: gene }),
    origin: v.union(v.literal("starter"), v.literal("captured"), v.literal("bred")),
    parentIds: v.array(v.id("creatures")),
    // The regions it comes from (#429). Left out only until `creatureRegions:fillIn` has run on an older creature.
    regionIds: v.optional(v.array(v.string())),
    breedCount: v.number(),
    createdAt: v.number(),
    releasedAt: v.optional(v.number()),
    // A rare skill its owner may still take or pass. Left out when there is nothing to answer.
    rareOffer: v.optional(rareOffer),
  }).index("by_owner", ["ownerId"]),

  // XP per life skill. Levels are worked out from XP and never saved.
  playerLifeSkills: defineTable({
    playerId: v.id("players"),
    lifeSkillId,
    xp: v.number(),
  }).index("by_player_skill", ["playerId", "lifeSkillId"]),

  activityLogs: defineTable({
    playerId: v.id("players"),
    taskId: v.string(),
    lifeSkillId,
    rhythm: v.union(v.literal("daily"), v.literal("weekly"), v.literal("monthly"), v.literal("once")),
    day: v.string(),
    period: v.string(),
    xp: v.number(),
    energy: v.number(),
    loggedAt: v.number(),
    swaps: v.optional(v.array(v.object({ at: v.number(), xp: v.number() }))),
    removedAt: v.optional(v.number()),
    // The one photo its owner added as proof (convex/photos.ts). Left out when there is none, or not any more.
    // `takenAt` is when it was taken, as the browser read it in the file. Anybody can make it up, so it is only shown.
    photo: v.optional(v.object({ storageId: v.id("_storage"), addedAt: v.number(), takenAt: v.optional(v.number()) })),
    // A second one next to it, such as a selfie and the screen of a running app. Either can be there without the other.
    secondPhoto: v.optional(v.object({ storageId: v.id("_storage"), addedAt: v.number(), takenAt: v.optional(v.number()) })),
  })
    .index("by_player_task_period", ["playerId", "taskId", "period"])
    // For the limits on tasks (convex/tasks.ts), which look at one day, week or month.
    .index("by_player_day", ["playerId", "day"])
    // For the disputed percentage (card #504), which only looks at the last days.
    .index("by_player_logged", ["playerId", "loggedAt"])
    // For deleting photos once they are old enough.
    .index("by_photo", ["photo.addedAt"])
    .index("by_second_photo", ["secondPhoto.addedAt"]),

  // How far a player is with a task that is counted through the day, such as glasses of water (convex/tasks.ts).
  dayCounts: defineTable({
    playerId: v.id("players"),
    taskId: v.string(),
    day: v.string(),
    count: v.number(),
  }).index("by_player_task", ["playerId", "taskId"]),

  // The small picture a player chose for themselves (convex/faces.ts). It is a row of its own, so that reading a player
  // never reads it too. At most one for each player.
  faces: defineTable({
    playerId: v.id("players"),
    picture: v.bytes(),
    addedAt: v.number(),
  }).index("by_player", ["playerId"]),

  // Which fights and matches a player has been told the end of (convex/toldEndings.ts), newest last. At most one row for
  // each player.
  toldEndings: defineTable({ playerId: v.id("players"), ids: v.array(v.string()) }).index("by_player", ["playerId"]),

  // One player's objection to another player's tick (docs/design/honesty.md). The row is always kept.
  objections: defineTable({
    logId: v.id("activityLogs"),
    objectorId: v.id("players"),
    reason: v.string(),
    objectedAt: v.number(),
    reply: v.optional(v.object({ text: v.string(), repliedAt: v.number() })),
    withdrawnAt: v.optional(v.number()),
  }).index("by_log", ["logId"]),

  // One egg in one of a player's nests (docs/design/breeding-ex.md section 3.3). The row is removed when the
  // player collects the creature that hatched from it. Its shape is the stand-in in convex/eggShape.ts.
  eggs: defineTable({
    ownerId: v.id("players"),
    nest: v.number(),
    // Always both parents. The database cannot say "exactly two", so whatever saves an egg checks it against
    // eggSchema first.
    parentIds: v.array(v.id("creatures")),
    // The skill the offspring will carry on each part, worked out when breeding starts and never changed.
    genes: v.object({ crown: v.string(), arms: v.string(), mantle: v.string(), tail: v.string() }),
    seed: v.number(),
    hatchesAt: v.number(),
    // The creatures that were fed to it, and a rare skill its owner may take when it hatches. Left out without them.
    fedIds: v.optional(v.array(v.id("creatures"))),
    // The echo that was its other parent. Both parents are then the same creature, the player's own.
    echoId: v.optional(v.id("echoes")),
    offer: v.optional(rareOffer),
  }).index("by_owner", ["ownerId"]),

  // An echo: what a win against the awakened boss leaves behind (docs/decisions/2027-01-01-the-awakened-boss.md). It is no
  // creature, so it can never fight, be fed or be released. It gives a few eggs an ultra skill, and is used up with the last.
  echoes: defineTable({
    ownerId: v.id("players"),
    // The fight it was won in. One fight gives one echo.
    encounterId: v.id("encounters"),
    eggsLeft: v.number(),
  }).index("by_owner", ["ownerId"]),

  // One battle the server holds for one fight (card #103). It is kept after the fight ends, for the capture and
  // EX steps. How the fight ended is on the fight's own row in `encounters`, never here. Its shape is the
  // stand-in in convex/battleShape.ts.
  battles: defineTable({
    encounterId: v.id("encounters"),
    playerId: v.id("players"),
    wild: v.array(
      v.object({
        id: v.string(),
        genes: v.object({ crown: gene, arms: gene, mantle: gene, tail: gene }),
        style: v.union(v.literal("hunter"), v.literal("guardian"), v.literal("disruptor"), v.literal("erratic")),
      }),
    ),
    sharpness: v.number(),
    // In a boss fight (card #115), the id of the one creature in `wild` that is the boss. Left out for a wild fight.
    bossId: v.optional(v.string()),
    // The battle and what has happened in it, as the battle rules hand them back. Their shapes have one home,
    // packages/game-rules/src/battle/state.ts, so the database keeps them whole.
    battle: v.any(),
    events: v.array(v.any()),
    randomDraws: v.number(),
    // When the player chose to leave the wild creatures they had not tried to capture (card #344). Left out until then.
    leftTheRestAt: v.optional(v.number()),
    // What a won fight gave the team's genes toward EX (card #59). Left out until the fight is won.
    exAwards: v.optional(
      v.array(
        v.object({
          creatureId: v.id("creatures"),
          part: v.union(v.literal("crown"), v.literal("arms"), v.literal("mantle"), v.literal("tail")),
          skillId: v.string(),
          points: v.number(),
          exPoints: v.number(),
          exPointsNeeded: v.number(),
          becameEx: v.boolean(),
        }),
      ),
    ),
  })
    .index("by_encounter", ["encounterId"])
    .index("by_player", ["playerId"]),

  // Who is online (card #376). `presence` changes only when a player comes or goes. `heartbeats` changes at every
  // signal from a browser, so no screen may read it. Their shapes are the stand-ins in convex/presenceShape.ts.
  presence: defineTable({ playerId: v.id("players"), online: v.boolean() }).index("by_player", ["playerId"]),
  heartbeats: defineTable({ playerId: v.id("players"), seenAt: v.number() }).index("by_player", ["playerId"]),

  // One challenge between two players (docs/design/pvp.md section 2). A declined, withdrawn or lapsed one is
  // removed. An accepted one stays for the draft and the match. Its shape is the stand-in in convex/challengeShape.ts.
  challenges: defineTable({
    challengerId: v.id("players"),
    challengedId: v.id("players"),
    size: v.number(),
    // The offer on the table while open. Once accepted, the agreed wager, held from each player.
    wager: v.number(),
    state: v.union(v.literal("open"), v.literal("accepted")),
    // Open only: who must answer the offer on the table, and the moment it lapses.
    awaitingId: v.optional(v.id("players")),
    answerBy: v.optional(v.number()),
    // Accepted only.
    acceptedAt: v.optional(v.number()),
  })
    .index("by_challenger", ["challengerId"])
    .index("by_challenged", ["challengedId"]),

  // The team draft of one accepted challenge (docs/design/pvp.md section 2.5). It is kept after it ends: a
  // complete one is what the match starts from, a forfeited one records who forfeited. Its shape is the
  // stand-in in convex/draftShape.ts.
  drafts: defineTable({
    challengeId: v.id("challenges"),
    // The coin flip, made once when the draft begins.
    playerAId: v.id("players"),
    playerBId: v.id("players"),
    size: v.number(),
    // Held from each player.
    wager: v.number(),
    // Every pick so far, in the order they were made.
    picks: v.array(
      v.object({ side: v.union(v.literal("A"), v.literal("B")), creatureId: v.id("creatures"), pickedAt: v.number() }),
    ),
    state: v.union(v.literal("going"), v.literal("complete"), v.literal("forfeited")),
    beganAt: v.number(),
    // Going only: the moment the pick being waited for must be made by.
    pickBy: v.optional(v.number()),
    // Complete only.
    completedAt: v.optional(v.number()),
    // Forfeited only: who forfeited and why. Both players when they forfeited at the same moment.
    forfeit: v.optional(
      v.object({
        by: v.array(
          v.object({
            side: v.union(v.literal("A"), v.literal("B")),
            reason: v.union(v.literal("missedPick"), v.literal("left"), v.literal("cannotField")),
          }),
        ),
        at: v.number(),
      }),
    ),
  })
    .index("by_challenge", ["challengeId"])
    .index("by_player_a", ["playerAId"])
    .index("by_player_b", ["playerBId"]),

  // One live match between two players (card #63, docs/design/pvp.md sections 1 and 2). It starts from a
  // complete draft and is kept after it ends, as the record of who won and how. It is going until it has a
  // result. Its shape is the stand-in in convex/matchShape.ts.
  matches: defineTable({
    draftId: v.id("drafts"),
    // The two players, as the draft's coin flip named them.
    playerAId: v.id("players"),
    playerBId: v.id("players"),
    // Made on the server when the match starts. Never sent to a browser.
    seed: v.number(),
    startedAt: v.number(),
    // The battle and what has happened in it, as the battle rules hand them back. Their shapes have one home,
    // packages/game-rules/src/battle/state.ts, so the database keeps them whole. There is no battle only when
    // the match was forfeited before its first turn.
    battle: v.optional(v.any()),
    events: v.array(v.any()),
    randomDraws: v.number(),
    // Going only: whose creature is to move, and when that turn began (the turn timer counts from it).
    turnPlayerId: v.optional(v.id("players")),
    turnBeganAt: v.optional(v.number()),
    // Going only: how many turns in a row each player has let time out. Enough of them forfeits the match.
    timedOutInARow: v.optional(v.object({ A: v.number(), B: v.number() })),
    // How it ended. Missing while it is going.
    result: v.optional(
      v.object({
        how: v.union(v.literal("played"), v.literal("forfeited")),
        // Both null only when both players forfeited at the same moment.
        winnerId: v.union(v.id("players"), v.null()),
        loserId: v.union(v.id("players"), v.null()),
        forfeitedBy: v.array(
          v.object({
            playerId: v.id("players"),
            reason: v.union(v.literal("gaveUp"), v.literal("timedOut"), v.literal("cannotField")),
          }),
        ),
        endedAt: v.number(),
      }),
    ),
  })
    .index("by_draft", ["draftId"])
    .index("by_player_a", ["playerAId"])
    .index("by_player_b", ["playerBId"]),

  // One tournament (docs/design/pvp.md section 3, card #65). It is saved when a player opens it and kept for
  // good. How each of its matches ended is NOT here: a tournament match is an ordinary accepted challenge, so
  // its result is on that challenge's draft or match. Its shape is the stand-in in convex/tournamentShape.ts.
  tournaments: defineTable({
    openedById: v.id("players"),
    // Used for every match: 1 for 1v1, up to 3 for 3v3.
    size: v.number(),
    // In the order they joined. The player who opened it is first.
    entrantIds: v.array(v.id("players")),
    state: v.union(v.literal("open"), v.literal("running"), v.literal("finished"), v.literal("cancelled")),
    // Its matches. A match's place in this list names it: one is never removed or moved.
    fixtures: v.array(
      v.object({
        stage: v.union(v.literal("group"), v.literal("final")),
        playerOneId: v.id("players"),
        playerTwoId: v.id("players"),
        // Once started: the accepted challenge, with no wager, that the tournament made for it. Its draft is
        // found by this id, and its match by the draft.
        challengeId: v.optional(v.id("challenges")),
        startedAt: v.optional(v.number()),
        // The player who has said they are ready, and when. It lapses if the other does not say so in time.
        ready: v.optional(v.object({ byId: v.id("players"), at: v.number() })),
        // Set when a player conceded it before it was started.
        conceded: v.optional(v.object({ byId: v.id("players"), at: v.number() })),
      }),
    ),
    // The numbers the server drew to settle ties nothing else could. The higher number is placed first.
    coinFlips: v.array(v.object({ playerId: v.id("players"), number: v.number(), at: v.number() })),
    // The entrants who agree to cancel it right now.
    cancelVotes: v.array(v.object({ playerId: v.id("players"), at: v.number() })),
    openedAt: v.number(),
    startedAt: v.optional(v.number()),
    // Finished only: when, the champion, and the final standings, top first.
    finishedAt: v.optional(v.number()),
    championId: v.optional(v.id("players")),
    finalStandings: v.optional(
      v.array(
        v.object({
          playerId: v.id("players"),
          position: v.number(),
          played: v.number(),
          wins: v.number(),
          losses: v.number(),
          points: v.number(),
          knockedOut: v.number(),
          lost: v.number(),
          knockoutDifference: v.number(),
          tiedWith: v.array(v.id("players")),
          tieBreak: v.union(
            v.literal("headToHead"),
            v.literal("knockoutDifference"),
            v.literal("coinFlip"),
            v.literal("stillTied"),
            v.null(),
          ),
          coinFlip: v.union(v.number(), v.null()),
        }),
      ),
    ),
    // Cancelled only.
    cancelledAt: v.optional(v.number()),
  }).index("by_state", ["state"]),

  // One try at capturing one wild creature of a won fight (card #54). A wild creature with a row here has had
  // its one roll. Its shape is the stand-in in convex/captureShape.ts.
  captureAttempts: defineTable({
    encounterId: v.id("encounters"),
    playerId: v.id("players"),
    // The wild creature's id inside the battle, as `wild` on the saved battle names it.
    wildId: v.string(),
    boosts: v.number(),
    energySpent: v.number(),
    caught: v.boolean(),
    // The creature it became. Set when the capture succeeded, and only then.
    creatureId: v.optional(v.id("creatures")),
    triedAt: v.number(),
  }).index("by_encounter_wild", ["encounterId", "wildId"]),

  encounters: defineTable({
    playerId: v.id("players"),
    kind: v.union(v.literal("wild"), v.literal("boss")),
    encounterRef: v.string(),
    position,
    teamIds: v.array(v.string()),
    seed: v.number(),
    startedAt: v.number(),
    outcome: v.optional(
      v.object({
        result: v.union(v.literal("win"), v.literal("loss"), v.literal("fled")),
        endedBy: v.union(v.literal("played"), v.literal("reset")),
        endedAt: v.number(),
      }),
    ),
  }).index("by_player_outcome", ["playerId", "outcome"]),

  // One kind of error one player ran into (#511). Only the players named in a private server setting can read it.
  errors: defineTable({
    playerId: v.id("players"),
    part: v.union(v.literal("server"), v.literal("connection"), v.literal("page")),
    page: v.string(),
    serverFunction: v.optional(v.string()),
    kind: v.string(),
    places: v.array(v.string()),
    requestId: v.optional(v.string()),
    siteVersion: v.optional(v.string()),
    fightId: v.optional(v.union(v.id("encounters"), v.id("matches"))),
    // Whatever can name a skill or a map. Saved during the trial only.
    names: v.optional(
      v.object({ words: v.optional(v.string()), map: v.optional(v.string()), skillIds: v.array(v.string()) }),
    ),
    times: v.number(),
    firstAt: v.number(),
    lastAt: v.number(),
  })
    .index("by_player", ["playerId"])
    .index("by_last", ["lastAt"]),
});
