// @vitest-environment edge-runtime
import { makeFunctionReference } from "convex/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BODY_PARTS, LONGEST_CREATURE_NAME, type Creature } from "../packages/contracts/src/index.ts";
import { PLAIN_ATTACK_ID } from "../packages/game-rules/src/battle/battle.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { CHALLENGE_SETTINGS } from "./challengeSettings";
import { ENERGY_COSTS } from "./economy";
import { findTask } from "./lifeSkills";
import schema from "./schema";
import { OBJECTION_MAX_LETTERS } from "./settings";
import { TEST_TABLE_IDS } from "./test.encounterTables";
import { emptyGame, newPlayerWithNothing as newPlayer, setTotalLevel, shownPrice, signUp } from "./test.setup";
import { UNLOCKS } from "./unlocks";

// The browser cannot cheat (card #140). Anyone who is signed in can call every function listed below by hand, with
// any values they like. These tests do that, and check each time that the call was refused AND that nothing at all
// was saved. What the tests beside this file already prove is not repeated here.

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));

/** Every function a browser can call, and everything it accepts. Whatever is not here must be internal. */
const PUBLIC_FUNCTIONS: Record<string, string[]> = {
  // Signing in, by the login service.
  "auth.changePassword": ["currentPassword", "newPassword", "signOutOtherSessions"],
  "auth.isAuthenticated": [],
  "auth.refreshSession": ["refreshToken"],
  "auth.signInWithUsernamePassword": ["password", "username"],
  "auth.signOut": ["refreshToken"],
  "auth.signUpWithUsernamePassword": ["password", "username"],

  "battles.move": ["seen", "skillId", "targetId"],
  "battles.start": [],
  "battles.view": ["encounterId", "sinceEvent"],
  "bossTile.fight": [],
  // Says yes or no to a rare skill the server saved on the player's own creature. Which one it is can never be sent
  // (convex/breeding.feeding.test.ts).
  "breeding.answerRare": ["creatureId", "take"],
  "breeding.collect": ["eggId"],
  "breeding.nests": [],
  "breeding.pair": ["echo", "firstId", "secondId"],
  // Only reads the player's own creatures: the pair, and those they think of feeding. It takes nothing. It never names a skill they have not discovered, and never reads an egg
  // (convex/breeding.test.ts).
  "breeding.preview": ["echo", "fed", "firstId", "gold", "rarePart", "secondId"],
  // Skips the wait of the player's own egg, on purpose, only while the game is being tried out (convex/testingHelp.ts).
  "breeding.rushHatch": ["eggId"],
  // What is fed has to be the player's own, once each, out of the team, and at most three. It is gone in the same step.
  // `rarePart` only names a part: whether a rare skill comes, and which, is rolled here.
  "breeding.start": ["echo", "fed", "firstId", "gold", "rarePart", "secondId"],
  "capture.attempt": ["boosts", "encounterId", "price", "wildId"],
  "capture.leaveRest": ["encounterId"],
  "capture.view": ["encounterId"],
  "capture.waiting": [],
  "challenges.accept": ["challengeId", "wager"],
  "challenges.challengeable": [],
  "challenges.counter": ["challengeId", "wager"],
  "challenges.decline": ["challengeId"],
  "challenges.mine": [],
  "challenges.send": ["playerId", "size", "wager"],
  "challenges.waitingForDraft": [],
  "challenges.withdraw": ["challengeId"],
  "creatures.list": [],
  "creatures.rename": ["creatureId", "name"],
  "creatures.skillBook": [],
  "disputed.mine": [],
  "disputed.ofPlayer": ["playerId"],
  "draft.check": [],
  "draft.leave": [],
  "draft.mine": [],
  "draft.pick": ["creatureId"],
  // An error can be made up, and gains nothing: convex/errors.test.ts.
  "errors.latest": [],
  "errors.save": ["kind", "page", "part", "places", "requestId", "serverFunction", "siteVersion", "words"],
  // Only the player's own picture, and only a small JPEG (convex/faces.test.ts).
  "faces.all": [],
  "faces.choose": ["picture"],
  "faces.remove": [],
  // Only reads the player's own creatures. Of a parent that is somebody else's, only that is said (convex/family.test.ts).
  "family.tree": ["creatureId"],
  "familyRecords.all": [],
  "feed.latest": [],
  "feed.page": ["lifeSkillId", "oldestFirst", "paginationOpts", "playerId", "withPhoto"],
  "feed.people": [],
  // The address of a picture. Opening one by hand gives nothing the player may not see (convex/pictures.test.ts).
  "http.default": ["anything at all"],
  "fights.endedWithoutYou": [],
  "fights.fight": [],
  "fights.runAway": [],
  "matches.forfeit": [],
  "matches.move": ["seen", "skillId", "targetId"],
  "matches.start": [],
  "matches.view": ["matchId", "sinceEvent"],
  // Only what is said about the player's own entries and objections, and every player can read that in the feed.
  "objections.forMe": [],
  "objections.object": ["entryId", "reason"],
  "objections.reply": ["objectionId", "text"],
  "objections.withdraw": ["objectionId"],
  // Only on an entry of your own, only a small JPEG, and never more than two (convex/photos.test.ts).
  // `takenAt` can be made up. It is only shown under the photo, and nothing is worked out with it.
  "photos.add": ["entryId", "photo", "place", "takenAt"],
  "photos.open": ["entryId", "place"],
  "photos.remove": ["entryId", "place"],
  "players.create": ["classId", "displayName", "inviteCode", "resetTime", "timeZone"],
  "players.joining": [],
  "players.me": [],
  "players.starterChoices": [],
  "presence.signal": [],
  "progress.all": [],
  "record.mine": [],
  "record.ofPlayer": ["playerId"],
  "skillMaps.everyone": [],
  // One glass at a time, on the player's own day, and the last one is an ordinary tick. It takes no count and no day.
  "tasks.fill": ["full", "place", "taskId"],
  "tasks.list": [],
  "tasks.removalEffects": ["entryId"],
  "tasks.remove": ["entryId"],
  "tasks.tick": ["day", "taskId"],
  "team.choose": ["creatureIds"],
  // They work only while the game is being tried out, so never in a season (below, convex/testingHelp.test.ts and
  // convex/testTools.test.ts). Until then a player may give themself things on purpose, and nobody else.
  "testTools.endDay": [],
  "testTools.energy": [],
  "testTools.makeEx": ["bodyPart", "creatureId"],
  "testTools.mine": [],
  "testTools.raiseSkill": ["levels", "lifeSkillId"],
  "testTools.reachLevel": ["opens"],
  "testTools.runOutMyTime": [],
  "testTools.startOver": [],
  "tournaments.check": [],
  "tournaments.concede": ["fixture", "tournamentId"],
  "tournaments.current": [],
  // Only reads, and says nothing that `tournaments.current` does not say to the same player (convex/tournaments.test.ts).
  "tournaments.forCalls": [],
  "tournaments.join": ["tournamentId"],
  "tournaments.leave": ["tournamentId"],
  "tournaments.open": ["size"],
  "tournaments.opening": [],
  "tournaments.past": [],
  "tournaments.start": ["tournamentId"],
  "tournaments.startMatch": ["fixture", "tournamentId"],
  "tournaments.takeBackVote": ["tournamentId"],
  "tournaments.voteToCancel": ["tournamentId"],
  // Only what the player themself is told again (convex/toldEndings.test.ts).
  "toldEndings.add": ["ids"],
  "toldEndings.mine": [],
  "unlocks.list": [],
  "walk.here": [],
  "walk.move": ["direction"],
  "walk.travel": ["map", "region"],
  "walk.worldMap": [],
};

