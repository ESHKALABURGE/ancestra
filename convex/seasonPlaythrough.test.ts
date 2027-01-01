// @vitest-environment edge-runtime
import { readFileSync } from "node:fs";
import { sessionIdentity } from "@convex-dev/auth/test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type BodyPart, type Creature, type CreatureSkill, type LifeSkillId } from "../packages/contracts/src/index.ts";
import { breedOffspring, rareOfferChance, STARTING_INHERITANCE_SETTINGS, type Genes, type Parent } from "../packages/game-rules/src/breeding/inheritance.ts";
import { MOST_RARE_PARTS, MOST_ULTRA_PARTS, ULTRA_CLASS_ID } from "../packages/game-rules/src/creature/rare-parts.ts";
import { STARTING_DISCOVERY_SETTINGS, whatIsKnown } from "../packages/game-rules/src/discovery/discovery.ts";
import type { BossEncounter } from "../packages/game-rules/src/encounter/boss-encounter.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { sameCell } from "../packages/game-rules/src/worldMap.ts";
import { makeCandidate } from "../scripts/season/test.candidate";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { BOSS_ENCOUNTERS } from "./bossEncounters";
import { battleInMatch, MATCH_RULES } from "./matches";
import { bossPictureFor, partLook, pictureLinks, skillLook } from "./pictures";
import { newKey, seal, type SealedFile } from "./sealedFile.ts";
import { chosenMove, strengthOf, MOST_TURNS, realPlayer, type Clock, type RealPlayer } from "./test.realPlayer";
import { NO_PICTURE, pictureAt, picturesFor, SERVER, SITE, theSite } from "./test.screenPictures";
import { emptyGame, PASSWORD, signUp } from "./test.setup";
import { gameClasses, openWorld, sealedBosses, skillById, skillList, startPosition, ultraClass } from "./theWorld";
import { UNLOCKS } from "./unlocks";

// Four players play Season 1 from the invite code to the tournament champion (#518, #605), through what a browser may
// call (convex/test.realPlayer.ts). It shows that the parts of the game fit together: each one starts from what the one
// before it left behind, and nothing is put into the database by hand. Every level is earned by ticking tasks, every
// fight is played move by move, and every picture the screens would show on the way is opened.
//
// Three things a real player does not have: the test moves the clock, every day is a very good day, and the dice are the
// same every time (DICE=2 gives others). The one egg with a rare skill gets dice that are looked for (`luckyDice`),
// because its chance is 6 in 100.
//
// It plays a stand-in of a sealed world, because that is how a season runs. WORLDS=all plays the practice world as well,
// and WEEKS=13 only ticks tasks for that many weeks and says on which day each level was reached. Both take longer.
// The secret session plays the real sealed file with it:
//   SEASON_FILE=content/season/<name>.sealed.json BOSS_FILE_KEY=... npx vitest run convex/seasonPlaythrough.test.ts
// A FAILURE NEVER SHOWS ANYTHING OF THAT WORLD: `quietly` gives only the step. For the other worlds, SHOW_WHY=yes shows the
// reason as well. With SEASON_FILE it does nothing.

vi.setConfig({ testTimeout: 600_000 });

const realFile = process.env.SEASON_FILE;
const showWhy = process.env.SHOW_WHY === "yes" && !realFile;
const DICE = Number(process.env.DICE ?? 1);

const slot = vi.hoisted(() => ({ file: null as unknown }));
vi.mock("./sealedWorldFile", () => ({
  get SEALED_WORLD() {
    return slot.file;
  },
}));

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;
/** A Monday. Everybody's day begins at 03:00 in Manila. */
const MORNING = Date.parse("2027-01-04T08:00:00+08:00");
const RESET = Date.parse("2027-01-04T03:00:00+08:00");
const CODE = "the four of us";
/** A good team that is played carefully beats a boss in about three tries of ten (scripts/season/limits.ts). */
const MOST_BOSS_TRIES = 40;
/** So often they try the awakened boss with new creatures, and then they train three. Every skill is EX after 40 wins in its region. */
const TRIES_BEFORE_TRAINING = 8;
const WINS_FOR_A_TRAINED_TEAM = 42;
/** Losing is part of it, but a player who still has no team after this many days has a first creature that cannot win. */
const MOST_DAYS_TO_A_TEAM = 10;

