// How a creature acts, in poses and moments (docs/design/art-rig.md §4). Only numbers: Puppet.tsx plays them.
//
// Everything is written for a creature that looks to the right. One that looks to the left is the same puppet, mirrored.
// Nothing here knows a skill by its name. A move is put together from two things: what kind of move it is, which the
// whole body does, and the part it belongs to, which leads. So a new skill moves well without a line of its own.
import type { CreaturePartSlot } from "../creatureRegistry";
import type { Nature } from "./bodyJoints";
import type { Bone } from "./bones";
import { movement } from "./movement";

/** How one bone stands. Places are in percent of the whole picture, turns in degrees, clockwise. Left out means as painted. */
export interface Turn {
  x?: number;
  y?: number;
  turn?: number;
  /** Leans over its pin like a tree in the wind, without lifting the feet. Forward is more than 0. */
  lean?: number;
  /** Stretched or squashed. A `wide` below 0 is the other side of the paper. */
  wide?: number;
  tall?: number;
  /** How much of it can be seen. */
  seen?: number;
}
export type Pose = Partial<Record<Bone, Turn>>;

/** How a creature stands while nothing happens. */
export type Stance = "calm" | "weary" | "stunned" | "down";

export const STANCES: Record<Stance, Pose> = {
  calm: {},
  weary: { root: { lean: 2.5, tall: 0.985 }, head: { turn: 5, y: 0.4 }, armLeft: { turn: 3 }, armRight: { turn: 3 } },
  stunned: { root: { lean: -2, tall: 0.985 }, head: { turn: 11, y: 0.6 }, armLeft: { turn: 5 }, armRight: { turn: 4 }, eyes: { tall: 0.45 }, tail: { turn: -8 } },
  // It has sunk down and sleeps. Nothing lies broken on the ground.
  down: {
    root: { x: -3, turn: 5, lean: 7, tall: 0.77, wide: 1.05 },
    head: { turn: 17, y: 3.4, x: 1.2 },
    armLeft: { turn: 9 },
    armRight: { turn: 12 },
    mantle: { tall: 0.92, wide: 1.04 },
    tail: { turn: -16 },
    eyes: { tall: 0.15 },
    crown: { turn: 4 },
  },
};

/** A mask of stone or leaves does not close like an eye: it is hardly squeezed. */
export function behindMask(pose: Pose): Pose {
  return pose.eyes ? { ...pose, eyes: { ...pose.eyes, tall: Math.max(0.86, Math.min(1.12, pose.eyes.tall ?? 1)) } } : pose;
}

/** The pose of a stance on one body. What floats comes down to the ground when it is beaten. */
export const standing = (stance: Stance, { float }: Pick<Nature, "float">): Pose => {
  const pose = stance === "down" && float ? { ...STANCES.down, root: { ...STANCES.down.root, y: 5 } } : STANCES[stance];
  return movement.kind === "whole" ? { root: pose.root } : pose;
};

/** What kind of move it is, whoever makes it and whatever it is called. */
export type MoveKind =
  /** One blow, a blow at everybody, many small blows. */
  | "strike"
  | "sweep"
  | "flurry"
  /** Something bad for a foe that does no damage at once. */
  | "hex"
  /** Good for its own side: mending, protecting, waking up strength, hiding, and calling the foes to itself. */
  | "mend"
  | "guard"
  | "rouse"
  | "hide"
  | "taunt";

const HELPS: ReadonlySet<MoveKind> = new Set(["mend", "guard", "rouse", "hide", "taunt"]);

/** Where the other one stands, as seen by a creature that looks to the right: a step of length one. Left out means straight ahead. */
export interface Way {
  x: number;
  y: number;
}

export type Act = {
  /** A new one is played once. */
  key: string;
  /** When it hits, in milliseconds from now. For something that is not a blow: when it begins. */
  at: number;
} & (
  | { name: "move"; kind: MoveKind; part: CreaturePartSlot | null; toward?: Way }
  | { name: "hurt"; force: number; hits: number; toward?: Way }
  | { name: "blessed" | "hexed" | "flinch" | "rest" | "cheer" }
);

