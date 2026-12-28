// Which piece of a creature hangs on which pin: the drawn layers, sorted into bones (docs/design/art-rig.md §4).
import { partFit, type Point } from "../creatureFit";
import type { CreatureLayer } from "../CreatureLayers";
import { CREATURE_ART_CANVAS_SIZE, CREATURE_Z_ORDER, getBodyFit, getClassMeta } from "../creatureRegistry";
import { BODY_JOINTS, type BodyJoints, type Joint } from "./bodyJoints";

/** Everything that can turn. `crown` and `eyes` sit on the head, and all of them on the body as a whole, the `root`. */
export const BONES = ["root", "tail", "mantle", "armLeft", "armRight", "head", "crown", "eyes"] as const;
export type Bone = (typeof BONES)[number];

/** Layers next to each other that move together. A bone can be in more than one: the back of a crown is behind the head. */
export interface Limb {
  key: string;
  /** Nothing for the trunk, which only goes along with the whole body. */
  bone: Exclude<Bone, "root" | "crown" | "eyes"> | null;
  /** What moves on its own on the head. */
  inner: "crown" | "eyes" | null;
  zIndex: number;
  layers: CreatureLayer[];
  /** The layers whose sparkle it carries, for an EX part. */
  sparkles: CreatureLayer[];
}

const BONE_OF: Record<string, Pick<Limb, "bone" | "inner">> = {
  tail: { bone: "tail", inner: null },
  mantle: { bone: "mantle", inner: null },
  mantleBack: { bone: "mantle", inner: null },
  mantleFront: { bone: "mantle", inner: null },
  armLeft: { bone: "armLeft", inner: null },
  armRight: { bone: "armRight", inner: null },
  eyesSkin: { bone: "head", inner: null },
  eyes: { bone: "head", inner: "eyes" },
  eyesFar: { bone: "head", inner: "eyes" },
  crown: { bone: "head", inner: "crown" },
  crownBack: { bone: "head", inner: "crown" },
  bodyHead: { bone: "head", inner: null },
  bodyArmLeft: { bone: "armLeft", inner: null },
  bodyArmRight: { bone: "armRight", inner: null },
};

/* ---------- cutting the body ---------- */

