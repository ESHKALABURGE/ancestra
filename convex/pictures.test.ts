// @vitest-environment edge-runtime
import { existsSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Creature, CreatureSkill } from "../packages/contracts/src/index.ts";
import { STARTING_DISCOVERY_SETTINGS, whatIsKnown } from "../packages/game-rules/src/discovery/discovery.ts";
import { makeWildGroup, STARTING_WILD_GROUP_SETTINGS } from "../packages/game-rules/src/encounter/wild-group.ts";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { bossPictureFor, openTicket, partLook, PICTURE_PATH, pictureLinks, skillLook, type PictureKind, type SeenIn } from "./pictures";
import { newKey, seal } from "./sealedFile.ts";
import { readWorld } from "./sealedWorld";
import { MADE_UP_WORLD, SECRET, sealedGenes, sealedSkill } from "./test.sealedWorld";
import { emptyGame, signUp } from "./test.setup";
import { openWorld, sealedBosses, skillById, ultraClass } from "./theWorld";
import { fightRandom } from "./wildGroup";

// Who may open which picture (#520, docs/design/season-seed.md sections 2.3 and 4). The world and its pictures are made
// up, and the key is made here.

const slot = vi.hoisted(() => ({ file: null as unknown }));
vi.mock("./sealedWorldFile", () => ({
  get SEALED_WORLD() {
    return slot.file;
  },
}));

const key = newKey();
const SITE = "https://server.invalid";
beforeEach(async () => {
  slot.file ??= await seal(MADE_UP_WORLD, key);
  vi.stubEnv("BOSS_FILE_KEY", key);
  vi.stubEnv("SEALED_WORLD", "on");
  vi.stubEnv("CONVEX_SITE_URL", SITE);
  vi.stubEnv("SITE_ADDRESS", undefined);
  await openWorld();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

type Game = ReturnType<typeof emptyGame>;
const place = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 2, y: 2 } };

async function aPlayer(t: Game, name: string, classId = "season-red") {
  const person = await signUp(t, name);
  await person.mutation(api.players.create, { displayName: name, resetTime: "03:00", timeZone: "Asia/Manila", classId });
  const row = () => t.run(async (ctx) => (await ctx.db.query("players").collect()).find((one) => one.displayName === name)!);
  return { person, row, id: (await row())._id };
}
type Player = Awaited<ReturnType<typeof aPlayer>>;

const give = (t: Game, ownerId: Id<"players">, genes: Creature["genes"]) =>
  t.run((ctx) => ctx.db.insert("creatures", { ownerId, genes, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 }));

/** Puts a wild creature with these genes in front of a player. Only what the picture check reads is filled in. */
async function meet(t: Game, playerId: Id<"players">, genes: Creature["genes"]): Promise<SeenIn> {
  const id = await t.run(async (ctx) => {
    const encounterId = await ctx.db.insert("encounters", { playerId, kind: "wild", encounterRef: "any", position: place, teamIds: [], seed: 1, startedAt: 1 });
    const wild = [{ id: "wild-1", genes, style: "hunter" as const }];
    await ctx.db.insert("battles", { encounterId, playerId, wild, sharpness: 0, battle: { fighters: [] }, events: [], randomDraws: 0 });
    return encounterId;
  });
  return { kind: "fight", id };
}

/** The links this player is given for a skill, by the screen that asks for them. */
async function linkFor(player: Player, skill: CreatureSkill, picture: PictureKind, where?: SeenIn) {
  const row = await player.row();
  return (await pictureLinks(row, [skill], whatIsKnown(row.discovered, [], STARTING_DISCOVERY_SETTINGS), where))(skill, picture);
}
const open = (t: Game, link: string) => t.fetch(link.slice(SITE.length));

/** Stores a made-up picture for every name this skill's pictures have. The picture's own words say which it is. */
async function draw(t: Game, skill: CreatureSkill) {
  for (const [kind, name] of Object.entries(skill.rarePictures!)) {
    const storageId = await t.run((ctx) => (ctx as unknown as { storage: { store: (blob: Blob) => Promise<Id<"_storage">> } }).storage.store(new Blob([`drawing of the ${kind}`], { type: "image/png" })));
    await t.mutation(internal.pictures.keep, { name, storageId });
  }
}

