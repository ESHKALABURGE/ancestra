import { v } from "convex/values";
import type { BodyPart, Creature, CreatureSkill } from "../packages/contracts/src/index.ts";
import type { Battle } from "../packages/game-rules/src/battle/battle.ts";
import { isHidden, STARTING_DISCOVERY_SETTINGS, whatIsKnown, type Known } from "../packages/game-rules/src/discovery/discovery.ts";
import type { BossEncounter } from "../packages/game-rules/src/encounter/boss-encounter.ts";
import { picksShownTo } from "../packages/game-rules/src/pvp/draft.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, type QueryCtx } from "./_generated/server";
import { DRAFT_SETTINGS } from "./draftSettings";
import { fromBytes, toBytes } from "./sealedFile.ts";
import { gameClasses, isSealed, openWorld, sealedBosses, skillById } from "./theWorld";
import { wildGroupOf } from "./wildGroup";

// Which picture a skill uses, and who may see it (#520, docs/design/season-seed.md sections 2.3 and 4).
//
// A body part shows as soon as a creature that has it stands in front of the player. The card shows once they have
// discovered the skill (D-75). Nothing that is sent before that may give the skill's name away, and the file name of a
// picture often does. So such a picture is sent as a link to this server (convex/http.ts) that says nothing:
//
// - Everything in the link is encrypted, and every link is equally long.
// - It belongs to one player, and works for one of their days. The next day they are sent a new one.
// - Each time it is opened, the server checks again that this player may see this picture.
//
// A secret picture of a sealed world is in the server's private file storage, under a name that says nothing: the card of
// every skill, those of the boss too, the body part of every rare one, and the boss itself. An ordinary file link of Convex is never used, because it
// works for anyone and for ever. While such a picture is missing, the same link gives a picture of the practice world.
//
// In the practice world the pictures are open files on the site, so only an undiscovered part needs such a link. This
// server then fetches the picture from the site for the player. That needs two private settings: the key that opens
// sealed files, and `SITE_ADDRESS`. Without them the part's class is sent and its picture is left out. The stand-in for
// a missing picture of a sealed world comes from the site too, and without `SITE_ADDRESS` the link finds nothing.

const PICTURE_KINDS = ["card", "part", "left", "right"] as const;
/** The card, the body part, or one hand of an arms part. */
export type PictureKind = (typeof PICTURE_KINDS)[number];

/** Where a player has a creature in front of them. */
const seenIn = v.object({ kind: v.union(v.literal("fight"), v.literal("match"), v.literal("draft")), id: v.string() });
export type SeenIn = typeof seenIn.type;

const ticketShape = v.object({
  playerId: v.string(),
  /** The player's day it was made on. It works until that day ends. */
  day: v.string(),
  /** The skill it is of, or the id of the boss. */
  skillId: v.string(),
  picture: v.union(...PICTURE_KINDS.map((kind) => v.literal(kind)), v.literal("boss")),
  seenIn: v.optional(seenIn),
});
/** What a link says, once it is open. */
type Ticket = typeof ticketShape.type;

export const PICTURE_PATH = "/picture/";

/** Every ticket is filled up to this many bytes, so the length of a link gives nothing away either. */
const TICKET_BYTES = 384;

async function hmac(key: Uint8Array<ArrayBuffer>, text: Uint8Array<ArrayBuffer>) {
  const loaded = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", loaded, text));
}

/** Two keys that are used for links only, both made from the key that opens sealed files. Null when the server has none. */
async function linkKeys() {
  const setting = process.env.BOSS_FILE_KEY;
  if (!setting) return null;
  const key = toBytes(setting.trim());
  const words = new TextEncoder();
  const usage: KeyUsage[] = ["encrypt", "decrypt"];
  return {
    encrypt: await crypto.subtle.importKey("raw", await hmac(key, words.encode("picture links: encrypt")), "AES-GCM", false, usage),
    mark: await hmac(key, words.encode("picture links: mark")),
  };
}
type LinkKeys = NonNullable<Awaited<ReturnType<typeof linkKeys>>>;

const forLinks = (text: string) => text.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const fromLinks = (text: string) => text.replaceAll("-", "+").replaceAll("_", "/");

