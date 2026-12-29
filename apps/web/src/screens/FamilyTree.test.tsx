import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { BODY_PARTS, type BodyPart } from "../../../../packages/contracts/src/index.ts";
import { childrenOf, familyOf, partOrigins, type Relative } from "../../../../packages/game-rules/src/breeding/family.ts";
import { seededRandom, shuffled } from "../../../../packages/game-rules/src/random.ts";
import { FamilyTree, FamilyTreeView, type FamilyTreeViewProps } from "./FamilyTree";
import { lineTo } from "./familyLayout";
import { familyTreeCss } from "./familyTreeStyles";
import { endsOf, isFirst, keptAlong, newParts, sharedWith, SOMEBODY_ELSES, type FamilyView, type MemberId, type OwnMember, treeOf, type Way } from "./familyWords";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
beforeEach(() => {
  vi.mocked(useQuery).mockReset();
});

// MADE-UP TEST CONTENT, in the shape the server sends: skill ids are "<who>-<part>".
interface Made {
  parents?: [string, string];
  name?: string;
  origin?: OwnMember["origin"];
  released?: boolean;
  /** Who it has each part from. Left out: its own. */
  parts?: Partial<Record<BodyPart, string>>;
}
const skillIds = (id: string, made: Made) => Object.fromEntries(BODY_PARTS.map((part) => [part, `${made.parts?.[part] ?? id}-${part}`])) as Record<BodyPart, string>;

function viewOf(root: string, all: Record<string, Made>, strangers: string[] = []): FamilyView {
  const rows = new Map<string, Relative>(Object.entries(all).map(([id, { parents }]) => [id, { id, parentIds: parents ?? [] }]));
  const kin = familyOf(root, rows, childrenOf(rows.values()));
  const members = kin.map((one, place): FamilyView["members"][number] => {
    const placed = { id: one.id as MemberId, side: one.side, most: one.most, fewest: one.fewest };
    const made = all[one.id];
    if (!made || strangers.includes(one.id)) return { ...placed, mine: false };
    const [first, second] = (made.parents ?? []).map((id) => (all[id] && !strangers.includes(id) ? skillIds(id, all[id]!) : null));
    return {
      ...placed,
      mine: true,
      name: made.name,
      classId: "wanderyn",
      className: "Wanderyn",
      origin: made.origin ?? (made.parents ? "bred" : "captured"),
      released: made.released ?? false,
      createdAt: place,
      parentIds: (made.parents ?? []) as MemberId[],
      children: [...rows.values()].filter(({ parentIds }) => parentIds.includes(one.id)).length,
      skillIds: skillIds(one.id, made),
      from: made.parents ? partOrigins(skillIds(one.id, made), first ?? null, second ?? null) : null,
    };
  });
  const of = (side: string) => kin.filter((one) => one.side === side);
  const far = (side: string) => Math.max(0, ...of(side).map(({ most }) => most));
  return {
    id: root as MemberId,
    members,
    skills: {},
    ancestors: of("ancestor").length,
    descendants: of("descendant").length,
    living: of("descendant").filter(({ id }) => !all[id]?.released).length,
    back: far("ancestor"),
    on: far("descendant"),
  };
}

const LAPTOP = { width: 1000, height: 700 };
const PHONE = { width: 380, height: 420 };
const draw = (view: FamilyView, more: Partial<FamilyTreeViewProps> = {}) =>
  renderToStaticMarkup(<FamilyTreeView view={view} way="back" onWay={vi.fn()} chosen={null} onChoose={vi.fn()} onOpen={vi.fn()} onBack={vi.fn()} room={LAPTOP} {...more} />);
