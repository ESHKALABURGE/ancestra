// Paints one covered path as worn relief: heights first, then light from the top left, as on everything else of the
// map. It only works out numbers, so it can be checked without a browser, and nothing is read back from a canvas.
import { numbersFrom, type CoveredPath, type CoveredPlace } from "./coveredPaths";
import type { Point } from "./skillMap";

const TILE = 256;
/** Soft clouds of light and dark that go on for ever, from 0 to 1. */
const CLOUDS = (() => {
  const next = numbersFrom(77);
  const tile = new Float32Array(TILE * TILE);
  let sum = 0;
  for (const [cells, weight] of [[8, 1], [16, 0.55], [32, 0.3], [64, 0.17]] as const) {
    const grid = Float32Array.from({ length: cells * cells }, next);
    const step = TILE / cells;
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const [gx, gy] = [Math.floor(x / step), Math.floor(y / step)];
        const [tx, ty] = [soft((x / step) % 1), soft((y / step) % 1)];
        const at = (dx: number, dy: number) => grid[((gy + dy) % cells) * cells + ((gx + dx) % cells)]!;
        tile[y * TILE + x]! += weight * (at(0, 0) * (1 - tx) * (1 - ty) + at(1, 0) * tx * (1 - ty) + at(0, 1) * (1 - tx) * ty + at(1, 1) * tx * ty);
      }
    }
    sum += weight;
  }
  // Pulled apart, because sums of clouds stay close to the middle.
  return tile.map((value) => Math.min(1, Math.max(0, (value / sum - 0.5) * 1.9 + 0.5)));
})();

function soft(t: number) {
  return t * t * (3 - 2 * t);
}
/** 0 below `from`, 1 above `to`, soft between. */
function rise(from: number, to: number, value: number) {
  return soft(Math.min(1, Math.max(0, (value - from) / (to - from))));
}

function cloud(x: number, y: number) {
  const [fx, fy] = [Math.floor(x), Math.floor(y)];
  const [tx, ty] = [x - fx, y - fy];
  const [x0, y0] = [fx & (TILE - 1), (fy & (TILE - 1)) * TILE];
  const [x1, y1] = [(fx + 1) & (TILE - 1), ((fy + 1) & (TILE - 1)) * TILE];
  return (CLOUDS[y0 + x0]! * (1 - tx) + CLOUDS[y0 + x1]! * tx) * (1 - ty) + (CLOUDS[y1 + x0]! * (1 - tx) + CLOUDS[y1 + x1]! * tx) * ty;
}

/** What lies on top at a spot. Stone lets the ground show through, the others have a colour of their own. */
const STONE = 0;
const METAL = 1;
const ROOT = 2;
const ROCK = 3;
const SLAB = 4;
const COLOURS: Record<number, readonly [number, number, number]> = {
  [METAL]: [92, 72, 47],
  [ROOT]: [70, 53, 39],
  [ROCK]: [86, 72, 60],
  [SLAB]: [82, 67, 54],
};

export interface Painted {
  /** The left top corner on the map, in the map's own measure. */
  x: number;
  y: number;
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
}

/** How far around a path something may lie. */
const ROOM = 46;