async function closeTicket(ticket: Ticket, keys: LinkKeys): Promise<string> {
  const text = new TextEncoder().encode(JSON.stringify(ticket));
  if (text.length > TICKET_BYTES) throw new Error("A picture link is too long.");
  const filled = new Uint8Array(TICKET_BYTES).fill(32);
  filled.set(text);
  // Made from the ticket itself, so the same ticket always gives the same link and a screen never loads a picture twice.
  const iv = (await hmac(keys.mark, filled)).slice(0, 12);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, keys.encrypt, filled));
  return forLinks(fromBytes(new Uint8Array([...iv, ...data])));
}

/** What the end of a link says. Null for one this server did not make, or that was changed. */
export async function openTicket(text: string): Promise<Ticket | null> {
  const keys = await linkKeys();
  if (!keys) return null;
  try {
    const bytes = toBytes(fromLinks(text));
    const read = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, keys.encrypt, bytes.slice(12));
    return JSON.parse(new TextDecoder().decode(read)) as Ticket;
  } catch {
    return null;
  }
}

/** The file on the public site with the practice world's picture of this part. An ultra skill borrows the one of another skill. */
function practiceFile({ id, classId, part, artAssetKey }: CreatureSkill, hand: PictureKind): string {
  const lender = artAssetKey === undefined ? undefined : skillById().get(artAssetKey);
  return `/assets/creatures/${lender?.classId ?? classId}/${part}/${lender?.id ?? id}${hand === "left" || hand === "right" ? `-${hand}` : ""}.png`;
}

/** Every skill that can have a secret picture: those a player can have, and those only a boss of the sealed world carries. */
const secretSkill = (id: string): CreatureSkill | undefined =>
  skillById().get(id) ?? ((sealedBosses() ?? []) as Pick<BossEncounter, "ownSkills">[]).flatMap(({ ownSkills }) => ownSkills).find((skill) => skill.id === id);

/** What a sealed world shows while a boss's picture is missing: the practice world's boss. */
const BOSS_STAND_IN = "/assets/bosses/boss-region-2.png";

/** What a sealed world shows while a skill's picture is missing: the practice picture an ordinary skill of its class and part reuses. */
function standInFor(skill: CreatureSkill, picture: PictureKind): string | null {
  // An ultra skill is of no class, so it takes the first one's.
  const from = gameClasses().find(({ id }) => id === skill.classId) ?? gameClasses()[0];
  const ordinary = skill.artAssetKey !== undefined ? skill : from?.skills.find(({ part, artAssetKey }) => part === skill.part && artAssetKey !== undefined);
  if (!ordinary) return null;
  if (picture === "card") return `/assets/skill-cards/${ordinary.classId}/${ordinary.artAssetKey}.png`;
  return practiceFile({ ...ordinary, id: ordinary.artAssetKey! }, picture);
}

/** The links one player was given for one screen. Undefined for a picture that has none. */
export type PictureLinks = (skill: Pick<CreatureSkill, "id">, picture: PictureKind) => string | undefined;
export const NO_LINKS: PictureLinks = () => undefined;

/**
 * Makes every link a screen needs for these skills. `known` is everything the player knows, and `where` is the fight,
 * match or draft in which they see creatures that are not their own.
 */