const rareMantle = () => skillById().get(sealedSkill("blue-mantle-5").id)!;

test("a rare part can be opened by the player it stands in front of, and by nobody else", async () => {
  const t = emptyGame();
  const [tala, luis] = [await aPlayer(t, "tala"), await aPlayer(t, "luis")];
  const skill = rareMantle();
  await draw(t, skill);
  const where = await meet(t, tala.id, sealedGenes("blue", { mantle: "blue-mantle-5" }));
  const link = (await linkFor(tala, skill, "part", where))!;

  const answer = await open(t, link);
  expect(answer.status).toBe(200);
  expect(await answer.text()).toBe("drawing of the part");
  expect(Object.fromEntries(answer.headers)).toMatchObject({ "content-type": "image/png", "cache-control": "private, max-age=3600" });
  // Neither the link nor the answer says what it is.
  expect(link).toMatch(/^https:\/\/server\.invalid\/picture\/[\w-]+$/);
  expect(link + JSON.stringify([...answer.headers])).not.toMatch(SECRET);

  // Luis is not in that fight, so a link made for him opens nothing, although it is a real one.
  const his = (await linkFor(luis, skill, "part", where))!;
  expect((await open(t, his)).status).toBe(404);
});

test("a rare part can be opened as soon as the creature stands there, before the fight, and not after running away", async () => {
  const t = emptyGame();
  const [tala, luis] = [await aPlayer(t, "tala"), await aPlayer(t, "luis")];
  const skill = rareMantle();
  await draw(t, skill);
  const { classes, encounterTables } = readWorld(MADE_UP_WORLD);
  const has = (dice: number) =>
    makeWildGroup(encounterTables[0], classes, STARTING_WILD_GROUP_SETTINGS, fightRandom(dice).next).some(({ genes }) => genes.mantle.skillId === skill.id);
  const dice = Array.from({ length: 500 }, (_, one) => one).find(has)!;
  /** What the dice give when rare creatures are open to the player (2), and when they are not (1). */
  const met = (open: 1 | 2) =>
    t.run((ctx) =>
      ctx.db.insert("encounters", { playerId: tala.id, kind: "wild", encounterRef: encounterTables[0].id, position: place, teamIds: [], seed: dice + open * 2 ** 32, startedAt: 1 }),
    );
  const id = await met(2);
  const linkIn = async (player: Player, fight: string) => (await linkFor(player, skill, "part", { kind: "fight", id: fight }))!;
  expect((await open(t, await linkIn(tala, id))).status).toBe(200);
  expect((await open(t, await linkIn(luis, id))).status).toBe(404);
  expect((await open(t, await linkIn(tala, await met(1)))).status).toBe(404);
  await t.run((ctx) => ctx.db.patch(id, { outcome: { result: "fled", endedBy: "played", endedAt: 2 } }));
  expect((await open(t, await linkIn(tala, id))).status).toBe(404);
});

test("the card opens only once the skill is discovered, and then from every screen with the same link", async () => {
  const t = emptyGame();
  const tala = await aPlayer(t, "tala");
  const skill = rareMantle();
  await draw(t, skill);
  const where = await meet(t, tala.id, sealedGenes("blue", { mantle: "blue-mantle-5" }));
  // It is not even offered before.
  expect(await linkFor(tala, skill, "card", where)).toBeUndefined();
  const asked = { playerId: tala.id, day: (await tala.row()).day, skillId: skill.id, picture: "card" as const, seenIn: where };
  expect(await t.query(internal.pictures.find, { ticket: asked })).toBeNull();

  await give(t, tala.id, sealedGenes("blue", { mantle: "blue-mantle-5" }));
  const creature = (await tala.person.query(api.creatures.list, {}))!.find(({ parts }) => parts[2].skillId === skill.id)!;
  const { rareArtUrl, rarePartArtUrl, artAssetKey } = creature.parts[2].skill!;
  expect(artAssetKey).toBeUndefined();
  expect(await (await open(t, rareArtUrl!)).text()).toBe("drawing of the card");
  expect(await (await open(t, rarePartArtUrl!)).text()).toBe("drawing of the part");
  await t.run((ctx) => ctx.db.patch(tala.id, { discovered: [{ skillId: skill.id, ex: false }] }));
  expect(await linkFor(tala, skill, "part", where)).toBe(rarePartArtUrl);
});

