import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { BreedingScreen, hatchedWords, NEEDS_TWO, picksAfterPress, TWO_PICKED, whyNot } from "./BreedingScreen";
import { TeamScreen } from "./TeamScreen";

// The screen only shows what the server sends, so the server's answers are stubbed here, one for each question.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
type View = FunctionReturnType<typeof api.breeding.nests>;
type Creatures = FunctionReturnType<typeof api.creatures.list>;
type Pair = FunctionReturnType<typeof api.breeding.pair>;
type Creature = NonNullable<Creatures>[number];
type Nest = NonNullable<View>["nests"][number];
type Egg = NonNullable<Nest["egg"]>;
interface Answers {
  nests?: View;
  creatures?: Creatures;
  pair?: Pair;
  /** The chances of the egg. Left out, the server has not answered yet. */
  preview?: FunctionReturnType<typeof api.breeding.preview>;
}

/** What the screen asked about a pair: the two creatures, or "skip" when it did not ask. */
let askedAboutPair: unknown[] = [];
const serverSays = (answers: Answers) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (name === "breeding:pair") askedAboutPair.push(args);
    if (args === "skip") return undefined;
    if (name === "breeding:nests") return answers.nests;
    if (name === "creatures:list") return answers.creatures;
    if (name === "breeding:pair") return answers.pair;
    if (name === "breeding:preview") return answers.preview;
    throw new Error(`The screen asked something this test does not answer: ${name}`);
  }) as typeof useQuery);

/** True when the page was drawn and every time it left the pair question unasked. */
const neverAskedAboutPair = () => askedAboutPair.length > 0 && askedAboutPair.every((asked) => asked === "skip");

const NOW = 1_800_000_000_000;
const HOUR = 60 * 60 * 1000;
beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  askedAboutPair = [];
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});
afterEach(() => vi.useRealTimers());

const page = (startWith: Creature["id"][] = []) => renderToStaticMarkup(<BreedingScreen startWith={startWith} />);
/** The page as a reader sees it: no tags, and one space wherever the markup had a gap. */
const read = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const words = (startWith?: Creature["id"][]) => read(page(startWith));
/** Every creature that can be picked: its spoken name, whether it is picked, and whether a press would be refused. */
const faces = (startWith?: Creature["id"][]) =>
  [...page(startWith).matchAll(/<button type="button" class="anc-facebtn" aria-label="([^"]*)" aria-pressed="(\w+)" aria-disabled="(\w+)"( data-gray="true")?/g)].map(([, name, picked, off, gray]) => ({
    name,
    picked: picked === "true",
    off: off === "true",
    gray: gray !== undefined,
  }));
/** The big button: what it says and whether it can be pressed. */
const breed = (startWith?: Creature["id"][]) => {
  const [, attributes, label] = /<button([^>]*anc-breed__go[^>]*)>([\s\S]*?)<\/button>/.exec(page(startWith))!;
  return { label: read(label).trim(), disabled: /\sdisabled(=|\s|$)/.test(attributes) };
};
const nests = (startWith?: Creature["id"][]) => [...page(startWith).matchAll(/aria-label="((?:Nest \d|Collect)[^"]*)"/g)].map(([, name]) => name);
const say = (startWith?: Creature["id"][]) => /<p class="anc-breed__say" role="status">([^<]*)</.exec(page(startWith))![1];