export async function pictureLinks(
  player: Pick<Doc<"players">, "_id" | "day">,
  skills: Iterable<CreatureSkill>,
  known: Known,
  where?: SeenIn,
): Promise<PictureLinks> {
  const address = process.env.CONVEX_SITE_URL;
  const wanted: { skill: CreatureSkill; discovered: boolean; pictures: PictureKind[] }[] = [];
  const sealed = isSealed();
  for (const skill of new Map([...skills].map((one) => [one.id, one])).values()) {
    if (!(sealed ? secretSkill(skill.id) : skillById().get(skill.id))) continue;
    const discovered = isDiscovered(skill.id, known);
    // The EX version is discovered separately (battle.md 5.1), and until then its card is a "?" as well.
    const canBeHidden = isHidden({ skillId: skill.id, ex: false }, known) || isHidden({ skillId: skill.id, ex: true }, known);
    if (sealed) {
      const own = PICTURE_KINDS.filter((kind) => skill.rarePictures?.[kind] !== undefined);
      wanted.push({ skill, discovered, pictures: own.filter((kind) => discovered || (kind !== "card" && where !== undefined)) });
    } else if (canBeHidden && where && process.env.SITE_ADDRESS) {
      wanted.push({ skill, discovered, pictures: skill.part === "arms" ? ["part", "left", "right"] : ["part"] });
    }
  }
  if (!address || !wanted.some(({ pictures }) => pictures.length > 0)) return NO_LINKS;
  const keys = await linkKeys();
  if (!keys) return NO_LINKS;

  const links = new Map<string, string>();
  await Promise.all(
    wanted.flatMap(({ skill, discovered, pictures }) =>
      pictures.map(async (picture) => {
        const ticket: Ticket = { playerId: player._id, day: player.day, skillId: skill.id, picture };
        // Once a skill is discovered, it no longer matters where, and every screen gets the same link.
        if (!discovered) ticket.seenIn = where;
        links.set(`${picture} ${skill.id}`, `${address}${PICTURE_PATH}${await closeTicket(ticket, keys)}`);
      }),
    ),
  );
  return ({ id }, picture) => links.get(`${picture} ${id}`);
}

/**
 * The picture of a boss this player fights, or fought when it is for the echo that fight left: a file name on the public
 * site in the practice world, and a link in a sealed one. Undefined for a boss without one.
 */
export async function bossPictureFor(player: Pick<Doc<"players">, "_id" | "day">, boss: { id: string; picture?: string } | null, encounterId: Id<"encounters">): Promise<string | undefined> {
  if (!isSealed() || boss?.picture === undefined) return boss?.picture;
  const address = process.env.CONVEX_SITE_URL;
  const keys = await linkKeys();
  if (!address || !keys) return undefined;
  return `${address}${PICTURE_PATH}${await closeTicket({ playerId: player._id, day: player.day, skillId: boss.id, picture: "boss", seenIn: { kind: "fight", id: encounterId } }, keys)}`;
}

/** Every skill these creatures have. */
export const skillsOn = (creatures: readonly Pick<Creature, "genes">[]): CreatureSkill[] =>
  creatures.flatMap(({ genes }) => Object.values(genes).flatMap(({ skillId }) => skillById().get(skillId) ?? []));

/** Whether a player knows a skill, in either version. */
const isDiscovered = (skillId: string, known: Known) => !isHidden({ skillId, ex: false }, known) || !isHidden({ skillId, ex: true }, known);

/** How a skill looks. The names are the ones the screens read (`ServerSkillMetadata` in apps/web/src/ui-kit/skillLookup.ts). */
export interface SkillLook {
  classId: string;
  rare: boolean;
  /** The file name of its picture on the public site. Left out when it has none there. */
  artAssetKey?: string;
  /** Links to the secret pictures of a sealed world's skill: the card of every one, and the body part of a rare one. */
  rareArtUrl?: string;
  rarePartArtUrl?: string;
  rarePartArtUrlLeft?: string;
  rarePartArtUrlRight?: string;
}

/** How a body part looks whose skill the player has not discovered (`ServerPartLook` in the same file). */
export interface PartLook extends Omit<SkillLook, "rareArtUrl"> {
  part: BodyPart;
  /** Links to the picture of an ordinary part, when its file name would give the skill's name away. */
  partArtUrl?: string;
  partArtUrlLeft?: string;
  partArtUrlRight?: string;
}

/** Leaves out every field that has nothing in it. */
const filled = <T extends object>(fields: T): T =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as T;

const rareLinks = (skill: CreatureSkill, links: PictureLinks) => ({
  rarePartArtUrl: links(skill, "part"),
  rarePartArtUrlLeft: links(skill, "left"),
  rarePartArtUrlRight: links(skill, "right"),
});

/** The look of a skill the player may read. A boss's own skill is in no class, so its id names no picture. */
export const skillLook = (skill: CreatureSkill, links: PictureLinks = NO_LINKS): SkillLook =>
  filled({
    classId: skill.classId,
    rare: skill.rare,
    artAssetKey: skill.artAssetKey ?? (skill.rarePictures || !skillById().has(skill.id) ? undefined : skill.id),
    ...(skill.rarePictures ? { rareArtUrl: links(skill, "card"), ...rareLinks(skill, links) } : {}),
  });

