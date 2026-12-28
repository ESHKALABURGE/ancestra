// @vitest-environment edge-runtime
import { expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { LARGEST_FAMILY_SIDE, type FamilyMember, type FamilyView } from "./family";
import { emptyGame, newPlayerWithNothing } from "./test.setup";

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));

type Game = ReturnType<typeof emptyGame>;
type CreatureId = Id<"creatures">;
const COLOURS: Record<string, string> = { r: "red", b: "blue", g: "green" };
/** "r1 r1 b1 r1 g2": for each part a made-up class and the number of its skill. */
const genes = (spec: string) =>
  Object.fromEntries(
    spec.split(" ").map((one, i) => [BODY_PARTS[i], { skillId: `placeholder-${COLOURS[one[0]!]}-${BODY_PARTS[i]}-${one[1]}`, ex: false, exPoints: 0 }]),
  ) as Creature["genes"];
const RED = "r1 r1 r1 r1 r1";
const BLUE = "b1 b1 b1 b1 b1";

/** A player and a way to put creatures straight into the database for them. */
async function keeper(t: Game, name: string) {
  const person = await newPlayerWithNothing(t, name);
  const ownerId = await t.run(async (ctx) => (await ctx.db.query("players").collect()).find((one) => one.displayName === name)!._id);
  let time = 0;
  const give = (spec: string, parentIds: CreatureId[] = [], more: Partial<Omit<Creature, "ownerId" | "parentIds">> = {}) =>
    t.run((ctx) =>
      ctx.db.insert("creatures", { ownerId, genes: genes(spec), origin: parentIds.length ? "bred" : "captured", parentIds, breedCount: 0, createdAt: (time += 1), ...more }),
    );
  const tree = async (creatureId: CreatureId) => (await person.query(api.family.tree, { creatureId }))!;
  return { person, ownerId, give, tree };
}
const member = (view: FamilyView, id: CreatureId) => view.members.find((one) => one.id === id) as FamilyMember;

test("a creature that was caught and never bred is alone", async () => {
  const { give, tree } = await keeper(emptyGame(), "tala");
  const id = await give(RED);
  expect(await tree(id)).toMatchObject({ id, ancestors: 0, descendants: 0, living: 0, back: 0, on: 0 });
  expect((await tree(id)).members).toMatchObject([{ id, side: "self", most: 0, mine: true, parentIds: [], children: 0, from: null, className: "Placeholder Red" }]);
});

test("six generations from a first creature, with its name, and seen from the other end as the founder", async () => {
  const { give, tree } = await keeper(emptyGame(), "tala");
  const first = await give(RED, [], { name: "Jose Girl Cat", origin: "starter" });
  let last = first;
  const partners: CreatureId[] = [];
  for (let i = 0; i < 6; i += 1) {
    const partner = await give(BLUE);
    partners.push(partner);
    last = await give(RED, [last, partner]);
  }
  const view = await tree(last);
  expect(view).toMatchObject({ ancestors: 12, descendants: 0, back: 6, on: 0 });
  expect(member(view, first)).toMatchObject({ name: "Jose Girl Cat", origin: "starter", side: "ancestor", most: 6, fewest: 6 });
  expect(member(view, partners[5]!)).toMatchObject({ most: 1, origin: "captured" });
  expect(view.members[0]!.id).toBe(last);

  const founder = await tree(first);
  expect(founder).toMatchObject({ ancestors: 0, descendants: 6, living: 6, on: 6 });
  expect(member(founder, first).children).toBe(1);
  expect(member(founder, last)).toMatchObject({ side: "descendant", most: 6 });
});

test("each part says which parent has the same one, and a new one is a mutation", async () => {
  const { give, tree } = await keeper(emptyGame(), "tala");
  const first = await give("r1 r1 r1 r1 r1");
  const second = await give("b1 r1 b1 b1 b1");
  const child = await give("r1 r1 b1 r2 b1", [first, second]);
  const view = await tree(child);
  expect(member(view, child).from).toEqual({ crown: "first", eyes: "both", arms: "second", mantle: "new", tail: "second" });
  // Every skill in the family is named and drawn once.
  expect(Object.keys(view.skills)).toHaveLength(new Set(view.members.flatMap((one) => (one.mine ? Object.values(one.skillIds) : []))).size);
  expect(view.skills["placeholder-red-mantle-2"]).toMatchObject({ name: "Placeholder Red Mantle 2", part: "mantle", look: { classId: "placeholder-red" } });
});

