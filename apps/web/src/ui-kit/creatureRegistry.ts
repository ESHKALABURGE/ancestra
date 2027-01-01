// Canonical creature class metadata, its anatomy of four parts and the eyes of the body, z-order layers, and calibrated per-class
// Cartoon Cel-Shaded anchor sockets (#39, #523, D-23, amends D-83).
import { BODY_FIT, DEFAULT_PART_FIT, crownReach, fitPart, type BodyFit, type Piece, type Point } from "./creatureFit";
import type { CreatureLayer } from "./CreatureLayers";
import type { PixelIconName } from "./PixelIcon";
import { colors, CREATURE_NATIVE_SIZE } from "./tokens";

export const ROOT_CLASS_IDS = ["emberoth", "gravorn", "thalune", "zephyrn", "noctharn", "briaroth"] as const;
export type RootClassId = (typeof ROOT_CLASS_IDS)[number];

export const CREATURE_CLASS_IDS = [...ROOT_CLASS_IDS, "wanderyn"] as const;
export type CreatureClassId = (typeof CREATURE_CLASS_IDS)[number];

/** The places a picture can stand on a body. The eyes are no part a creature can inherit: they belong to its body (`BODY_EYES`). */
export const CREATURE_PART_SLOTS = ["crown", "eyes", "arms", "mantle", "tail"] as const;
export type CreaturePartSlot = (typeof CREATURE_PART_SLOTS)[number];
/** The four parts a creature can inherit, each with its skill. */
export const BODY_PART_SLOTS = ["crown", "arms", "mantle", "tail"] as const satisfies readonly CreaturePartSlot[];
export type BodyPartSlot = (typeof BODY_PART_SLOTS)[number];

/** High-resolution cel-shaded base body PNG canvas size in pixels (#523). */
export const CREATURE_ART_CANVAS_SIZE = 512;

/** High-resolution cel-shaded modular part PNG canvas size in pixels (#523). */
export const CREATURE_PART_CANVAS_SIZE = 256;

export function isRootClassId(id: string): id is RootClassId {
  return (ROOT_CLASS_IDS as readonly string[]).includes(id);
}

export function isCreatureClassId(id: string): id is CreatureClassId {
  return (CREATURE_CLASS_IDS as readonly string[]).includes(id);
}

/**
 * Canonical creature rig z-order stack (#39, #523).
 * Primary cel-shaded mantles mount behind the body at mantleBack (14) so capes and wings frame shoulders cleanly.
 * Split arm gauntlets (armLeft 31, armRight 32) strictly sit above body (20) and optional mantleFront (30).
 */
export const CREATURE_Z_ORDER = {
  shadow: 0,
  tail: 10,
  mantleBack: 14,
  /** The far side of a crown and the far horn: behind the head, in front of a cape. */
  crownBack: 18,
  body: 20,
  mantleFront: 30,
  arms: 31,
  armLeft: 31,
  armRight: 32,
  /** Plain skin over the painted eyes, under the eye part. */
  eyesSkin: 39,
  eyes: 40,
  crown: 41,
  ex: 50,
} as const;

export type CreatureZSlot = keyof typeof CREATURE_Z_ORDER;

export interface ClassMetadata {
  id: CreatureClassId;
  name: string;
  element: string;
  role: string;
  color: string;
  softBg: string;
  bodyHighlight: string;
  bodyMid: string;
  bodyShadow: string;
  accent: string;
  icon: PixelIconName;
  strongAgainst?: RootClassId;
  weakAgainst?: RootClassId;
}