test("the server checks again each time: a request made up by hand for what is not in front of the player finds nothing", async () => {
  const t = emptyGame();
  const [tala, luis] = [await aPlayer(t, "tala"), await aPlayer(t, "luis")];
  const skill = rareMantle();
  await draw(t, skill);
  const { day } = await tala.row();
  const withIt = await meet(t, tala.id, sealedGenes("blue", { mantle: "blue-mantle-5" }));
  const without = await meet(t, tala.id, sealedGenes("blue"));
  const ask = (change: object) =>
    t.query(internal.pictures.find, { ticket: { playerId: tala.id, day, skillId: skill.id, picture: "part" as const, seenIn: withIt, ...change } });

  expect(await ask({})).toEqual({ storageId: expect.any(String) });
  for (const change of [
    { seenIn: undefined },
    { seenIn: without },
    { seenIn: { kind: "match", id: withIt.id } },
    { seenIn: { kind: "draft", id: "not-an-id" } },
    { playerId: luis.id },
    { playerId: "not-an-id" },
    { day: "2000-01-01" },
    { skillId: "not-a-skill" },
    // A mantle has no left hand, and an ordinary skill has no private picture.
    { picture: "left" },
    { skillId: sealedSkill("blue-mantle-3").id },
  ]) {
    expect(await ask(change), JSON.stringify(change)).toBeNull();
  }
});

test("in a draft the pictures of what the other can pick open, whatever they picked, and afterwards only those of the picks", async () => {
  const t = emptyGame();
  const [tala, luis] = [await aPlayer(t, "tala"), await aPlayer(t, "luis")];
  const skill = rareMantle();
  await draw(t, skill);
  const his = await give(t, luis.id, sealedGenes("blue", { mantle: "blue-mantle-5" }));
  const hers = await give(t, tala.id, sealedGenes("red"));
  const picks = [{ side: "B" as const, creatureId: his, pickedAt: 1 }];
  const id = await t.run(async (ctx) => {
    const challengeId = await ctx.db.insert("challenges", { challengerId: tala.id, challengedId: luis.id, size: 1, wager: 0, state: "accepted" });
    return ctx.db.insert("drafts", { challengeId, playerAId: tala.id, playerBId: luis.id, size: 1, wager: 0, picks, state: "going", beganAt: 1 });
  });
  const link = (await linkFor(tala, skill, "part", { kind: "draft", id }))!;
  const setTo = (change: Record<string, unknown>) => t.run((ctx) => ctx.db.patch(id, change));
  const both = [...picks, { side: "A" as const, creatureId: hers, pickedAt: 2 }];
  // The same answer before and after he picked it, so that it does not say so.
  expect((await open(t, link)).status).toBe(200);
  await setTo({ picks: [] });
  expect((await open(t, link)).status).toBe(200);
  // Once the draft is over, only what was picked is shown.
  await setTo({ state: "complete", pickBy: undefined });
  expect((await open(t, link)).status).toBe(404);
  await setTo({ picks: both });
  expect((await open(t, link)).status).toBe(200);

  // In the match that follows, both teams stand in front of both players. A third player is in neither.
  const battle = { fighters: [{ id: his, side: "B", skills: [skill] }] };
  const matchId = await t.run((ctx) =>
    ctx.db.insert("matches", { draftId: id, playerAId: tala.id, playerBId: luis.id, seed: 1, startedAt: 1, battle, events: [], randomDraws: 0 }),
  );
  expect((await open(t, (await linkFor(tala, skill, "part", { kind: "match", id: matchId }))!)).status).toBe(200);
  const diwa = await aPlayer(t, "diwa");
  for (const where of [{ kind: "match" as const, id: matchId }, { kind: "draft" as const, id }]) {
    expect((await open(t, (await linkFor(diwa, skill, "part", where))!)).status).toBe(404);
  }
});