/** The look of a part whose skill the player has not discovered. Nothing in it says which skill it is. */
export function partLook(skill: CreatureSkill, links: PictureLinks = NO_LINKS): PartLook {
  const { part, classId, rare, artAssetKey } = skill;
  return filled({
    part,
    classId,
    rare,
    // Only when it is another picture's name, as in a sealed world: the skill's own id would give its name away.
    artAssetKey: artAssetKey === skill.id ? undefined : artAssetKey,
    ...(rare
      ? rareLinks(skill, links)
      : { partArtUrl: links(skill, "part"), partArtUrlLeft: links(skill, "left"), partArtUrlRight: links(skill, "right") }),
  });
}

const hasSkill = (creatures: readonly Pick<Creature, "genes">[], skillId: string) =>
  creatures.some(({ genes }) => Object.values(genes).some((gene) => gene.skillId === skillId));

/** Whether a creature with this skill stands in front of the player there. The same rules as the screens themselves. */
async function isInFront(ctx: QueryCtx, player: Doc<"players">, { kind, id: text }: SeenIn, skillId: string): Promise<boolean> {
  const playerId = player._id;
  if (kind === "fight") {
    const id = ctx.db.normalizeId("encounters", text);
    const saved = id && (await ctx.db.query("battles").withIndex("by_encounter", (q) => q.eq("encounterId", id)).first());
    if (saved) return saved.playerId === playerId && hasSkill(saved.wild, skillId);
    // A fight that has not started: its wild creatures stand there already (convex/wildGroup.ts).
    const fight = id && (await ctx.db.get(id));
    if (!fight || fight.playerId !== player._id || fight.outcome) return false;
    return hasSkill((await wildGroupOf(ctx, player, fight))?.group ?? [], skillId);
  }
  if (kind === "match") {
    const id = ctx.db.normalizeId("matches", text);
    const match = id && (await ctx.db.get(id));
    if (!match || (match.playerAId !== playerId && match.playerBId !== playerId)) return false;
    const battle = match.battle as Battle | undefined;
    return (battle?.fighters ?? []).some(({ skills }) => skills.some((skill) => skill.id === skillId));
  }
  const id = ctx.db.normalizeId("drafts", text);
  const draft = id && (await ctx.db.get(id));
  if (!draft || (draft.playerAId !== playerId && draft.playerBId !== playerId)) return false;
  const shown = picksShownTo(draft, draft.playerAId === playerId ? "A" : "B", DRAFT_SETTINGS);
  const picked = await Promise.all(shown.map(({ creatureId }) => ctx.db.get(creatureId as Id<"creatures">)));
  if (hasSkill(picked.flatMap((row) => row ?? []), skillId)) return true;
  // While it is going, everything the other player can pick is on the page too (convex/draft.ts).
  if (draft.state !== "going") return false;
  const other = draft.playerAId === playerId ? draft.playerBId : draft.playerAId;
  const pool = await ctx.db.query("creatures").withIndex("by_owner", (q) => q.eq("ownerId", other)).collect();
  return hasSkill(pool.filter((row) => row.releasedAt === undefined), skillId);
}

/** The name of a boss's picture, when this player began that fight with it. Nobody is shown a boss before. */
async function bossPictureIn(ctx: QueryCtx, player: Doc<"players">, bossId: string, seenIn: SeenIn | undefined): Promise<string | undefined> {
  const id = seenIn?.kind === "fight" ? ctx.db.normalizeId("encounters", seenIn.id) : null;
  const fight = id && (await ctx.db.get(id));
  if (!fight || fight.playerId !== player._id || fight.kind !== "boss" || fight.encounterRef !== bossId) return undefined;
  if (!(await ctx.db.query("battles").withIndex("by_encounter", (q) => q.eq("encounterId", id)).first())) return undefined;
  return bossPictures().get(bossId);
}

/** The name of each picture of a boss in the sealed world, by the boss's id. */
const bossPictures = (): ReadonlyMap<string, string> =>
  new Map(((sealedBosses() ?? []) as { id: string; picture?: string }[]).flatMap(({ id, picture }) => (picture === undefined ? [] : [[id, picture] as const])));