const read = (html: string) => html.replace(/<!-- -->/g, "").replace(/&#x27;/g, "'").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
/** What the page says about the one whose line is lit. */
const reading = (html: string) => read(html.match(/<div class="anc-kin__read"[\s\S]*?<\/div>/)![0]);
const nodes = (html: string) => html.split('<div class="anc-kin-node').slice(1).map((one) => "anc-kin-node" + one.split('<div class="anc-kin__tools')[0]);
const labels = (html: string) => nodes(html).map((one) => /aria-label="([^"]*)"/.exec(one)![1]);
const litLabels = (html: string) => nodes(html).filter((one) => /^[^"]*anc-kin-node--lit/.test(one)).map((one) => /aria-label="([^"]*)"/.exec(one)![1]);

/** Six generations from the starter, each time with somebody caught in the wild. */
const sixBack: Record<string, Made> = {
  first: { name: "Captain Biscuit", origin: "starter" },
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`wild${n}`, n === 3 ? { name: "Pebble", released: true } : {}])),
  g1: { parents: ["first", "wild1"], name: "Ember", parts: { crown: "first", eyes: "wild1" } },
  g2: { parents: ["g1", "wild2"], released: true, name: "Cinder", parts: { crown: "first", tail: "wild2" } },
  g3: { parents: ["wild3", "g2"], parts: { crown: "first", eyes: "wild3" } },
  g4: { parents: ["g3", "wild4"], name: "Pebble", parts: { crown: "first" } },
  g5: { parents: ["g4", "wild5"], name: "Waffles", parts: { crown: "first" } },
  g6: { parents: ["g5", "wild6"], name: "Princess Pancake", parts: { crown: "first", eyes: "wild6", arms: "g5", mantle: "wild6" } },
};