const NOON = Date.parse("2026-12-27T12:00:00+08:00");
const SIGN_IN = "Please sign in again.";
/** Numbers no screen would ever send. */
const STRANGE_NUMBERS = [NaN, Infinity, -Infinity, 1e300, -1, 0.5];

// The server's turn timers are the test's own, so none goes off during a test or is left running after it.
beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date", "setTimeout", "clearTimeout"] }));
// The help for testing is switched on here: the most a player could ever do. So everything asked of a function below is
// asked of the test tools too.
beforeEach(() => void vi.stubEnv("TESTING_HELP", "on"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------------------------------------------
// Setting up a game
// ---------------------------------------------------------------------------------------------------------------

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof newPlayer>>;

/** Everything saved in the game's own tables. Two of these being equal means nothing was saved in between. */
const everything = (t: Game) =>
  t.run(async (ctx) => {
    const tables = Object.keys(schema.tables) as (keyof typeof schema.tables)[];
    return Object.fromEntries(await Promise.all(tables.map(async (table) => [table, await ctx.db.query(table).collect()] as const)));
  });

/** Makes one call, and checks that it is refused for this reason and saves nothing. `what` names it if the check fails. */
async function expectRefused(t: Game, call: () => Promise<unknown>, reason: string | RegExp, what = "this call") {
  const before = await everything(t);
  await expect(call(), what).rejects.toThrow(reason);
  expect(await everything(t), `${what} was refused but saved something`).toEqual(before);
}

/** A new player with 100 energy, a team of three creatures, and a total level high enough to breed. */
async function contender(t: Game, name: string) {
  const person = await newPlayer(t, name);
  const id = (await t.run((ctx) => ctx.db.query("players").collect())).find((player) => player.displayName === name)!._id;
  const genes = Object.fromEntries(
    BODY_PARTS.map((part) => [part, { skillId: `placeholder-red-${part}-1`, ex: false, exPoints: 0 }]),
  ) as Creature["genes"];
  const creatures: Id<"creatures">[] = [];
  for (let count = 0; count < 3; count += 1) {
    creatures.push(
      await t.run((ctx) => ctx.db.insert("creatures", { ownerId: id, genes, origin: "captured", parentIds: [], breedCount: 0, createdAt: count + 1 })),
    );
  }
  await person.mutation(api.team.choose, { creatureIds: creatures });
  const setEnergy = (energy: number) => t.run((ctx) => ctx.db.patch(id, { energy }));
  await setEnergy(100);
  // Breeding is open, and so is the 10 km run.
  await setTotalLevel(t, name, 40);
  return { person, id, creatures, setEnergy };
}
type Contender = Awaited<ReturnType<typeof contender>>;

/** Walks a player into a fight with one step, and starts its battle against three wild creatures they can beat. */
async function intoABattle(t: Game, { person, id }: Contender) {
  const place = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 1, y: 2 } };
  await t.run((ctx) => ctx.db.patch(id, { position: place }));
  vi.spyOn(Math, "random").mockReturnValue(0);
  await person.mutation(api.walk.move, { direction: "right" });
  vi.restoreAllMocks();
  await t.run(async (ctx) => {
    const fight = (await ctx.db.query("encounters").collect()).find((one) => one.playerId === id && !one.outcome)!;
    await ctx.db.patch(fight._id, { encounterRef: TEST_TABLE_IDS.threeHunters, seed: 1 });
  });
  return (await person.mutation(api.battles.start, {})).encounterId;
}

/** Plays the open battle to a win. */
async function win(person: Person) {
  for (let moves = 0; moves < 300; moves += 1) {
    const view = await person.query(api.battles.view, {});
    if (view?.status !== "going") throw new Error("The battle should still be going.");
    const move = view.turn!.moves.find((one) => one.skillId.endsWith("-arms-1")) ?? view.turn!.moves.find((one) => one.skillId === PLAIN_ATTACK_ID)!;
    const { result } = await person.mutation(api.battles.move, { skillId: move.skillId, targetId: move.targets![0] });
    if (result) return expect(result).toBe("win");
  }
  throw new Error("The battle never ended.");
}