test("a link stops working when the player's day ends, and one that was changed never works", async () => {
  const t = emptyGame();
  const tala = await aPlayer(t, "tala");
  const skill = rareMantle();
  await draw(t, skill);
  const where = await meet(t, tala.id, sealedGenes("blue", { mantle: "blue-mantle-5" }));
  const link = (await linkFor(tala, skill, "part", where))!;
  // Asked again it is the same link, so a screen that is told something new does not load its pictures again.
  expect(await linkFor(tala, skill, "part", where)).toBe(link);

  const end = link.at(-9) === "A" ? "B" : "A";
  for (const wrong of [link.slice(0, -9) + end + link.slice(-8), link.slice(0, -1), `${SITE}${PICTURE_PATH}`, `${SITE}${PICTURE_PATH}%%%`, `${SITE}${PICTURE_PATH}${skill.id}`]) {
    const answer = await open(t, wrong);
    expect(answer.status).toBe(404);
    expect(await answer.text()).toBe("There is no such picture.");
  }
  // One made with another key is not this server's.
  vi.stubEnv("BOSS_FILE_KEY", newKey());
  expect(await openTicket(link.slice(`${SITE}${PICTURE_PATH}`.length))).toBeNull();
  vi.stubEnv("BOSS_FILE_KEY", key);

  await t.run((ctx) => ctx.db.patch(tala.id, { day: "2999-01-01" }));
  expect((await open(t, link)).status).toBe(404);
  expect((await open(t, (await linkFor(tala, skill, "part", where))!)).status).toBe(200);
});

test("every link is equally long, whatever it is for", async () => {
  const t = emptyGame();
  const tala = await aPlayer(t, "tala");
  const row = await tala.row();
  const rares = [...skillById().values()].filter(({ rare }) => rare);
  const all = whatIsKnown(rares.map(({ id }) => ({ skillId: id, ex: false })), [], STARTING_DISCOVERY_SETTINGS);
  const links = await pictureLinks(row, rares, all);
  const lengths = rares.flatMap((skill) => (["card", "part", "left", "right"] as const).flatMap((kind) => links(skill, kind)?.length ?? []));
  expect(lengths.length).toBeGreaterThan(rares.length);
  expect(new Set(lengths).size).toBe(1);
});

test("a rare arms part has a picture for each hand, before and after it is discovered", async () => {
  const links = (_skill: unknown, picture: PictureKind) => `/${picture}`;
  const arms: CreatureSkill = { ...rareMantle(), part: "arms", rarePictures: { card: "x1", part: "x2", left: "x3", right: "x4" } };
  const hands = { rarePartArtUrl: "/part", rarePartArtUrlLeft: "/left", rarePartArtUrlRight: "/right" };
  expect(partLook(arms, links)).toEqual({ part: "arms", classId: "season-blue", rare: true, ...hands });
  expect(skillLook(arms, links)).toEqual({ classId: "season-blue", rare: true, rareArtUrl: "/card", ...hands });
});

test("a picture can be drawn again, and the check says only how many are missing", async () => {
  const t = emptyGame();
  // The pictures of the skills, and the one of the boss.
  const [{ ownSkills }] = MADE_UP_WORLD.bosses;
  const wanted = [...skillById().values(), ...(ownSkills as CreatureSkill[])].flatMap(({ rarePictures }) => Object.values(rarePictures ?? {})).length + 1;
  expect(await t.query(internal.pictures.check, {})).toEqual({ wanted, missing: wanted });
  await draw(t, rareMantle());
  await draw(t, rareMantle());
  expect(await t.query(internal.pictures.check, {})).toEqual({ wanted, missing: wanted - 2 });
  expect(await t.run((ctx) => ctx.db.system.query("_storage").collect())).toHaveLength(2);
});

/** A site that answers every address with a picture that names it. */
function aSite() {
  vi.stubEnv("SITE_ADDRESS", "https://site.invalid");
  vi.stubGlobal("fetch", async (address: URL) => new Response(new Blob([address.pathname], { type: "image/png" }), { headers: { "Content-Type": "image/png" } }));
}

