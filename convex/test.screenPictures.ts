import { existsSync, readFileSync } from "node:fs";
import type { emptyGame } from "./test.setup";

// FOR TESTS ONLY. Which pictures a screen shows for something the server answered, and whether each of them is there.
// It asks the screens' own code for the addresses, so that a picture the screens cannot find is found missing here.

/** The server's own address in these tests, and the one of the site with the open pictures. */
export const SERVER = "https://server.invalid";
export const SITE = "https://site.invalid";

type Part = Record<string, unknown>;
interface ScreenCode {
  battleScreenStyles: {
    resolveBattleCreatureParts: (classId: string, skills: readonly unknown[], looks?: readonly unknown[]) => Part[];
    resolveCollectionCreatureParts: (classId: string, parts: readonly unknown[]) => Part[];
  };
  skillLookup: { resolveSkillCardVisual: (skill: unknown, classId?: string) => { artUrl: string | null } };
  creatureRegistry: {
    bossPictureSrc: (sent: string) => string;
    buildCreatureLayers: (classId: string, parts: readonly Part[]) => { src: string }[];
    withBodyEyes: (classId: string, parts: readonly Part[]) => Part[];
  };
}
// Read this way because the screens are checked with settings of their own, and the server's would refuse them.
const files = import.meta.glob("../apps/web/src/{screens/battleScreenStyles,ui-kit/skillLookup,ui-kit/creatureRegistry}.ts", { eager: true });
const code = Object.fromEntries(Object.entries(files).map(([path, file]) => [path.split("/").at(-1)!.replace(".ts", ""), file])) as unknown as ScreenCode;
const { resolveBattleCreatureParts, resolveCollectionCreatureParts } = code.battleScreenStyles;
const { resolveSkillCardVisual } = code.skillLookup;
const { bossPictureSrc, buildCreatureLayers, withBodyEyes } = code.creatureRegistry;

/** A skill card without a picture. */
export const NO_PICTURE = "no picture";

type Answer = Record<string, unknown>;
const isObject = (value: unknown): value is Answer => typeof value === "object" && value !== null;
const bodyOf = (classId: string, parts: readonly Part[]) => buildCreatureLayers(classId, withBodyEyes(classId, parts)).map(({ src }) => src);
const cardOf = (skill: Answer, classId?: string) => resolveSkillCardVisual(skill, classId).artUrl ?? NO_PICTURE;

/** The address of every picture the screens show for an answer of the server: of creatures, of skill cards and of bosses. */
export function picturesFor(answer: unknown): string[] {
  const found: string[] = [];
  const look = (value: unknown, bossId?: unknown) => {
    if (Array.isArray(value)) for (const one of value) look(one, bossId);
    if (!isObject(value) || Array.isArray(value)) return;
    const { classId, skills, parts, skill, skillId, look: looks, bossPicture, picture } = value;
    if (typeof bossPicture === "string") found.push(bossPictureSrc(bossPicture));
    if (typeof picture === "string") found.push(bossPictureSrc(picture));
    if (typeof classId === "string" && Array.isArray(skills) && isObject(skills[0]) && "part" in skills[0]) {
      // A creature in a fight or a match. The boss is one picture, which is in `bossPicture`.
      if (value.id !== bossId) found.push(...bodyOf(classId, resolveBattleCreatureParts(classId, skills)));
      for (const card of skills as Answer[]) if (!card.hidden) found.push(cardOf(card, classId));
    } else if (typeof classId === "string" && Array.isArray(parts) && isObject(parts[0]) && "part" in parts[0]) {
      const all = parts as Answer[];
      // A wild creature before the fight has only looks. One in a collection or a draft has skills, or a "?" for some.
      const own = all.every((part) => "skillId" in part);
      found.push(...bodyOf(classId, own ? resolveCollectionCreatureParts(classId, all) : resolveBattleCreatureParts(classId, all.some((part) => part.hidden) ? all.map((part) => ({ ...part, ...(part.skill as object) })) : [], all.filter((part) => !("skillId" in part) && !part.hidden))));
    }
    if (isObject(skill) && typeof skillId === "string") found.push(cardOf({ ...skill, skillId, part: value.part }));
    if (isObject(looks) && typeof skillId === "string") found.push(cardOf({ ...looks, skillId, part: value.part }));
    for (const one of Object.values(value)) look(one, value.bossId ?? bossId);
  };
  look(answer);
  return [...new Set(found)];
}

const onTheSite = (path: string) => new URL(`../apps/web/public${path}`, import.meta.url);

/** The site with the open pictures. It answers an address it does not have with its front page, as the real one does. */
export function theSite(address: string | URL): Promise<Response> {
  const { origin, pathname } = new URL(address);
  if (origin !== SITE) return Promise.reject(new Error("Nothing else may be asked."));
  const file = onTheSite(pathname);
  if (!existsSync(file)) return Promise.resolve(new Response("<!doctype html>", { headers: { "Content-Type": "text/html" } }));
  return Promise.resolve(new Response(new Blob([new Uint8Array(readFileSync(file))], { type: "image/png" }), { headers: { "Content-Type": "image/png" } }));
}

/** What is behind an address on a screen: a picture, a stand-in of the practice world while there is none yet, or nothing. */
export async function pictureAt(t: ReturnType<typeof emptyGame>, address: string): Promise<"picture" | "stand-in" | "nothing"> {
  if (!address.startsWith(SERVER)) return address.startsWith("/") && existsSync(onTheSite(address)) ? "picture" : "nothing";
  const answer = await t.fetch(address.slice(SERVER.length));
  if (!answer.ok || !answer.headers.get("Content-Type")?.startsWith("image/") || (await answer.blob()).size === 0) return "nothing";
  return answer.headers.get("Cache-Control")?.includes("max-age=60") ? "stand-in" : "picture";
}