/** A moment of a move: how everything stands, and how it gets there from the moment before. */
export interface Moment {
  at: number;
  pose: Pose;
  ease?: string;
}

const OUT = "cubic-bezier(0.22, 0.8, 0.32, 1)";
const IN = "cubic-bezier(0.6, 0.02, 0.9, 0.5)";
const BOTH = "cubic-bezier(0.45, 0, 0.35, 1)";

/* ---------- poses ---------- */

const NONE: Required<Turn> = { x: 0, y: 0, turn: 0, lean: 0, wide: 1, tall: 1, seen: 1 };
const bonesOf = (...poses: Pose[]) => [...new Set(poses.flatMap((pose) => Object.keys(pose) as Bone[]))];

/** One pose on top of another: places and turns are added, stretching is multiplied. */
export function together(...poses: Pose[]): Pose {
  return Object.fromEntries(
    bonesOf(...poses).map((bone) => {
      const turns = poses.map((pose) => ({ ...NONE, ...pose[bone] }));
      const add = (key: "x" | "y" | "turn" | "lean") => turns.reduce((sum, turn) => sum + turn[key], 0);
      const times = (key: "wide" | "tall" | "seen") => turns.reduce((product, turn) => product * turn[key], 1);
      return [bone, { x: add("x"), y: add("y"), turn: add("turn"), lean: add("lean"), wide: times("wide"), tall: times("tall"), seen: times("seen") }];
    }),
  );
}

/** More or less of a pose. A body that shows its other side does so whole. */
export function much(pose: Pose, amount: number, forward = amount): Pose {
  return Object.fromEntries(
    Object.entries(pose).map(([bone, turn]) => {
      const { x, y, turn: angle, lean, wide, tall, seen } = { ...NONE, ...turn };
      const side = wide < 0 ? -1 : 1;
      return [bone, { x: x * forward, y: y * amount, turn: angle * amount, lean: lean * amount, wide: side * (1 + (Math.abs(wide) - 1) * amount), tall: 1 + (tall - 1) * amount, seen }];
    }),
  );
}

/** An arm turns no further than its shoulder lets it without showing where it was cut, and a head no further than its neck. */
const FURTHEST = { armLeft: [-100, 125], armRight: [-100, 22], head: [-14, 17] } as const;
export function within(pose: Pose, { reach }: Pick<Nature, "reach">): Pose {
  const kept = { ...pose };
  for (const bone of ["armLeft", "armRight", "head"] as const) {
    const turn = pose[bone];
    if (!turn?.turn) continue;
    const [least, most] = FURTHEST[bone];
    const angle = turn.turn * (bone === "head" ? 1 : reach);
    kept[bone] = { ...turn, turn: Math.max(least, Math.min(most, angle)) };
  }
  return kept;
}

/** The same pose, with its way forward and back turned to where the other one stands: up or down, when the teams stand in rows. */
export function aimed(pose: Pose, way: Way | undefined): Pose {
  if (!way || !pose.root) return pose;
  const { x = 0, y = 0, lean = 0 } = pose.root;
  return { ...pose, root: { ...pose.root, x: x * way.x, y: y + x * way.y, lean: lean * way.x } };
}

/* ---------- acting ---------- */

/** Winding up, the hit, and where it swings on to. */
interface Lead {
  wind: Pose;
  hit: Pose;
  after?: Pose;
  /** How long the hit is held, in milliseconds, when that is not the usual blink. */
  hold?: number;
}

const HOLD = 95;