test("an ordinary skill has a secret card too, and its body part is an open file", async () => {
  const t = emptyGame();
  const tala = await aPlayer(t, "tala");
  const skill = skillById().get(sealedSkill("blue-mantle-3").id)!;
  await draw(t, skill);
  const where = await meet(t, tala.id, sealedGenes("blue", { mantle: "blue-mantle-3" }));
  // Before it is discovered there is no link, and nothing but the file name of the body part is sent.
  expect(await linkFor(tala, skill, "card", where)).toBeUndefined();
  expect(partLook(skill)).toEqual({ part: "mantle", classId: "season-blue", rare: false, artAssetKey: skill.artAssetKey });
  const { day } = await tala.row();
  expect(await t.query(internal.pictures.find, { ticket: { playerId: tala.id, day, skillId: skill.id, picture: "card", seenIn: where } })).toBeNull();

  await give(t, tala.id, sealedGenes("blue", { mantle: "blue-mantle-3" }));
  const creature = (await tala.person.query(api.creatures.list, {}))!.find(({ parts }) => parts[2].skillId === skill.id)!;
  const look = creature.parts[2].skill!;
  expect(look.artAssetKey).toBe(skill.artAssetKey);
  expect(look.rarePartArtUrl).toBeUndefined();
  expect(await (await open(t, look.rareArtUrl!)).text()).toBe("drawing of the card");
});

test("a skill that only the boss has gets a card too, once the player has discovered it", async () => {
  const t = emptyGame();
  const tala = await aPlayer(t, "tala");
  const [skill] = MADE_UP_WORLD.bosses[0].ownSkills as CreatureSkill[];
  await draw(t, skill);
  expect(await linkFor(tala, skill, "card")).toBeUndefined();
  await t.run((ctx) => ctx.db.patch(tala.id, { discovered: [{ skillId: skill.id, ex: false }] }));
  expect(await (await open(t, (await linkFor(tala, skill, "card"))!)).text()).toBe("drawing of the card");
});

test("while a picture is missing its link gives one of the practice world, and only for a minute", async () => {
  const t = emptyGame();
  const tala = await aPlayer(t, "tala");
  const [rare, ordinary] = [rareMantle(), skillById().get(sealedSkill("blue-mantle-3").id)!];
  await give(t, tala.id, sealedGenes("blue", { mantle: "blue-mantle-5" }));
  await give(t, tala.id, sealedGenes("blue", { mantle: "blue-mantle-3" }));
  const row = await tala.row();
  const all = whatIsKnown([rare, ordinary].map(({ id }) => ({ skillId: id, ex: false })), [], STARTING_DISCOVERY_SETTINGS);
  const links = await pictureLinks(row, [rare, ordinary], all);
  const shown = async (skill: CreatureSkill, kind: PictureKind) => open(t, links(skill, kind)!);
  // Without the address of the site there is nothing to fetch.
  expect((await shown(rare, "card")).status).toBe(404);

  aSite();
  const card = await shown(ordinary, "card");
  expect(await card.text()).toBe(`/assets/skill-cards/season-blue/${ordinary.artAssetKey}.png`);
  expect(card.headers.get("cache-control")).toBe("private, max-age=60");
  expect(await (await shown(rare, "card")).text()).toMatch(/^\/assets\/skill-cards\/season-blue\/old-blue-mantle-\d\.png$/);
  expect(await (await shown(rare, "part")).text()).toMatch(/^\/assets\/creatures\/season-blue\/mantle\/old-blue-mantle-\d\.png$/);

  await draw(t, rare);
  expect(await (await shown(rare, "card")).text()).toBe("drawing of the card");
});

