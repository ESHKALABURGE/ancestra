// Where everybody stands in a family tree, and how a branch bends. Only places and shapes: who is related to whom, and
// how far away, comes from the server. Row 0 is the creature that was opened, and every row is a generation away from it.
import { randomIndex, seededRandom } from "../../../../packages/game-rules/src/random.ts";

/** Somebody in the tree, seen from the creature that was opened. */
export interface TreeNode {
  id: string;
  /** Who comes next, going away from the opened creature: the parents, or in the other direction the children. */
  next: readonly string[];
  /** Generations away, on the longest line. */
  most: number;
}
export type Tree = ReadonlyMap<string, TreeNode>;

export interface Spot {
  id: string;
  /** In columns, from the left edge of the tree. */
  x: number;
  /** In rows. A generation that nobody shown is in takes no row. */
  row: number;
}
export interface Branch {
  /** The one nearer to the opened creature, and the one further away. */
  near: string;
  far: string;
}
export interface Layout {
  spots: Map<string, Spot>;
  branches: Branch[];
  columns: number;
  /** The generation each row stands for. */
  rows: number[];
}

/** The longest line from the opened creature to somebody, both ends included. Empty when there is none. */
export function lineTo(tree: Tree, root: string, id: string): string[] {
  const line: string[] = [];
  let here = tree.get(id);
  while (here && here.id !== root) {
    line.unshift(here.id);
    const { id: far, most } = here;
    here = [...tree.values()].find((one) => one.most === most - 1 && one.next.includes(far));
  }
  return here ? [root, ...line] : [];
}

/** Everybody to be reached from here, without itself. */
export function beyond(tree: Tree, id: string): Set<string> {
  const found = new Set<string>();
  const waiting = [...(tree.get(id)?.next ?? [])];
  for (let one = waiting.pop(); one !== undefined; one = waiting.pop()) {
    if (found.has(one) || !tree.has(one)) continue;
    found.add(one);
    waiting.push(...tree.get(one)!.next);
  }
  return found;
}

/** How many are still folded away behind somebody who is shown. */
export function foldedBehind(tree: Tree, { spots }: Pick<Layout, "spots">, id: string): number {
  let folded = 0;
  for (const one of beyond(tree, id)) if (!spots.has(one)) folded += 1;
  return folded;
}

const SWEEPS = 16;

/** Moves everybody in a row as near to their wish as the others let them, in their order and one column apart. */
export function spread(wishes: readonly number[], weights: readonly number[] = wishes.map(() => 1)): number[] {
  // Whoever would stand too close becomes one block, which takes the best place for all of them together.
  const blocks: { place: number; weight: number; from: number; count: number }[] = [];
  wishes.forEach((wish, index) => {
    let block = { place: wish - index, weight: weights[index]!, from: index, count: 1 };
    for (let last = blocks.at(-1); last && last.place > block.place; last = blocks.at(-1)) {
      blocks.pop();
      const weight = last.weight + block.weight;
      block = { place: (last.place * last.weight + block.place * block.weight) / weight, weight, from: last.from, count: last.count + block.count };
    }
    blocks.push(block);
  });
  return blocks.flatMap(({ place, from, count }) => Array.from({ length: count }, (_, index) => place + from + index));
}

/**
 * The tree with these creatures unfolded. `main` is one line through it, which stays in the middle and swings from side
 * to side like a tap root, with whoever joins it on the other side.
 */