/** Going at a foe: the part leads and the body follows. */
const ATTACKS: Record<CreaturePartSlot | "plain", Lead> = {
  // The plain attack is a shove with the shoulder.
  plain: {
    wind: { root: { x: -3, lean: -5, tall: 0.96, wide: 1.02 }, head: { turn: 4 }, armLeft: { turn: 26 }, armRight: { turn: 10 }, tail: { turn: -8 } },
    hit: { root: { x: 14, lean: 11 }, head: { turn: -4 }, armLeft: { turn: -34 }, armRight: { turn: 14 }, tail: { turn: 14 }, mantle: { turn: 4 } },
  },
  arms: {
    wind: { root: { x: -3.5, lean: -7, tall: 0.97, wide: 1.02 }, head: { turn: -4 }, armLeft: { turn: 58 }, armRight: { turn: 24 }, tail: { turn: -8 }, mantle: { turn: 2 } },
    hit: { root: { x: 10, lean: 9, tall: 1.01 }, head: { turn: 6 }, armLeft: { turn: -88 }, armRight: { turn: -42 }, tail: { turn: 14 }, mantle: { turn: 5, wide: 1.05 } },
    after: { root: { x: 10.5, lean: 10 }, head: { turn: 7 }, armLeft: { turn: -72 }, armRight: { turn: -30 }, tail: { turn: 17 }, mantle: { turn: 6, wide: 1.06 } },
  },
  // It turns its back, as paper does, and the tail comes round.
  tail: {
    wind: { root: { x: 1, lean: -5, tall: 0.96, wide: -1 }, head: { turn: 5 }, armLeft: { turn: 16 }, armRight: { turn: -16 }, tail: { turn: 62 }, mantle: { turn: 3 } },
    hit: { root: { x: 9, lean: 4, wide: -1.02 }, head: { turn: -6 }, armLeft: { turn: -22 }, armRight: { turn: 14 }, tail: { turn: -24, wide: 1.1 }, mantle: { turn: -5, wide: 1.08 } },
    after: { root: { x: 9, lean: 4, wide: -1 }, head: { turn: -4 }, armLeft: { turn: -18 }, armRight: { turn: 10 }, tail: { turn: -34 }, mantle: { turn: -6 } },
    hold: 130,
  },
  crown: {
    wind: { root: { x: -4, lean: -8, tall: 0.97 }, head: { turn: -13, x: -0.5 }, armLeft: { turn: -14 }, armRight: { turn: -12 }, tail: { turn: -10 } },
    hit: { root: { x: 13, lean: 15, tall: 0.97 }, head: { turn: 15, x: 1.6, y: 0.8 }, armLeft: { turn: 40 }, armRight: { turn: 24 }, tail: { turn: 18 }, mantle: { turn: 7, wide: 1.05 }, crown: { turn: 2 } },
  },
  eyes: {
    wind: { root: { x: -1.5, lean: -3, tall: 0.975 }, head: { turn: 6 }, armLeft: { turn: 6 }, armRight: { turn: 4 }, eyes: { tall: 0.3 } },
    hit: { root: { x: 6, lean: 11 }, head: { turn: 6, x: 1.6 }, armLeft: { turn: 26 }, armRight: { turn: -20 }, eyes: { tall: 1.34, wide: 1.12 }, tail: { turn: 12 }, mantle: { wide: 1.05 } },
    hold: 360,
  },
  mantle: {
    wind: { root: { x: -1.5, lean: 3, tall: 0.94, wide: 1.02 }, head: { turn: 8 }, armLeft: { turn: -26 }, armRight: { turn: 22 }, mantle: { wide: 0.78, tall: 0.96 }, tail: { turn: -8 } },
    hit: { root: { x: 5, y: -2.5, lean: 3, tall: 1.03 }, head: { turn: -8 }, armLeft: { turn: 44 }, armRight: { turn: -40 }, mantle: { wide: 1.3, tall: 1.14, y: -1 }, tail: { turn: 16 } },
    hold: 220,
  },
};