/** Lore colours, emblems, and elemental circle for the First Six + Wanderyn (docs/design/creatures.md). */
export const CLASS_META: Record<CreatureClassId, ClassMetadata> = {
  emberoth: {
    id: "emberoth",
    name: "Emberoth",
    element: "Fire",
    role: "Hits hard and burns",
    color: colors.classEmberoth,
    softBg: colors.classEmberothSoft,
    bodyHighlight: "#E06D44",
    bodyMid: "#4A3133",
    bodyShadow: "#2E1E24",
    accent: "#F2B33D",
    icon: "emberoth",
    strongAgainst: "briaroth",
    weakAgainst: "thalune",
  },
  gravorn: {
    id: "gravorn",
    name: "Gravorn",
    element: "Stone",
    role: "Protects and guards",
    color: colors.classGravorn,
    softBg: colors.classGravornSoft,
    bodyHighlight: "#D8CFC0",
    bodyMid: "#9B907E",
    bodyShadow: "#685E50",
    accent: "#E8C36A",
    icon: "gravorn",
    strongAgainst: "zephyrn",
    weakAgainst: "briaroth",
  },
  thalune: {
    id: "thalune",
    name: "Thalune",
    element: "Water",
    role: "Calms and heals",
    color: colors.classThalune,
    softBg: colors.classThaluneSoft,
    bodyHighlight: "#85C7FF",
    bodyMid: "#2A72D8",
    bodyShadow: "#14438F",
    accent: "#E8F6FF",
    icon: "thalune",
    strongAgainst: "emberoth",
    weakAgainst: "noctharn",
  },
  zephyrn: {
    id: "zephyrn",
    name: "Zephyrn",
    element: "Wind",
    role: "Swift multi-strikes",
    color: colors.classZephyrn,
    softBg: colors.classZephyrnSoft,
    bodyHighlight: "#FFFDF2",
    bodyMid: "#E5B33E",
    bodyShadow: "#9E6E14",
    accent: "#FFF3B0",
    icon: "zephyrn",
    strongAgainst: "noctharn",
    weakAgainst: "gravorn",
  },
  noctharn: {
    id: "noctharn",
    name: "Noctharn",
    element: "Night",
    role: "Shadow, venom and luck",
    color: colors.classNoctharn,
    softBg: colors.classNoctharnSoft,
    bodyHighlight: "#9E7BD6",
    bodyMid: "#533A7B",
    bodyShadow: "#2D1E47",
    accent: "#88E58F",
    icon: "noctharn",
    strongAgainst: "thalune",
    weakAgainst: "zephyrn",
  },
  briaroth: {
    id: "briaroth",
    name: "Briaroth",
    element: "Seed",
    role: "Roots, vines and traps",
    color: colors.classBriaroth,
    softBg: colors.classBriarothSoft,
    bodyHighlight: "#86C85A",
    bodyMid: "#49843B",
    bodyShadow: "#2E5626",
    accent: "#F2C75C",
    icon: "briaroth",
    strongAgainst: "gravorn",
    weakAgainst: "emberoth",
  },
  wanderyn: {
    id: "wanderyn",
    name: "Wanderyn",
    element: "Mixed",
    role: "Versatile traveler",
    color: colors.classWanderyn,
    softBg: colors.classWanderynSoft,
    bodyHighlight: "#DFBE8A",
    bodyMid: "#A8814F",
    bodyShadow: "#6D4F2D",
    accent: "#F2B33D",
    icon: "wanderyn",
  },
};

export function getClassMeta(classId: string): ClassMetadata {
  const key = classId.trim().toLowerCase();
  if (isCreatureClassId(key)) return CLASS_META[key];
  // The ultra skills are of no class. They wear the gold of something rare.
  if (key === "ultra") return { ...CLASS_META.wanderyn, name: "Ultra", element: "Ultra", color: "#F5C242" };
  const titled = key ? key.charAt(0).toUpperCase() + key.slice(1) : "Creature";
  return {
    ...CLASS_META.wanderyn,
    name: titled,
    element: "Unknown",
  };
}

export interface PartSlotMeta {
  id: CreaturePartSlot;
  label: string;
  roleHint: string;
  icon: PixelIconName;
  zIndex: number;
}

export const PART_SLOT_META: Record<CreaturePartSlot, PartSlotMeta> = {
  crown: { id: "crown", label: "Crown", roleHint: "Disrupts enemies", icon: "crown", zIndex: CREATURE_Z_ORDER.crown },
  eyes: { id: "eyes", label: "Eyes", roleHint: "Heals & boosts", icon: "eyes", zIndex: CREATURE_Z_ORDER.eyes },
  arms: { id: "arms", label: "Arms", roleHint: "Strikes & attacks", icon: "arms", zIndex: CREATURE_Z_ORDER.arms },
  mantle: { id: "mantle", label: "Mantle", roleHint: "Guards & shields", icon: "mantle", zIndex: CREATURE_Z_ORDER.mantleBack },
  tail: { id: "tail", label: "Tail", roleHint: "Speed & tricks", icon: "tail", zIndex: CREATURE_Z_ORDER.tail },
};

