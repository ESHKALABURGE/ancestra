// Canonical creature class metadata, 5-part anatomy, z-order layers, and calibrated per-class
// Cartoon Cel-Shaded anchor sockets (#39, #523, D-23, amends D-83).
import type { CreatureLayer } from "./CreatureLayers";
import type { PixelIconName } from "./PixelIcon";
import { colors, CREATURE_NATIVE_SIZE } from "./tokens";

export const ROOT_CLASS_IDS = ["emberoth", "gravorn", "thalune", "zephyrn", "noctharn", "briaroth"] as const;
export type RootClassId = (typeof ROOT_CLASS_IDS)[number];

export const CREATURE_CLASS_IDS = [...ROOT_CLASS_IDS, "wanderyn"] as const;
export type CreatureClassId = (typeof CREATURE_CLASS_IDS)[number];

export const CREATURE_PART_SLOTS = ["crown", "eyes", "arms", "mantle", "tail"] as const;
export type CreaturePartSlot = (typeof CREATURE_PART_SLOTS)[number];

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
  body: 20,
  mantleFront: 30,
  arms: 31,
  armLeft: 31,
  armRight: 32,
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
    bodyHighlight: "#7ED8E4",
    bodyMid: "#3B88A8",
    bodyShadow: "#255873",
    accent: "#D9FAFF",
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
    bodyHighlight: "#B2F0E8",
    bodyMid: "#4EA6A0",
    bodyShadow: "#2A6B69",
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

/** Scale factor converting visually verified 512px calibration `[cx, cy, size]` into the 96-unit logical canvas (`96 / 512 = 0.1875`). */
const CAL_TO_NATIVE = CREATURE_NATIVE_SIZE / CREATURE_ART_CANVAS_SIZE;

type CalibratedTuple = readonly [cx: number, cy: number, size: number];

interface ClassCalibration512 {
  crown: CalibratedTuple;
  eyes: CalibratedTuple;
  mantle: CalibratedTuple;
  armLeft: CalibratedTuple;
  armRight: CalibratedTuple;
  tail: CalibratedTuple;
}

function toCalibratedSocket([cx, cy, size]: CalibratedTuple, zIndex: number): CreatureSocket {
  const dim = size * CAL_TO_NATIVE;
  return {
    x: (cx - size / 2) * CAL_TO_NATIVE,
    y: (cy - size / 2) * CAL_TO_NATIVE,
    anchorX: cx * CAL_TO_NATIVE,
    anchorY: cy * CAL_TO_NATIVE,
    width: dim,
    height: dim,
    zIndex,
  };
}

function buildClassSocketMap(cal: ClassCalibration512): ClassSocketMap {
  const [lx, ly] = cal.armLeft;
  const [rx, ry] = cal.armRight;
  return {
    shadow: {
      x: 0,
      y: 0,
      width: CREATURE_NATIVE_SIZE,
      height: CREATURE_NATIVE_SIZE,
      anchorX: 48,
      anchorY: 82,
      zIndex: CREATURE_Z_ORDER.shadow,
    },
    body: {
      x: 0,
      y: 0,
      width: CREATURE_NATIVE_SIZE,
      height: CREATURE_NATIVE_SIZE,
      anchorX: 48,
      anchorY: 54,
      zIndex: CREATURE_Z_ORDER.body,
    },
    crown: toCalibratedSocket(cal.crown, CREATURE_Z_ORDER.crown),
    eyes: toCalibratedSocket(cal.eyes, CREATURE_Z_ORDER.eyes),
    mantleBack: toCalibratedSocket(cal.mantle, CREATURE_Z_ORDER.mantleBack),
    mantleFront: toCalibratedSocket(cal.mantle, CREATURE_Z_ORDER.mantleFront),
    armLeft: toCalibratedSocket(cal.armLeft, CREATURE_Z_ORDER.armLeft),
    armRight: toCalibratedSocket(cal.armRight, CREATURE_Z_ORDER.armRight),
    arms: {
      x: 0,
      y: 0,
      width: CREATURE_NATIVE_SIZE,
      height: CREATURE_NATIVE_SIZE,
      anchorX: ((lx + rx) / 2) * CAL_TO_NATIVE,
      anchorY: ((ly + ry) / 2) * CAL_TO_NATIVE,
      zIndex: CREATURE_Z_ORDER.arms,
    },
    tail: toCalibratedSocket(cal.tail, CREATURE_Z_ORDER.tail),
  };
}