export function layOut(tree: Tree, root: string, open: ReadonlySet<string>, main: readonly string[] = []): Layout {
  const shown = new Set([root]);
  const waiting = [root];
  for (let id = waiting.shift(); id !== undefined; id = waiting.shift()) {
    if (id !== root && !open.has(id)) continue;
    for (const next of tree.get(id)?.next ?? []) {
      if (shown.has(next) || !tree.has(next)) continue;
      shown.add(next);
      waiting.push(next);
    }
  }
  const at = (id: string) => tree.get(id)!;
  const rows = [...new Set([...shown].map((id) => at(id).most))].sort((a, b) => a - b);
  const rowNumber = new Map(rows.map((most, row) => [most, row]));
  const rowOf = (id: string) => rowNumber.get(at(id).most)!;

  const branches: Branch[] = [...shown].flatMap((near) => at(near).next.filter((far) => shown.has(far)).map((far) => ({ near, far })));
  // Everybody hangs on one branch, the one from the nearest row. Every other branch to them is drawn, but moves nobody.
  const onMain = new Set(main);
  const holder = new Map<string, string>();
  for (const { near, far } of branches) {
    const before = holder.get(far);
    if (before === undefined || at(near).most > at(before).most || (at(near).most === at(before).most && onMain.has(near) && !onMain.has(before))) holder.set(far, near);
  }
  const held = new Map<string, string[]>();
  for (const [far, near] of holder) held.set(near, [...(held.get(near) ?? []), far]);
  for (const [near, list] of held) {
    list.sort((a, b) => at(near).next.indexOf(a) - at(near).next.indexOf(b));
    const line = list.find((id) => onMain.has(id) && onMain.has(near));
    if (line === undefined) continue;
    const others = list.filter((id) => id !== line);
    const left = rowOf(near) % 2 ? Math.floor(others.length / 2) : Math.ceil(others.length / 2);
    held.set(near, [...others.slice(0, left), line, ...others.slice(left)]);
  }

  const inRow: string[][] = rows.map(() => []);
  const visit = (id: string) => {
    inRow[rowOf(id)]!.push(id);
    held.get(id)?.forEach(visit);
  };
  visit(root);

  const x = new Map<string, number>();
  for (const row of inRow) row.forEach((id, index) => x.set(id, index - (row.length - 1) / 2));
  const place = (row: readonly string[], wish: (id: string) => number) =>
    spread(row.map(wish), row.map((id) => (onMain.has(id) ? 4 : 1))).forEach((column, index) => x.set(row[index]!, column));
  const under = (id: string) => {
    const near = holder.get(id);
    if (near === undefined) return x.get(id)!;
    const list = held.get(near)!;
    return x.get(near)! + list.indexOf(id) - (list.length - 1) / 2;
  };
  const over = (id: string) => {
    const list = held.get(id);
    return list ? list.reduce((sum, one) => sum + x.get(one)!, 0) / list.length : x.get(id)!;
  };
  for (let sweep = 0; sweep < SWEEPS; sweep += 1) {
    for (const row of inRow.slice(1)) place(row, under);
    for (const row of [...inRow].reverse()) place(row, over);
  }
  const first = Math.min(...x.values());
  const last = Math.max(...x.values());

  const spots = new Map<string, Spot>();
  for (const id of shown) spots.set(id, { id, x: x.get(id)! - first, row: rowOf(id) });
  return { spots, branches, columns: last - first + 1, rows };
}

/** Never more creatures at the start than this, however wide the screen is. */
const MOST_AT_START = 60;

/** What is unfolded when the tree opens: the main line, and then as much as fits next to each other, the nearest first. */
export function openAtStart(tree: Tree, root: string, main: readonly string[], columns: number): Set<string> {
  const open = new Set([root, ...main]);
  const near = [...tree.values()].filter(({ id, next }) => !open.has(id) && next.length > 0).sort((a, b) => a.most - b.most);
  let now = layOut(tree, root, open, main);
  for (const { id } of near) {
    if (now.spots.size >= MOST_AT_START) break;
    if (!now.spots.has(id)) continue;
    open.add(id);
    const after = layOut(tree, root, open, main);
    if (after.columns > Math.max(columns, now.columns)) open.delete(id);
    else now = after;
  }
  return open;
}

export type Point = readonly [x: number, y: number];
export interface Limb {
  /** The outline of the branch, thick at the near end. */
  body: string;
  /** Its light side, and lines in its bark. */
  light: string;
  bark: string[];
  /** The line along its middle. */
  middle: string;
  /** Small side roots, as outlines. */
  twigs: string[];
  /** Where something can hang on it: a point for each share of the way. */
  point: (share: number) => Point;
}