/**
 * Calibrated socket on the 96-unit logical creature canvas (converted from 512px cel-shaded calibration, docs/design/art-rig.md §2).
 * `x`/`y` are top-left bounds in 96-unit space; `width`/`height` are calibrated part dimensions; `anchorX`/`anchorY` mark the exact joint centre.
 */
export interface CreatureSocket {
  x: number;
  y: number;
  anchorX: number;
  anchorY: number;
  zIndex: number;
  width?: number;
  height?: number;
  flipX?: boolean;
}

export type ClassSocketMap = Record<
  "shadow" | "body" | "tail" | "mantleBack" | "mantleFront" | "arms" | "armLeft" | "armRight" | "eyes" | "crown",
  CreatureSocket
>;

/** From the 512px body picture to the 96-unit logical canvas (`96 / 512 = 0.1875`). */
const CAL_TO_NATIVE = CREATURE_NATIVE_SIZE / CREATURE_ART_CANVAS_SIZE;

function toSocket(piece: Piece, [ax, ay]: Point, zIndex: number): CreatureSocket {
  return {
    x: piece.x * CAL_TO_NATIVE,
    y: piece.y * CAL_TO_NATIVE,
    width: piece.width * CAL_TO_NATIVE,
    height: piece.height * CAL_TO_NATIVE,
    anchorX: ax * CAL_TO_NATIVE,
    anchorY: ay * CAL_TO_NATIVE,
    zIndex,
  };
}

const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** A name no picture has, so that a part gets the usual measurements of its slot. */
const ANY_PICTURE = "";

function buildClassSocketMap(body: BodyFit): ClassSocketMap {
  const whole = { x: 0, y: 0, width: CREATURE_NATIVE_SIZE, height: CREATURE_NATIVE_SIZE };
  const { near, far } = body.eyes;
  const face = far ? middle(near.at, far.at) : near.at;
  const eyes = (near.width / DEFAULT_PART_FIT.eyes.width) * CREATURE_PART_CANVAS_SIZE;
  const { left, right } = body.hands;
  const [armLeft, armRight] = fitPart(body, "arms", ANY_PICTURE);
  const [mantle] = fitPart(body, "mantle", ANY_PICTURE);
  return {
    shadow: { ...whole, anchorX: 48, anchorY: 82, zIndex: CREATURE_Z_ORDER.shadow },
    body: { ...whole, anchorX: 48, anchorY: 54, zIndex: CREATURE_Z_ORDER.body },
    crown: toSocket(fitPart(body, "crown", ANY_PICTURE)[0], body.top.at, CREATURE_Z_ORDER.crown),
    eyes: toSocket({ x: face[0] - eyes / 2, y: face[1] - eyes / 2, width: eyes, height: eyes }, face, CREATURE_Z_ORDER.eyes),
    mantleBack: toSocket(mantle, body.back.at, CREATURE_Z_ORDER.mantleBack),
    mantleFront: toSocket(mantle, body.back.at, CREATURE_Z_ORDER.mantleFront),
    armLeft: toSocket(armLeft, left.hand, CREATURE_Z_ORDER.armLeft),
    armRight: toSocket(armRight, right.hand, CREATURE_Z_ORDER.armRight),
    arms: { ...whole, anchorX: middle(left.hand, right.hand)[0] * CAL_TO_NATIVE, anchorY: middle(left.hand, right.hand)[1] * CAL_TO_NATIVE, zIndex: CREATURE_Z_ORDER.arms },
    tail: toSocket(fitPart(body, "tail", ANY_PICTURE)[0], body.rump.at, CREATURE_Z_ORDER.tail),
  };
}

/**
 * Where each slot sits on each body: the place a part with the usual measurements gets. The numbers come from
 * `BODY_FIT` in `creatureFit.ts`, where a measured part picture gets its own place.
 */
export const CREATURE_SOCKETS = Object.fromEntries(
  CREATURE_CLASS_IDS.map((id) => [id, buildClassSocketMap(BODY_FIT[id])]),
) as Record<CreatureClassId, ClassSocketMap>;

export function getBodyFit(classId: string): BodyFit {
  const key = classId.trim().toLowerCase();
  return BODY_FIT[isCreatureClassId(key) ? key : "wanderyn"];
}