// MADE-UP TEST CONTENT, in the shape the server sends.
const id = (name: string) => `creature-${name}` as Creature["id"];
const called = (className: string, details: Partial<Extract<Creature, { readable: true }>> = {}): Creature => ({
  id: id(className),
  origin: "captured",
  readable: true,
  classId: `made-up-${className}`,
  className,
  matchingParts: 4,
  purity: 0.8,
  stats: { health: 110, attack: 10, defense: 10, speed: 20, luck: 0.1 },
  teamHealingShare: 0,
  locked: null,
  teamPosition: null,
  parts: (["crown", "arms", "mantle", "tail"] as const).map((part) => ({
    part,
    skillId: `made-up-${part}`,
    skill: { name: `Made-up ${part} skill`, effects: [{ effect: "strike", strength: 30 }] },
    ex: false,
    exPoints: 0,
    exPointsNeeded: 100,
  })),
  ...details,
});
const egg = (nest: number, hatchesAt: number, parents: [string | null, string | null] = ["Alder", "Birch"], pausedWithLeft: number | null = null, pausedReason: string | null = null): Nest => ({
  nest,
  egg: {
    id: `egg-${nest}` as Egg["id"],
    parents: parents.map((className) => ({ id: id(className ?? "gone"), released: false, className })) as Egg["parents"],
    hatchesAt,
    pausedWithLeft,
    pausedReason,
  },
});
/** Five nests, with the given ones holding an egg, and how many breeds each creature has left. */
const view = (eggs: Nest[] = [], breedsLeft: Record<string, number> = {}): NonNullable<View> => ({
  locked: null,
  nests: [1, 2, 3, 4, 5].map((nest) => eggs.find((held) => held.nest === nest) ?? { nest, egg: null }),
  freeNests: 5 - eggs.length,
  energyCost: 30,
  rushHatch: false,
  breedsPerCreature: 5,
  echoes: [],
  creatures: Object.entries(breedsLeft).map(([name, left]) => ({ id: id(name), breedsLeft: left })),
});
const twoCreatures = [called("Alder"), called("Birch")];
const twoCounts = { Alder: 5, Birch: 3 };
const mayBreed: NonNullable<Pair> = { mayBreed: true, reason: null, energyCost: 30, hatchHours: 24, mutationChance: "Low" };

test("while the server has not answered, the screen says it is loading", () => {
  serverSays({});
  expect(words()).toBe(" Loading… ");
  // Signed out, or no player yet: the server answers with nothing, and the page shows the same.
  serverSays({ nests: null, creatures: null });
  expect(words()).toBe(" Loading… ");
});

test("while the server lets eggs be rushed, the one that waits has a button for it, marked as a test", () => {
  const waits = egg(2, NOW + HOUR);
  const button = (nests: NonNullable<View>, open: number | null = null) => {
    serverSays({ nests, creatures: twoCreatures });
    return read(renderToStaticMarkup(<BreedingScreen startOpen={open} />)).replace(/\s+/g, " ").includes("Rush hatch Test");
  };
  const on = (eggs: Nest[]) => ({ ...view(eggs), rushHatch: true });
  expect(button(on([waits]))).toBe(true);
  expect(button(on([egg(1, NOW - 1), waits]), 2)).toBe(true);
  // Not for an egg that is ready or paused, not without an egg, and not at all once the server says no.
  expect(button(on([egg(1, NOW - 1)]), 1)).toBe(false);
  expect(button(on([egg(1, NOW + HOUR, undefined, HOUR, "Paused.")]), 1)).toBe(false);
  expect(button(on([]))).toBe(false);
  expect(button(view([waits]), 2)).toBe(false);
});

test("five empty nests are listed in order", () => {
  serverSays({ nests: view(), creatures: twoCreatures });
  expect(nests()).toEqual(["Nest 1: empty", "Nest 2: empty", "Nest 3: empty", "Nest 4: empty", "Nest 5: empty"]);
});

test("an egg still waiting shows the time left, its two parents when pressed, and cannot be collected yet", () => {
  serverSays({ nests: view([egg(2, NOW + 5 * HOUR + 20 * 60 * 1000)]), creatures: twoCreatures });
  expect(nests()[1]).toBe("Nest 2: Egg from Alder and Birch. Hatches in 5 hours 20 minutes.");
  expect(words()).toContain("6 h");
  expect(words()).not.toContain("Egg from");
  expect(read(renderToStaticMarkup(<BreedingScreen startOpen={2} />))).toContain("Egg from Alder and Birch. Hatches in 5 hours 20 minutes.");
  expect(words()).not.toContain("Collect");
});