/** What the part does when it helps: nothing is thrown at anybody. */
const GIFTS: Record<CreaturePartSlot | "plain", Lead> = {
  plain: { wind: {}, hit: { armLeft: { turn: 24 }, armRight: { turn: -24 } } },
  arms: { wind: { armLeft: { turn: -16 }, armRight: { turn: 14 } }, hit: { armLeft: { turn: 104 }, armRight: { turn: -84 } }, after: { armLeft: { turn: 92 }, armRight: { turn: -74 } } },
  tail: { wind: { tail: { turn: -16 } }, hit: { tail: { turn: 40 }, armLeft: { turn: 12 }, armRight: { turn: -12 } }, after: { tail: { turn: 14 }, armLeft: { turn: 12 }, armRight: { turn: -12 } } },
  crown: { wind: { head: { turn: 14, y: 0.8 } }, hit: { head: { turn: -7, y: -0.6 }, crown: { y: -1.4 }, armLeft: { turn: 14 }, armRight: { turn: -14 } } },
  eyes: { wind: { eyes: { tall: 0.15 }, head: { turn: 5 } }, hit: { eyes: { tall: 1.25, wide: 1.06 }, armLeft: { turn: 14 }, armRight: { turn: -14 } } },
  mantle: { wind: { mantle: { wide: 0.86 } }, hit: { mantle: { wide: 1.22, tall: 1.08, y: -0.6 }, armLeft: { turn: 28 }, armRight: { turn: -28 } }, after: { mantle: { wide: 1.14, tall: 1.05 }, armLeft: { turn: 24 }, armRight: { turn: -24 } } },
};

/** What the whole body does for each kind of help. */
const HELP: Record<"mend" | "guard" | "rouse" | "hide" | "taunt", Lead> = {
  mend: { wind: { root: { tall: 0.965, wide: 1.01 }, head: { turn: 5 } }, hit: { root: { y: -2.4, tall: 1.035, wide: 0.99 }, head: { turn: -8 } } },
  guard: {
    wind: { root: { tall: 1.02 }, head: { turn: -4 } },
    hit: { root: { tall: 0.935, wide: 1.035, lean: -2 }, head: { turn: 7, y: 1 }, armLeft: { turn: -44 }, armRight: { turn: -6 }, mantle: { wide: 1.08 } },
    hold: 260,
  },
  rouse: { wind: { root: { tall: 0.93, wide: 1.03 }, head: { turn: 9 }, armLeft: { turn: -8 }, armRight: { turn: 8 } }, hit: { root: { y: -4, tall: 1.05, wide: 0.985 }, head: { turn: -10 }, armLeft: { turn: 12 }, armRight: { turn: -12 } } },
  hide: { wind: { root: { tall: 0.97 }, head: { turn: 6 } }, hit: { root: { tall: 0.95, wide: 0.9, seen: 0.22 }, head: { turn: 10 }, armLeft: { turn: -26 }, armRight: { turn: 10 }, mantle: { wide: 1.1 } }, hold: 200 },
  taunt: { wind: { root: { x: -2, lean: -4, tall: 0.96 }, head: { turn: 8 } }, hit: { root: { x: 5, lean: 5, tall: 1.03 }, head: { turn: -13 }, armLeft: { turn: 46 }, armRight: { turn: -44 }, tail: { turn: 16 } }, hold: 260 },
};

/** Two blows to the left and the right, for a move that hits many times. */
const jabs = (lead: Lead): Pose[] => [
  lead.hit,
  together(much(lead.wind, 0.35), { root: { x: 6 }, armRight: { turn: -58 } }),
  together(much(lead.hit, 0.9), { root: { x: 1.5 } }),
];
/** How far the blows of one move lie apart on the stage. The painted effects keep the same time (vfx/BattleVfxCanvas.tsx). */
const JAB = 173;