export function getClassSockets(classId: string): ClassSocketMap {
  const key = classId.trim().toLowerCase();
  return isCreatureClassId(key) ? CREATURE_SOCKETS[key] : CREATURE_SOCKETS.wanderyn;
}

export function resolveCreatureShadowPath(): string {
  return "/assets/creatures/shadow.png";
}

export function resolveCreatureBodyPath(classId: string): string {
  const key = classId.trim().toLowerCase();
  return `/assets/creatures/${isCreatureClassId(key) ? key : "wanderyn"}/body.png`;
}

export function resolveCreaturePartPath(partClassId: string, part: CreaturePartSlot, skillId: string): string {
  const key = partClassId.trim().toLowerCase();
  return `/assets/creatures/${key}/${part}/${skillId}.png`;
}

export function resolveCreatureArmLeftPath(partClassId: string, skillId: string): string {
  const key = partClassId.trim().toLowerCase();
  return `/assets/creatures/${key}/arms/${skillId}-left.png`;
}

export function resolveCreatureArmRightPath(partClassId: string, skillId: string): string {
  const key = partClassId.trim().toLowerCase();
  return `/assets/creatures/${key}/arms/${skillId}-right.png`;
}

export function resolveCreatureMantleBackPath(partClassId: string, skillId: string): string {
  const key = partClassId.trim().toLowerCase();
  return `/assets/creatures/${key}/mantle/${skillId}-back.png`;
}

export interface CreaturePartSpec {
  skillId: string;
  classId: string;
  part: CreaturePartSlot;
  ex?: boolean;
  hasBackLayer?: boolean;
  /** Optional static art filename override when a Season 1 skill reuses one of today's body-part PNGs. */
  artAssetKey?: string;
  /** Optional server-provided body-part PNG URL (e.g., private Convex URL for Season 1 rare parts). */
  artUrl?: string;
  /** Optional alias for server-provided body-part PNG URL (honored on both revealed and undiscovered "?" parts). */
  partArtUrl?: string;
  /** Optional highest-priority server-provided rare body-part PNG URL (D-75, season-seed.md §2.3). */
  rarePartArtUrl?: string;
  /** Optional server-provided mantle back-layer PNG URL for split rare mantles. */
  backArtUrl?: string;
  /**
   * Optional resolved per-hand arms PNG URLs (#536, #523). When either is set, the arms slot draws two layers
   * (`armLeft-<skillId>` on `sockets.armLeft` and `armRight-<skillId>` on `sockets.armRight`); a missing side
   * uses the single server arms picture or the class's split arm asset.
   */
  artUrlLeft?: string;
  artUrlRight?: string;
  /** One picture of the whole creature, looking to the right: then nothing else of it is drawn. Only a boss has one. */
  whole?: string;
}