test("a hatched egg says so and has a Collect button that names its nest", () => {
  serverSays({ nests: view([egg(1, NOW + HOUR), egg(4, NOW - 1)]), creatures: twoCreatures });
  expect(nests()[3]).toBe("Collect the egg in nest 4");
  expect(words().match(/Collect/g)).toHaveLength(1);
  expect(page()).toMatch(/class="anc-nest anc-nest--egg anc-nest--ready" aria-label="Collect the egg in nest 4">/);
});

test("a locked creature is gray, cannot be picked as a parent, and says why with the level it needs", () => {
  const locked = "This creature is locked. You can use it again at total level 10.";
  const cedar = called("Cedar", { locked });
  serverSays({ nests: view([], { Alder: 5, Birch: 3, Cedar: 2 }), creatures: [...twoCreatures, cedar] });
  expect(faces().map(({ off, gray }) => [off, gray])).toEqual([[false, false], [false, false], [true, true]]);
  expect(whyNot(cedar, 2, [], view())).toBe(locked);
});

test("while breeding is locked, the level it needs is on the button, and only a hatched egg can be collected", () => {
  const locked = "Breeding opens at total level 8.";
  const held = view([egg(1, NOW - 1, undefined, 14 * HOUR, locked), egg(2, NOW - 1)], twoCounts);
  serverSays({ nests: { ...held, locked }, creatures: twoCreatures, pair: { ...mayBreed, mayBreed: false, reason: locked } });
  const picks = [id("Alder"), id("Birch")];
  expect(breed(picks)).toEqual({ label: "Breeding opens at total level 8", disabled: true });
  expect(words(picks).split("Breeding opens")).toHaveLength(2);
  expect(nests(picks).slice(0, 2)).toEqual(["Nest 1: Egg from Alder and Birch. Paused with 14 hours left. Breeding opens at total level 8.", "Collect the egg in nest 2"]);
  expect(faces(picks).every(({ off, picked }) => off && !picked)).toBe(true);
  expect(whyNot(twoCreatures[0], 5, [], { locked, breedsPerCreature: 5 })).toBe(locked);
  expect(neverAskedAboutPair()).toBe(true);
});

test("a parent that was released, or whose class cannot be read, is still named on its egg", () => {
  const held = egg(3, NOW + HOUR, ["Alder", null]);
  held.egg!.parents[0].released = true;
  serverSays({ nests: view([held]), creatures: twoCreatures });
  expect(nests()[2]).toBe("Nest 3: Egg from Alder (released) and Creature. Hatches in 1 hour.");
});

test("a player with no creatures is told so, and still sees the nests and the cost", () => {
  serverSays({ nests: view(), creatures: [] });
  expect(say()).toBe("You do not own any creatures yet.");
  expect(nests()).toHaveLength(5);
  expect(breed()).toEqual({ label: "Breed 30", disabled: true });
  expect(faces()).toEqual([]);
  expect(neverAskedAboutPair()).toBe(true);
});

test("a player with one creature is told breeding needs two", () => {
  serverSays({ nests: view([], { Alder: 5 }), creatures: [called("Alder")] });
  expect(say()).toBe(NEEDS_TWO);
});

test("each creature shows how many times it has bred, and can be picked", () => {
  serverSays({ nests: view([], { Alder: 5, Wanderyn: 3 }), creatures: [called("Alder"), called("Wanderyn", { matchingParts: 0, purity: 0, origin: "bred" })] });
  expect(say()).toBe("Pick two creatures.");
  expect(faces()).toEqual([
    { name: "Alder, bred 0 of 5 times", picked: false, off: false, gray: false },
    { name: "Wanderyn, bred 2 of 5 times", picked: false, off: false, gray: false },
  ]);
  expect(words()).toContain("0/5");
  expect(words()).toContain("2/5");
  expect(neverAskedAboutPair()).toBe(true);
});

test("with one picked, the screen shows it, asks for one more and does not ask the server about a pair yet", () => {
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures });
  const picks = [id("Birch")];
  expect(say(picks)).toBe("Pick one more.");
  expect(page(picks)).toContain('aria-label="Take Birch out of the pair"');
  expect(page(picks)).toContain('aria-label="Bred 2 of 5 times"');
  expect(faces(picks).map(({ picked }) => picked)).toEqual([false, true]);
  expect(breed(picks).disabled).toBe(true);
  expect(neverAskedAboutPair()).toBe(true);
});