const STEPS = 14;
const tidy = (value: number) => Math.round(value * 10) / 10;
const seedOf = (text: string) => [...text].reduce((seed, sign) => (Math.imul(seed, 31) + sign.charCodeAt(0)) | 0, 7);

/** A soft line through points. */
function through(points: readonly Point[]): string {
  const at = (index: number) => points[Math.max(0, Math.min(points.length - 1, index))]!;
  const parts = points.slice(1).map((end, index) => {
    const [before, start, after] = [at(index - 1), at(index), at(index + 2)];
    return `C${[start[0] + (end[0] - before[0]) / 6, start[1] + (end[1] - before[1]) / 6, end[0] - (after[0] - start[0]) / 6, end[1] - (after[1] - start[1]) / 6, end[0], end[1]].map(tidy).join(" ")}`;
  });
  return `M${tidy(at(0)[0])} ${tidy(at(0)[1])}${parts.join("")}`;
}

/** A line with a width, as an outline. */
function outline(points: readonly Point[], halves: readonly number[], shift = 0): string {
  const sides = points.map((point, index): readonly [Point, Point] => {
    const [a, b] = [points[Math.max(0, index - 1)]!, points[Math.min(points.length - 1, index + 1)]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    const [half, move] = [halves[index]!, halves[index]! * shift];
    return [
      [point[0] + nx * (half + move), point[1] + ny * (half + move)],
      [point[0] - nx * (half - move), point[1] - ny * (half - move)],
    ];
  });
  const back = sides.map(([, right]) => right).reverse();
  return `${through(sides.map(([left]) => left))}L${through(back).slice(1)}Z`;
}

/** One branch between two places. The same name always bends the same way. */
export function limb(from: Point, to: Point, thick: number, thin: number, name: string): Limb {
  const random = seededRandom(seedOf(name));
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const sway = (random() - 0.5) * Math.min(26, Math.abs(dy) * 0.16);
  const phase = random() * Math.PI;
  const point = (share: number): Point => {
    const [a, b, c, d] = [(1 - share) ** 3, 3 * (1 - share) ** 2 * share, 3 * (1 - share) * share ** 2, share ** 3];
    const still = Math.sin(Math.PI * share);
    return [
      a * from[0] + b * (from[0] + dx * 0.06) + c * (to[0] - dx * 0.1) + d * to[0] + still * (sway + Math.sin(share * 9 + phase) * 2.4),
      a * from[1] + b * (from[1] + dy * 0.42) + c * (to[1] - dy * 0.46) + d * to[1],
    ];
  };
  const points = Array.from({ length: STEPS + 1 }, (_, index) => point(index / STEPS));
  const halves = points.map((_, index) => ((thick + (thin - thick) * (index / STEPS) ** 0.7) / 2) * (0.92 + random() * 0.2));
  const bark = [-0.55, 0.05, 0.5].slice(0, thick > 12 ? 3 : 2).map((side) =>
    through(points.slice(1, -1).map((one, index): Point => [one[0] + halves[index + 1]! * (side + (random() - 0.5) * 0.3), one[1]])),
  );
  const twigs = Array.from({ length: thick > 9 ? 2 + randomIndex(random, 2) : 1 }, () => {
    const start = point(0.3 + random() * 0.5);
    const side = random() < 0.5 ? -1 : 1;
    const long = 16 + random() * 20;
    const down = Math.sign(dy) || 1;
    const line = [0, 0.35, 0.7, 1].map((share): Point => [start[0] + side * long * share ** 0.8, start[1] + down * long * (0.35 * share + 0.75 * share ** 2)]);
    return outline(line, [thin * 0.32, thin * 0.2, thin * 0.11, 0.3]);
  });
  return { body: outline(points, halves), light: outline(points, halves.map((half) => half * 0.42), -0.85), bark, middle: through(points), twigs, point };
}