/** Two players in a 1v1 match that is going, with 5 energy held from each. */
async function intoAMatch(from: Contender, to: Contender) {
  const { challengeId } = await from.person.mutation(api.challenges.send, { playerId: to.id, size: 1, wager: 5 });
  await to.person.mutation(api.challenges.accept, { challengeId, wager: 5 });
  await from.person.mutation(api.draft.pick, { creatureId: from.creatures[0] });
  await to.person.mutation(api.draft.pick, { creatureId: to.creatures[0] });
  const match = await from.person.query(api.matches.view, {});
  if (match?.status !== "going") throw new Error("The match should be going.");
  return { challengeId, matchId: match.matchId };
}

/** Tala ticks a run, and Luis objects to it. */
async function tickedAndObjectedTo(t: Game, tala: Contender, luis: Contender) {
  await tala.person.mutation(api.tasks.tick, { taskId: "running-1km" });
  const entryId = (await t.run((ctx) => ctx.db.query("activityLogs").collect())).at(-1)!._id;
  await luis.person.mutation(api.objections.object, { entryId, reason: "You were at home." });
  const objectionId = (await t.run((ctx) => ctx.db.query("objections").collect())).at(-1)!._id;
  return { entryId, objectionId };
}

/** The smallest file the server takes for a photo. */
const PHOTO = new Uint8Array([0xff, 0xd8, 0xff]).buffer;

/** A busy game: Tala has an egg, an open tournament, a wild battle and a tick with a photo that Luis objected to, and Luis and Mira are in a match. */
async function busyGame() {
  const t = emptyGame();
  const tala = await contender(t, "tala");
  const luis = await contender(t, "luis");
  const mira = await contender(t, "mira");
  const { eggId } = await tala.person.mutation(api.breeding.start, { firstId: tala.creatures[0], secondId: tala.creatures[1] });
  const { tournamentId } = await tala.person.mutation(api.tournaments.open, { size: 1 });
  const encounterId = await intoABattle(t, tala);
  const { challengeId, matchId } = await intoAMatch(luis, mira);
  const { entryId, objectionId } = await tickedAndObjectedTo(t, tala, luis);
  await tala.person.mutation(api.photos.add, { entryId, photo: PHOTO });

  /** A sensible value for every name in the list above, all of them Tala's own where they can be. */
  const values: Record<string, unknown> = {
    beaten: true,
    bodyPart: "crown",
    boosts: 0,
    boss: 0,
    challengeId,
    classId: "emberoth",
    creatureId: tala.creatures[0],
    creatureIds: tala.creatures,
    currentPassword: "a-password",
    day: "2026-12-27",
    direction: "up",
    displayName: "somebody",
    eggId,
    encounterId,
    entryId,
    firstId: tala.creatures[0],
    fed: [],
    fixture: 0,
    full: true,
    ids: [matchId],
    inviteCode: "a-code",
    kind: "TypeError",
    levels: 1,
    lifeSkillId: "running",
    map: { x: 1, y: 1 },
    name: "Mossy",
    matchId,
    newPassword: "a-password",
    objectionId,
    opens: "breeding",
    oldestFirst: false,
    page: "world",
    paginationOpts: { numItems: 10, cursor: null },
    part: "server",
    parts: {},
    password: "a-password",
    photo: PHOTO,
    picture: PHOTO,
    place: 1,
    places: ["handler convex/tasks.ts:60:29"],
    playerId: tala.id,
    rare: false,
    rarePart: undefined,
    reason: "You were at home.",
    refreshToken: "a-token",
    region: { x: 1, y: 1 },
    requestId: "0123abcd",
    resetTime: "03:00",
    secondId: tala.creatures[1],
    signOutOtherSessions: true,
    serverFunction: "tasks:tick",
    sinceEvent: 0,
    siteVersion: "0123456",
    size: 1,
    skillId: PLAIN_ATTACK_ID,
    take: false,
    targetId: "wild-1",
    taskId: "running-1km",
    text: "I ran indoors.",
    timeZone: "Asia/Manila",
    tournamentId,
    username: "somebody",
    wager: 0,
    wildId: "wild-1",
    withPhoto: false,
    words: "x is not a function",
  };
  const argsFor = (name: string) => Object.fromEntries(PUBLIC_FUNCTIONS[name].map((field) => [field, values[field]]));
  return { t, tala, luis, mira, argsFor };
}

// ---------------------------------------------------------------------------------------------------------------
// The list
// ---------------------------------------------------------------------------------------------------------------

interface Exported {
  isPublic?: boolean;
  isQuery?: boolean;
  isAction?: boolean;
  /** Set on a web address of our own (convex/http.ts), which a browser can call as well. */
  isRouter?: boolean;
  exportArgs?: () => string;
}
const files = import.meta.glob<Record<string, Exported | undefined>>(["./**/*.ts", "!./**/*.test.ts", "!./**/test.*.ts", "!./_generated/**", "!./convex.config.ts"], { eager: true });
const callable = Object.entries(files).flatMap(([path, file]) =>
  Object.entries(file).flatMap(([name, found]) => {
    if (!found?.isPublic && !found?.isRouter) return [];
    const accepts = JSON.parse(found.exportArgs?.() ?? "{}") as { type?: string; value?: object };
    const args = accepts.type === "object" ? Object.keys(accepts.value!).sort() : ["anything at all"];
    return [{ name: `${path.slice(2, -3)}.${name}`, isQuery: found.isQuery === true, isAction: found.isAction === true, args }];
  }),
);
/** Calls a function by its name in the list, with any values at all, as a browser can. */
const callAs = (who: Pick<Person, "query" | "mutation" | "action">, { name, isQuery, isAction }: (typeof callable)[number], args: Record<string, unknown>) => {
  const path = name.replace(".", ":");
  if (isAction) return who.action(makeFunctionReference<"action">(path), args);
  return isQuery ? who.query(makeFunctionReference<"query">(path), args) : who.mutation(makeFunctionReference<"mutation">(path), args);
};
/** The ones on the written list. One that is missing from it fails the test below, which says what to do, and no other. */
const listed = callable.filter(({ name }) => Object.hasOwn(PUBLIC_FUNCTIONS, name));
/**
 * Everything but the login service's own functions, which have to work for somebody who is signed out, and the address
 * of a picture, which is not called like a function.
 */