function moveMoments(kind: MoveKind, part: CreaturePartSlot | null, hitAt: number, nature: Nature): Moment[] {
  const { swing, travel } = nature;
  const helps = HELPS.has(kind);
  const gift = GIFTS[part ?? "plain"];
  const body = helps ? HELP[kind as keyof typeof HELP] : null;
  const attack = ATTACKS[part ?? "plain"];
  const less = kind === "hex" ? 0.8 : 1;
  const lead: Lead = body
    ? { wind: together(body.wind, gift.wind), hit: together(body.hit, gift.hit), after: together(body.hit, gift.after ?? gift.hit), hold: body.hold ?? 160 }
    : { wind: much(attack.wind, less), hit: much(attack.hit, less, less * 0.5), after: much(attack.after ?? attack.hit, less, less * 0.5), hold: attack.hold };
  if (!body && kind !== "hex") Object.assign(lead, { hit: attack.hit, after: attack.after ?? attack.hit });
  const sized = (pose: Pose, amount = 1) => much(pose, swing * amount, travel * amount);

  const strike = Math.min(helps ? nature.strike * 1.5 : nature.strike, hitAt * 0.45);
  const wound = hitAt - strike;
  const moments: Moment[] = [
    { at: 0, pose: {} },
    // Slowly back, and a last bit further: the breath before the blow. A tail move turns round only here.
    { at: wound * 0.55, pose: part === "tail" && !helps ? together(sized(lead.wind, 0.6), { root: { wide: -1 } }) : sized(lead.wind, 0.88), ease: OUT },
    { at: wound, pose: sized(lead.wind), ease: BOTH },
  ];
  let last = hitAt;
  if (kind === "flurry" && part !== "tail") {
    jabs(lead).forEach((pose, index) => {
      last = hitAt + index * JAB;
      moments.push({ at: last, pose: sized(pose), ease: index === 0 ? IN : BOTH });
    });
  } else {
    moments.push({ at: hitAt, pose: sized(lead.hit), ease: helps ? BOTH : IN });
  }
  // A blow at everybody swings through.
  const through = kind === "sweep" ? together(lead.after ?? lead.hit, part === "arms" ? { root: { lean: 3 }, armLeft: { turn: -34 }, armRight: { turn: 40 } } : { root: { lean: 2 } }) : (lead.after ?? lead.hit);
  const held = last + (kind === "sweep" ? Math.max(170, lead.hold ?? 0) : (lead.hold ?? HOLD));
  moments.push({ at: held, pose: sized(through), ease: OUT });
  if (part === "tail" && !helps) {
    moments.push({ at: held + 260, pose: together(sized(much(lead.hit, 0.25)), { root: { wide: -1 } }), ease: BOTH });
    moments.push({ at: held + 500, pose: much({ root: { tall: 0.98 }, tail: { turn: -12 } }, swing), ease: BOTH });
  } else {
    // A little too far on the way home, as something with weight does.
    moments.push({ at: held + 380, pose: much(sized(lead.wind), helps ? 0.1 : 0.16), ease: BOTH });
  }
  moments.push({ at: held + (part === "tail" && !helps ? 620 : 600), pose: {}, ease: BOTH });
  return moments;
}

/* ---------- what happens to it ---------- */

const BACK: Pose = {
  root: { x: -8, lean: -11, tall: 0.965, wide: 1.02 },
  head: { turn: -13, x: -0.6 },
  armLeft: { turn: -28 },
  armRight: { turn: -34 },
  tail: { turn: -18 },
  mantle: { turn: -5, wide: 0.94 },
  eyes: { tall: 0.2 },
};

function hurtMoments(force: number, hits: number, nature: Nature): Moment[] {
  const size = force * (0.55 + 0.45 * nature.swing) * nature.travel;
  const moments: Moment[] = [{ at: 0, pose: {} }];
  for (let hit = 0; hit < hits; hit += 1) {
    const at = hit * JAB;
    if (hit > 0) moments.push({ at, pose: much(BACK, size * 0.45), ease: OUT });
    moments.push({ at: at + 65, pose: much(BACK, size * (hit === hits - 1 ? 1 : 0.8)), ease: OUT });
  }
  const last = (hits - 1) * JAB;
  moments.push(
    { at: last + 230, pose: together(much(BACK, size * 0.5), { head: { turn: 9 }, armLeft: { turn: 12 }, armRight: { turn: 14 } }), ease: BOTH },
    { at: last + 460, pose: { root: { x: 1, lean: 2.5, tall: 0.985 }, head: { turn: 4 }, armLeft: { turn: 5 }, tail: { turn: 5 } }, ease: BOTH },
    { at: last + 720, pose: {}, ease: BOTH },
  );
  return moments;
}