const standInKey = newKey();
beforeEach(() => {
  vi.stubEnv("BOSS_FILE_KEY", realFile ? process.env.BOSS_FILE_KEY! : standInKey);
  vi.stubEnv("CONVEX_SITE_URL", SERVER);
  vi.stubEnv("SITE_ADDRESS", SITE);
  vi.stubEnv("INVITE_CODE", CODE);
  // Nothing that helps to try the game out, as in a season.
  vi.stubEnv("TESTING_HELP", "off");
  vi.stubGlobal("fetch", theSite);
  // An error the server writes down could name something too.
  for (const how of ["log", "warn", "error"] as const) vi.spyOn(console, how).mockImplementation(() => {});
  // The server's own timers follow the test's clock.
  vi.useFakeTimers({ now: MORNING, toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.spyOn(Math, "random").mockImplementation(seededRandom(DICE));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function quietly(step: string, work: () => Promise<unknown>) {
  let why = "";
  const began = performance.now();
  const went = await work().then(
    () => true,
    (error: unknown) => {
      if (showWhy) why = ` (${String((error as { data?: unknown }).data ?? (error as Error).stack)})`;
      return false;
    },
  );
  if (showWhy) console.info(`${((performance.now() - began) / 1000).toFixed(1)} s: ${step}`);
  expect(went, step + why).toBe(true);
}
function must(fine: boolean, what: string): asserts fine {
  if (!fine) throw new Error(what);
}
/** What the server says when it refuses this. */
const refusal = (asked: Promise<unknown>): Promise<string | null> =>
  asked.then(
    () => null,
    (error: unknown) => String((error as { data?: unknown }).data ?? error),
  );

type Game = ReturnType<typeof emptyGame>;
/** Every secret picture the open world names. Each drawing is only its own name, so a test can tell them apart. */
async function storePictures(t: Game) {
  await openWorld();
  const bosses = (sealedBosses() ?? []) as Pick<BossEncounter, "picture" | "ownSkills">[];
  const skills = [...skillList(), ...bosses.flatMap(({ ownSkills }) => ownSkills as CreatureSkill[])];
  const names = [...skills.flatMap(({ rarePictures }) => Object.values(rarePictures ?? {})), ...bosses.flatMap(({ picture }) => picture ?? [])];
  for (const name of new Set(names)) {
    const storageId = await t.run((ctx) => (ctx as unknown as { storage: { store: (blob: Blob) => Promise<Id<"_storage">> } }).storage.store(new Blob([name], { type: "image/png" })));
    await t.mutation(internal.pictures.keep, { name, storageId });
  }
}

type WorldToPlay = [string, () => Promise<SealedFile | null>];
const PRACTICE: WorldToPlay = ["the practice world", async () => null];
const STAND_IN: WorldToPlay = ["a stand-in of a sealed world", () => seal(makeCandidate(), standInKey)];
const BOTH = [PRACTICE, STAND_IN];
const WORLDS: WorldToPlay[] = realFile ? [["the sealed world", async () => JSON.parse(readFileSync(realFile, "utf8")) as SealedFile]] : BOTH;

test.each(realFile || process.env.WORLDS === "all" ? WORLDS : [STAND_IN])("four players play a whole season in %s", async (world, file) => {
  slot.file = await file();
  const sealed = slot.file !== null;
  vi.stubEnv("SEALED_WORLD", sealed ? "on" : "off");
  const t = emptyGame();

  // ---- The clock ----
  const days = () => Math.floor((Date.now() - RESET) / DAY) + 1;
  const wait = async (time: number) => {
    const before = Date.now();
    vi.advanceTimersByTime(time);
    await t.finishInProgressScheduledFunctions();
    // The server does this by itself every minute (convex/crons.ts).
    if (Math.floor(before / MINUTE) !== Math.floor(Date.now() / MINUTE)) await t.mutation(internal.reset.endFinishedDays, {});
  };
  /** Waits until this long after the next reset, or before it with a number below zero. */
  const waitForReset = (after: number) => wait(((RESET + after - Date.now()) % DAY + DAY) % DAY || DAY);
  const clock: Clock = { wait: (seconds) => wait(seconds * SECOND), sleep: () => waitForReset(MORNING - RESET) };

  // ---- The pictures ----
  const opened = new Map<string, string>();
  let picturesAreStored = false;
  const openPictures = async (answer: unknown) => {
    for (const address of picturesFor(answer)) {
      if (opened.has(address)) continue;
      const there = address === NO_PICTURE ? "nothing" : await pictureAt(t, address);
      must(there !== "nothing", `A picture is missing: ${address}`);
      must(there === "picture" || (sealed && !picturesAreStored), "A stand-in is shown although the picture is there.");
      opened.set(address, there);
    }
  };
  /** What wild creatures wore, and the total level of who met them. */
  let rareTooEarly = false;
  const signedUp = async (name: string, classId: string, practises?: Parameters<typeof realPlayer>[2]["practises"]) => {
    const player: RealPlayer = await realPlayer(t, clock, {
      name,
      classId,
      inviteCode: CODE,
      practises,
      sees: async (answer) => {
        await openPictures(answer);
        const met = answer as { status?: string; wild?: { parts: { rare: boolean }[] }[] } | null;
        if (met?.status === "notStarted" && met.wild?.some(({ parts }) => parts.some(({ rare }) => rare))) {
          rareTooEarly ||= (await player.me()).totalLevel < UNLOCKS["rare-creatures"].level;
        }
      },
    });
    return player;
  };

  // ---- 1. Joining ----
  const players: RealPlayer[] = [];
  const allOnline = () => Promise.all(players.map(({ person }) => person.mutation(api.presence.signal, {})));
  await quietly("1. four players join with the invite code, each with a first creature of another class", async () => {
    const choices = await t.query(api.players.starterChoices, {});
    must(choices.length === 6, "Not six classes.");
    const stranger = t.withIdentity(sessionIdentity((await t.mutation(api.auth.signUpWithUsernamePassword, { username: "stranger", password: PASSWORD }) as { tokens: Parameters<typeof sessionIdentity>[0] }).tokens));
    must((await stranger.query(api.players.joining, {})) === "code", "It does not ask for a code.");
    must((await refusal(stranger.mutation(api.players.create, { displayName: "stranger", resetTime: "03:00", timeZone: "Asia/Manila", classId: choices[0].id, inviteCode: "a wrong code" }))) !== null, "A wrong code works.");
    players.push(await signedUp("tala", choices[0].id));
    players.push(await signedUp("luis", choices[1].id, ["running", "survival", "strength", "tennis"]));
    players.push(await signedUp("mira", choices[2].id, ["survival", "cooking", "strength", "golf"]));
    players.push(await signedUp("noel", choices[3].id, ["survival", "running", "cooking"]));
    for (const { starter, creatures } of players) {
      await openPictures(starter);
      const owned = await creatures();
      must(owned.length === 1 && owned[0].origin === "starter" && owned[0].teamPosition === 1, "No first creature in the team.");
    }
    must(new Set((await Promise.all(players.map(async ({ creatures }) => (await creatures())[0].classId)))).size === 4, "Not four classes.");
  });
  const [tala, luis, mira, noel] = players;

  // ---- 2. Real life ----
  await quietly("2a. water is counted glass by glass, and only the last one pays", async () => {
    const water = (await tala.person.query(api.tasks.list, {}))!.tasks.find(({ throughTheDay }) => throughTheDay)!;
    const { times } = water.throughTheDay!;
    must((await refusal(tala.person.mutation(api.tasks.tick, { taskId: water.id }))) !== null, "It can be ticked in one go.");
    await tala.fill(water.id, times - 1);
    must((await tala.me()).energy === 0, "It paid too early.");
    await tala.person.mutation(api.tasks.fill, { taskId: water.id, place: times - 1, full: false });
    must((await tala.fill(water.id, 1)) === null && (await tala.fill(water.id, 1)) !== null, "The last glass does not log it.");
    must((await tala.me()).energy === water.energy, "It did not pay what it says.");
  });
  await quietly("2b. somebody objects, gets an answer and takes it back, and a log that was wrong is removed", async () => {
    const [log] = (await luis.person.query(api.feed.latest, {}))!;
    must(log.who === "tala" && log.canObject, "The log is not in the feed.");
    await luis.person.mutation(api.objections.object, { entryId: log.id, reason: "In one day?" });
    const [asked] = (await tala.person.query(api.objections.forMe, {}))!;
    must(asked.kind === "objection" && asked.who === "luis", "Nobody tells them.");
    await tala.person.mutation(api.objections.reply, { objectionId: asked.id, text: "It was hot." });
    const [answered] = (await luis.person.query(api.objections.forMe, {}))!;
    must(answered.kind === "reply" && answered.text === "It was hot.", "The answer does not arrive.");
    await luis.person.mutation(api.objections.withdraw, { objectionId: answered.id });
    must((await tala.person.query(api.disputed.mine, {})) !== undefined && (await tala.person.query(api.objections.forMe, {}))!.length === 0, "It is still there.");

    await luis.tickToday();
    const before = (await luis.me()).energy;
    const wrong = (await luis.person.query(api.feed.latest, {}))!.find(({ mine, energy }) => mine && energy > 0)!;
    must((await luis.person.query(api.tasks.removalEffects, { entryId: wrong.id })) !== null, "It cannot be removed.");
    await luis.person.mutation(api.tasks.remove, { entryId: wrong.id });
    must((await luis.me()).energy === before - wrong.energy, "The energy was not taken back.");
  });
  await quietly("2c. energy lasts until the end of the next day, and the old energy is spent first", async () => {
    await mira.tickToday();
    const first = (await mira.me()).energy;
    await clock.sleep();
    const next = await mira.me();
    must(first > 0 && next.energy === first && next.energyEndsToday === first, "It did not last.");
    await mira.tickToday();
    const both = (await mira.me()).energy;
    await mira.person.mutation(api.walk.move, { direction: (["up", "down", "left", "right"] as const)[0] }).catch(() => null);
    const spent = both - (await mira.me()).energy;
    must((await mira.me()).energyEndsToday === first - spent, "The new energy was spent first.");
    const waiting = (await mira.here()).fight;
    if (waiting) await mira.playFight((await mira.person.mutation(api.battles.start, {})).encounterId);
    await mira.capture();
    const beforeSleep = await mira.me();
    await clock.sleep();
    must((await mira.me()).energy === beforeSleep.energy - beforeSleep.energyEndsToday, "The wrong part ended.");
    await clock.sleep();
    must((await mira.me()).energy === 0, "It lasted longer than a day.");
  });
  await quietly("2d. nothing opens before its level", async () => {
    const { unlocks } = (await noel.person.query(api.unlocks.list, {}))!;
    must(unlocks.every(({ reached }) => !reached), "Something is open.");
    must((await noel.person.query(api.breeding.nests, {}))!.locked !== null, "Breeding is open.");
  });

  // ---- 3. The first creatures ----
  for (const player of players) {
    await quietly(`3. ${player.name} walks, meets wild creatures, wins and catches a team of three`, async () => {
      must(await player.hunt(2, MOST_DAYS_TO_A_TEAM), "They caught nothing for days.");
      await player.chooseTeam();
      must((await player.creatures()).filter(({ teamPosition }) => teamPosition !== null).length === 3, "No team of three.");
      must((await player.creatures()).some(({ parts }) => parts.some(({ exPoints }) => exPoints > 0)), "Their wins gave no EX points.");
    });
  }
  const daysToTeams = days();

  // ---- 4. Breeding ----
  const purityOf = ({ matchingParts }: { matchingParts: number }) => matchingParts;
  const parentOf = async (player: RealPlayer, id: Id<"creatures">): Promise<Parent> => {
    const one = (await player.creatures()).find((creature) => creature.id === id)!;
    const { breedsPerCreature, creatures } = (await player.person.query(api.breeding.nests, {}))!;
    return { genes: Object.fromEntries(one.parts.map(({ part, skillId }) => [part, skillId])) as Genes, purity: purityOf(one), breedCount: breedsPerCreature - creatures.find((own) => own.id === id)!.breedsLeft };
  };
  type Asked = Parameters<typeof startEgg>[1];
  const startEgg = async (player: RealPlayer, asked: { firstId: Id<"creatures">; secondId?: Id<"creatures">; echo?: { id: Id<"echoes">; part: BodyPart }; fed?: { id: Id<"creatures">; part: BodyPart }[]; rarePart?: BodyPart; gold?: BodyPart[] }) => {
    const { firstId, secondId, echo } = asked;
    const check = (await player.person.query(api.breeding.pair, { firstId, secondId, echo }))!;
    await player.earn(check.energyCost);
    const preview = (await player.person.query(api.breeding.preview, asked))!;
    // The screen asks for the gold parts when there are too many that want to be.
    const { choices, most, ultras, parts } = preview.gold;
    const gold = [...parts];
    for (const part of choices) if (gold.length < most && !gold.includes(part) && !(ultras.includes(part) && gold.some((one) => ultras.includes(one)))) gold.push(part);
    return player.person.mutation(api.breeding.start, { ...asked, ...(choices.length > 0 ? { gold } : {}) });
  };
  const hatch = async (player: RealPlayer, { eggId, hatchesAt }: Awaited<ReturnType<typeof startEgg>>) => {
    must((await refusal(player.person.mutation(api.breeding.collect, { eggId }))) !== null, "An egg can be collected early.");
    if (hatchesAt > Date.now()) await wait(hatchesAt - Date.now());
    const { creatureId } = await player.person.mutation(api.breeding.collect, { eggId });
    const born = (await player.creatures()).find(({ id }) => id === creatureId)!;
    must(born.origin === "bred" && born.parts.every(({ ex, exPoints }) => !ex && exPoints === 0), "What hatched is not a new creature.");
    return born;
  };
  const spare = async (player: RealPlayer, not: Id<"creatures">[]) =>
    (await player.creatures()).filter(({ id, teamPosition, origin }) => teamPosition === null && origin === "captured" && !not.includes(id)).map(({ id }) => id);

  await quietly("4. a player breeds two creatures with a third one fed, waits for the egg and collects it", async () => {
    await tala.reachLevel(UNLOCKS.breeding.level);
    while ((await spare(tala, [])).length < 3) must(await tala.hunt(1, MOST_DAYS_TO_A_TEAM), "They caught nothing for days.");
    const [firstId, secondId, food] = await spare(tala, []);
    const egg = await startEgg(tala, { firstId, secondId, fed: [{ id: food, part: "crown" }] });
    must(!(await tala.creatures()).some(({ id }) => id === food), "What was fed is still there.");
    const born = await hatch(tala, egg);
    must((await tala.person.query(api.breeding.nests, {}))!.nests.every(({ egg: left }) => left === null), "The nest is not free.");
    must((await tala.person.query(api.family.tree, { creatureId: born.id })) !== null, "It has no family.");
  });
  const levelForBreeding = days();

  if (sealed) {
    await quietly("4b. until now the screens had stand-ins, and from here on the secret pictures are in the server", async () => {
      await storePictures(t);
      const { wanted, missing } = await t.query(internal.pictures.check, {});
      must(wanted > 0 && missing === 0, "Some are still missing.");
      opened.clear();
      picturesAreStored = true;
    });
  }

  // ---- 5. The boss ----
  const lockedRegion = (await tala.world()).regions.find(({ open }) => !open)!;
  const isLockedOne = (cell: { x: number; y: number }) => sameCell(cell, lockedRegion.cell);
  const toTheLockedRegion = () => tala.goTo(({ region }) => isLockedOne(region));
  let tries = 0;
  let dayBefore = days();
  await quietly("5a. the player finds the boss, and loses badly", async () => {
    must(await tala.findBoss(), "There is no boss to find.");
    must((await tala.fightBoss(undefined, true)) === "loss", "It cannot be lost.");
    must((await tala.here()).fight === null, "They are stuck.");
  });
  await quietly("5b. the player comes back another day, as often as it takes, and wins", async () => {
    await clock.sleep();
    for (;;) {
      must(tries < MOST_BOSS_TRIES, "The boss cannot be beaten.");
      // After every few losses they look for better creatures close by.
      if (tries > 0 && tries % 3 === 0) must(await tala.hunt(3, MOST_DAYS_TO_A_TEAM), "They caught nothing for days.");
      await tala.chooseTeam(tries % 3);
      tries += 1;
      if ((await tala.fightBoss()) === "win") break;
    }
    const { bossOffer } = await tala.here();
    await tala.capture();
    must((bossOffer ?? (await tala.here()).bossOffer)?.opensAgainAt !== undefined, "A beaten boss can be fought twice a day.");
  });
  const daysForBoss = days() - dayBefore + 1;

  // ---- 6. The locked region and the awakened boss ----
  await quietly("6a. the last region opens with the boss beaten and the level reached", async () => {
    const level = UNLOCKS["locked-region"].level;
    if ((await tala.me()).totalLevel < level) {
      must(!(await tala.world()).regions.find(({ cell }) => isLockedOne(cell))!.open, "It is open too early.");
      // A day before they get there they stop spending, to have enough for a look at the awakened boss below its level.
      await tala.reachLevel(level - 4);
      await tala.goTo(({ region }, visited) => visited && !isLockedOne(region) && region.y === lockedRegion.cell.y + 1);
      await clock.sleep();
      tala.saving.on = true;
    }
    await tala.reachLevel(level);
    must((await tala.world()).regions.find(({ cell }) => isLockedOne(cell))!.open, "It does not open.");
    must(await toTheLockedRegion(), "There is no way in.");
    must(isLockedOne((await tala.here()).position.region), "They are somewhere else.");
  });
  let sawItTooEarly = false;
  await quietly("6b. the player finds the awakened boss, which waits for its level", async () => {
    while (!(await tala.world()).regions.some(({ cell, maps }) => isLockedOne(cell) && maps.some(({ boss }) => boss))) {
      must(await tala.goTo(({ region }, visited) => isLockedOne(region) && !visited), "There is no boss to find.");
    }
    must(await tala.goTo(({ region }, _, boss) => boss && isLockedOne(region)), "There is no way to it.");
    const there = await tala.walkTo((await tala.here()).boss!, await tala.here());
    must(there?.bossOffer?.awakened === true, "It is not awakened.");
    if ((await tala.me()).totalLevel < UNLOCKS["awakened-boss"].level) {
      sawItTooEarly = true;
      const before = (await tala.me()).energy;
      must(there.bossOffer.lockedReason !== undefined && (await refusal(tala.person.mutation(api.bossTile.fight, {}))) === there.bossOffer.lockedReason, "It can be fought too early.");
      must((await tala.me()).energy === before, "A refused fight costs energy.");
    }
    tala.saving.on = false;
    await tala.reachLevel(UNLOCKS["awakened-boss"].level);
  });

  const isRare = ({ skill }: { skill: { rare?: boolean } | null }) => skill?.rare === true;
  const isUltra = ({ skill }: { skill: { classId?: string } | null }) => skill?.classId === ULTRA_CLASS_ID;
  let awakenedTries = 0;
  let trainedOn: number | null = null;
  let winners = "";
  let echoesUsed = 0;
  const ultrasBred: { id: Id<"creatures">; part: BodyPart }[] = [];
  /** What somebody does between two tries: they collect what has hatched, and breed the two best they may still breed. */
  const breedTheBest = async () => {
    const { nests, creatures } = (await tala.person.query(api.breeding.nests, {}))!;
    for (const { egg } of nests) if (egg && egg.hatchesAt <= Date.now()) await tala.person.mutation(api.breeding.collect, { eggId: egg.id });
    const best = (await tala.creatures())
      .filter(({ id, parts }) => !parts.some(isUltra) && creatures.some((one) => one.id === id && one.breedsLeft > 0))
      .sort((a, b) => strengthOf(b) - strengthOf(a));
    const [first, second] = best;
    const pair = second && (await tala.person.query(api.breeding.pair, { firstId: first.id, secondId: second.id }));
    if (pair?.mayBreed) await startEgg(tala, { firstId: first.id, secondId: second.id });
  };
  const beatTheAwakenedOne = async () => {
    for (let losses = 0; ; losses += 1) {
      must(losses < MOST_BOSS_TRIES, "The awakened boss cannot be beaten.");
      if (losses > 0 && losses < TRIES_BEFORE_TRAINING && losses % 3 === 0) must(await tala.hunt(3, MOST_DAYS_TO_A_TEAM), "They caught nothing for days.");
      if (losses > 0 && losses < TRIES_BEFORE_TRAINING) await breedTheBest();
      // New creatures do not do it. So they stay with their best three, and fight until the skills of those are EX.
      if (losses === TRIES_BEFORE_TRAINING) {
        await tala.chooseTeam();
        must(await tala.train(WINS_FOR_A_TRAINED_TEAM, 30), "The team cannot be trained.");
        trainedOn = days();
      }
      await clock.sleep();
      if (losses < TRIES_BEFORE_TRAINING) await tala.chooseTeam(losses % 3);
      awakenedTries += 1;
      const ended = await tala.fightBoss(isLockedOne);
      // One try a day, won or lost.
      if (ended === "win") {
        const team = (await tala.creatures()).filter(({ teamPosition }) => teamPosition !== null).flatMap(({ parts }) => parts);
        winners = `${team.filter(isRare).length} rare parts and ${team.filter(({ ex }) => ex).length} EX skills`;
        await tala.capture();
      }
      if (ended !== "win" && losses > 0) continue;
      const back = await tala.goTo(({ region }, _, boss) => boss && isLockedOne(region));
      const offer = back && (await tala.walkTo((await tala.here()).boss!, await tala.here()))?.bossOffer;
      if (offer) must(offer.opensAgainAt !== undefined && (await refusal(tala.person.mutation(api.bossTile.fight, {}))) !== null, "There is a second try on one day.");
      if (ended === "win") return;
    }
  };
  await quietly("6c. the player beats it, and every win leaves an echo", async () => {
    await beatTheAwakenedOne();
    const { echoes } = (await tala.person.query(api.breeding.nests, {}))!;
    must(echoes.length === 1 && echoes[0].eggsLeft === 3 && echoes[0].ultras.length === BODY_PARTS.length, "There is no echo of three eggs.");
    must(echoes[0].picture !== undefined, "The echo has no picture.");
  });
  await quietly("6d. the echo gives three eggs, and an ultra skill hatches", async () => {
    while (ultrasBred.length === 0 || echoesUsed === 0) {
      must(echoesUsed < 6, "No ultra skill ever hatches.");
      const [echo] = (await tala.person.query(api.breeding.nests, {}))!.echoes;
      if (!echo) {
        await beatTheAwakenedOne();
        continue;
      }
      const ready = async () => {
        const { creatures } = (await tala.person.query(api.breeding.nests, {}))!;
        return (await tala.creatures()).find(({ id, parts }) => !parts.some(isUltra) && creatures.find((one) => one.id === id)!.breedsLeft >= 3)!;
      };
      const parent = await ready();
      const before = Object.fromEntries(parent.parts.map(({ part, skillId }) => [part, skillId]));
      for (const part of ["arms", "crown", "tail"] as const) {
        must((await refusal(tala.person.mutation(api.breeding.start, { firstId: parent.id, echo: { id: echo.id, part }, fed: [{ id: (await spare(tala, [parent.id]))[0] ?? parent.id, part }] }))) !== null, "An ultra part can be fed.");
        const born = await hatch(tala, await startEgg(tala, { firstId: parent.id, echo: { id: echo.id, part } }));
        const got = born.parts.find((one) => one.part === part)!;
        if (isUltra(got)) ultrasBred.push({ id: born.id, part });
        must(born.parts.every((one) => one.part === part || !isUltra(one)) && Object.keys(before).length === BODY_PARTS.length, "An ultra is on the wrong part.");
      }
      echoesUsed += 1;
      must(!(await tala.person.query(api.breeding.nests, {}))!.echoes.some(({ id }) => id === echo.id), "The echo is not used up.");
      must((await refusal(tala.person.mutation(api.breeding.start, { firstId: parent.id, echo: { id: echo.id, part: "mantle" } }))) !== null, "There is a fourth egg.");
    }
  });
  const openRaresSeen = async (player: RealPlayer) => {
    const [firstId, secondId] = (await player.creatures()).map(({ id }) => id);
    return (await player.person.query(api.breeding.preview, { firstId, secondId }))!.rare.parts;
  };
  let rareOffered = false;
  await quietly("6e. a fed egg brings a rare skill, and the player takes it", async () => {
    while ((await spare(tala, ultrasBred.map(({ id }) => id))).length < 5) must(await tala.hunt(1, MOST_DAYS_TO_A_TEAM), "They caught nothing for days.");
    const [firstId, secondId, ...food] = await spare(tala, ultrasBred.map(({ id }) => id));
    const open = await openRaresSeen(tala);
    must(open.length > 0, "No rare skill is open.");
    const rarePart = open[0];
    const fed = food.slice(0, 3).map((id) => ({ id, part: "tail" as BodyPart }));
    const asked: Asked = { firstId, secondId, fed, rarePart };
    await tala.earn(50);
    const dice = luckyDice(await parentOf(tala, firstId), await parentOf(tala, secondId), (await Promise.all(fed.map(({ id }) => parentOf(tala, id)))).map(({ genes }) => ({ part: "tail" as const, skillId: genes.tail })), rarePart);
    vi.mocked(Math.random).mockReturnValue(dice);
    const egg = await startEgg(tala, asked).finally(() => vi.mocked(Math.random).mockImplementation(seededRandom(DICE + days())));
    const born = await hatch(tala, egg);
    must(born.rareOffer?.part === rarePart, "No rare skill came.");
    rareOffered = true;
    await tala.person.mutation(api.breeding.answerRare, { creatureId: born.id, take: true });
    must((await tala.creatures()).find(({ id }) => id === born.id)!.parts.find(({ part }) => part === rarePart)!.skillId === born.rareOffer.skillId, "It was not put on.");
    must((await refusal(tala.person.mutation(api.breeding.answerRare, { creatureId: born.id, take: true }))) !== null, "It can be answered twice.");
  });
  /** Dice with which this egg gets its rare skill. It asks the rules themselves, so nothing about the egg is changed. */
  function luckyDice(first: Parent, second: Parent, fed: { part: BodyPart; skillId: string }[], rarePart: BodyPart): number {
    const openRares = skillList().filter(({ rare, classId }) => rare && classId !== ULTRA_CLASS_ID);
    const feeding = { fed, rarePart, openRares };
    must(rareOfferChance(feeding, STARTING_INHERITANCE_SETTINGS) > 0, "It has no chance.");
    for (let seed = 1; seed < 5000; seed += 1) {
      const parts = [first.genes, second.genes].flatMap((genes: Genes) => BODY_PARTS.filter((part) => skillById().get(genes[part])!.rare));
      const gold = [rarePart, ...parts].filter((part, at, all) => all.indexOf(part) === at).slice(0, MOST_RARE_PARTS);
      const { offer } = breedOffspring(first, second, skillList(), STARTING_INHERITANCE_SETTINGS, seededRandom(seed), { ...feeding, gold });
      if (offer) return (seed + 0.5) / 2 ** 32;
    }
    throw new Error("No dice are lucky.");
  }
  await quietly("6f. no creature has two ultra skills or more than two rare ones, and every picture is there", async () => {
    await tala.reachLevel(UNLOCKS["rare-creatures-3"].level);
    must((await tala.person.query(api.unlocks.list, {}))!.unlocks.every(({ reached }) => reached), "Not everything is open.");
    must(!rareTooEarly, "A rare creature came too early.");
    for (const player of players) {
      for (const { parts } of await player.creatures()) must(parts.filter(isUltra).length <= MOST_ULTRA_PARTS && parts.filter(isRare).length <= MOST_RARE_PARTS, "A creature has too much.");
      await player.person.query(api.creatures.skillBook, {});
      await player.person.query(api.breeding.nests, {});
    }
  });

  // ---- 7. Player against player ----
  const energies = (two: RealPlayer[]) => Promise.all(two.map(async ({ me }) => me()));
  /** Both players pick their teams and play their match to the end, each from their own screen. Gives the winner's id. */
  async function playMatch(two: RealPlayer[], pickAfter = 4): Promise<{ winnerId: string; draftedOn: number }> {
    // Each round one player at least opens the draft or picks, and there are six picks at most.
    for (let round = 0; ; round += 1) {
      must(round <= 10, "The draft does not end.");
      const states = [];
      for (const player of two) {
        const draft = await player.person.query(api.draft.mine, {});
        if (draft?.state === "notBegun") await player.person.mutation(api.draft.check, {});
        else if (draft?.state === "going" && draft.yourPick) {
          await clock.wait(pickAfter);
          await player.person.mutation(api.draft.pick, { creatureId: draft.canPick[0].id });
        } else states.push(draft?.state);
      }
      must(!states.includes("forfeited"), "Somebody forfeited.");
      if (states.length === 2 && states.every((state) => state === "complete")) break;
    }
    const draftedOn = days();
    const first = await two[0].person.query(api.matches.view, {});
    must(first !== null && first.status !== "notStarted", "The match does not begin by itself.");
    for (let turn = 0; turn < MOST_TURNS; turn += 1) {
      for (const player of two) {
        const now = await player.person.query(api.matches.view, { matchId: first.matchId });
        must(now !== null && now.status !== "notStarted", "The match is gone.");
        if (now.status === "over") {
          must(now.result!.how === "played", "The match was not played to its end.");
          return { winnerId: now.result!.winnerId!, draftedOn };
        }
        if (!now.turn?.yours) continue;
        await clock.wait(3);
        const move = await t.run(async (ctx) => chosenMove(battleInMatch((await ctx.db.get(first.matchId))!)!, MATCH_RULES));
        await player.person.mutation(api.matches.move, { ...move, seen: now.eventCount });
      }
      if (turn % 5 === 0) await allOnline();
    }
    throw new Error("The match does not end.");
  }
  const challenge = async (from: RealPlayer, to: RealPlayer, size: number, wager: number) => {
    await allOnline();
    const other = (await from.person.query(api.challenges.challengeable, {}))!.players.find(({ displayName }) => displayName === to.name)!;
    must(other.canChallenge && other.sizes.includes(size) && other.highestWager >= wager, "They cannot be challenged.");
    return from.person.mutation(api.challenges.send, { playerId: other.playerId, size, wager });
  };
  await quietly("7a. a challenge gets a counter-offer, the wagers are held, and the winner of the match takes both", async () => {
    await clock.sleep();
    for (const player of [tala, luis]) await player.earn(40);
    const before = await energies([tala, luis]);
    const { challengeId } = await challenge(tala, luis, 3, 40);
    await clock.wait(10);
    await luis.person.mutation(api.challenges.counter, { challengeId, wager: 20 });
    await tala.person.mutation(api.challenges.accept, { challengeId, wager: 20 });
    must((await energies([tala, luis])).every(({ energy }, at) => energy === before[at].energy - 20), "The wagers are not held.");
    // Walking stops when the draft begins, which is the first time one of them opens it. The reason is checked, because a
    // step can be refused for a wall too, and that would say nothing about the match.
    await tala.person.mutation(api.draft.check, {});
    for (const { person } of [tala, luis]) must(/^You are in a draft/.test((await refusal(person.mutation(api.walk.move, { direction: "up" }))) ?? ""), "They can walk away from a match.");
    await playMatch([tala, luis]);
    const after = (await energies([tala, luis])).map(({ energy }, at) => energy - before[at].energy);
    must(after.sort((a, b) => a - b).join() === "-20,20", "The winner did not take both wagers.");
  });

  /** A second sign-in of the same person: another phone, or a browser that was cleared. */
  const secondDevice = async ({ name }: RealPlayer) => {
    const signedIn = await t.mutation(api.auth.signInWithUsernamePassword, { username: name, password: PASSWORD });
    must(signedIn.status === "complete", "They cannot sign in.");
    return t.withIdentity(sessionIdentity(signedIn.tokens));
  };
  await quietly("7b. the day ends in the middle of a fight, and it is told once, on whichever device comes first", async () => {
    await noel.earn(60);
    await waitForReset(-MINUTE);
    const phone = await secondDevice(noel);
    must((await phone.query(api.players.me, {}))!.displayName === "noel", "The second device shows somebody else.");
    let encounterId = await noel.meetSomebody();
    while ((await noel.person.query(api.battles.view, { encounterId }))!.status === "over") encounterId = await noel.meetSomebody();
    must((await phone.query(api.battles.view, {}))!.encounterId === encounterId, "The second device does not show the fight.");
    await waitForReset(5 * SECOND);
    const over = await noel.person.query(api.battles.view, { encounterId });
    must(over?.status === "over" && over.result === "loss" && over.endedBy === "reset", "The day did not end the fight.");
    must((await refusal(noel.person.mutation(api.battles.move, { skillId: "rest" }))) !== null, "The fight goes on.");
    const told = (await phone.query(api.fights.endedWithoutYou, {}))!;
    must(told.some(({ about, id }) => about === "fight" && id === encounterId), "Nobody tells them.");
    await phone.mutation(api.toldEndings.add, { ids: told.map(({ id }) => id) });
    for (const device of [phone, noel.person]) must((await device.query(api.fights.endedWithoutYou, {}))!.length === 0, "It is told twice.");
    must((await noel.here()).fight === null, "They are stuck.");
  });
  const matchOverTheReset = async (secondsBefore: number, crossed: (draftedOn: number, began: number) => boolean) => {
    const two = [tala, luis];
    await clock.sleep();
    for (const player of two) await player.earn(60);
    await waitForReset(-secondsBefore * SECOND);
    const began = days();
    const { challengeId } = await challenge(tala, luis, 3, 30);
    await luis.person.mutation(api.challenges.accept, { challengeId, wager: 30 });
    const held = await energies(two);
    const { winnerId, draftedOn } = await playMatch(two, 5);
    must(crossed(draftedOn, began) && days() === began + 1, "The day did not end when it should.");
    // What was left of the older energy ended with the day, and the pot is paid in full.
    const now = await energies(two);
    const gained = now.map(({ energy }, at) => energy - (held[at].energy - held[at].energyEndsToday));
    must([...gained].sort((a, b) => a - b).join() === "0,60", `The pot went wrong: ${gained.join()}.`);
    must(winnerId !== null && (await tala.here()).contest === null && (await luis.here()).contest === null, "They are stuck.");
  };
  await quietly("7c. the day ends in the middle of a draft, and nothing is lost", () => matchOverTheReset(12, (draftedOn, began) => draftedOn === began + 1));
  await quietly("7d. the day ends in the middle of a match, and nothing is lost", () => matchOverTheReset(40, (draftedOn, began) => draftedOn === began));

  // ---- 8. The tournament ----
  let matches = 0;
  await quietly("8a. the four players play a tournament until there is a champion", async () => {
    await clock.sleep();
    await allOnline();
    const { tournamentId } = await tala.person.mutation(api.tournaments.open, { size: 2 });
    for (const player of players.slice(1)) await player.person.mutation(api.tournaments.join, { tournamentId });
    await tala.person.mutation(api.tournaments.start, { tournamentId });
    for (;;) {
      const now = (await tala.person.query(api.tournaments.current, {}))!;
      if (now.state === "finished") {
        must(now.champion !== null && now.standings.length === 4, "There is no champion.");
        // Nobody is left stuck in anything: all four can walk on.
        for (const { here } of players) must((await here()).contest === null && (await here()).needsTeam === null, "Somebody is stuck.");
        return;
      }
      const next = now.fixtures.find(({ result }) => result === null);
      if (!next) {
        must(now.needsCheck, "The tournament does not go on.");
        await tala.person.mutation(api.tournaments.check, {});
        continue;
      }
      must(matches < 7, "There are too many matches.");
      await allOnline();
      const two = players.filter(({ name }) => next.players.some(({ displayName }) => displayName === name));
      for (const { person } of two) await person.mutation(api.tournaments.startMatch, { tournamentId, fixture: next.fixture });
      matches += 1;
      await playMatch(two);
    }
  });
  await quietly("8b. the progress, the records and the feed have all of it", async () => {
    must((await tala.person.query(api.tournaments.past, {}))!.length === 1, "The tournament is not kept.");
    const record = (await tala.person.query(api.record.mine, {}))!;
    must(record !== null, "There is no record.");
    for (const player of players) {
      const progress = (await player.person.action(api.progress.all, {}))!;
      const own = progress.players[0];
      must(progress.players.length === 4 && own.you && own.name === player.name && own.total === (await player.me()).totalLevel, "The progress is not theirs.");
      must(own.caught === player.count.caught, "The progress counts other creatures.");
      must((await player.person.action(api.familyRecords.all, {})) !== null, "There are no records.");
      must((await player.person.query(api.feed.page, { paginationOpts: { numItems: 50, cursor: null } })).page.length > 0, "The feed is empty.");
      must((await player.person.query(api.skillMaps.everyone, {})) !== null, "There are no skill maps.");
    }
    must((await tala.person.action(api.progress.all, {}))!.players[0].bred === (await tala.creatures()).filter(({ origin }) => origin === "bred").length, "The progress counts other eggs.");
  });

  console.info(
    [
      `The season was played in ${world}.`,
      `Days until all four had a team: ${daysToTeams}; level for breeding: day ${levelForBreeding}. The boss: ${tries} tries over ${daysForBoss} days. The awakened boss: ${awakenedTries} tries${trainedOn === null ? "" : ` (the team was trained by day ${trainedOn})`}, won with ${winners}, ${echoesUsed} echoes used, ${ultrasBred.length} ultras. Seen too early: ${sawItTooEarly}. Rare offered: ${rareOffered}. Today is day ${days()}, at level ${(await tala.me()).totalLevel}.`,
      ...players.map(({ name, count }) => `${name}: ${JSON.stringify(count)}`),
      `Pictures opened: ${opened.size}, ${[...opened.values()].filter((how) => how === "stand-in").length} of them stand-ins.`,
    ].join("\n"),
  );
});

// The playthrough opens what comes its way. This opens all there is: every card, every body part and every boss. It puts
// creatures with every skill into the database by hand, because nobody ever meets them all.
test.each(WORLDS)("every card, body part and boss of %s has a picture", async (_, file) => {
  slot.file = await file();
  const sealed = slot.file !== null;
  vi.stubEnv("SEALED_WORLD", sealed ? "on" : "off");
  const t = emptyGame();
  await openWorld();
  const [owner, stranger] = await Promise.all(
    ["tala", "luis"].map(async (displayName) => {
      const person = await signUp(t, displayName);
      await person.mutation(api.players.create, { displayName, resetTime: "03:00", timeZone: "Asia/Manila", classId: gameClasses()[0].id, inviteCode: CODE });
      return { person, row: await t.run(async (ctx) => (await ctx.db.query("players").collect()).find((one) => one.displayName === displayName)!) };
    }),
  );
  const genesOf = (skills: CreatureSkill[]) => Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: skills.find((one) => one.part === part)!.id, ex: false, exPoints: 0 }])) as Creature["genes"];
  // One creature for each place a skill has among those of its class and part.
  const all = [...gameClasses(), ultraClass()].flatMap(({ skills }) => {
    const places = Math.max(...BODY_PARTS.map((part) => skills.filter((one) => one.part === part).length));
    return Array.from({ length: places }, (_none, place) => genesOf(BODY_PARTS.map((part) => skills.filter((one) => one.part === part).at(place) ?? skills.find((one) => one.part === part)!)));
  });
  const bosses = (sealedBosses() ?? BOSS_ENCOUNTERS) as BossEncounter[];
  const wild = all.map((genes, place) => ({ id: `wild-${place + 1}`, genes, style: "hunter" as const }));
  const position = startPosition();
  const fights = await t.run(async (ctx) => {
    for (const genes of all) await ctx.db.insert("creatures", { ownerId: owner.row._id, genes, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 });
    const fight = async (kind: "wild" | "boss", encounterRef: string, group: typeof wild) => {
      const encounterId = await ctx.db.insert("encounters", { playerId: stranger.row._id, kind, encounterRef, position, teamIds: [], seed: 1, startedAt: 1 });
      await ctx.db.insert("battles", { encounterId, playerId: stranger.row._id, wild: group, sharpness: 0, battle: { fighters: [] }, events: [], randomDraws: 0 });
      return encounterId;
    };
    return { everybody: await fight("wild", "any", wild), bosses: await Promise.all(bosses.map(async (boss) => ({ boss, id: await fight("boss", boss.id, []) }))) };
  });

  const nobodyKnows = whatIsKnown([], [], STARTING_DISCOVERY_SETTINGS);
  const wanted = async (): Promise<[string, unknown][]> => {
    const links = await pictureLinks(stranger.row, skillList(), nobodyKnows, { kind: "fight", id: fights.everybody });
    const ownSkills = bosses.flatMap((boss) => boss.ownSkills as CreatureSkill[]);
    // Somebody who has seen a boss use its own skills can read them from then on.
    const seen = ownSkills.map(({ id }) => ({ skillId: id, ex: false }));
    await t.run((ctx) => ctx.db.patch(stranger.row._id, { discovered: seen }));
    const cards = await pictureLinks(stranger.row, ownSkills, whatIsKnown(seen, [], STARTING_DISCOVERY_SETTINGS));
    return [
      ["a player's own creatures", await owner.person.query(api.creatures.list, {})],
      ["the skill book", await owner.person.query(api.creatures.skillBook, {})],
      ["wild creatures with undiscovered skills", all.map((genes) => ({ classId: gameClasses()[0].id, parts: Object.values(genes).map(({ skillId }) => partLook(skillById().get(skillId)!, links)) }))],
      ["the cards of a boss", ownSkills.map((skill) => ({ skillId: skill.id, part: skill.part, skill: skillLook(skill, cards) }))],
      ["a boss", await Promise.all(fights.bosses.map(async ({ boss, id }) => ({ picture: (await bossPictureFor(stranger.row, boss, id)) ?? "" })))],
    ];
  };
  const look = async (expected: "picture" | "stand-in") => {
    for (const [what, answer] of await wanted()) {
      await quietly(`${what}: ${expected}`, async () => {
        const addresses = picturesFor(answer);
        must(addresses.length > 0, "Nothing is asked for.");
        for (const address of addresses) {
          const there = address === NO_PICTURE ? "nothing" : await pictureAt(t, address);
          must(there === expected || (there === "picture" && address.startsWith("/")), `There is ${there} at ${address}`);
        }
      });
    }
  };
  if (!sealed) return look("picture");
  await look("stand-in");
  await storePictures(t);
  await look("picture");
  // Each link gives the picture of its own skill, and not that of another one.
  await quietly("the right picture", async () => {
    const links = await pictureLinks(stranger.row, skillList(), nobodyKnows, { kind: "fight", id: fights.everybody });
    for (const skill of skillList()) {
      for (const kind of ["part", "left", "right"] as const) {
        const link = links(skill, kind);
        if (link) must((await (await t.fetch(link.slice(SERVER.length))).text()) === skill.rarePictures![kind], "It is another one.");
      }
    }
  });
});