/** One path, painted with `scale` dots for each step of the map. */
export function paintCovered(path: CoveredPath, scale: number): Painted {
  const next = numbersFrom(path.seed * 131 + 5);
  const any = (from: number, to: number) => from + (to - from) * next();
  const all = [...path.lines.flat(), ...path.places.flatMap(({ at: [x, y], size }): Point[] => [[x - size * 1.8, y - size * 1.8], [x + size * 1.8, y + size * 1.8]])];
  const left = Math.floor(Math.min(...all.map(([x]) => x)) - ROOM);
  const top = Math.floor(Math.min(...all.map(([, y]) => y)) - ROOM);
  const width = Math.ceil((Math.max(...all.map(([x]) => x)) + ROOM - left) * scale);
  const height = Math.ceil((Math.max(...all.map(([, y]) => y)) + ROOM - top) * scale);
  const size = width * height;

  // How far every spot is from the path, and how far along the path it is.
  const away = new Float32Array(size).fill(99);
  const along = new Float32Array(size);
  const side = new Int8Array(size);
  let gone = 0;
  path.lines.forEach((line, which) => {
    for (let index = 0; index + 1 < line.length; index++) {
      const [ax, ay] = line[index]!;
      const [dx, dy] = [line[index + 1]![0] - ax, line[index + 1]![1] - ay];
      const long = Math.hypot(dx, dy) || 1;
      each([Math.min(ax, ax + dx), Math.min(ay, ay + dy), Math.max(ax, ax + dx), Math.max(ay, ay + dy)], 28, (x, y, spot) => {
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (long * long)));
        const far = Math.hypot(x - ax - dx * t, y - ay - dy * t) * (which ? 1.25 : 1);
        if (far >= away[spot]!) return;
        away[spot] = far;
        along[spot] = gone + t * long;
        side[spot] = dx * (y - ay) - dy * (x - ax) < 0 ? -1 : 1;
      });
      gone += long;
    }
    gone += 400;
  });

  function each([x0, y0, x1, y1]: readonly [number, number, number, number], room: number, visit: (x: number, y: number, spot: number) => void) {
    const [fromX, toX] = [Math.max(0, Math.floor((x0 - room - left) * scale)), Math.min(width - 1, Math.ceil((x1 + room - left) * scale))];
    const [fromY, toY] = [Math.max(0, Math.floor((y0 - room - top) * scale)), Math.min(height - 1, Math.ceil((y1 + room - top) * scale))];
    for (let py = fromY; py <= toY; py++) for (let px = fromX; px <= toX; px++) visit(left + px / scale, top + py / scale, py * width + px);
  }

  const high = new Float32Array(size);
  const what = new Uint8Array(size);
  const there = new Float32Array(size);

  // Two of three are an old road of slabs, of which some are gone. The others are a channel with a worn rim, and what is
  // left of a band of metal in it.
  const paved = path.seed % 3 !== 0;
  for (let py = 0, spot = 0; py < height; py++) {
    for (let px = 0; px < width; px++, spot++) {
      const raw = away[spot]!;
      if (raw >= 28) continue;
      const [x, y] = [left + px / scale, top + py / scale];
      const far = raw + (cloud(x * 1.9, y * 1.9) - 0.5) * 5.5 + (cloud(x * 0.6 + 90, y * 0.6) - 0.5) * 5;
      if (paved) {
        const step = along[spot]! / 24 + cloud(along[spot]! * 0.22, path.seed * 9) * 1.6 + (cloud(x * 1.1, y * 1.1 + 60) - 0.5) * 0.5;
        const slab = Math.floor(step);
        const joint = Math.min(step - slab, 1 - step + slab) * 22;
        const own = cloud(slab * 37.3 + path.seed * 11, slab * 53.7 + 9);
        // Some are two stones side by side, and of those one may be gone too.
        const cut = cloud(slab * 19.1 + 5, slab * 71.3 + path.seed) - 0.5;
        const twice = Math.abs(cut) > 0.13;
        const across = raw * side[spot]! - cut * 16 + (cloud(x * 1.3 + 30, y * 1.3) - 0.5) * 4;
        const stone = twice && across > 0 ? cloud(slab * 43.9, slab * 29.7 + path.seed * 5) : own;
        const lies = stone > 0.32 ? rise(1, -1.5, far - 11.5 - stone * 3.5) * rise(0.7, 3, joint) * (twice ? rise(0.5, 2.4, Math.abs(across)) : 1) : 0;
        high[spot] = -4.5 * rise(18, 12, far) + lies * (4 + stone * 6);
        there[spot] = rise(24, 14, far);
        if (lies > 0.3) what[spot] = SLAB;
        continue;
      }
      const deep = rise(10.5, 5.5, far);
      high[spot] = -7 * deep + 1.8 * Math.exp(-(((far - 13) / 3.2) ** 2));
      there[spot] = rise(22, 10, far);
      const band = rise(3.4, 2.4, raw + (cloud(x * 3, y * 3) - 0.5) * 1.4);
      if (band > 0.4 && cloud(along[spot]! * 0.45, path.seed * 31) > 0.46) {
        what[spot] = METAL;
        high[spot] = -4.2 + band * 2.2;
      }
    }
  }

  path.places.forEach(carve);

  function carve({ at: [cx, cy], size: r, kind, look }: CoveredPlace) {
    const own = numbersFrom(look * 17 + 3);
    const tilt = own() * Math.PI * 2;
    const blades = 5 + Math.floor(own() * 4);
    const spin = (own() < 0.5 ? -1 : 1) * (1.1 + own());
    const signs = Array.from({ length: 40 }, own);
    const strokes = Array.from({ length: kind === "worn" ? 2 + Math.floor(own() * 3) : 0 }, () => [own() * 6.3, (own() - 0.5) * 1.1, own() < 0.4 ? 0 : own() * 2.4 - 1.2, 0.35 + own() * 0.35] as const);
    const crack = own() * 6.3;
    const door = look % 3;
    each([cx, cy, cx, cy], r * 1.45, (x, y, spot) => {
      const [dx, dy] = [x - cx, y - cy];
      const rough = (cloud(x * 1.7 + 40, y * 1.7) - 0.5) * (kind === "gate" ? 7 : 4);
      const far = Math.hypot(dx, dy) + rough * 0.6;
      const part = far / r;
      if (part > 1.45) return;
      const turn = Math.atan2(dy, dx);
      const groove = (at: number, thick: number, deep: number) => deep * Math.exp(-(((far - at * r) / thick) ** 2));
      let level: number;
      let stuff = SLAB;
      if (kind === "worn") {
        level = 3.4 * rise(1.12, 0.98, part) - 7.5 * rise(0.82, 0.68, part);
        if (part > 0.8 && part < 1.02 && signs[Math.floor((turn + Math.PI) * 1.9)]! > 0.55) stuff = METAL;
        for (const [way, off, bow, long] of strokes) {
          const [u, v] = [(dx * Math.cos(way) + dy * Math.sin(way)) / r, (-dx * Math.sin(way) + dy * Math.cos(way)) / r];
          if (Math.abs(u) < long) level += 3.6 * Math.exp(-(((v - off * 0.4 - bow * (u * u - 0.1)) / 0.085) ** 2)) * rise(0.7, 0.55, part);
        }
      } else if (kind === "lid") {
        level = 2.6 * rise(1.15, 1.02, part) - groove(0.86, 1.7, 6) + 3.2 * rise(0.84, 0.3, part) * Number(part < 0.84);
        const cross = Math.min(Math.abs(Math.sin(turn - tilt)), Math.abs(Math.cos(turn - tilt))) * far;
        if (part < 0.8) {
          stuff = METAL;
          level -= 3.4 * Math.exp(-((cross / 1.7) ** 2)) * rise(0.78, 0.6, part);
        }
      } else {
        // A slab of its own, with rings, signs nobody can read between them, and a closed middle.
        level = 7 * rise(1.08, 0.98, part) - groove(0.93, 1.6, 3.4) - groove(0.68, 1.8, 4.2);
        if (part > 0.72 && part < 0.9) {
          const count = kind === "gate" ? 26 : 18;
          const place = ((turn + Math.PI) / (Math.PI * 2)) * count;
          const [cell, u] = [Math.floor(place), (place % 1) - 0.5];
          const v = (part - 0.81) / 0.09;
          const [a, b, c] = [signs[cell % 40]!, signs[(cell + 11) % 40]!, signs[(cell + 23) % 40]!];
          const line = (value: number) => 3.2 * Math.exp(-((value / 0.13) ** 2));
          if (Math.abs(u) < 0.36 && Math.abs(v) < 0.8 && a > 0.12) level -= Math.max(line(u - (a - 0.5) * 0.5), b > 0.4 ? line((v - (c - 0.5)) * 0.5 - u * (b - 0.6)) : 0, c > 0.6 ? line(Math.hypot(u, v * 0.5) - 0.24) : 0);
        }
        if (part < 0.64) {
          const inner = part / 0.64;
          level -= 2.4;
          if (door === 0) {
            // Blades that closed like an eye.
            const blade = Math.abs(((((turn - tilt + spin * Math.log(inner + 0.16)) / (Math.PI * 2)) * blades) % 1 + 1) % 1 - 0.5);
            level += 3.6 * rise(0, 0.32, 0.5 - blade) * (0.5 + inner * 0.5) + (inner < 0.16 ? 2 : 0);
          } else if (door === 1) {
            // Two halves of a door, with bars across.
            const [u, v] = [dx * Math.cos(tilt) + dy * Math.sin(tilt), -dx * Math.sin(tilt) + dy * Math.cos(tilt)];
            level += 2.6 - 6 * Math.exp(-((u / 1.5) ** 2));
            if (Math.abs(Math.abs(v) - r * 0.24) < r * 0.065) {
              stuff = METAL;
              level += 2.6;
            }
          } else {
            // A boss of metal in a star.
            const star = Math.abs(((turn - tilt) / (Math.PI * 2)) * blades - Math.round(((turn - tilt) / (Math.PI * 2)) * blades)) * 2;
            level += inner < 0.3 ? 5 * Math.sqrt(1 - (inner / 0.3) ** 2) + 1.4 : 3 * rise(0.62, 0.3, star + inner * 0.55);
            if (inner < 0.3) stuff = METAL;
          }
        }
        if (part > 0.955 && part < 1.0 && signs[Math.floor((turn + Math.PI) * 3)]! > 0.45) stuff = METAL;
        // The crack that goes through it, and a corner that is gone.
        const split = dx * Math.sin(crack) - dy * Math.cos(crack) + (cloud(x * 0.9, y * 0.9) - 0.5) * r * 0.55;
        const side = dx * Math.cos(crack) + dy * Math.sin(crack);
        if (side > -r * 0.5) level -= 5 * Math.exp(-((split / 1.6) ** 2)) * rise(-r * 0.5, 0, side);
        if (part < 1.08 && cloud(x * 0.42 + look * 9, y * 0.42) > 0.77 && part > 0.6) level -= 5;
      }
      const cover = rise(1.32, 1.02, part);
      const inside = rise(1.1, 1.0, part);
      high[spot] = high[spot]! * (1 - inside) + level * (inside > 0 ? 1 : cover) + (inside > 0 ? 0 : 0);
      there[spot] = Math.max(there[spot]!, cover);
      if (part < 1.06) what[spot] = stuff;
      else if (inside > 0) what[spot] = STONE;
    });
  }

  // What time laid over it: dust in the hollows, stones, and roots.
  for (let py = 0, spot = 0; py < height; py++) {
    for (let px = 0; px < width; px++, spot++) {
      if (!there[spot]) continue;
      const [x, y] = [left + px / scale, top + py / scale];
      const heap = -11 + 21 * rise(0.42, 0.86, cloud(x * 0.36 + path.seed * 13, y * 0.36 + 50));
      const level = heap + (cloud(x * 2.4, y * 2.4) - 0.5) * 2;
      high[spot]! += (cloud(x * 3.1, y * 3.1 + 70) - 0.5) * 2.2;
      if (level > high[spot]!) {
        const over = rise(0, 2.5, level - high[spot]!);
        high[spot] = high[spot]! * (1 - over) + (level * 0.35) * over;
        if (over > 0.55) what[spot] = STONE;
      }
    }
  }

  const biggest = [...path.places].sort((a, b) => b.size - a.size)[0];
  const heavy = biggest !== undefined && biggest.size > 60;
  const stones = Array.from({ length: 5 + Math.floor(next() * 5) + (heavy ? 7 : 0) }, (_, index) => {
    const line = path.lines[0]!;
    const base: Point = biggest && index % 2 === 0 ? biggest.at : line[Math.floor(line.length * any(0.35, 1)) % line.length]!;
    const way = any(0, 6.3);
    const far = base === biggest?.at ? biggest.size * any(0.75, 1.25) : any(6, 24);
    return { at: [base[0] + Math.cos(way) * far, base[1] + Math.sin(way) * far] as Point, r: any(4, heavy && index < 5 ? 19 : 11) };
  });
  for (const { at: [cx, cy], r } of stones) {
    const cuts = Array.from({ length: 9 }, (_, index) => {
      const way = (index / 9) * Math.PI * 2 + any(-0.3, 0.3);
      return [Math.cos(way), Math.sin(way), any(0.72, 1), any(0.5, 1.5)] as const;
    });
    const flat = any(0.55, 0.8);
    each([cx, cy, cx, cy], r * 1.5, (x, y, spot) => {
      const [dx, dy] = [(x - cx) / r, (y - cy) / r];
      let tall = flat;
      for (const [nx, ny, edge, steep] of cuts) tall = Math.min(tall, (edge - dx * nx - dy * ny) * steep);
      tall += (cloud(x * 2.2, y * 2.2) - 0.5) * 0.1;
      if (tall > 0) {
        high[spot] = Math.max(high[spot]!, 0) + tall * r * 0.9;
        what[spot] = ROCK;
        there[spot] = 1;
      } else if (tall > -0.5 && dx + dy > -0.4) {
        high[spot]! -= (0.5 + tall) * 4;
        there[spot] = Math.max(there[spot]!, 0.5 + tall);
      }
    });
  }

  // Roots come out of the dark, lie across the largest place and end thin.
  const root = (x: number, y: number, way: number, thick: number, depth: number) => {
    const bow = any(-0.035, 0.035);
    for (let step = 0; thick > 0.8; step++) {
      const [fromX, fromY, wide] = [x, y, thick];
      way += bow + any(-0.2, 0.2);
      x += Math.cos(way) * 7;
      y += Math.sin(way) * 7;
      thick -= any(0.04, 0.3);
      const come = depth ? 1 : rise(0, 7, step);
      const [dx, dy] = [x - fromX, y - fromY];
      each([Math.min(x, fromX), Math.min(y, fromY), Math.max(x, fromX), Math.max(y, fromY)], wide + 9, (sx, sy, spot) => {
        const t = Math.min(1, Math.max(0, ((sx - fromX) * dx + (sy - fromY) * dy) / 49));
        const thin = wide + (thick - wide) * t;
        const off = Math.hypot(sx - fromX - dx * t, sy - fromY - dy * t) + (cloud(sx * 2.2, sy * 2.2 + 20) - 0.5) * thin * 0.7;
        if (off < thin) {
          const tall = 4 * come + Math.sqrt(thin * thin - off * off) * 0.95 + (cloud(sx * 4.1 + sy, sy * 4.1 - sx) - 0.5) * 2.4;
          if (what[spot] !== ROOT || tall > high[spot]!) high[spot] = tall;
          what[spot] = ROOT;
          there[spot] = Math.max(there[spot]!, come);
        } else if (what[spot] !== ROOT) there[spot] = Math.max(there[spot]!, 0.8 * come * rise(thin + 9, thin, off));
      });
      if (depth < 2 && thick > 1.8 && step > 7 && next() < 0.11) root(x, y, way + (next() < 0.5 ? -1 : 1) * any(0.45, 0.95), thick * any(0.45, 0.7), depth + 1);
    }
  };
  if (biggest && (heavy || next() < 0.4)) {
    const out = Math.atan2(biggest.at[1], biggest.at[0]);
    for (let count = heavy ? 3 : 1; count > 0; count--) {
      const from = out + any(-1.5, 1.5);
      const [x, y] = [biggest.at[0] + Math.cos(from) * biggest.size * 1.75, biggest.at[1] + Math.sin(from) * biggest.size * 1.75];
      root(x, y, from + Math.PI + any(-0.55, 0.55), any(0.07, 0.105) * Math.min(76, biggest.size + 14), 0);
    }
  }

  // Light from the top left, and shadows that everything raised throws to the bottom right.
  const data = new Uint8ClampedArray(size * 4);
  const back = Math.max(1, Math.round(2.6 * scale));
  for (let py = 1; py < height - 1; py++) {
    for (let px = 1; px < width - 1; px++) {
      const spot = py * width + px;
      const here = there[spot]!;
      if (here < 0.01) continue;
      const slopeX = (high[spot + 1]! - high[spot - 1]!) * 0.5 * scale;
      const slopeY = (high[spot + width]! - high[spot - width]!) * 0.5 * scale;
      const lit = (slopeX * 0.62 + slopeY * 0.78 + 0.86) / Math.sqrt(slopeX * slopeX + slopeY * slopeY + 1) / 0.86;
      let dark = 0;
      for (let step = 1; step <= 4; step++) {
        const [sx, sy] = [px - step * back, py - step * back];
        if (sx >= 0 && sy >= 0) dark = Math.max(dark, Math.min(1, (high[sy * width + sx]! - high[spot]! - step * 2.6) / 7));
      }
      const [x, y] = [left + px / scale, top + py / scale];
      const grain = 0.84 + cloud(x * 2.7, y * 2.7) * 0.32;
      const kind = what[spot]!;
      const light = Math.max(0, lit) * (1 - dark * 0.6);
      const out = spot * 4;
      if (kind === STONE) {
        const change = light - 1 + Math.min(0, high[spot]!) * 0.045;
        if (change < 0) {
          data[out] = 4;
          data[out + 1] = 2;
          data[out + 2] = 2;
          data[out + 3] = Math.min(0.88, -change * 0.95) * here * 255;
        } else {
          data[out] = 190;
          data[out + 1] = 156;
          data[out + 2] = 116;
          data[out + 3] = Math.min(0.5, change * 0.5) * here * 255;
        }
      } else {
        const [r, g, b] = COLOURS[kind]!;
        const shade = (0.2 + light * 0.72) * grain * (kind === SLAB ? 1 + Math.min(0, high[spot]!) * 0.03 : 1);
        const shine = kind === METAL ? Math.max(0, lit - 1.05) * 150 : 0;
        // Old metal went green in places.
        const green = kind === METAL ? rise(0.5, 0.75, cloud(x * 0.8, y * 0.8 + 33)) * 0.45 : 0;
        data[out] = (r * (1 - green) + 62 * green) * shade + shine;
        data[out + 1] = (g * (1 - green) + 86 * green) * shade + shine * 0.8;
        data[out + 2] = (b * (1 - green) + 74 * green) * shade + shine * 0.5;
        data[out + 3] = (kind === SLAB ? 0.86 : 0.97) * here * 255;
      }
    }
  }
  return { x: left, y: top, width, height, data };
}

/** A sheet of thin mist: patches that end in nothing, and none in the middle, where the skills are. */
export function paintMist(width: number, height: number, from: number): Uint8ClampedArray<ArrayBuffer> {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0, out = 0; y < height; y++) {
    for (let x = 0; x < width; x++, out += 4) {
      const [u, v] = [(x / width) * 2 - 1, (y / height) * 2 - 1];
      const far = Math.hypot(u, v);
      const edge = rise(1, 0.8, Math.abs(u)) * rise(1, 0.8, Math.abs(v));
      const patch = rise(0.44, 0.95, cloud(x * 0.5 + from, y * 0.8 + from) * 0.75 + cloud(x * 1.7 + from, y * 2.3) * 0.25);
      data[out] = 150;
      data[out + 1] = 136;
      data[out + 2] = 122;
      data[out + 3] = 255 * patch * edge * rise(0.2, 0.62, far);
    }
  }
  return data;
}