const gameFunctions = listed.filter(({ name }) => !name.startsWith("auth.") && name !== "http.default");

test("every function a browser can call is on the written list, with everything it accepts", () => {
  const asText = (name: string, args: string[]) => `${name}(${args.join(", ")})`;
  const found = callable.map(({ name, args }) => asText(name, args));
  const written = Object.entries(PUBLIC_FUNCTIONS).map(([name, args]) => asText(name, args));
  const added = found.filter((one) => !written.includes(one));
  const gone = written.filter((one) => !found.includes(one));
  expect(
    added,
    `A browser can now call this, and nobody has checked it for cheating: ${added.join("; ")}. ` +
      "If only the server should call it, make it internal (internalMutation, internalQuery or internalAction). " +
      "If a browser should, ask what a player could gain by calling it by hand with any values they like, add a test for that, " +
      "and then add it to PUBLIC_FUNCTIONS in convex/cheating.test.ts.",
  ).toEqual([]);
  expect(gone, `This is on the list but a browser can no longer call it like that. Take it off PUBLIC_FUNCTIONS in convex/cheating.test.ts: ${gone.join("; ")}.`).toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// The four parts of card #140
// ---------------------------------------------------------------------------------------------------------------

describe("made-up XP or energy", () => {
  test("a tick for another day, or for a task that is not on the list, is refused", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    for (const day of ["2026-12-26", "2026-12-28", "9999-12-31", "", "today"]) {
      await expectRefused(t, () => tala.person.mutation(api.tasks.tick, { taskId: "running-1km", day }), "on the day you did it", `day "${day}"`);
    }
    for (const taskId of ["", "RUNNING-1KM", "running-1km ", "sample-running", "__proto__", "0"]) {
      await expectRefused(t, () => tala.person.mutation(api.tasks.tick, { taskId }), "does not exist", `task "${taskId}"`);
    }
  });

  test("ticking and removing the same task over and over never leaves more than one tick gives", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const tick = () => tala.person.mutation(api.tasks.tick, { taskId: "running-1km" });
    const entries = () => t.run((ctx) => ctx.db.query("activityLogs").collect());
    const has = async () => {
      const { energy } = (await t.run((ctx) => ctx.db.get(tala.id)))!;
      const skills = await t.run((ctx) => ctx.db.query("playerLifeSkills").collect());
      return { energy, xp: skills.filter((one) => one.playerId === tala.id).reduce((sum, one) => sum + one.xp, 0) };
    };
    const before = await has();
    await tick();
    const once = await has();
    expect(once.energy).toBeGreaterThan(before.energy);
    expect(once.xp).toBeGreaterThan(before.xp);
    for (let time = 0; time < 3; time += 1) {
      const entryId = (await entries()).at(-1)!._id;
      await tala.person.mutation(api.tasks.remove, { entryId });
      expect(await has()).toEqual(before);
      await expectRefused(t, () => tala.person.mutation(api.tasks.remove, { entryId }), "already removed");
      await tick();
      expect(await has()).toEqual(once);
    }

    // Energy that was already spent is owed, so spending it first gains nothing either.
    await tala.setEnergy(0);
    await tala.person.mutation(api.tasks.remove, { entryId: (await entries()).at(-1)!._id });
    expect((await has()).energy).toBe(before.energy - once.energy);
  });

  test("a locked task, and a weekly or monthly one without its days, is refused", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const tick = (taskId: string) => () => tala.person.mutation(api.tasks.tick, { taskId });
    for (const taskId of ["running-marathon", "tennis-coach", "golf-18-holes", "golf-week-3"]) {
      await expectRefused(t, tick(taskId), "opens at", taskId);
    }
    await tala.person.mutation(api.tasks.tick, { taskId: "cooking-simple" });
    await tala.person.mutation(api.tasks.tick, { taskId: "cooking-tomorrow" }); // the same day, so still one day
    for (const taskId of ["cooking-week-3", "cooking-month-12"]) await expectRefused(t, tick(taskId), "You have 1 so far", taskId);
  });

  test("a locked quest and a finished one are refused, also when it is sent many times at once", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const tick = (taskId: string) => () => tala.person.mutation(api.tasks.tick, { taskId });
    for (const taskId of ["running-goal-half-marathon", "golf-first-par"]) await expectRefused(t, tick(taskId), "opens at", taskId);
    const quest = tick("running-first-new-route");
    const sent = await Promise.allSettled([quest(), quest(), quest(), quest()]);
    expect(sent.filter((one) => one.status === "fulfilled")).toHaveLength(1);
    await expectRefused(t, quest, "only be done once", "finished quest");
  });

  test("two tasks of one activity never pay twice, in any order and also when they are sent at once", async () => {
    const taken = async (order: string[][]) => {
      const t = emptyGame();
      const tala = await contender(t, "tala");
      const before = (await t.run((ctx) => ctx.db.query("playerLifeSkills").first()))!.xp;
      for (const atOnce of order) await Promise.allSettled(atOnce.map((taskId) => tala.person.mutation(api.tasks.tick, { taskId })));
      const logs = await t.run((ctx) => ctx.db.query("activityLogs").collect());
      const { energy } = (await t.run((ctx) => ctx.db.get(tala.id)))!;
      const [day] = await t.run((ctx) => ctx.db.query("playerDays").collect());
      const { xp } = (await t.run((ctx) => ctx.db.query("playerLifeSkills").first()))!;
      return { entries: logs.map((log) => log.taskId), energy: energy - 100, earned: day.energyEarned, xp: xp - before };
    };
    const { xp, energy } = findTask("running-10km")!;
    const once = { entries: ["running-10km"], energy, earned: energy, xp };
    expect(await taken([["running-10km"]])).toEqual(once);
    expect(await taken([["running-1km"], ["running-5km"], ["running-10km"]])).toEqual(once);
    expect(await taken([["running-10km"], ["running-5km"], ["running-1km"]])).toEqual(once);
    expect(await taken([["running-1km", "running-10km", "running-5km"]])).toEqual(once);
  });

  test("a task counted through the day pays once, with its last glass, however the taps are sent", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const luis = await contender(t, "luis");
    const taskId = "survival-water-8";
    const { xp, energy, throughTheDay } = findTask(taskId)!;
    const { times } = throughTheDay!;
    const fill = (place: number, full = true, who = tala) => who.person.mutation(api.tasks.fill, { taskId, place, full });
    const has = async ({ id }: Contender) => {
      const rows = await t.run((ctx) => ctx.db.query("playerLifeSkills").collect());
      const skill = rows.find((row) => row.playerId === id && row.lifeSkillId === "survival");
      return { energy: (await t.run((ctx) => ctx.db.get(id)))!.energy, xp: skill?.xp ?? 0 };
    };
    const entries = () => t.run((ctx) => ctx.db.query("activityLogs").collect());

    // Not with a plain tick, not with the last glass first, and not for a glass or a task that is not there.
    await expectRefused(t, () => tala.person.mutation(api.tasks.tick, { taskId }), "Tap each glass");
    for (const place of [times, 2, 0, times + 1, ...STRANGE_NUMBERS]) await expectRefused(t, () => fill(place), "You have 0 of 8 glasses", `glass ${place}`);
    for (const other of ["running-1km", "survival-week-water", "", "__proto__"]) {
      await expectRefused(t, () => tala.person.mutation(api.tasks.fill, { taskId: other, place: 1, full: true }), "not counted", `task "${other}"`);
    }

    for (let place = 1; place < times; place += 1) await Promise.all([fill(place), fill(place), fill(place)]);
    expect(await entries()).toEqual([]);
    expect(await has(tala)).toEqual({ energy: 100, xp: 0 });
    // Sent many times at once, the last one still pays once.
    const ids = await Promise.all([fill(times), fill(times), fill(times)]);
    expect(new Set(ids).size).toBe(1);
    expect(await entries()).toHaveLength(1);
    expect(await has(tala)).toEqual({ energy: 100 + energy, xp });
    await expectRefused(t, () => fill(times + 1), "You have 8 of 8");
    await expectRefused(t, () => fill(times, false), "Remove the log");
    // The glasses of one player are never those of another.
    expect(await has(luis)).toEqual({ energy: 100, xp: 0 });
    await expectRefused(t, () => fill(times, true, luis), "You have 0 of 8 glasses");
    await expectRefused(t, () => luis.person.mutation(api.tasks.remove, { entryId: ids[0]! }), "Only the player who ticked");

    // Taking the last one back and filling it again never leaves more than one pays, spent energy included.
    await tala.setEnergy(0);
    for (let time = 0; time < 3; time += 1) {
      await tala.person.mutation(api.tasks.remove, { entryId: (await entries()).at(-1)!._id });
      expect(await has(tala)).toEqual({ energy: -energy, xp: 0 });
      await fill(times);
      expect(await has(tala)).toEqual({ energy: 0, xp });
    }
  });

  test("a tick cannot be changed to a bigger one after the day is over: that starts a new entry for the new day", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const tick = (taskId: string, day?: string) => tala.person.mutation(api.tasks.tick, { taskId, day });
    const entries = async () => (await t.run((ctx) => ctx.db.query("activityLogs").collect())).map(({ day, taskId, xp, energy, swaps }) => ({ day, taskId, xp, energy, swaps }));
    const entry = (day: string, taskId: string) => {
      const { xp, energy } = findTask(taskId)!;
      return { day, taskId, xp, energy, swaps: undefined };
    };
    vi.setSystemTime(Date.parse("2026-12-28T02:59:00+08:00")); // a minute before the reset
    await tick("running-1km");
    vi.setSystemTime(Date.parse("2026-12-28T03:00:00+08:00"));
    await expectRefused(t, () => tick("running-5km", "2026-12-27"), "on the day you did it");
    await tick("running-5km");
    expect(await entries()).toEqual([entry("2026-12-27", "running-1km"), entry("2026-12-28", "running-5km")]);
    // Yesterday's energy lasts today, and today's tick paid its own in full.
    expect((await t.run((ctx) => ctx.db.get(tala.id)))!.energy).toBe(findTask("running-1km")!.energy + findTask("running-5km")!.energy);
  });

  test("changing a tick cannot clear energy that is owed, shake off an objection or open a closed region", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const luis = await contender(t, "luis");
    const { objectionId } = await tickedAndObjectedTo(t, tala, luis);
    const closedRegions = [{ regionId: "locked-region", until: Date.now() + 1000 }];
    await t.run((ctx) => ctx.db.patch(tala.id, { energy: -40, closedRegions }));
    const before = await t.run((ctx) => ctx.db.get(tala.id));
    await tala.person.mutation(api.tasks.tick, { taskId: "running-10km" });
    // Only the difference is paid, and it goes towards what is owed.
    const difference = findTask("running-10km")!.energy - findTask("running-1km")!.energy;
    expect(await t.run((ctx) => ctx.db.get(tala.id))).toEqual({ ...before, energy: -40 + difference });
    expect(await t.run((ctx) => ctx.db.get(objectionId))).not.toHaveProperty("withdrawnAt");
    expect((await luis.person.query(api.feed.latest, {}))![0]).toMatchObject({ task: "Ran 10 km", objections: [{ id: objectionId }] });
  });

  test("fast travel to a place that is not on the map is refused", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const here = { x: 1, y: 1 };
    for (const x of STRANGE_NUMBERS) {
      await expectRefused(t, () => tala.person.mutation(api.walk.travel, { region: here, map: { x, y: 1 } }), "have been to", `map ${x}`);
      await expectRefused(t, () => tala.person.mutation(api.walk.travel, { region: { x, y: 1 }, map: here }), "have been to", `region ${x}`);
    }
  });

  test("a player who owes energy cannot walk, travel, boost a capture or breed on it", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const encounterId = await intoABattle(t, tala);
    await win(tala.person);
    await tala.setEnergy(-5);
    await expectRefused(t, async () => tala.person.mutation(api.capture.attempt, { encounterId, wildId: "wild-1", boosts: 1, price: await shownPrice(tala.person, encounterId, "wild-1", 1) }), "you have -5");
    await expectRefused(
      t,
      () => tala.person.mutation(api.breeding.start, { firstId: tala.creatures[0], secondId: tala.creatures[1] }),
      "you have -5",
    );

    await tala.person.mutation(api.capture.leaveRest, { encounterId });
    await t.run((ctx) => ctx.db.patch(tala.id, { visitedMaps: ["1,1/1,1", "1,1/0,1"] }));
    await expectRefused(t, () => tala.person.mutation(api.walk.move, { direction: "right" }), "out of energy");
    await expectRefused(t, () => tala.person.mutation(api.walk.travel, { region: { x: 1, y: 1 }, map: { x: 0, y: 1 } }), "you have -5");
  });

  test("the same energy cannot pay for two journeys sent at once", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    await tala.setEnergy(ENERGY_COSTS.fastTravelPerMap);
    await t.run((ctx) => ctx.db.patch(tala.id, { visitedMaps: ["1,1/1,1", "1,1/0,1", "1,1/2,1"] }));
    const go = (x: number) => tala.person.mutation(api.walk.travel, { region: { x: 1, y: 1 }, map: { x, y: 1 } });
    const results = await Promise.allSettled([go(0), go(2)]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await t.run((ctx) => ctx.db.get(tala.id))).toMatchObject({ energy: 0 });
    expect(await t.run((ctx) => ctx.db.query("playerDays").collect())).toMatchObject([{ energySpent: ENERGY_COSTS.fastTravelPerMap }]);
  });
});