const BLESSED: Moment[] = [
  { at: 0, pose: {} },
  { at: 330, pose: { root: { y: -2.6, tall: 1.04, wide: 0.985 }, head: { turn: -9, y: -0.4 }, armLeft: { turn: 20 }, armRight: { turn: -20 }, eyes: { tall: 0.1 }, mantle: { wide: 1.07 }, tail: { turn: 14 } }, ease: OUT },
  { at: 640, pose: { root: { y: -2, tall: 1.03 }, head: { turn: -7 }, armLeft: { turn: 16 }, armRight: { turn: -16 }, eyes: { tall: 0.1 }, mantle: { wide: 1.05 }, tail: { turn: 4 } }, ease: BOTH },
  { at: 1050, pose: {}, ease: BOTH },
];

/** Something bad creeps into it: it shivers and droops. */
const HEXED: Moment[] = [
  { at: 0, pose: {} },
  ...[1, -1, 0.9, -0.8, 0.6, -0.4].map((side, index): Moment => ({
    at: 70 + index * 75,
    pose: { root: { x: side * 1.6, lean: -side * 1.5, tall: 0.97 }, head: { turn: 5 + side * 4 }, armLeft: { turn: 6 + side * 5 }, armRight: { turn: 4 - side * 5 }, eyes: { tall: 0.4 }, tail: { turn: side * 7 } },
    ease: BOTH,
  })),
  { at: 760, pose: {}, ease: BOTH },
];

/** A burn or a poison bites as its turn begins. */
const FLINCH: Moment[] = [
  { at: 0, pose: {} },
  { at: 90, pose: { root: { x: -1.6, lean: -4, tall: 0.965 }, head: { turn: -7 }, armLeft: { turn: -9 }, armRight: { turn: -10 }, eyes: { tall: 0.2 }, tail: { turn: -8 } }, ease: OUT },
  { at: 420, pose: {}, ease: BOTH },
];

/** It lets go, closes its eyes, and breathes in deep. As long as Rest takes (FIGHT_PACE.rest). */
const RESTING: Moment[] = [
  { at: 0, pose: {} },
  { at: 290, pose: { root: { tall: 0.925, wide: 1.03 }, head: { turn: 10, y: 0.8 }, armLeft: { turn: 7 }, armRight: { turn: 6 }, eyes: { tall: 0.15 }, mantle: { tall: 0.97, wide: 1.03 }, tail: { turn: -12 } }, ease: BOTH },
  { at: 430, pose: { root: { tall: 0.925, wide: 1.03 }, head: { turn: 10, y: 0.8 }, armLeft: { turn: 7 }, armRight: { turn: 6 }, eyes: { tall: 0.15 }, mantle: { tall: 0.97, wide: 1.03 }, tail: { turn: -10 } } },
  { at: 700, pose: { root: { tall: 1.035, wide: 0.99, y: -0.6 }, head: { turn: -7 }, armLeft: { turn: 14 }, armRight: { turn: -14 }, eyes: { tall: 0.15 }, mantle: { wide: 1.05 }, tail: { turn: 10 } }, ease: BOTH },
  { at: 900, pose: {}, ease: BOTH },
];

/** Its strength leaves it: thrown back, it tries to stay up, and sinks down. Nobody hits it again. */
const FALL: Moment[] = [
  { at: 0, pose: {} },
  { at: 75, pose: BACK, ease: OUT },
  { at: 340, pose: { root: { x: -5, lean: -2, tall: 0.975 }, head: { turn: -3 }, armLeft: { turn: 8 }, armRight: { turn: 4 }, eyes: { tall: 0.5 }, tail: { turn: -6 } }, ease: BOTH },
  { at: 600, pose: { root: { x: -3, lean: -5, tall: 0.97 }, head: { turn: -8 }, armLeft: { turn: 2 }, armRight: { turn: 0 }, eyes: { tall: 0.35 } }, ease: BOTH },
  { at: 930, pose: together(STANCES.down, { root: { tall: 0.94, turn: 2 } }), ease: IN },
  { at: 1130, pose: STANCES.down, ease: OUT },
];

