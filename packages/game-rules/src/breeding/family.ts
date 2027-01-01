// Family trees: who a creature comes from, how many generations ago, who comes from it, and which parts it shares with
// each parent. Every creature saves its two parents (docs/design/breeding-ex.md 1.3), and everything here is worked out
// from that and from the genes. Nothing of it is saved.
import { BODY_PARTS, type BodyPart } from "../../../contracts/src/index.ts";

/** What is needed to find a creature's place in a family. */
export interface Relative {
  id: string;
  /** Both parents of a bred creature, and empty for any other. */
  parentIds: readonly string[];
}

/** Somebody in a creature's family. */
export interface Kin {
  id: string;
  side: "self" | "ancestor" | "descendant";
  /**
   * How many generations away, along the longest line between the two. A parent and a child are 1 away. The same
   * ancestor can be on several lines, and `fewest` is the shortest of them.
   */
  most: number;
  fewest: number;
}

/** Everybody `next` leads to from here, with how far away. Each step goes to somebody strictly older, or strictly younger. */
function along(start: string, side: Kin["side"], next: (id: string) => readonly string[]): Kin[] {
  // First who there is, and how many ways lead to each of them.
  const ways = new Map<string, number>([[start, 0]]);
  const waiting = [start];
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    for (const other of next(id)) {
      if (!ways.has(other)) waiting.push(other);
      ways.set(other, (ways.get(other) ?? 0) + 1);
    }
  }
  // Then the distances: somebody is done once every way to them has been walked, so nobody is looked at twice.
  const found = new Map<string, Kin>([[start, { id: start, side: "self", most: 0, fewest: 0 }]]);
  const ready = [start];
  const done: Kin[] = [];
  for (let id = ready.shift(); id !== undefined; id = ready.shift()) {
    const here = found.get(id)!;
    done.push(here);
    for (const other of next(id)) {
      const before = found.get(other);
      found.set(other, {
        id: other,
        side,
        most: Math.max(before?.most ?? 0, here.most + 1),
        fewest: Math.min(before?.fewest ?? Infinity, here.fewest + 1),
      });
      const left = ways.get(other)! - 1;
      ways.set(other, left);
      if (left === 0) ready.push(other);
    }
  }
  return done.slice(1);
}

/** The two parents, each once. */
const parentsOf = (one: Relative | undefined): string[] => [...new Set(one?.parentIds)];

/** The children of everybody, by the id of the parent. */
export function childrenOf(all: Iterable<Relative>): Map<string, string[]> {
  const children = new Map<string, string[]>();
  for (const one of all) {
    for (const parent of parentsOf(one)) children.set(parent, [...(children.get(parent) ?? []), one.id]);
  }
  return children;
}

/**
 * The whole family of one creature, nearest first: itself, everybody it comes from and everybody that comes from it.
 * A parent that is not in `all` is listed too, and its line stops there.
 */
export function familyOf(id: string, all: ReadonlyMap<string, Relative>, children = childrenOf(all.values())): Kin[] {
  const near = (a: Kin, b: Kin) => a.most - b.most || a.fewest - b.fewest;
  return [
    { id, side: "self", most: 0, fewest: 0 },
    ...along(id, "ancestor", (one) => parentsOf(all.get(one))).sort(near),
    ...along(id, "descendant", (one) => children.get(one) ?? []).sort(near),
  ];
}

/** The skill on each part. */
export type SkillsOn = Readonly<Record<BodyPart, string>>;

/**
 * Where a part is from, as far as the genes tell:
 * - "first" or "second": only that parent has this skill,
 * - "both": both have it, so nobody can tell,
 * - "new": neither has it, so a mutation or what was fed brought it, or it took the place of a rare skill (breeding-ex.md 1.7),
 * - "unknown": a parent cannot be read.
 *
 * It says who has the same skill, and that is always true. In rare cases a mutation of the other parent's gene gives
 * exactly that skill, and nothing that is saved tells the two apart.
 */
export type PartOrigin = "first" | "second" | "both" | "new" | "unknown";

export function partOrigins(child: SkillsOn, first: SkillsOn | null, second: SkillsOn | null): Record<BodyPart, PartOrigin> {
  const from = (part: BodyPart): PartOrigin => {
    if (!first || !second) return "unknown";
    const [one, other] = [first[part] === child[part], second[part] === child[part]];
    return one && other ? "both" : one ? "first" : other ? "second" : "new";
  };
  return Object.fromEntries(BODY_PARTS.map((part) => [part, from(part)])) as Record<BodyPart, PartOrigin>;
}
