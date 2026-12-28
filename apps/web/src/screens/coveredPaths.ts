// Where the covered paths of the skill map run. They stand for skills nobody knows yet, so there is nothing to read in
// them. Everything comes from one rule and fixed numbers: the map looks the same for everybody and each time. When the
// server sends one more skill, one covered path less is left.
import type { Point } from "./skillMap";

/** The skills there are and the covered paths together. */
export const ALL_PATHS = 19;

/** What a path ends in: a closed seal, a larger place half under roots, two smaller places, or nothing to be seen. */
export type CoveredEnd = "seal" | "gate" | "fork" | "lost";

export interface CoveredPlace {
  at: Point;
  size: number;
  kind: "worn" | "lid" | "seal" | "gate";
  /** Which of the carvings it has. */
  look: number;
}
export interface CoveredPath {
  seed: number;
  /** The path itself first, then what leaves it. */
  lines: Point[][];
  places: CoveredPlace[];
}

/** The same numbers for the same seed, always. */
export function numbersFrom(seed: number): () => number {
  let state = (seed * 2654435761 + 1013904223) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mix = Math.imul(state ^ (state >>> 15), state | 1);
    mix ^= mix + Math.imul(mix ^ (mix >>> 7), mix | 61);
    return ((mix ^ (mix >>> 14)) >>> 0) / 4294967296;
  };
}

const TURN = Math.PI * 2;
const between = (a: number, b: number, share: number) => a + (b - a) * share;
/** From one direction on to the next, always the same way round. */
const onward = (from: number, to: number) => from + ((((to - from) % TURN) + TURN) % TURN || TURN);

/** A soft line through a few points, with a point about every ten steps. */
function through(points: readonly Point[]): Point[] {
  const line: Point[] = [];
  for (let index = 0; index < points.length - 1; index++) {
    const [a, b, c, d] = [points[index - 1] ?? points[index]!, points[index]!, points[index + 1]!, points[index + 2] ?? points[index + 1]!];
    const steps = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 10));
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const curve = (axis: 0 | 1) =>
        0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3);
      line.push([curve(0), curve(1)]);
    }
  }
  return [...line, points.at(-1)!];
}

/** How many paths go into each gap between two skills: the widest gap gets the next one. */
export function shareOut(gaps: readonly number[], count: number): number[] {
  const shares = gaps.map(() => 0);
  for (let left = count; left > 0; left--) {
    const room = gaps.map((gap, index) => gap / (shares[index]! + 1));
    shares[room.indexOf(Math.max(...room))]!++;
  }
  return shares;
}

/** What a path ends in, by its place in a gap. One that has a gap to itself has the room for a larger end. */
const ENDS_ALONE: readonly CoveredEnd[] = ["gate", "fork", "seal", "fork"];
const ENDS_TOGETHER: readonly CoveredEnd[] = ["fork", "lost", "gate", "seal", "seal", "lost"];

/** The covered paths between the skills of a map that reaches this far to the side and up. */
export function coveredPaths(arms: readonly { hub: Point; goal: Point }[], [wide, high]: Point): CoveredPath[] {
  const round = arms
    .map(({ hub, goal }) => ({ hub, turn: Math.atan2(goal[1] / high, goal[0] / wide), seen: Math.atan2(goal[1], goal[0]) }))
    .sort((a, b) => a.seen - b.seen);
  if (round.length === 0) return [];
  const gaps = round.map((arm, index) => onward(arm.seen, round[(index + 1) % round.length]!.seen) - arm.seen);
  const shares = shareOut(gaps, Math.max(0, ALL_PATHS - arms.length));
  let seed = 0;
  return round.flatMap((arm, index) => {
    const next = round[(index + 1) % round.length]!;
    const [near, nearNext] = [Math.atan2(arm.hub[1], arm.hub[0]), Math.atan2(next.hub[1], next.hub[0])];
    return Array.from({ length: shares[index]! }, (_, place) => {
      const share = (place + 1) / (shares[index]! + 1);
      return onePath(++seed, {
        near: between(near, onward(near, nearNext), share),
        out: between(Math.hypot(...arm.hub), Math.hypot(...next.hub), share),
        // Clear of the skills on both sides, whose own lines are widest half way.
        far: between(arm.turn, onward(arm.turn, next.turn), 0.14 + share * 0.72),
        long: shares[index]! === 1 || place % 2 === 0,
        kind: shares[index]! === 1 ? ENDS_ALONE[seed % ENDS_ALONE.length]! : ENDS_TOGETHER[(place + index) % ENDS_TOGETHER.length]!,
        reach: [wide, high],
      });
    });
  });
}