/** Where the picture of a boss is. The server sends a link to it, or the name of a file in public/assets/bosses. */
export const bossPictureSrc = (sent: string): string => (/^https?:\/\//.test(sent) ? sent : `/assets/bosses/${sent}.png`);

/** The creature in one picture, as its parts. `sent` is a boss's picture as the server sends it. */
export const drawnWhole = (classId: string, sent: string): CreaturePartSpec[] => [{ skillId: "whole", classId, part: "crown", whole: bossPictureSrc(sent) }];

export const wholePicture = (parts: readonly CreaturePartSpec[]): string | null => parts.find(({ whole }) => whole)?.whole ?? null;

/** Mirrors a horizontal layer offset cleanly around the 96-unit canvas center when facing left. */
function mirrorLayerX(x: number, width: number, flipX: boolean): number {
  return flipX ? CREATURE_NATIVE_SIZE - x - width : x;
}

/** The name a picture is measured by: its file in the game, or the skill's own when the server sent the picture. */
export function pictureName(src: string, assetKey: string): string {
  return /^\/assets\/creatures\/[^/]+\/[^/]+\/([^/]+?)(?:-left|-right|-back)?\.png$/.exec(src)?.[1] ?? assetKey;
}

/** The file name of a part's picture, or nothing for a creature without that part. */
export function partPicture(parts: readonly CreaturePartSpec[], slot: CreaturePartSlot): string | null {
  const part = parts.find((one) => one.part === slot);
  if (!part) return null;
  return pictureName(part.rarePartArtUrl?.trim() || part.partArtUrl?.trim() || part.artUrl?.trim() || "", part.artAssetKey?.trim() || part.skillId);
}

/** How high a creature stands with its crown on, as a share of the height of its picture. What stands above it starts there. */
export function creatureReach(classId: string, parts: readonly CreaturePartSpec[]): number {
  if (wholePicture(parts)) return 1;
  const crown = parts.find(({ part }) => part === "crown");
  if (!crown) return 1 - getBodyFit(classId).top.at[1] / CREATURE_ART_CANVAS_SIZE;
  const assetKey = crown.artAssetKey?.trim() || crown.skillId;
  const src = crown.rarePartArtUrl?.trim() || crown.partArtUrl?.trim() || crown.artUrl?.trim() || "";
  return crownReach(getBodyFit(classId), pictureName(src, assetKey));
}

/** Which layer a piece of a part is: the start of its id, and how far to the front it lies. */
const PIECE_LAYERS: Record<NonNullable<Piece["half"]>, readonly [name: string, z: number]> = {
  skin: ["eyesSkin", CREATURE_Z_ORDER.eyesSkin],
  far: ["eyesFar", CREATURE_Z_ORDER.eyes],
  near: ["eyes", CREATURE_Z_ORDER.eyes],
  behind: ["crownBack", CREATURE_Z_ORDER.crownBack],
  front: ["crown", CREATURE_Z_ORDER.crown],
  over: ["mantleFront", CREATURE_Z_ORDER.mantleFront],
  left: ["armLeft", CREATURE_Z_ORDER.armLeft],
  right: ["armRight", CREATURE_Z_ORDER.armRight],
};

/** The eye picture of each body. It is laid over the painted eyes, so that a creature can blink. */
export const BODY_EYES: Readonly<Partial<Record<string, CreaturePartSpec>>> = {
  emberoth: { part: "eyes", classId: "emberoth", skillId: "ember-gaze" },
  gravorn: { part: "eyes", classId: "gravorn", skillId: "slate-stare" },
  thalune: { part: "eyes", classId: "thalune", skillId: "river-stare" },
  zephyrn: { part: "eyes", classId: "zephyrn", skillId: "breeze-eyes" },
  noctharn: { part: "eyes", classId: "noctharn", skillId: "shadow-stare" },
  briaroth: { part: "eyes", classId: "briaroth", skillId: "bramble-glare" },
};

/** A creature's parts with the eyes of its body. A body without a picture of its own keeps the eyes painted on it. */
export function withBodyEyes<T extends CreaturePartSpec>(classId: string, parts: readonly T[]): readonly (T | CreaturePartSpec)[] {
  const eyes = BODY_EYES[classId];
  return !eyes || parts.some(({ part }) => part === "eyes") ? parts : [...parts, eyes];
}

/**
 * Builds the sorted CreatureLayer[] stack for a creature from its classId and genetic parts.
 * Guarantees canonical z-order:
 * shadow(0) < tail(10) < mantleBack(14) < crownBack(18) < body(20) < mantleFront(30) < armLeft(31) < armRight(32) < eyesSkin(39) < eyes(40) < crown(41).
 */
export function buildCreatureLayers(
  classId: string,
  parts: readonly CreaturePartSpec[],
  options?: { includeShadow?: boolean; facing?: "right" | "left" },
): CreatureLayer[] {
  const sockets = getClassSockets(classId);
  const body = getBodyFit(classId);
  const flipX = options?.facing === "left";
  const layers: CreatureLayer[] = [];

  /** One layer for one piece. A body that looks to the left has everything mirrored: the place, the turn and the picture. */
  const place = (piece: Piece, layer: Pick<CreatureLayer, "id" | "src" | "zIndex" | "ex" | "fallbackSrc" | "after" | "sparkle">): void => {
    const width = piece.width * CAL_TO_NATIVE;
    layers.push({
      ...layer,
      x: mirrorLayerX(piece.x * CAL_TO_NATIVE, width, flipX),
      y: piece.y * CAL_TO_NATIVE,
      width,
      height: piece.height * CAL_TO_NATIVE,
      flipX: flipX !== Boolean(piece.flip),
      ...(piece.rotate ? { rotate: flipX ? -piece.rotate : piece.rotate } : {}),
      ...(piece.clip ? { clip: piece.clip } : {}),
    });
  };

  if (options?.includeShadow) {
    layers.push({
      id: "shadow",
      src: resolveCreatureShadowPath(),
      x: sockets.shadow.x,
      y: sockets.shadow.y,
      zIndex: CREATURE_Z_ORDER.shadow,
      width: sockets.shadow.width ?? CREATURE_NATIVE_SIZE,
      height: sockets.shadow.height ?? CREATURE_NATIVE_SIZE,
    });
  }

  const bodySrc = resolveCreatureBodyPath(classId);
  layers.push({
    id: "body",
    src: bodySrc,
    x: 0,
    y: 0,
    zIndex: CREATURE_Z_ORDER.body,
    width: CREATURE_NATIVE_SIZE,
    height: CREATURE_NATIVE_SIZE,
    flipX,
  });

  for (const p of parts) {
    const { ex } = p;
    const assetKey = p.artAssetKey?.trim() || p.skillId;
    const explicitPartSrc = p.rarePartArtUrl?.trim() || p.partArtUrl?.trim() || p.artUrl?.trim() || "";
    const src = explicitPartSrc || resolveCreaturePartPath(p.classId, p.part, assetKey);
    const pieces = fitPart(body, p.part, pictureName(src, assetKey));

    if (p.part === "arms") {
      const leftSrc = p.artUrlLeft?.trim() || "";
      const rightSrc = p.artUrlRight?.trim() || "";

      // Single unsplit server arms URL (no per-hand URLs): preserve the single-picture arms socket path (#536).
      if (explicitPartSrc && !leftSrc && !rightSrc) {
        layers.push({
          id: `arms-${p.skillId}`,
          src: explicitPartSrc,
          x: 0,
          y: 0,
          zIndex: CREATURE_Z_ORDER.arms,
          width: CREATURE_NATIVE_SIZE,
          height: CREATURE_NATIVE_SIZE,
          flipX,
          ex,
        });
        continue;
      }

      // Split cel-shaded left/right hand gauntlets (#523, #536): each hand picture goes to its own hand.
      const hasSidedUrl = Boolean(leftSrc || rightSrc);
      for (const piece of pieces) {
        const isLeft = piece.half === "left";
        const ownSrc = isLeft ? resolveCreatureArmLeftPath(p.classId, assetKey) : resolveCreatureArmRightPath(p.classId, assetKey);
        const handSrc = (isLeft ? leftSrc : rightSrc) || (hasSidedUrl && explicitPartSrc) || ownSrc;
        const fallbackSrc = hasSidedUrl ? explicitPartSrc : src;
        const [name, zIndex] = PIECE_LAYERS[isLeft ? "left" : "right"];
        place(piece, { id: `${name}-${p.skillId}`, src: handSrc, zIndex, ex, ...(fallbackSrc && fallbackSrc !== handSrc ? { fallbackSrc } : {}) });
      }
      continue;
    }

    if (p.part === "mantle") {
      const explicitBackSrc = p.backArtUrl?.trim() || "";
      if (p.hasBackLayer || explicitBackSrc) {
        place(pieces[0], {
          id: `mantleBack-${p.skillId}`,
          src: explicitBackSrc || resolveCreatureMantleBackPath(p.classId, assetKey),
          zIndex: CREATURE_Z_ORDER.mantleBack - 2,
          ex,
        });
      }
    }

    let skins = 0;
    for (const piece of pieces) {
      const [name, zIndex] = piece.half ? PIECE_LAYERS[piece.half] : [p.part, PART_SLOT_META[p.part].zIndex];
      if (piece.half === "skin") {
        // Never without the eye part itself: a creature must not lose its eyes while the picture is on its way.
        place(piece, { id: `${name}${skins++}-${p.skillId}`, src: bodySrc, zIndex, after: src });
        continue;
      }
      // The gleam is on the whole part, the sparkle only once.
      const isSecond = piece.half === "far" || piece.half === "over" || (piece.half === "behind" && pieces.length > 1);
      place(piece, { id: `${name}-${p.skillId}`, src, zIndex, ex, ...(isSecond ? { sparkle: false } : {}) });
    }
  }

  return layers.sort((a, b) => a.zIndex - b.zIndex);
}