describe("a move out of turn", () => {
  test("a match cannot be played, won or left through the wild battle's functions, nor a wild battle through the match's", async () => {
    const { t, tala, luis, mira } = await busyGame();
    const attack = (targetId: string) => ({ skillId: PLAIN_ATTACK_ID, targetId });
    // One of these two is to move, and the other is not. Neither gets anywhere this way.
    for (const [me, other] of [[luis, mira], [mira, luis]]) {
      await expectRefused(t, () => me.person.mutation(api.battles.move, attack(other.creatures[0])), "not in a fight");
      await expectRefused(t, () => me.person.mutation(api.battles.start, {}), "not in a fight");
      await expectRefused(t, () => me.person.mutation(api.fights.fight, {}), "no fight");
      await expectRefused(t, () => me.person.mutation(api.fights.runAway, {}), "no fight");
    }
    await expectRefused(t, () => tala.person.mutation(api.matches.move, attack("wild-1")), "not in a match");
    await expectRefused(t, () => tala.person.mutation(api.matches.start, {}), "not in a match");
    await expectRefused(t, () => tala.person.mutation(api.matches.forfeit, {}), "not in a match");
  });
});

describe("a faked capture or breeding result", () => {
  test("a capture takes a real number of boosts and the price on the page, and never the result", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const encounterId = await intoABattle(t, tala);
    await win(tala.person);
    const attempt = (extra: Record<string, unknown>) => () =>
      tala.person.mutation(makeFunctionReference<"mutation">("capture:attempt"), { encounterId, wildId: "wild-1", boosts: 0, ...extra });
    for (const boosts of STRANGE_NUMBERS) await expectRefused(t, attempt({ boosts }), "from 0 to 3 boosts", `${boosts} boosts`);
    // The price sent is only compared with the server's own, so a lower one buys nothing.
    for (const price of [...STRANGE_NUMBERS, 0, 1]) await expectRefused(t, attempt({ price }), "Nothing was spent", `price ${price}`);
    for (const extra of [{ caught: true }, { chance: 1 }, { roll: 0 }, { seed: 1 }, { creatureId: tala.creatures[0] }]) {
      await expectRefused(t, attempt(extra), "Unexpected field", JSON.stringify(extra));
    }
  });

  test("breeding never takes the genes, the dice or the hatch time, and only an egg can be collected", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const [firstId, secondId] = tala.creatures;
    const genes = Object.fromEntries(BODY_PARTS.map((part) => [part, `placeholder-red-${part}-4`]));
    const start = makeFunctionReference<"mutation">("breeding:start");
    for (const extra of [{ genes }, { seed: 1 }, { hatchesAt: 0 }, { nest: 1 }, { energyCost: 0 }, { offer: { part: "crown", skillId: "placeholder-red-crown-4" } }, { openRares: [] }]) {
      await expectRefused(t, () => tala.person.mutation(start, { firstId, secondId, ...extra }), "Unexpected field", JSON.stringify(extra));
    }

    const { eggId } = await tala.person.mutation(api.breeding.start, { firstId, secondId });
    const collect = makeFunctionReference<"mutation">("breeding:collect");
    for (const extra of [{ genes }, { hatchesAt: 0 }, { now: 9e15 }]) {
      await expectRefused(t, () => tala.person.mutation(collect, { eggId, ...extra }), "Unexpected field", JSON.stringify(extra));
    }
    await expectRefused(t, () => tala.person.mutation(collect, { eggId: firstId }), "Expected ID for table");
    const answer = makeFunctionReference<"mutation">("breeding:answerRare");
    await expectRefused(t, () => tala.person.mutation(answer, { creatureId: firstId, take: true, skillId: "placeholder-red-crown-4" }), "Unexpected field");
    await expectRefused(t, () => tala.person.mutation(answer, { creatureId: firstId, take: true }), "no rare skill");
  });
});