function onePath(seed: number, { near, out, far, long, kind, reach: [wide, high] }: { near: number; out: number; far: number; long: boolean; kind: CoveredEnd; reach: Point }): CoveredPath {
  const next = numbersFrom(seed);
  const any = (from: number, to: number) => between(from, to, next());
  const length = long ? any(0.93, 1.03) : any(0.62, 0.74);
  const end: Point = [Math.cos(far) * wide * length, Math.sin(far) * high * length];
  const via: Point = [Math.cos(near) * out, Math.sin(near) * out];
  const start: Point = [Math.cos(near) * 96, Math.sin(near) * 96];
  const [dx, dy] = [end[0] - via[0], end[1] - via[1]];
  const span = Math.hypot(dx, dy);
  const sway = (long && kind === "gate" ? 0.5 : 1) * any(0.05, 0.12) * (next() < 0.5 ? -1 : 1);
  const bend = (along: number, off: number): Point => [via[0] + dx * along - dy * off, via[1] + dy * along + dx * off];
  const trunk = through([start, via, bend(0.36, sway), bend(0.7, -sway * 0.7), end]);
  const lines = [trunk];
  const places: CoveredPlace[] = [];
  const heading = (at: number) => {
    const [a, b] = [trunk[Math.max(0, at - 2)]!, trunk[Math.min(trunk.length - 1, at + 2)]!];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };
  const look = () => Math.floor(next() * 1000);
  /** A smaller path that leaves this one. */
  const twig = (from: number, turn: number, far: number, place: CoveredPlace["kind"] | null, size: number) => {
    const [x, y] = trunk[from]!;
    const way = heading(from);
    const tip: Point = [x + Math.cos(way + turn) * far, y + Math.sin(way + turn) * far];
    lines.push(through([[x, y], [x + Math.cos(way + turn * 0.55) * far * 0.45, y + Math.sin(way + turn * 0.55) * far * 0.45], tip]));
    if (place) places.push({ at: tip, size, kind: place, look: look() });
  };

  const last = trunk.length - 1;
  if (kind === "seal") places.push({ at: end, size: any(40, 54), kind: "seal", look: seed });
  if (kind === "gate") places.push({ at: end, size: any(70, 84), kind: "gate", look: seed });
  if (kind === "fork") {
    const side = next() < 0.5 ? 1 : -1;
    twig(last, side * any(0.5, 0.8), any(75, 110), "seal", any(26, 33));
    twig(last, -side * any(0.55, 0.85), any(50, 90), "worn", any(17, 21));
  }
  // The worn places on the way, further apart than those of the real skills.
  const first = trunk.findIndex(([x, y]) => Math.hypot(x, y) > out + 70);
  const stop = kind === "gate" ? 13 : kind === "seal" ? 9 : 4;
  for (let at = first + Math.round(any(0, 5)); at < last - stop; at += Math.round(any(9, 15))) places.push({ at: trunk[at]!, size: any(13, 18), kind: next() < 0.3 ? "lid" : "worn", look: look() });
  if (span > 240 && next() < 0.6) twig(Math.round(last * any(0.55, 0.72)), (next() < 0.5 ? 1 : -1) * any(0.7, 1), any(60, 105), next() < 0.7 ? "worn" : null, any(13, 18));
  return { seed, lines, places };
}

/** Whether there is a covered path at this spot of the map. */
export const isCovered = (paths: readonly CoveredPath[], [x, y]: Point): boolean =>
  paths.some(({ lines, places }) => places.some(({ at, size }) => Math.hypot(at[0] - x, at[1] - y) < size * 1.15) || lines.some((line) => line.some(([px, py]) => Math.hypot(px - x, py - y) < 15)));
