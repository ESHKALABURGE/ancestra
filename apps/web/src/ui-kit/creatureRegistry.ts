// Canonical creature class metadata, 5-part anatomy, z-order layers, and per-class anchor sockets (#39, D-23, D-83).
import type { CreatureLayer } from "./CreatureLayers";
import type { PixelIconName } from "./PixelIcon";
import { colors, CREATURE_NATIVE_SIZE } from "./tokens";

export const ROOT_CLASS_IDS = ["emberoth", "gravorn", "thalune", "zephyrn", "noctharn", "briaroth"] as const;
export type RootClassId = (typeof ROOT_CLASS_IDS)[number];

export const CREATURE_CLASS_IDS = [...ROOT_CLASS_IDS, "wanderyn"] as const;
export type CreatureClassId = (typeof CREATURE_CLASS_IDS)[number];

export const CREATURE_PART_SLOTS = ["crown", "eyes", "arms", "mantle", "tail"] as const;
export type CreaturePartSlot = (typeof CREATURE_PART_SLOTS)[number];

export function isRootClassId(id: string): id is RootClassId {
  return (ROOT_CLASS_IDS as readonly string[]).includes(id);
}

export function isCreatureClassId(id: string): id is CreatureClassId {
  return (CREATURE_CLASS_IDS as readonly string[]).includes(id);
}

/**
 * Canonical pixel-rig z-order stack (#39).
 * Arms strictly sit above mantleFront (31 > 30) so gauntlets and claws never clip behind cloaks or shells.
 */
export const CREATURE_Z_ORDER = {
  shadow: 0,
  tail: 10,
  mantleBack: 12,
  body: 20,
  mantleFront: 30,
  arms: 31,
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

/** Lore colours, pixel emblems, and elemental circle for the First Six + Wanderyn (docs/design/creatures.md). */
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
  mantle: { id: "mantle", label: "Mantle", roleHint: "Guards & shields", icon: "mantle", zIndex: CREATURE_Z_ORDER.mantleFront },
  tail: { id: "tail", label: "Tail", roleHint: "Speed & tricks", icon: "tail", zIndex: CREATURE_Z_ORDER.tail },
};

/**
 * Integer-only anchor socket on the 96×96 native creature canvas (docs/design/art-rig.md §2).
 * `x`/`y` are whole-pixel canvas offsets for full-canvas 96×96 layers; `anchorX`/`anchorY` mark the exact joint centre.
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
  "shadow" | "body" | "tail" | "mantleBack" | "mantleFront" | "arms" | "eyes" | "crown",
  CreatureSocket
>;

const baseSockets = (dx = 0, dy = 0): ClassSocketMap => ({
  shadow: { x: 0, y: 0, anchorX: 48, anchorY: 82, zIndex: CREATURE_Z_ORDER.shadow },
  tail: { x: dx, y: dy, anchorX: 24 + dx, anchorY: 60 + dy, zIndex: CREATURE_Z_ORDER.tail },
  mantleBack: { x: dx, y: dy, anchorX: 42 + dx, anchorY: 46 + dy, zIndex: CREATURE_Z_ORDER.mantleBack },
  body: { x: 0, y: 0, anchorX: 48, anchorY: 54, zIndex: CREATURE_Z_ORDER.body },
  mantleFront: { x: dx, y: dy, anchorX: 44 + dx, anchorY: 46 + dy, zIndex: CREATURE_Z_ORDER.mantleFront },
  arms: { x: dx, y: dy, anchorX: 54 + dx, anchorY: 56 + dy, zIndex: CREATURE_Z_ORDER.arms },
  eyes: { x: dx, y: dy, anchorX: 56 + dx, anchorY: 36 + dy, zIndex: CREATURE_Z_ORDER.eyes },
  crown: { x: dx, y: dy, anchorX: 50 + dx, anchorY: 22 + dy, zIndex: CREATURE_Z_ORDER.crown },
});

/** Per-class anchor socket map on the 96×96 pixel grid. All coordinates are whole integers (0/1,050 gap-verified by Codex-2 Astra Ultra). */
export const CREATURE_SOCKETS: Record<CreatureClassId, ClassSocketMap> = {
  emberoth: {
    ...baseSockets(0, 0),
    crown: { x: 2, y: -2, anchorX: 52, anchorY: 20, zIndex: CREATURE_Z_ORDER.crown },
    eyes: { x: -1, y: -6, anchorX: 55, anchorY: 30, zIndex: CREATURE_Z_ORDER.eyes },
    mantleBack: { x: -9, y: -4, anchorX: 33, anchorY: 42, zIndex: CREATURE_Z_ORDER.mantleBack },
    mantleFront: { x: -9, y: -4, anchorX: 35, anchorY: 42, zIndex: CREATURE_Z_ORDER.mantleFront },
    arms: { x: 4, y: -6, anchorX: 58, anchorY: 50, zIndex: CREATURE_Z_ORDER.arms },
    tail: { x: 1, y: 1, anchorX: 25, anchorY: 61, zIndex: CREATURE_Z_ORDER.tail },
  },
  gravorn: {
    ...baseSockets(0, -2),
    crown: { x: 0, y: -1, anchorX: 50, anchorY: 21, zIndex: CREATURE_Z_ORDER.crown },
    eyes: { x: -5, y: -3, anchorX: 51, anchorY: 33, zIndex: CREATURE_Z_ORDER.eyes },
    mantleBack: { x: -1, y: -2, anchorX: 41, anchorY: 44, zIndex: CREATURE_Z_ORDER.mantleBack },
    mantleFront: { x: -1, y: -2, anchorX: 43, anchorY: 44, zIndex: CREATURE_Z_ORDER.mantleFront },
    arms: { x: 2, y: 0, anchorX: 58, anchorY: 56, zIndex: CREATURE_Z_ORDER.arms },
    tail: { x: 2, y: 2, anchorX: 26, anchorY: 62, zIndex: CREATURE_Z_ORDER.tail },
  },
  thalune: {
    ...baseSockets(0, -1),
    crown: { x: 0, y: -2, anchorX: 50, anchorY: 20, zIndex: CREATURE_Z_ORDER.crown },
    eyes: { x: -6, y: -5, anchorX: 50, anchorY: 31, zIndex: CREATURE_Z_ORDER.eyes },
    arms: { x: -1, y: -6, anchorX: 53, anchorY: 50, zIndex: CREATURE_Z_ORDER.arms },
    tail: { x: -2, y: 0, anchorX: 22, anchorY: 60, zIndex: CREATURE_Z_ORDER.tail },
  },
  zephyrn: {
    ...baseSockets(2, -1),
    crown: { x: 14, y: 0, anchorX: 64, anchorY: 22, zIndex: CREATURE_Z_ORDER.crown },
    eyes: { x: 9, y: -4, anchorX: 65, anchorY: 32, zIndex: CREATURE_Z_ORDER.eyes },
    arms: { x: 1, y: -5, anchorX: 55, anchorY: 51, zIndex: CREATURE_Z_ORDER.arms },
    tail: { x: -1, y: -2, anchorX: 23, anchorY: 58, zIndex: CREATURE_Z_ORDER.tail },
  },
  noctharn: {
    ...baseSockets(1, 2),
    crown: { x: 10, y: 7, anchorX: 60, anchorY: 29, zIndex: CREATURE_Z_ORDER.crown },
    eyes: { x: 6, y: 5, anchorX: 62, anchorY: 41, zIndex: CREATURE_Z_ORDER.eyes },
    arms: { x: 1, y: 6, anchorX: 55, anchorY: 62, zIndex: CREATURE_Z_ORDER.arms },
    tail: { x: -3, y: 2, anchorX: 21, anchorY: 62, zIndex: CREATURE_Z_ORDER.tail },
  },
  briaroth: {
    ...baseSockets(0, 0),
    crown: { x: 0, y: -2, anchorX: 50, anchorY: 20, zIndex: CREATURE_Z_ORDER.crown },
    eyes: { x: -3, y: -4, anchorX: 53, anchorY: 32, zIndex: CREATURE_Z_ORDER.eyes },
    arms: { x: -2, y: -6, anchorX: 52, anchorY: 50, zIndex: CREATURE_Z_ORDER.arms },
    tail: { x: 2, y: 1, anchorX: 26, anchorY: 61, zIndex: CREATURE_Z_ORDER.tail },
  },
  wanderyn: {
    ...baseSockets(0, 0),
    eyes: { x: -6, y: -2, anchorX: 50, anchorY: 34, zIndex: CREATURE_Z_ORDER.eyes },
  },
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
}