/**
 * Where the picture behind a link is, if the player it was made for may see it right now. Null in every other case, and
 * never why. Only convex/http.ts calls it.
 */
export const find = internalQuery({
  args: { ticket: ticketShape },
  handler: async (ctx, { ticket }): Promise<{ storageId: Id<"_storage"> } | { file: string; standIn?: true } | null> => {
    await openWorld();
    const playerId = ctx.db.normalizeId("players", ticket.playerId);
    const player = playerId && (await ctx.db.get(playerId));
    if (!player || player.day !== ticket.day) return null;
    /** The stored picture with this name, or a stand-in while nobody has stored it. */
    const stored = async (name: string, standIn: string | null) => {
      const kept = await keptAs(ctx, name);
      if (kept) return { storageId: kept.storageId };
      return standIn === null ? null : { file: standIn, standIn: true as const };
    };
    if (ticket.picture === "boss") {
      const name = await bossPictureIn(ctx, player, ticket.skillId, ticket.seenIn);
      return name === undefined ? null : stored(name, BOSS_STAND_IN);
    }
    const skill = secretSkill(ticket.skillId);
    if (!skill) return null;

    const owned = await ctx.db
      .query("creatures")
      .withIndex("by_owner", (q) => q.eq("ownerId", player._id))
      .collect();
    const known = whatIsKnown(player.discovered, owned.map(({ genes }) => genes), STARTING_DISCOVERY_SETTINGS);
    if (!isDiscovered(skill.id, known)) {
      if (ticket.picture === "card" || !ticket.seenIn) return null;
      if (!(await isInFront(ctx, player, ticket.seenIn, skill.id))) return null;
    }
    if (!isSealed()) return ticket.picture === "card" ? null : { file: practiceFile(skill, ticket.picture) };
    const name = skill.rarePictures?.[ticket.picture];
    return name === undefined ? null : stored(name, standInFor(skill, ticket.picture));
  },
});

export const keptAs = (ctx: Pick<QueryCtx, "db">, name: string) =>
  ctx.db
    .query("rarePictures")
    .withIndex("by_name", (q) => q.eq("name", name))
    .unique();

/** Gives an address to upload one picture to. Only for whoever may run the server's own functions. */
export const uploadAddress = internalMutation({ args: {}, handler: (ctx) => ctx.storage.generateUploadUrl() });

/**
 * Keeps an uploaded picture under the name the sealed world gives it. A picture that had that name before is thrown
 * away, so a drawing can be replaced. The name must say nothing about the skill: use something like "p017".
 */
export const keep = internalMutation({
  args: { name: v.string(), storageId: v.id("_storage") },
  handler: async (ctx, { name, storageId }): Promise<void> => {
    const before = await keptAs(ctx, name);
    if (before?.storageId === storageId) return;
    if (before) {
      await ctx.storage.delete(before.storageId);
      await ctx.db.patch(before._id, { storageId });
    } else await ctx.db.insert("rarePictures", { name, storageId });
  },
});

/**
 * Says how many pictures the sealed world asks for and how many of them are missing, and nothing else about them:
 * npx convex run pictures:check
 */
export const check = internalQuery({
  args: {},
  handler: async (ctx): Promise<{ wanted: number; missing: number }> => {
    await openWorld();
    return countSecretPictures(ctx);
  },
});

/** Every secret picture of the open world, the bosses and the cards of their own skills too, and how many are not here yet. */
export async function countSecretPictures(ctx: QueryCtx): Promise<{ wanted: number; missing: number }> {
  const ofBosses = ((sealedBosses() ?? []) as Pick<BossEncounter, "ownSkills">[]).flatMap(({ ownSkills }) => ownSkills);
  const ofSkills = [...skillById().values(), ...ofBosses].flatMap(({ rarePictures }) => Object.values(rarePictures ?? {}));
  // The awakened boss has the same picture as the first one.
  const names = [...new Set([...ofSkills, ...bossPictures().values()])];
  const kept = await Promise.all(names.map((name) => keptAs(ctx, name)));
  return { wanted: names.length, missing: kept.filter((row) => row === null).length };
}