describe("a name that fools somebody", () => {
  test("only your own creature can be named, and never to look like a hidden card or another class", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const luis = await contender(t, "luis");
    const [creatureId] = tala.creatures;
    await expectRefused(t, () => luis.person.mutation(api.creatures.rename, { creatureId, name: "Mine" }), "your own creatures");
    // A "?" is a skill nobody has seen, and the class stands in brackets. A wide "?" and a line turned around count too.
    for (const name of ["?", "\uFF1F", "Mossy (Emberoth)", "\uFF08x\uFF09", "\u202EMossy", "Mossy\nEmberoth", "a".repeat(LONGEST_CREATURE_NAME + 1)]) {
      await expectRefused(t, () => tala.person.mutation(api.creatures.rename, { creatureId, name }), /A name|at most/, JSON.stringify(name));
    }
    // Nothing else about the creature can be changed along with the name.
    const rename = makeFunctionReference<"mutation">("creatures:rename");
    for (const extra of [{ genes: {} }, { ownerId: luis.id }, { breedCount: 0 }, { origin: "bred" }]) {
      await expectRefused(t, () => tala.person.mutation(rename, { creatureId, name: "Mossy", ...extra }), "Unexpected field", JSON.stringify(extra));
    }
  });
});

describe("a wager above the cap", () => {
  test("a wager or a size that is no real number is refused when it is sent, countered and accepted", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const luis = await contender(t, "luis");
    const wagers = [...STRANGE_NUMBERS, CHALLENGE_SETTINGS.perMatchCap! + 0.5, Number.MAX_SAFE_INTEGER];
    const refused = /whole number of energy|can be at most/;
    for (const wager of wagers) {
      await expectRefused(t, () => tala.person.mutation(api.challenges.send, { playerId: luis.id, size: 1, wager }), refused, `sending ${wager}`);
    }
    for (const size of STRANGE_NUMBERS) {
      await expectRefused(t, () => tala.person.mutation(api.challenges.send, { playerId: luis.id, size, wager: 0 }), "1v1, 2v2 or 3v3", `size ${size}`);
      await expectRefused(t, () => tala.person.mutation(api.tournaments.open, { size }), "1v1, 2v2 or 3v3", `tournament size ${size}`);
    }

    const { challengeId } = await tala.person.mutation(api.challenges.send, { playerId: luis.id, size: 1, wager: 5 });
    for (const wager of wagers) {
      await expectRefused(t, () => luis.person.mutation(api.challenges.counter, { challengeId, wager }), refused, `countering ${wager}`);
    }
    // Accepting names the wager the player saw. It can never change what was offered, up or down.
    for (const wager of [...wagers, 0, 4, 6]) {
      await expectRefused(t, () => luis.person.mutation(api.challenges.accept, { challengeId, wager }), "has changed", `accepting ${wager}`);
    }
  });
});