/**
 * Visually verified per-class anchor sockets for all 7 varied-size Cartoon Cel-Shaded bodies (#523).
 * Derived cleanly from 512px `[cx, cy, size]` measurements using `k = 96 / 512 = 0.1875`.
 */
export const CREATURE_SOCKETS: Record<CreatureClassId, ClassSocketMap> = {
  gravorn: buildClassSocketMap({
    crown: [274, 38, 152],
    eyes: [290, 94, 98],
    mantle: [256, 144, 500],
    armLeft: [100, 342, 150],
    armRight: [422, 340, 150],
    tail: [78, 334, 215],
  }),
  emberoth: buildClassSocketMap({
    crown: [306, 74, 132],
    eyes: [324, 114, 76],
    mantle: [236, 188, 350],
    armLeft: [120, 270, 126],
    armRight: [406, 282, 126],
    tail: [126, 332, 215],
  }),
  briaroth: buildClassSocketMap({
    crown: [282, 126, 136],
    eyes: [298, 176, 94],
    mantle: [256, 250, 440],
    armLeft: [120, 362, 130],
    armRight: [394, 356, 130],
    tail: [104, 352, 200],
  }),
  thalune: buildClassSocketMap({
    crown: [258, 108, 116],
    eyes: [268, 142, 76],
    mantle: [252, 210, 255],
    armLeft: [196, 304, 88],
    armRight: [314, 300, 88],
    tail: [182, 318, 195],
  }),
  noctharn: buildClassSocketMap({
    crown: [262, 42, 114],
    eyes: [268, 78, 76],
    mantle: [252, 156, 265],
    armLeft: [200, 266, 86],
    armRight: [312, 266, 86],
    tail: [182, 298, 195],
  }),
  zephyrn: buildClassSocketMap({
    crown: [264, 126, 106],
    eyes: [276, 166, 72],
    mantle: [246, 222, 245],
    armLeft: [176, 294, 80],
    armRight: [336, 286, 80],
    tail: [176, 302, 185],
  }),
  wanderyn: buildClassSocketMap({
    crown: [268, 184, 118],
    eyes: [286, 232, 94],
    mantle: [248, 302, 240],
    armLeft: [176, 376, 84],
    armRight: [328, 364, 84],
    tail: [164, 390, 175],
  }),
};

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
}

/** Mirrors a horizontal layer offset cleanly around the 96-unit canvas center when facing left. */
function mirrorLayerX(x: number, width: number, flipX: boolean): number {
  return flipX ? CREATURE_NATIVE_SIZE - x - width : x;
}

/**
 * Builds the sorted CreatureLayer[] stack for a creature from its classId and genetic parts.
 * Guarantees canonical z-order:
 * shadow(0) < tail(10) < mantleBack(14) < body(20) < mantleFront(30) < armLeft(31) < armRight(32) < eyes(40) < crown(41).
 */