const JUMP: Pose = { root: { y: -7.5, tall: 1.05, wide: 0.98 }, head: { turn: -10 }, armLeft: { turn: 122 }, armRight: { turn: -96 }, tail: { turn: 24 }, mantle: { wide: 1.12, tall: 1.06 }, eyes: { tall: 0.12 } };
const LAND: Pose = { root: { tall: 0.93, wide: 1.035 }, head: { turn: 5 }, armLeft: { turn: 72 }, armRight: { turn: -58 }, tail: { turn: -8 }, eyes: { tall: 0.12 } };
const cheerMoments = ({ swing }: Nature): Moment[] => [
  { at: 0, pose: {} },
  { at: 170, pose: much(LAND, 0.9), ease: BOTH },
  { at: 400, pose: much(JUMP, swing), ease: OUT },
  { at: 610, pose: LAND, ease: IN },
  { at: 840, pose: much(JUMP, swing * 0.8), ease: OUT },
  { at: 1040, pose: LAND, ease: IN },
  { at: 1300, pose: { armLeft: { turn: 30 }, armRight: { turn: -26 }, head: { turn: -5 } }, ease: OUT },
  { at: 1700, pose: {}, ease: BOTH },
];

/* ---------- ready to play ---------- */

export interface Play {
  /** When it begins, from now, and how long it takes. */
  delay: number;
  length: number;
  moments: Moment[];
}

/** An act of a body, moment by moment. It ends as the creature stands after it. */
export function playOf(act: Act | "fall", nature: Nature, stance: Stance, masked = false): Play {
  const [delay, moments] = ((): readonly [number, Moment[]] => {
    if (act === "fall") return [0, FALL];
    switch (act.name) {
      case "move":
        return [0, moveMoments(act.kind, act.part, act.at, nature)];
      case "hurt":
        return [act.at, hurtMoments(act.force, Math.max(1, Math.min(4, act.hits)), nature)];
      case "blessed":
        return [act.at, BLESSED];
      case "hexed":
        return [act.at, HEXED];
      case "flinch":
        return [act.at, FLINCH];
      case "rest":
        return [act.at, RESTING];
      case "cheer":
        return [act.at, cheerMoments(nature)];
    }
  })();
  const stand = standing(stance, nature);
  const see = masked ? behindMask : (pose: Pose) => pose;
  const way = act !== "fall" && (act.name === "move" || act.name === "hurt") ? act.toward : undefined;
  return { delay, length: moments[moments.length - 1].at, moments: moments.map((moment, index) => ({ ...moment, pose: see(index === moments.length - 1 ? stand : aimed(within(moment.pose, nature), way)) })) };
}

const round = (value: number) => Math.round(value * 1000) / 1000;
/** A pose of one bone as a CSS transform. The same functions in the same order each time, so that one runs into the next. */
export function transformOf(turn: Turn | undefined): string {
  const { x, y, turn: angle, lean, wide, tall } = { ...NONE, ...turn };
  return `translate(${round(x)}%, ${round(y)}%) rotate(${round(angle)}deg) skewX(${round(-lean)}deg) scale(${round(wide)}, ${round(tall)})`;
}

/** What hangs loose comes a little later than the body, in milliseconds. The part that leads does not wait. */
const LAG: Partial<Record<Bone, number>> = { tail: 60, mantle: 45, crown: 35 };

/** The keyframes of one bone, or nothing for one that stands still all the time. */
export function keyframesOf({ moments, length }: Play, bone: Bone, leads: boolean): Keyframe[] | null {
  if (movement.kind === "whole" && bone !== "root") return null;
  if (moments.every(({ pose }) => transformOf(pose[bone]) === transformOf(undefined) && (pose[bone]?.seen ?? 1) === 1)) return null;
  const fades = moments.some(({ pose }) => (pose[bone]?.seen ?? 1) !== 1);
  const lag = leads ? 0 : (LAG[bone] ?? 0);
  return moments.map(({ at, pose }, index) => {
    const isEnd = index === 0 || index === moments.length - 1;
    return {
      offset: round(Math.min(1, (isEnd ? at : Math.min(at + lag, length - 1)) / length)),
      transform: transformOf(pose[bone]),
      ...(fades ? { opacity: pose[bone]?.seen ?? 1 } : {}),
      // In a keyframe the ease belongs to the way to the next one.
      easing: moments[index + 1]?.ease ?? "linear",
    };
  });
}