describe("a faked objection, or somebody else's entry", () => {
  test("only the right player can remove, object, withdraw and reply, and a refusal saves nothing", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const luis = await contender(t, "luis");
    const mira = await contender(t, "mira");
    const { entryId, objectionId } = await tickedAndObjectedTo(t, tala, luis);
    for (const { person } of [luis, mira]) {
      await expectRefused(t, () => person.mutation(api.tasks.remove, { entryId }), "Only the player who ticked");
      await expectRefused(t, () => person.mutation(api.objections.reply, { objectionId, text: "I made it up." }), "Only the player who ticked");
    }
    // The player it is about cannot make an objection go away, and nobody else can either.
    for (const { person } of [tala, mira]) {
      await expectRefused(t, () => person.mutation(api.objections.withdraw, { objectionId }), "Only the player who objected");
    }
    await expectRefused(t, () => tala.person.mutation(api.objections.object, { entryId, reason: "Me." }), "your own entry");
    await expectRefused(t, () => luis.person.mutation(api.objections.object, { entryId, reason: "Again." }), "already objected");
  });

  test("nobody chooses who objected, when, or what it is about beyond a real entry, and words have a limit", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const luis = await contender(t, "luis");
    const mira = await contender(t, "mira");
    const { entryId, objectionId } = await tickedAndObjectedTo(t, tala, luis);
    const object = makeFunctionReference<"mutation">("objections:object");
    const reply = makeFunctionReference<"mutation">("objections:reply");
    const withdraw = makeFunctionReference<"mutation">("objections:withdraw");
    const remove = makeFunctionReference<"mutation">("tasks:remove");
    for (const extra of [{ objectorId: luis.id }, { objectedAt: 0 }, { withdrawnAt: 0 }, { reply: { text: "Yes.", repliedAt: 0 } }]) {
      await expectRefused(t, () => mira.person.mutation(object, { entryId, reason: "No.", ...extra }), "Unexpected field", JSON.stringify(extra));
    }
    await expectRefused(t, () => tala.person.mutation(reply, { objectionId, text: "No.", repliedAt: 0 }), "Unexpected field");
    await expectRefused(t, () => luis.person.mutation(withdraw, { objectionId, withdrawnAt: 0 }), "Unexpected field");
    for (const extra of [{ xp: 0 }, { energy: 0 }, { removedAt: 0 }]) {
      await expectRefused(t, () => tala.person.mutation(remove, { entryId, ...extra }), "Unexpected field", JSON.stringify(extra));
    }

    // The id of something else entirely is not an entry or an objection.
    await expectRefused(t, () => tala.person.mutation(remove, { entryId: tala.creatures[0] }), "Expected ID for table");
    await expectRefused(t, () => mira.person.mutation(object, { entryId: objectionId, reason: "No." }), "Expected ID for table");
    await expectRefused(t, () => luis.person.mutation(withdraw, { objectionId: entryId }), "Expected ID for table");
    await expectRefused(t, () => tala.person.mutation(reply, { objectionId: entryId, text: "No." }), "Expected ID for table");

    for (const [words, why] of [["", "Write"], [" \n ", "Write"], ["a".repeat(OBJECTION_MAX_LETTERS + 1), "at most"]]) {
      await expectRefused(t, () => mira.person.mutation(object, { entryId, reason: words }), why, `a reason of ${words.length}`);
      await expectRefused(t, () => tala.person.mutation(reply, { objectionId, text: words }), why, `a reply of ${words.length}`);
    }
  });

  test("two objections or two removals sent at once count once", async () => {
    const t = emptyGame();
    const tala = await contender(t, "tala");
    const luis = await contender(t, "luis");
    const mira = await contender(t, "mira");
    const { entryId } = await tickedAndObjectedTo(t, tala, luis);
    const twice = async (call: () => Promise<unknown>) => (await Promise.allSettled([call(), call()])).map((one) => one.status).sort();
    expect(await twice(() => mira.person.mutation(api.objections.object, { entryId, reason: "No." }))).toEqual(["fulfilled", "rejected"]);
    expect(await twice(() => tala.person.mutation(api.tasks.remove, { entryId }))).toEqual(["fulfilled", "rejected"]);
    expect(await t.run((ctx) => ctx.db.get(tala.id))).toMatchObject({ energy: 100 });
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Every function at once
// ---------------------------------------------------------------------------------------------------------------

describe("the test tools", () => {
  const tools = listed.filter(({ name }) => name.startsWith("testTools."));

  test("where the help for testing is off every one is refused, saves nothing and shows nothing", async () => {
    const { t, tala, argsFor } = await busyGame();
    expect(tools).toHaveLength(8);
    vi.stubEnv("TESTING_HELP", "off");
    for (const one of tools) {
      const call = () => callAs(tala.person, one, argsFor(one.name));
      if (one.isQuery) expect(await call()).toBeNull();
      else await expectRefused(t, call, "only works while the game is being tried out", one.name);
    }
  });

  test("where it is on none of them changes anything of another player's", async () => {
    const { t, tala, luis, mira, argsFor } = await busyGame();
    /** Every row that names one of these two players, wherever it does. */
    const theirs = async () =>
      Object.fromEntries(
        Object.entries(await everything(t)).map(([table, rows]) => [
          table,
          (rows as object[]).filter((row) => [luis.id, mira.id].some((id) => JSON.stringify(row, (_, value) => (value instanceof ArrayBuffer ? null : value)).includes(id))),
        ]),
      );
    const before = await theirs();
    // Luis's objection to Tala's tick goes with the tick when she starts over.
    const [{ _id: aboutHers }] = (await everything(t)).objections;
    for (const one of tools) {
      if (one.isQuery || one.name === "testTools.startOver") continue;
      // Some are refused, because she is in a fight.
      await callAs(tala.person, one, argsFor(one.name)).catch(() => undefined);
      expect(await theirs(), one.name).toEqual(before);
    }
    // Only her own creatures, whoever's id is sent.
    await expectRefused(t, () => tala.person.mutation(api.testTools.makeEx, { creatureId: luis.creatures[0], bodyPart: "crown" }), "not one of your creatures");
    await tala.person.mutation(api.tournaments.voteToCancel, { tournamentId: (await tala.person.query(api.tournaments.current, {}))!.tournamentId });
    await tala.person.mutation(api.testTools.startOver, {});
    const after = await theirs();
    expect({ ...after, objections: before.objections }).toEqual(before);
    expect((await everything(t)).objections.map(({ _id }) => _id)).not.toContain(aboutHers);
  });
});

describe("acting as somebody else", () => {
  test("no function takes anything it did not ask for: not a player to act as, and not a result", async () => {
    const { t, tala, luis, argsFor } = await busyGame();
    const before = await everything(t);
    const extras = { playerId: tala.id, ownerId: tala.id, userId: "1", xp: 1000, energy: 1000, result: "win", seed: 1, now: 0 };
    for (const one of listed.filter(({ name }) => name !== "http.default")) {
      for (const [field, value] of Object.entries(extras)) {
        if (one.args.includes(field)) continue;
        await expect(callAs(luis.person, one, { ...argsFor(one.name), [field]: value }), `${one.name} with "${field}"`).rejects.toThrow(
          `Unexpected field \`${field}\``,
        );
      }
    }
    expect(await everything(t)).toEqual(before);
  });

  test("no answer ever holds what only the server may know", async () => {
    const { t, tala, luis, mira, argsFor } = await busyGame();
    const secrets = ["seed", "randomDraws", "sharpness", "style", "captureModifier", "encounterRef", "genes", "userId"];
    const fieldsIn = (value: unknown): string[] =>
      value && typeof value === "object" ? Object.entries(value).flatMap(([field, inside]) => [field, ...fieldsIn(inside)]) : [];
    // The secrets are really there to be found.
    expect(fieldsIn(await everything(t))).toEqual(expect.arrayContaining(secrets.filter((secret) => secret !== "captureModifier")));
    for (const one of gameFunctions.filter(({ isQuery }) => isQuery)) {
      for (const { person } of [tala, luis, mira]) {
        const fields = fieldsIn(await callAs(person, one, argsFor(one.name)));
        expect(fields.filter((field) => secrets.includes(field)), one.name).toEqual([]);
      }
    }
  });
});

describe("acting while signed out", () => {
  test("somebody signed out, or signed in with no player, can change nothing and is told nothing", async () => {
    const { t, argsFor } = await busyGame();
    const noPlayer = await signUp(t, "noel");
    const before = await everything(t);
    for (const [who, caller] of [["signed out", t], ["no player", noPlayer]] as const) {
      for (const one of gameFunctions) {
        // The classes to pick a first creature from are the same for everybody. Making a player, and asking how, is for a
        // login with none (convex/invites.test.ts).
        if (one.name === "players.starterChoices" || (["players.create", "players.joining"].includes(one.name) && caller === noPlayer)) continue;
        const call = callAs(caller, one, argsFor(one.name));
        // Like a query, the only action just looks something up (convex/photos.ts).
        // A page of a list is never null, so it is an empty one (convex/feed.ts).
        if (one.name === "feed.page") expect(await call, `${one.name}, ${who}`).toMatchObject({ page: [], isDone: true });
        else if (one.isQuery || one.isAction) expect(await call, `${one.name}, ${who}`).toBeNull();
        else await expect(call, `${one.name}, ${who}`).rejects.toThrow(SIGN_IN);
      }
    }
    expect(await everything(t)).toEqual(before);
  });
});