export function buildCreatureLayers(
  classId: string,
  parts: readonly CreaturePartSpec[],
  options?: { includeShadow?: boolean; facing?: "right" | "left" },
): CreatureLayer[] {
  const sockets = getClassSockets(classId);
  const flipX = options?.facing === "left";
  const layers: CreatureLayer[] = [];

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

  const bodyWidth = sockets.body.width ?? CREATURE_NATIVE_SIZE;
  const bodyHeight = sockets.body.height ?? CREATURE_NATIVE_SIZE;
  layers.push({
    id: "body",
    src: resolveCreatureBodyPath(classId),
    x: mirrorLayerX(sockets.body.x, bodyWidth, flipX),
    y: sockets.body.y,
    zIndex: CREATURE_Z_ORDER.body,
    width: bodyWidth,
    height: bodyHeight,
    flipX,
  });

  for (const p of parts) {
    const assetKey = p.artAssetKey?.trim() || p.skillId;
    const explicitPartSrc = p.rarePartArtUrl?.trim() || p.partArtUrl?.trim() || p.artUrl?.trim() || "";
    if (p.part === "mantle") {
      const backSocket = sockets.mantleBack;
      const backW = backSocket.width ?? CREATURE_NATIVE_SIZE;
      const backH = backSocket.height ?? CREATURE_NATIVE_SIZE;
      const explicitBackSrc = p.backArtUrl?.trim() || "";

      if (p.hasBackLayer || explicitBackSrc) {
        layers.push({
          id: `mantleBack-${p.skillId}`,
          src: explicitBackSrc || resolveCreatureMantleBackPath(p.classId, assetKey),
          x: mirrorLayerX(backSocket.x, backW, flipX),
          y: backSocket.y,
          zIndex: CREATURE_Z_ORDER.mantleBack - 2,
          width: backW,
          height: backH,
          flipX,
          ex: p.ex,
        });
      }

      // Cel-shaded mantles render behind the body (z=14) so capes and wings frame every class's shoulders cleanly.
      layers.push({
        id: `mantle-${p.skillId}`,
        src: explicitPartSrc || resolveCreaturePartPath(p.classId, "mantle", assetKey),
        x: mirrorLayerX(backSocket.x, backW, flipX),
        y: backSocket.y,
        zIndex: CREATURE_Z_ORDER.mantleBack,
        width: backW,
        height: backH,
        flipX,
        ex: p.ex,
      });
      continue;
    }

    if (p.part === "arms") {
      const leftSrc = p.artUrlLeft?.trim() || "";
      const rightSrc = p.artUrlRight?.trim() || "";

      // Single unsplit server arms URL (no per-hand URLs): preserve the single-picture arms socket path (#536).
      if (explicitPartSrc && !leftSrc && !rightSrc) {
        const armsSocket = sockets.arms;
        const armsW = armsSocket.width ?? CREATURE_NATIVE_SIZE;
        const armsH = armsSocket.height ?? CREATURE_NATIVE_SIZE;
        layers.push({
          id: `arms-${p.skillId}`,
          src: explicitPartSrc,
          x: mirrorLayerX(armsSocket.x, armsW, flipX),
          y: armsSocket.y,
          zIndex: CREATURE_Z_ORDER.arms,
          width: armsW,
          height: armsH,
          flipX,
          ex: p.ex,
        });
        continue;
      }

      // Split cel-shaded left/right hand gauntlets (#523, #536):
      // Mount each hand picture onto its own armLeft / armRight socket with mirrorLayerX symmetry.
      const hasSidedUrl = Boolean(leftSrc || rightSrc);
      const unsplitFallback = explicitPartSrc || resolveCreaturePartPath(p.classId, "arms", assetKey);

      const leftSocket = sockets.armLeft;
      const leftW = leftSocket.width ?? CREATURE_NATIVE_SIZE;
      const leftH = leftSocket.height ?? CREATURE_NATIVE_SIZE;
      const resolvedLeftSrc =
        leftSrc || (hasSidedUrl && explicitPartSrc ? explicitPartSrc : resolveCreatureArmLeftPath(p.classId, assetKey));
      layers.push({
        id: `armLeft-${p.skillId}`,
        src: resolvedLeftSrc,
        ...(hasSidedUrl
          ? explicitPartSrc && resolvedLeftSrc !== explicitPartSrc
            ? { fallbackSrc: explicitPartSrc }
            : {}
          : { fallbackSrc: unsplitFallback }),
        x: mirrorLayerX(leftSocket.x, leftW, flipX),
        y: leftSocket.y,
        zIndex: CREATURE_Z_ORDER.armLeft,
        width: leftW,
        height: leftH,
        flipX,
        ex: p.ex,
      });

      const rightSocket = sockets.armRight;
      const rightW = rightSocket.width ?? CREATURE_NATIVE_SIZE;
      const rightH = rightSocket.height ?? CREATURE_NATIVE_SIZE;
      const resolvedRightSrc =
        rightSrc || (hasSidedUrl && explicitPartSrc ? explicitPartSrc : resolveCreatureArmRightPath(p.classId, assetKey));
      layers.push({
        id: `armRight-${p.skillId}`,
        src: resolvedRightSrc,
        ...(hasSidedUrl
          ? explicitPartSrc && resolvedRightSrc !== explicitPartSrc
            ? { fallbackSrc: explicitPartSrc }
            : {}
          : { fallbackSrc: unsplitFallback }),
        x: mirrorLayerX(rightSocket.x, rightW, flipX),
        y: rightSocket.y,
        zIndex: CREATURE_Z_ORDER.armRight,
        width: rightW,
        height: rightH,
        flipX,
        ex: p.ex,
      });
      continue;
    }

    const socket = sockets[p.part];
    const width = socket.width ?? CREATURE_NATIVE_SIZE;
    const height = socket.height ?? CREATURE_NATIVE_SIZE;
    layers.push({
      id: `${p.part}-${p.skillId}`,
      src: explicitPartSrc || resolveCreaturePartPath(p.classId, p.part, assetKey),
      x: mirrorLayerX(socket.x, width, flipX),
      y: socket.y,
      zIndex: socket.zIndex,
      width,
      height,
      flipX,
      ex: p.ex,
    });
  }

  return layers.sort((a, b) => a.zIndex - b.zIndex);
}