test("two picked that may breed: the cost, the hatch time, the mutation word and Breed", () => {
  const cedar = called("Cedar");
  serverSays({ nests: view([], { ...twoCounts, Cedar: 5 }), creatures: [...twoCreatures, cedar], pair: mayBreed });
  const picks = [id("Birch"), id("Alder")];
  const text = words(picks);
  expect(askedAboutPair[0]).toEqual({ firstId: id("Birch"), secondId: id("Alder") });
  expect(text.indexOf("Birch")).toBeLessThan(text.indexOf("Alder"));
  expect(text).toContain("1 d Mutation: low");
  expect(say(picks)).toBe("");
  expect(breed(picks)).toEqual({ label: "Breed 30", disabled: false });
  // A third creature cannot be picked until one is unpicked, and a press on it says why.
  expect(faces(picks)).toEqual([
    { name: "Alder, bred 0 of 5 times", picked: true, off: false, gray: false },
    { name: "Birch, bred 2 of 5 times", picked: true, off: false, gray: false },
    { name: "Cedar, bred 0 of 5 times", picked: false, off: true, gray: false },
  ]);
  expect(whyNot(cedar, 5, picks, view())).toBe(TWO_PICKED);
  expect(whyNot(twoCreatures[0], 5, picks, view())).toBeNull();
});

test("the cost, the hatch time and the mutation word are the server's, whatever they are", () => {
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures, pair: { ...mayBreed, energyCost: 150, hatchHours: 38.4, mutationChance: "High" } });
  const picks = [id("Alder"), id("Birch")];
  expect(breed(picks).label).toBe("Breed 150");
  expect(words(picks)).toContain("1 d 15 h Mutation: high");
  expect(page(picks)).toContain('title="1 day 14 hours 24 minutes"');
});

test("with more than two parts that could hatch rare, the button asks for the gold parts first", () => {
  const ready = { nests: view([], twoCounts), creatures: twoCreatures, pair: mayBreed };
  const preview = (parts: ("arms" | "tail")[]) => ({ gold: { parts, choices: ["arms", "mantle", "tail"], most: 2 } }) as unknown as NonNullable<Answers["preview"]>;
  const picked = [id("Alder"), id("Birch")];
  serverSays({ ...ready, preview: preview(["arms"]) });
  expect(breed(picked)).toEqual({ label: "Choose gold parts", disabled: false });
  serverSays({ ...ready, preview: preview(["arms", "tail"]) });
  expect(breed(picked).label).toMatch(/^Breed/);
});

test("two picked that may not breed: the server's reason in its own words, and Breed switched off", () => {
  const reason = "Breeding costs 30 energy and you have 10.";
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures, pair: { ...mayBreed, mayBreed: false, reason, mutationChance: "Medium" } });
  const picks = [id("Alder"), id("Birch")];
  expect(say(picks)).toBe(reason);
  expect(words(picks)).toContain("1 d Mutation: medium");
  expect(breed(picks)).toEqual({ label: "Breed 30", disabled: true });
});

test("a pair the server cannot read shows only its reason, with no hatch time or mutation word", () => {
  const reason = "One of these creatures has a skill the game does not know, so it cannot breed for now.";
  const unreadable: Creature = { id: id("lost"), origin: "captured", readable: false, locked: null, teamPosition: null, parts: called("x").parts };
  serverSays({
    nests: view([], { Alder: 5, lost: 5 }),
    creatures: [called("Alder"), unreadable],
    pair: { mayBreed: false, reason, energyCost: 30, hatchHours: null, mutationChance: null },
  });
  const picks = [id("Alder"), id("lost")];
  expect(page(picks)).toContain('aria-label="Take Creature out of the pair"');
  expect(say(picks)).toBe(reason);
  expect(words(picks)).not.toContain("Mutation");
  expect(page(picks)).not.toContain("<b title=");
  expect(breed(picks).disabled).toBe(true);
});