describe("who a creature comes from", () => {
  const view = viewOf("g6", sixBack);

  test("it opens on the starter, by its name, with the number of generations", () => {
    expect(reading(draw(view))).toContain("6 generations from Captain Biscuit Wanderyn. Your starter.");
    expect(read(draw(view))).toContain("6 generations, 12 ancestors");
  });

  test("the whole line to it is lit, and nobody else", () => {
    expect(litLabels(draw(view)).map((label) => label!.split(",")[0])).toEqual([
      "Princess Pancake (Wanderyn)",
      "Waffles (Wanderyn)",
      "Pebble (Wanderyn)",
      "Wanderyn",
      "Cinder (Wanderyn)",
      "Ember (Wanderyn)",
      "Captain Biscuit (Wanderyn)",
    ]);
    expect(draw(view).match(/class="anc-kin-gold"/g)).toHaveLength(6);
  });

  test("another first creature can be chosen, and an unnamed one is called by its class", () => {
    const unnamed = draw(view, { chosen: "wild6" });
    expect(reading(unnamed)).toContain("1 generation from Wanderyn Caught in the wild.");
    expect(litLabels(unnamed)).toHaveLength(2);
    // Two creatures are called Pebble. Each is found by itself.
    expect(reading(draw(view, { chosen: "wild3" }))).toContain("4 generations from Pebble Wanderyn. Caught in the wild. Released.");
    expect(reading(draw(view, { chosen: "g4" }))).toContain("2 generations from Pebble Wanderyn.");
  });

  test("the first creatures are listed, the starter first and then the ones furthest away", () => {
    expect(endsOf(view, "back").map(({ id }) => id)).toEqual(["first", "wild1", "wild2", "wild3", "wild4", "wild5", "wild6"]);
    expect(endsOf(view, "back").every(isFirst)).toBe(true);
  });

  test("the starter and the ones from the wild have their own mark, and a released one is faded", () => {
    const html = draw(view);
    const node = (label: string) => nodes(html).find((one) => one.includes(`aria-label="${label}`))!;
    expect(node("Captain Biscuit")).toContain("anc-kin-mark--starter");
    expect(node("Pebble (Wanderyn), 4 generations back, caught in the wild, released")).toMatch(/anc-kin-face--gone[\s\S]*anc-kin-mark"/);
    expect(node("Waffles")).not.toMatch(/anc-kin-mark|--gone/);
    expect(node("Cinder (Wanderyn), 4 generations back, released")).toContain("anc-kin-face--gone");
  });

  test("a creature that nobody bred says so", () => {
    expect(reading(draw(viewOf("lone", { lone: { name: "Pickle" } })))).toContain("Caught in the wild Pickle A family can start here.");
    expect(reading(draw(viewOf("lone", { lone: { origin: "starter" } })))).toContain("Your starter Wanderyn");
  });

  test("the same ancestor on two lines is drawn once, and both distances are said", () => {
    const inbred = viewOf("c", { a: { name: "Acorn" }, x: {}, b: { parents: ["a", "x"] }, c: { parents: ["b", "a"] } });
    const html = draw(inbred, { chosen: "a" });
    expect(labels(html).filter((label) => label!.startsWith("Acorn"))).toHaveLength(1);
    expect(reading(html)).toContain("2 generations from Acorn");
    expect(reading(html)).toContain("Also 1 by a shorter line.");
    expect(litLabels(html)).toHaveLength(3);
  });

  test("of a parent that is somebody else's, nothing is shown but that", () => {
    const html = draw(viewOf("child", { child: { parents: ["mine", "theirs"] }, mine: { name: "Fern" }, theirs: { name: "Secret" } }, ["theirs"]), { chosen: "theirs" });
    expect(reading(html)).toContain(`1 generation from ${SOMEBODY_ELSES}`);
    expect(html).not.toContain("Secret");
    expect(html).toContain("anc-kin-node--unknown");
    // Its tree cannot be opened.
    expect(html).not.toContain(`Family tree of ${SOMEBODY_ELSES}`);
  });
});

describe("which parts came down", () => {
  const view = viewOf("g6", sixBack);
  const member = (id: string, of = view) => of.members.find((one) => one.id === id)!;

  test("a parent shows the parts that only it shares with the child", () => {
    expect(sharedWith(member("g6"), member("g5"))).toEqual(["crown", "arms"]);
    expect(sharedWith(member("g6"), member("wild6"))).toEqual(["eyes", "mantle"]);
    expect(newParts(member("g6"))).toEqual(["tail"]);
  });

  test("what both parents have says nothing, and neither does a creature with one parent twice", () => {
    const same = viewOf("c", { a: {}, b: { parts: { crown: "a", eyes: "a" } }, c: { parents: ["a", "b"], parts: { crown: "a", eyes: "b", tail: "b" } } });
    expect(sharedWith(member("c", same), member("a", same))).not.toContain("crown");
    expect(sharedWith(member("c", same), member("b", same))).not.toContain("crown");
    expect(newParts(member("c", same))).not.toContain("crown");
  });

  test("a part that came down the whole line is said", () => {
    const line = lineTo(treeOf(view, "back"), "g6", "first");
    expect(keptAlong(view, line, "back")).toEqual(["crown"]);
    expect(reading(draw(view))).toContain("Crown, the same all the way");
    expect(reading(draw(view, { chosen: "wild6" }))).toContain("Same eyes and mantle");
  });

  test("a mutation has its own spark, on the creature it changed", () => {
    const own = nodes(draw(view))[0]!;
    expect(own).toContain('aria-label="From neither parent: tail"');
    expect(own.match(/anc-bead--new/g)).toHaveLength(1);
  });
});

describe("who comes from a creature", () => {
  const view = viewOf("first", { ...sixBack, other: { parents: ["g1", "wild2"], released: true } });

  test("its children, its descendants and who is still here", () => {
    const html = draw(view, { way: "on" });
    expect(read(html)).toContain("1 child, 7 descendants, 5 still here");
    expect(reading(html)).toContain("6 generations later Princess Pancake");
    expect(litLabels(html)).toHaveLength(7);
    // Who the children were bred with is not one of its descendants.
    expect(labels(html).some((label) => label!.includes("caught in the wild"))).toBe(false);
  });

  test("a creature with a family on both sides can be looked at in both ways", () => {
    const both = viewOf("g3", sixBack);
    const pressed = (way: Way) => [...draw(both, { way }).matchAll(/aria-pressed="(\w+)">(Ancestors|Children)</g)].map(([, on, name]) => `${name} ${on}`);
    expect(pressed("back")).toEqual(["Ancestors true", "Children false"]);
    expect(pressed("on")).toEqual(["Ancestors false", "Children true"]);
    expect(draw(view, { way: "on" })).not.toContain("Which way to look");
  });
});

describe("a big family", () => {
  const random = seededRandom(11);
  const all: Record<string, Made> = {};
  for (let generation = 0; generation <= 16; generation += 1) {
    const older = Object.keys(all).slice(-60);
    // Many share a name, and every third one has none.
    for (let i = 0; i < 30; i += 1) {
      all[`${generation}-${i}`] = { name: i % 3 === 0 ? undefined : `Muffin${i % 2 ? "" : " the Long Named"}`, ...(generation === 0 ? {} : { parents: shuffled(older, random).slice(0, 2) as [string, string] }) };
    }
  }
  const view = viewOf("16-0", all);

  test("it starts folded, and everybody who is not drawn is counted", () => {
    expect(view.ancestors).toBeGreaterThan(200);
    const html = draw(view);
    expect(nodes(html).length).toBeLessThan(80);
    expect(html).toMatch(/aria-label="Show who is behind [^"]*: \d+ more"/);
    expect(reading(html)).toContain(`${view.back} generations from`);
    expect(litLabels(html)).toHaveLength(view.back + 1);
  });

  test("on a phone it only goes up and down when it opens", () => {
    const [, width] = /class="anc-kin__room" style="width:([\d.]+)px/.exec(draw(view, { room: PHONE }))!;
    expect(Number(width)).toBeLessThanOrEqual(PHONE.width);
  });

  test("whoever is chosen is drawn with the whole line", () => {
    for (const { id, most } of endsOf(view, "back").slice(-3)) expect(litLabels(draw(view, { chosen: id }))).toHaveLength(most + 1);
  });

  test("the ones that were too many to send are counted", () => {
    expect(draw({ ...view, ancestors: view.ancestors + 25 })).toContain("25 more, too far away to draw.");
    expect(draw(view)).not.toContain("too far away");
  });
});

describe("the page", () => {
  const page = () => renderToStaticMarkup(<FamilyTree creatureId={"g6" as MemberId} onLeave={vi.fn()} />);

  test("it waits, says when there is nothing to show, and looks back first", () => {
    vi.mocked(useQuery).mockReturnValue(undefined);
    expect(read(page())).toContain("Loading…");
    vi.mocked(useQuery).mockReturnValue(null);
    expect(read(page())).toContain("This family tree cannot be shown.");
    vi.mocked(useQuery).mockReturnValue(viewOf("g6", sixBack));
    expect(page()).toContain('data-way="back"');
    // A creature that only has descendants opens on them.
    vi.mocked(useQuery).mockReturnValue(viewOf("first", sixBack));
    expect(page()).toContain('data-way="on"');
    vi.mocked(useQuery).mockReturnValue(viewOf("lone", { lone: {} }));
    expect(page()).toContain('data-way="back"');
  });

  test("it is calm when the player wants less movement, and only moves and fades otherwise", () => {
    const calm = familyTreeCss.slice(familyTreeCss.indexOf("prefers-reduced-motion"));
    const moving = [...familyTreeCss.matchAll(/^\s*([^{}@]+?) \{[^}]*animation: (?!none)/gm)].flatMap(([, selectors]) => selectors!.split(", "));
    expect(moving.length).toBeGreaterThan(0);
    for (const selector of moving) expect(calm).toContain(selector);
    for (const [, frames] of familyTreeCss.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^}]*\})+)/g)) {
      for (const [, property] of frames!.matchAll(/([\w-]+):/g)) expect(["transform", "opacity"]).toContain(property);
    }
  });
});