const area = (points: readonly Point[]): number =>
  points.reduce((sum, [x, y], at) => {
    const [nextX, nextY] = points[(at + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0);
const n = (value: number): number => Math.round(value * 100) / 100;
/** One closed line. `along` says which way round it is drawn: a hole goes the other way than what is kept. */
const line = (points: readonly Point[], scale: number, along: boolean): string => {
  const round = area(points) > 0 === along ? points : [...points].reverse();
  return `M${round.map(([x, y]) => `${n(x * scale)} ${n(y * scale)}`).join("L")}Z`;
};
const disc = ([x, y]: Point, round: number, scale: number): string => {
  const r = n(round * scale);
  return `M${n((x - round) * scale)} ${n(y * scale)}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
};
const pinned = ({ pin, round }: Joint, scale: number): string => (round ? disc(pin, round, scale) : "");
const EDGE: readonly Point[] = [[-40, -40], [CREATURE_ART_CANVAS_SIZE + 40, -40], [CREATURE_ART_CANVAS_SIZE + 40, CREATURE_ART_CANVAS_SIZE + 40], [-40, CREATURE_ART_CANVAS_SIZE + 40]];

/** What is shown of the body picture for one piece, or for the trunk without the pieces, as a CSS `clip-path`. */
export const pieceClip = (joint: Joint, scale: number): string => `path("${line(joint.cut, scale, true)}${pinned(joint, scale)}")`;
export const trunkClip = (joints: readonly Joint[], scale: number): string =>
  `path("${line(EDGE, scale, true)}${joints.map((joint) => line(joint.gone ?? joint.cut, scale, false) + pinned(joint, scale) + (joint.behind ? disc(joint.behind.at, joint.behind.round, scale) : "")).join("")}")`;

export const jointsOf = (classId: string): BodyJoints => BODY_JOINTS[getClassMeta(classId).id];

/** The body picture in pieces. `boxSize` is how wide the whole picture is drawn. An arm in one picture for both hands stays uncut. */
function cutBody(body: CreatureLayer, joints: BodyJoints, boxSize: number, { arms, scarf }: { arms: boolean; scarf: boolean }): CreatureLayer[] {
  const scale = boxSize / CREATURE_ART_CANVAS_SIZE;
  const { mantleFront, body: trunk, armLeft, armRight, eyesSkin } = CREATURE_Z_ORDER;
  // Next to the parts they carry, so that they move as one. Under the front of a scarf, as they are painted.
  const at = (z: number) => (scarf ? Math.min(z, mantleFront - 1) : z);
  const pieces: (CreatureLayer & { joint: Joint })[] = [
    ...(arms
      ? [
          { ...body, id: "bodyArmLeft", zIndex: at(armLeft), joint: joints.armLeft },
          { ...body, id: "bodyArmRight", zIndex: at(armRight), joint: joints.armRight },
        ]
      : []),
    { ...body, id: "bodyHead", zIndex: at(eyesSkin), joint: joints.head },
  ];
  return [
    { ...body, zIndex: trunk, clip: trunkClip(pieces.map(({ joint }) => joint), scale) },
    ...pieces.map(({ joint, ...piece }) => ({ ...piece, clip: pieceClip(joint, scale) })),
  ];
}

const nameOf = ({ id }: CreatureLayer): string => /^([A-Za-z]+?)\d*(?:-|$)/.exec(id)?.[1] ?? id;

/** The layers of a creature that looks to the right, from the back to the front, as limbs that can move. */
export function limbsOf(classId: string, layers: readonly CreatureLayer[], boxSize: number, hidden: ReadonlySet<string> = new Set()): Limb[] {
  const joints = jointsOf(classId);
  const has = (name: string) => layers.some((layer) => nameOf(layer) === name);
  // One picture of both arms lies flat over the whole body: then the painted arms hang still as well.
  const flat = layers.some((layer) => /^arm/.test(layer.id) && (layer.width ?? 0) >= 96 && !layer.rotate && !layer.clip);
  const cut = layers.flatMap((layer) => (layer.id === "body" ? cutBody(layer, joints, boxSize, { arms: !flat, scarf: has("mantleFront") }) : [layer]));
  const place = (layer: CreatureLayer) => (flat && /^arm/.test(layer.id) ? { bone: null, inner: null } : (BONE_OF[nameOf(layer)] ?? { bone: null, inner: null }));
  // A painted arm goes under its glove, and the painted head under everything on it.
  const order = (layer: CreatureLayer) => layer.zIndex - (layer.id.startsWith("body") ? 0.5 : 0);

  const limbs: Limb[] = [];
  for (const layer of [...cut].sort((a, b) => order(a) - order(b))) {
    const { bone, inner } = place(layer);
    const last = limbs.at(-1);
    if (last && last.bone === bone && last.inner === inner) last.layers.push(layer);
    else limbs.push({ key: `${bone ?? "trunk"}-${inner ?? "all"}-${layer.id}`, bone, inner, zIndex: layer.zIndex, layers: [layer], sparkles: [] });
  }
  for (const layer of cut) {
    if (!layer.ex || layer.sparkle === false || hidden.has(layer.id)) continue;
    limbs.push({ key: `sparkle-${layer.id}`, ...place(layer), zIndex: CREATURE_Z_ORDER.ex, layers: [], sparkles: [layer] });
  }
  return limbs;
}

/** The pin of every bone, in the pixels of the body picture. */
export function pinsOf(classId: string, mantlePicture: string | null): Record<Bone, Point> {
  const joints = jointsOf(classId);
  const fit = getBodyFit(classId);
  const { near, far } = fit.eyes;
  return {
    root: joints.feet,
    head: joints.head.pin,
    armLeft: joints.armLeft.pin,
    armRight: joints.armRight.pin,
    mantle: fit[mantlePicture === null ? "neck" : partFit("mantle", mantlePicture).on].at,
    tail: fit.rump.at,
    crown: fit.brow.at,
    eyes: far ? [(near.at[0] + far.at[0]) / 2, near.at[1]] : near.at,
  };
}

/** A pin as a CSS `transform-origin` in the box of the creature. */
export const originOf = ([x, y]: Point): string => `${n((x / CREATURE_ART_CANVAS_SIZE) * 100)}% ${n((y / CREATURE_ART_CANVAS_SIZE) * 100)}%`;