test("a released creature stays in the tree, and is not counted among the living", async () => {
  const { give, tree } = await keeper(emptyGame(), "tala");
  const [a, b] = [await give(RED, [], { name: "Gone", releasedAt: 5 }), await give(BLUE)];
  const child = await give(RED, [a, b], { releasedAt: 6 });
  const grandchild = await give(RED, [child, b]);
  expect(member(await tree(grandchild), a)).toMatchObject({ name: "Gone", released: true, most: 2 });
  expect(await tree(a)).toMatchObject({ descendants: 2, living: 1 });
  // The one ancestor on two lines, once, with both distances.
  expect((await tree(grandchild)).members.filter(({ id }) => id === b)).toMatchObject([{ fewest: 1, most: 2 }]);
});

test("nobody can look at another player's family, and a parent that is theirs says nothing but that it is theirs", async () => {
  const t = emptyGame();
  const tala = await keeper(t, "tala");
  const birch = await keeper(t, "birch");
  const theirs = await birch.give(BLUE, [], { name: "Secret" });
  expect(await tala.person.query(api.family.tree, { creatureId: theirs })).toBeNull();
  expect(await t.query(api.family.tree, { creatureId: theirs })).toBeNull();

  const own = await tala.give(RED);
  const child = await tala.give("r1 b1 r2 r1 r1", [own, theirs]);
  const view = await tala.tree(child);
  expect(view.members.find(({ id }) => id === theirs)).toEqual({ id: theirs, side: "ancestor", most: 1, fewest: 1, mine: false });
  // Nor does the child: what is not the own parent's would otherwise be theirs, or a mutation.
  expect(new Set(Object.values(member(view, child).from!))).toEqual(new Set(["unknown"]));
  expect(JSON.stringify(view)).not.toContain("Secret");
  // The child is Tala's, and Birch's creature does not show it to Birch.
  expect((await birch.tree(theirs)).descendants).toBe(0);
});

test("a creature with a skill that has left the game still has its place, without a class", async () => {
  const { give, tree } = await keeper(emptyGame(), "tala");
  const old = genes(RED);
  old.crown.skillId = "gone-from-the-game";
  const id = await give(RED, [], { genes: old, name: "Old one" });
  const child = await give(RED, [id, await give(BLUE)]);
  const view = await tree(child);
  expect(member(view, id)).toMatchObject({ name: "Old one", classId: null, className: null });
  expect(member(view, child).from!.crown).toBe("new");
  expect(view.skills["gone-from-the-game"]).toBeUndefined();
});

test("a big family: same names, no names, bred among each other. One read, everybody once, and no more than the limit", async () => {
  const t = emptyGame();
  const { person, ownerId } = await keeper(t, "tala");
  const spec = [RED, BLUE, "g1 g1 g1 g1 g1"].map(genes);
  const WIDE = 25;
  const GENERATIONS = 22;
  const ids = await t.run(async (ctx) => {
    const all: CreatureId[] = [];
    for (let generation = 0; generation <= GENERATIONS; generation += 1) {
      const before = all.slice(-WIDE);
      for (let i = 0; i < WIDE; i += 1) {
        const parentIds = generation === 0 ? [] : [before[i]!, before[(i + generation) % WIDE]!];
        all.push(
          await ctx.db.insert("creatures", {
            ownerId,
            genes: spec[i % 3]!,
            origin: generation === 0 ? "captured" : "bred",
            parentIds,
            breedCount: 0,
            createdAt: all.length,
            ...(i % 4 === 0 ? { name: "Mossy" } : {}),
            ...(i % 5 === 0 ? { releasedAt: 1 } : {}),
          }),
        );
      }
    }
    return all;
  });
  const last = ids.at(-1)!;
  // Walking every line one by one would never end here: there are millions of them.
  const view = (await person.query(api.family.tree, { creatureId: last }))!;
  expect(view.back).toBe(GENERATIONS);
  expect(view.ancestors).toBeGreaterThan(LARGEST_FAMILY_SIDE);
  expect(view.members).toHaveLength(LARGEST_FAMILY_SIDE + 1);
  expect(new Set(view.members.map(({ id }) => id)).size).toBe(view.members.length);
  // Whoever is sent hangs on somebody who is sent too, on the longest line, so no line has a hole in it.
  for (const one of view.members.slice(1)) {
    expect(view.members.some((child) => child.mine && child.parentIds.includes(one.id) && child.most === one.most - 1)).toBe(true);
  }
  expect(JSON.stringify(view).length).toBeLessThan(300_000);
  // As the founder.
  const founder = (await person.query(api.family.tree, { creatureId: ids[1]! }))!;
  expect(founder.on).toBe(GENERATIONS);
  expect(founder.living).toBeLessThan(founder.descendants);
});