/** On which weekdays somebody does something for a skill in an average week (docs/design/economy.md section 3). */
const AVERAGE_WEEK: Record<LifeSkillId, number[]> = { running: [1, 3, 6], tennis: [2, 4, 6], golf: [3, 6, 0], survival: [0, 1, 2, 3, 4, 5, 6], cooking: [0, 2, 4, 5], strength: [1, 3, 5] };

// A season of real life, ticked one by one through the real functions, without any walking or fighting. On its days a
// skill is ticked as far as it goes that day, so somebody who does less is slower than this.
test.runIf(process.env.WEEKS)("weeks of real life, and the day each level was reached", async () => {
  slot.file = null;
  vi.stubEnv("SEALED_WORLD", "off");
  const t = emptyGame();
  const wait = async (time: number) => void vi.advanceTimersByTime(time);
  const clock: Clock = { wait: (seconds) => wait(seconds * SECOND), sleep: () => wait(DAY) };
  const levels = [...new Set(Object.values(UNLOCKS).map(({ level }) => level))].sort((a, b) => a - b);
  const classId = (await t.query(api.players.starterChoices, {}))[0].id;
  const habits: [string, LifeSkillId[], number][] = [
    ["six skills, always", ["running", "tennis", "golf", "survival", "cooking", "strength"], 1],
    ["three skills, 4 days in 5", ["running", "survival", "strength"], 0.8],
    ["two skills, 4 days in 5", ["running", "survival"], 0.8],
    ["two skills, 3 days in 5", ["running", "survival"], 0.6],
    ["one skill, always", ["survival"], 1],
    ["one skill, 4 days in 5", ["strength"], 0.8],
  ];
  const dice = seededRandom(DICE);
  const people = [];
  for (const [habit, practises, often] of habits) people.push({ habit, often, practises, reached: new Map<number, number>(), earned: 0, player: await realPlayer(t, clock, { name: `p${people.length}`, classId, inviteCode: CODE, practises }) });
  for (let day = 1; day <= 7 * Number(process.env.WEEKS); day += 1) {
    const weekday = new Date(Date.now() + 5 * 60 * MINUTE).getUTCDay();
    for (const one of people) {
      if (dice() >= one.often) continue;
      const before = (await one.player.me()).energy;
      await one.player.tickToday(Infinity, one.practises.filter((skill) => AVERAGE_WEEK[skill].includes(weekday)));
      const now = await one.player.me();
      one.earned += now.energy - before;
      for (const level of levels) if (now.totalLevel >= level && !one.reached.has(level)) one.reached.set(level, day);
    }
    await clock.sleep();
  }
  for (const { habit, reached, earned, player } of people) {
    console.info(`${habit}: ${levels.map((level) => `level ${level} on day ${reached.get(level) ?? "-"}`).join(", ")}. In the end level ${(await player.me()).totalLevel}, and ${Math.round(earned / 7 / Number(process.env.WEEKS))} energy a day.`);
  }
  expect([...people[0].reached.keys()]).toEqual(levels);
});
