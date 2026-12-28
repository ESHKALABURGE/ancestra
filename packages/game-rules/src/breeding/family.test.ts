import { describe, expect, test } from "vitest";
import { BODY_PARTS } from "../../../contracts/src/index.ts";
import { seededRandom, shuffled } from "../random";
import { childrenOf, familyOf, partOrigins, type Relative, type SkillsOn } from "./family";

/** "luna: juno sol" is Luna with her two parents, and "sol" one that was caught. */
const family = (...lines: string[]) =>
  new Map<string, Relative>(
    lines.map((line) => {
      const [id, parents] = line.split(": ");
      return [id!, { id: id!, parentIds: parents?.split(" ") ?? [] }];
    }),
  );
const short = (id: string, all: ReadonlyMap<string, Relative>) => Object.fromEntries(familyOf(id, all).map((kin) => [kin.id, `${kin.side} ${kin.fewest}-${kin.most}`]));

describe("who is in a family, and how far away", () => {
  test("a creature that was caught, with no children, is alone", () => {
    expect(familyOf("sol", family("sol"))).toEqual([{ id: "sol", side: "self", most: 0, fewest: 0 }]);
  });

  test("parents, grandparents, children and grandchildren. Somebody else's line is left out", () => {
    const all = family("a", "b", "c", "x", "child: a b", "grandchild: child c", "other: c x");
    expect(short("grandchild", all)).toEqual({ grandchild: "self 0-0", child: "ancestor 1-1", c: "ancestor 1-1", a: "ancestor 2-2", b: "ancestor 2-2" });
    expect(short("a", all)).toEqual({ a: "self 0-0", child: "descendant 1-1", grandchild: "descendant 2-2" });
  });

  test("the same ancestor on several lines is listed once, with the longest line and the shortest", () => {
    const all = family("first", "x", "one: first x", "two: one first", "three: two first");
    expect(short("three", all)).toEqual({ three: "self 0-0", two: "ancestor 1-1", one: "ancestor 2-2", first: "ancestor 1-3", x: "ancestor 3-3" });
    expect(short("first", all)).toMatchObject({ one: "descendant 1-1", two: "descendant 1-2", three: "descendant 1-3" });
  });

  test("two copies of one parent count as one", () => {
    expect(short("child", family("a", "child: a a"))).toEqual({ child: "self 0-0", a: "ancestor 1-1" });
  });

  test("a parent nobody knows is listed, and its line stops there", () => {
    expect(short("child", family("a", "child: a gone"))).toEqual({ child: "self 0-0", a: "ancestor 1-1", gone: "ancestor 1-1" });
  });

  test("the nearest come first", () => {
    const all = family("first", "x", "one: first x", "two: one first", "three: two first");
    const far = familyOf("three", all).map(({ most }) => most);
    expect(far).toEqual([...far].sort((a, b) => a - b));
  });

  test("a family of hundreds, bred among each other for 40 generations, is worked out and is right", () => {
    const random = seededRandom(7);
    const all = new Map<string, Relative>();
    const make = (id: string, parentIds: string[] = []) => all.set(id, { id, parentIds });
    for (let i = 0; i < 12; i += 1) make(`0-${i}`);
    for (let generation = 1; generation <= 40; generation += 1) {
      const older = [...all.keys()].slice(-30);
      for (let i = 0; i < 12; i += 1) make(`${generation}-${i}`, shuffled(older, random).slice(0, 2));
    }
    // Walking every line one by one would never end here: there are billions of them.
    const kin = familyOf("40-0", all);
    expect(kin.length).toBeGreaterThan(300);
    expect(new Set(kin.map(({ id }) => id)).size).toBe(kin.length);
    // Checked against the plain definition, from the bottom up: 1 more than the furthest and the nearest child.
    const at = new Map(kin.map((one) => [one.id, one]));
    const children = childrenOf(all.values());
    for (const { id, most, fewest, side } of kin) {
      if (side !== "ancestor") continue;
      const below = children.get(id)!.flatMap((child) => at.get(child) ?? []);
      expect(most).toBe(1 + Math.max(...below.map((one) => one.most)));
      expect(fewest).toBe(1 + Math.min(...below.map((one) => one.fewest)));
    }
  });
});

describe("where a part is from", () => {
  const skills = (...ids: string[]) => Object.fromEntries(BODY_PARTS.map((part, i) => [part, ids[i]])) as SkillsOn;
  const [first, second] = [skills("a", "b", "c", "d", "e"), skills("v", "b", "x", "y", "z")];

  test("one parent, the other, both, or neither", () => {
    expect(partOrigins(skills("a", "b", "x", "new", "e"), first, second)).toEqual({ crown: "first", eyes: "both", arms: "second", mantle: "new", tail: "first" });
  });

  test("nothing is said when a parent cannot be read, not even that it is new", () => {
    expect(new Set(Object.values(partOrigins(skills("a", "b", "x", "new", "e"), first, null)))).toEqual(new Set(["unknown"]));
  });
});