test("the chances can be opened for a pair that can breed, and both parents have their family tree", () => {
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures, pair: mayBreed });
  const both = page([id("Alder"), id("Birch")]);
  expect(both).toMatch(/aria-label="What could hatch"[^>]*>Chances</);
  expect(both).toContain('aria-label="Family tree of Alder"');
  expect(both).toContain('aria-label="Family tree of Birch"');
  // Closed at first, and not there for one creature.
  expect(both).not.toContain('role="dialog"');
  expect(page([id("Alder")])).not.toContain("What could hatch");
  expect(page([id("Alder")])).toContain('aria-label="Family tree of Alder"');
});

test("while the server has not answered about a pair, the screen says it is checking and Breed is off", () => {
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures });
  const picks = [id("Alder"), id("Birch")];
  expect(say(picks)).toBe("Checking this pair…");
  expect(breed(picks).disabled).toBe(true);
});

test("a creature with no breeds left is gray, cannot be picked, and says why", () => {
  serverSays({ nests: view([], { Alder: 0, Birch: 1 }), creatures: twoCreatures });
  expect(faces()).toEqual([
    { name: "Alder, bred 5 of 5 times", picked: false, off: true, gray: true },
    { name: "Birch, bred 4 of 5 times", picked: false, off: false, gray: false },
  ]);
  expect(whyNot(twoCreatures[0], 0, [], view())).toBe("Alder has bred 5 times, so it cannot be a parent again.");
});

test("a pick that is no longer in the collection is dropped", () => {
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures });
  expect(say([id("Alder"), id("released-since")])).toBe("Pick one more.");
  expect(neverAskedAboutPair()).toBe(true);
});

test("a press picks a creature, unpicks one already picked, and does nothing when two others are picked", () => {
  const [a, b, c] = [id("a"), id("b"), id("c")];
  expect(picksAfterPress([], a)).toEqual([a]);
  expect(picksAfterPress([a], b)).toEqual([a, b]);
  expect(picksAfterPress([a, b], a)).toEqual([b]);
  expect(picksAfterPress([a, b], b)).toEqual([a]);
  expect(picksAfterPress([a], a)).toEqual([]);
  // A third pick is ignored: the two picked stay as they are, in their order.
  expect(picksAfterPress([a, b], c)).toEqual([a, b]);
});

test("after a collect the player is told what hatched, or that it is safe when it cannot be read", () => {
  const creatureId = id("new");
  expect(
    hatchedWords({ creatureId, readable: true, classId: "made-up", className: "Alder", matchingParts: 3, purity: 0.6 }),
  ).toBe("Your egg hatched: Alder, purity 60%. It is with your creatures now.");
  expect(hatchedWords({ creatureId, readable: false })).toBe(
    "Your egg hatched. The creature is safe with your creatures, but its class cannot be shown until its missing skill is back.",
  );
});

test("breeding is one of the pages behind the Team tabs", () => {
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures });
  expect(read(renderToStaticMarkup(<TeamScreen />))).not.toContain("Nests");
  const breeding = renderToStaticMarkup(<TeamScreen startOn="breeding" />);
  expect(breeding).toMatch(/aria-pressed="true"[^>]*>Breeding</);
  expect(read(breeding)).toContain("Nests");
});

test("creatures with names of their own are shown by them, with their class, as parents and in the pair", () => {
  const waiting = egg(1, NOW + HOUR);
  waiting.egg!.parents[0].name = "Mossy";
  serverSays({ nests: view([waiting], twoCounts), creatures: [called("Alder", { name: "Mossy" }), called("Birch")], pair: mayBreed });
  const picks = [id("Alder"), id("Birch")];
  expect(nests(picks)[0]).toContain("Egg from Mossy (Alder) and Birch.");
  expect(page(picks)).toContain('aria-label="Take Mossy (Alder) out of the pair"');
  expect(faces(picks)[0].name).toBe("Mossy (Alder), bred 0 of 5 times");
  expect(words(picks)).toContain("Mossy");
});