test("the picture of the boss opens in the player's own fight with it, and for nobody else", async () => {
  const t = emptyGame();
  const [tala, luis] = [await aPlayer(t, "tala"), await aPlayer(t, "luis")];
  const [boss] = sealedBosses() as { id: string; picture: string }[];
  const fightOf = (playerId: Id<"players">, kind: "boss" | "wild", begun: boolean) =>
    t.run(async (ctx) => {
      const encounterId = await ctx.db.insert("encounters", { playerId, kind, encounterRef: boss.id, position: place, teamIds: [], seed: 1, startedAt: 1 });
      if (begun) await ctx.db.insert("battles", { encounterId, playerId, bossId: "wild-1", wild: [], sharpness: 0, battle: { fighters: [] }, events: [], randomDraws: 0 });
      return encounterId;
    });
  const linkIn = async (player: Player, id: Id<"encounters">) => (await bossPictureFor(await player.row(), boss, id))!;
  const [hers, wild, notBegun] = [await fightOf(tala.id, "boss", true), await fightOf(tala.id, "wild", true), await fightOf(tala.id, "boss", false)];
  aSite();
  // Until the real one is there, a boss of the practice world stands in.
  expect(await (await open(t, await linkIn(tala, hers))).text()).toBe("/assets/bosses/boss-region-2.png");
  const storageId = await t.run((ctx) => (ctx as unknown as { storage: { store: (blob: Blob) => Promise<Id<"_storage">> } }).storage.store(new Blob(["the boss"], { type: "image/png" })));
  await t.mutation(internal.pictures.keep, { name: boss.picture, storageId });
  const link = await linkIn(tala, hers);
  expect(await (await open(t, link)).text()).toBe("the boss");
  expect(link).not.toMatch(SECRET);
  expect(link).not.toContain(boss.picture);
  for (const [player, id] of [[luis, hers], [tala, wild], [tala, notBegun]] as const) expect((await open(t, await linkIn(player, id))).status).toBe(404);
});

test("in the practice world a hidden part's picture comes through this server, because its file name is the skill's name", async () => {
  vi.stubEnv("SEALED_WORLD", undefined);
  const t = emptyGame();
  const tala = await aPlayer(t, "tala", "emberoth");
  const skill = skillById().get("ocean-hands")!;
  const genes = { ...sealedGenes("blue"), arms: { skillId: skill.id, ex: false, exPoints: 0 } };
  const where = await meet(t, tala.id, genes);
  // Without the site's address there is no picture to fetch, so only the class of the part is sent.
  expect(await linkFor(tala, skill, "part", where)).toBeUndefined();
  expect(partLook(skill)).toEqual({ part: "arms", classId: "thalune", rare: true });

  vi.stubEnv("SITE_ADDRESS", "https://site.invalid");
  const asked: string[] = [];
  const site = { type: "image/png" };
  vi.stubGlobal("fetch", async (address: URL) => {
    asked.push(String(address));
    return new Response(new Blob(["hands"], site), { headers: { "Content-Type": site.type } });
  });
  const link = (await linkFor(tala, skill, "left", where))!;
  expect(link).not.toContain("ocean");
  const answer = await open(t, link);
  expect(await answer.text()).toBe("hands");
  expect(asked).toEqual(["https://site.invalid/assets/creatures/thalune/arms/ocean-hands-left.png"]);
  expect(JSON.stringify([...answer.headers])).not.toContain("ocean");
  // A site that does not have the file answers with its front page, which is no picture.
  site.type = "text/html";
  expect((await open(t, link)).status).toBe(404);
});

test("in the practice world an ultra part the player has not discovered has a picture too: the one it borrows", async () => {
  vi.stubEnv("SEALED_WORLD", undefined);
  vi.stubEnv("SITE_ADDRESS", "https://site.invalid");
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (address: URL) => {
    asked.push(address.pathname);
    return new Response(new Blob(["borrowed"], { type: "image/png" }), { headers: { "Content-Type": "image/png" } });
  });
  const t = emptyGame();
  const tala = await aPlayer(t, "tala", "emberoth");
  const arms = ultraClass().skills.find(({ part }) => part === "arms")!;
  const where = await meet(t, tala.id, { ...sealedGenes("blue"), arms: { skillId: arms.id, ex: false, exPoints: 0 } });
  for (const hand of ["part", "left", "right"] as const) expect((await open(t, (await linkFor(tala, arms, hand, where))!)).status).toBe(200);
  expect(asked.filter((path) => !existsSync(new URL(`../apps/web/public${path}`, import.meta.url)))).toEqual([]);
});