/**
 * Builds the sorted CreatureLayer[] stack for a creature from its classId and genetic parts.
 * Guarantees canonical z-order: shadow(0) < tail(10) < mantleBack(12) < body(20) < mantleFront(30) < arms(31) < eyes(40) < crown(41).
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

  layers.push({
    id: "body",
    src: resolveCreatureBodyPath(classId),
    x: sockets.body.x,
    y: sockets.body.y,
    zIndex: CREATURE_Z_ORDER.body,
    width: sockets.body.width ?? CREATURE_NATIVE_SIZE,
    height: sockets.body.height ?? CREATURE_NATIVE_SIZE,
    flipX,
  });

  for (const p of parts) {
    if (p.part === "mantle") {
      if (p.hasBackLayer) {
        const backSocket = sockets.mantleBack;
        layers.push({
          id: `mantleBack-${p.skillId}`,
          src: resolveCreatureMantleBackPath(p.classId, p.skillId),
          x: flipX ? -backSocket.x : backSocket.x,
          y: backSocket.y,
          zIndex: CREATURE_Z_ORDER.mantleBack,
          width: backSocket.width ?? CREATURE_NATIVE_SIZE,
          height: backSocket.height ?? CREATURE_NATIVE_SIZE,
          flipX,
          ex: p.ex,
        });
      }
      const frontSocket = sockets.mantleFront;
      layers.push({
        id: `mantle-${p.skillId}`,
        src: resolveCreaturePartPath(p.classId, "mantle", p.skillId),
        x: flipX ? -frontSocket.x : frontSocket.x,
        y: frontSocket.y,
        zIndex: CREATURE_Z_ORDER.mantleFront,
        width: frontSocket.width ?? CREATURE_NATIVE_SIZE,
        height: frontSocket.height ?? CREATURE_NATIVE_SIZE,
        flipX,
        ex: p.ex,
      });
      continue;
    }

    const socket = sockets[p.part];
    layers.push({
      id: `${p.part}-${p.skillId}`,
      src: resolveCreaturePartPath(p.classId, p.part, p.skillId),
      x: flipX ? -socket.x : socket.x,
      y: socket.y,
      zIndex: socket.zIndex,
      width: socket.width ?? CREATURE_NATIVE_SIZE,
      height: socket.height ?? CREATURE_NATIVE_SIZE,
      flipX,
      ex: p.ex,
    });
  }

  return layers.sort((a, b) => a.zIndex - b.zIndex);
}
