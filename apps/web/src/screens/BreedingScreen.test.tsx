import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { BreedingScreen, hatchedWords, picksAfterPress, TWO_PICKED } from "./BreedingScreen";
import { TeamScreen } from "./TeamScreen";

// The screen only shows what the server sends, so the server's answers are stubbed here, one for each question.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
type View = FunctionReturnType<typeof api.breeding.nests>;
type Creatures = FunctionReturnType<typeof api.creatures.list>;
type Me = FunctionReturnType<typeof api.players.me>;
type Pair = FunctionReturnType<typeof api.breeding.pair>;
type Creature = NonNullable<Creatures>[number];
type Nest = NonNullable<View>["nests"][number];
type Egg = NonNullable<Nest["egg"]>;
interface Answers {
  nests?: View;
  creatures?: Creatures;
  me?: Me;
  pair?: Pair;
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
    if (name === "players:me") return answers.me;
    if (name === "breeding:pair") return answers.pair;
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
/** Every button in some markup: what it says, its spoken name if it has one, and whether it can be pressed. */
const buttonsIn = (html: string) =>
  [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].map(([, attributes, label]) => ({
    label,
    name: /aria-label="([^"]*)"/.exec(attributes)?.[1],
    disabled: /\sdisabled(=|\s|$)/.test(attributes),
  }));
const buttons = (startWith?: Creature["id"][]) => buttonsIn(page(startWith));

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
  parts: (["crown", "eyes", "arms", "mantle", "tail"] as const).map((part) => ({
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
  breedsPerCreature: 5,
  creatures: Object.entries(breedsLeft).map(([name, left]) => ({ id: id(name), breedsLeft: left })),
});
const me: NonNullable<Me> = { displayName: "Tester", day: "2027-01-15", energy: 45, resetsAt: Date.parse("2027-01-16T03:00:00Z"), totalLevel: 5 };
const twoCreatures = [called("Alder"), called("Birch")];
const twoCounts = { Alder: 5, Birch: 3 };
const mayBreed: NonNullable<Pair> = { mayBreed: true, reason: null, energyCost: 30, hatchHours: 24, mutationChance: "Low" };

test("while the server has not answered, the screen says it is loading", () => {
  serverSays({});
  expect(words()).toBe(" Loading… ");
  serverSays({ nests: view(), creatures: twoCreatures });
  expect(words()).toBe(" Loading… ");
  // Signed out, or no player yet: the server answers with nothing, and the page shows the same.
  serverSays({ nests: null, creatures: null, me: null });
  expect(words()).toBe(" Loading… ");
});

test("five empty nests are listed in order, with how many are free", () => {
  serverSays({ nests: view(), creatures: twoCreatures, me });
  const text = words();
  expect(text).toContain("Your nests Free nests: 5 Nest 1: Empty. Nest 2: Empty. Nest 3: Empty. Nest 4: Empty. Nest 5: Empty. ");
  expect(text).not.toContain("Egg from");
  expect(buttons().some((button) => button.label === "Collect")).toBe(false);
});

test("an egg still waiting shows its two parents and the time left, and cannot be collected yet", () => {
  serverSays({ nests: view([egg(2, NOW + 5 * HOUR + 20 * 60 * 1000)]), creatures: twoCreatures, me });
  const text = words();
  expect(text).toContain("Free nests: 4 Nest 1: Empty. Nest 2: Egg from Alder and Birch. Hatches in 5 hours 20 minutes. Nest 3: Empty.");
  expect(buttons().some((button) => button.label === "Collect")).toBe(false);
});

test("a hatched egg says so and has a Collect button that names its nest", () => {
  serverSays({ nests: view([egg(1, NOW + HOUR), egg(4, NOW - 1)]), creatures: twoCreatures, me });
  const text = words();
  expect(text).toContain("Nest 1: Egg from Alder and Birch. Hatches in 1 hour. Nest 2: Empty.");
  expect(text).toContain("Nest 4: Egg from Alder and Birch. Hatched and ready to collect. Collect Nest 5: Empty.");
  expect(buttons().filter((button) => button.label === "Collect")).toEqual([
    { label: "Collect", name: "Collect the egg in nest 4", disabled: false },
  ]);
});

test("a locked creature says so with the level it needs, and cannot be picked as a parent", () => {
  const locked = "This creature is locked. You can use it again at total level 10.";
  serverSays({ nests: view([], { Alder: 5, Birch: 3, Cedar: 2 }), creatures: [...twoCreatures, called("Cedar", { locked })], me });
  const text = words();
  expect(text).toContain("Cedar Captured Locked");
  expect(text).toContain(locked);
  expect(text.split("Locked")).toHaveLength(2);
  expect(buttons().map((button) => button.disabled)).toEqual([false, false, true]);
});

test("while breeding is locked, the level it needs is shown instead of Start, and only a hatched egg can be collected", () => {
  const locked = "Breeding opens at total level 8.";
  const nests = view([egg(1, NOW - 1, undefined, 14 * HOUR, locked), egg(2, NOW - 1)], twoCounts);
  serverSays({ nests: { ...nests, locked }, creatures: twoCreatures, me, pair: { ...mayBreed, mayBreed: false, reason: locked } });
  const picks = [id("Alder"), id("Birch")];
  const text = words(picks);
  expect(text).toContain(`Your pair ${locked} Your total level is 5. An egg costs 30 energy`);
  expect(text).toContain("Nest 1: Egg from Alder and Birch. Paused with 14 hours left. Breeding opens at total level 8. Nest 2:");
  expect(text).toContain("Nest 2: Egg from Alder and Birch. Hatched and ready to collect. Collect");
  expect(buttons(picks)).toEqual([
    { label: "Collect", name: "Collect the egg in nest 2", disabled: false },
    { label: "Pick as parent", name: undefined, disabled: true },
    { label: "Pick as parent", name: undefined, disabled: true },
  ]);
  expect(neverAskedAboutPair()).toBe(true);
});

test("a parent that was released, or whose class cannot be read, is still named on its egg", () => {
  const held = egg(3, NOW + HOUR, ["Alder", null]);
  held.egg!.parents[0].released = true;
  serverSays({ nests: view([held]), creatures: twoCreatures, me });
  expect(words()).toContain("Nest 3: Egg from Alder (released) and Creature. Hatches in 1 hour.");
});

test("a player with no creatures is told so, and still sees the nests and the cost", () => {
  serverSays({ nests: view(), creatures: [], me });
  const text = words();
  expect(text).toContain("Choose two parents You do not own any creatures yet.");
  expect(text).toContain("Nest 5: Empty.");
  expect(text).toContain("An egg costs 30 energy, paid when you start and not given back. You have 45 energy.");
  expect(buttons()).toEqual([]);
  expect(neverAskedAboutPair()).toBe(true);
});

test("a player with one creature is told breeding needs two", () => {
  serverSays({ nests: view([], { Alder: 5 }), creatures: [called("Alder")], me });
  expect(words()).toContain("You need two creatures to breed.");
});

test("each creature shows its class, purity and breeds left, with a button to pick it", () => {
  serverSays({
    nests: view([], { Alder: 5, Wanderyn: 3 }),
    creatures: [called("Alder", { teamPosition: 2 }), called("Wanderyn", { matchingParts: 0, purity: 0, origin: "bred" })],
    me,
  });
  const text = words();
  expect(text).toContain("Pick two creatures below to breed them.");
  expect(text).toContain("Alder Captured In your team, place 2 Purity 80% (4 of 5 parts). 5 of 5 breeds left. Pick as parent");
  expect(text).toContain("Wanderyn Bred Purity 0% (0 of 5 parts). 3 of 5 breeds left. Pick as parent");
  expect(text).not.toContain("Start breeding");
  expect(text).not.toContain(TWO_PICKED);
  expect(buttons()).toEqual([
    { label: "Pick as parent", name: undefined, disabled: false },
    { label: "Pick as parent", name: undefined, disabled: false },
  ]);
  expect(neverAskedAboutPair()).toBe(true);
});

test("with one picked, the screen names it, asks for one more and does not ask the server about a pair yet", () => {
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures, me });
  const text = words([id("Birch")]);
  expect(text).toContain("First parent: Birch. Pick one more below.");
  expect(text).toContain("Birch Captured Purity 80% (4 of 5 parts). 3 of 5 breeds left. Parent 1 Unpick");
  expect(text).not.toContain("Start breeding");
  expect(buttons([id("Birch")]).map((button) => button.label)).toEqual(["Pick as parent", "Unpick"]);
  expect(neverAskedAboutPair()).toBe(true);
});

test("two picked that may breed: the cost beside the player's energy, the hatch time, the mutation word and Start", () => {
  const three = [...twoCreatures, called("Cedar")];
  serverSays({ nests: view([], { ...twoCounts, Cedar: 5 }), creatures: three, me, pair: mayBreed });
  const picks = [id("Birch"), id("Alder")];
  const text = words(picks);
  expect(askedAboutPair[0]).toEqual({ firstId: id("Birch"), secondId: id("Alder") });
  expect(text).toContain(
    "Your pair Parents: Birch and Alder. An egg costs 30 energy, paid when you start and not given back. You have 45 energy. Hatch time: 1 day. Mutation chance: Low. Start breeding",
  );
  expect(text).toContain("Alder Captured Purity 80% (4 of 5 parts). 5 of 5 breeds left. Parent 2 Unpick");
  expect(text).toContain("Birch Captured Purity 80% (4 of 5 parts). 3 of 5 breeds left. Parent 1 Unpick");
  // A third creature cannot be picked until one is unpicked, and the page says why once.
  expect(text.match(new RegExp(TWO_PICKED.replace(/\./g, "\\."), "g"))).toHaveLength(1);
  expect(buttons(picks)).toEqual([
    { label: "Start breeding", name: undefined, disabled: false },
    { label: "Unpick", name: undefined, disabled: false },
    { label: "Unpick", name: undefined, disabled: false },
    { label: "Pick as parent", name: undefined, disabled: true },
  ]);
});

test("the cost, the hatch time and the mutation word are the server's, whatever they are", () => {
  serverSays({
    nests: view([], twoCounts),
    creatures: twoCreatures,
    me: { ...me, energy: 200 },
    pair: { ...mayBreed, energyCost: 150, hatchHours: 38.4, mutationChance: "High" },
  });
  const text = words([id("Alder"), id("Birch")]);
  expect(text).toContain("An egg costs 150 energy, paid when you start and not given back. You have 200 energy.");
  expect(text).toContain("Hatch time: 1 day 14 hours 24 minutes. Mutation chance: High.");
});

test("two picked that may not breed: the server's reason in its own words, and Start switched off", () => {
  const reason = "Breeding costs 30 energy and you have 10.";
  serverSays({
    nests: view([], twoCounts),
    creatures: twoCreatures,
    me: { ...me, energy: 10 },
    pair: { ...mayBreed, mayBreed: false, reason, mutationChance: "Medium" },
  });
  const picks = [id("Alder"), id("Birch")];
  const text = words(picks);
  expect(text).toContain(`You have 10 energy. Hatch time: 1 day. Mutation chance: Medium. ${reason} Start breeding`);
  expect(buttons(picks)[0]).toEqual({ label: "Start breeding", name: undefined, disabled: true });
});

test("a pair the server cannot read shows only its reason, with no hatch time or mutation word", () => {
  const reason = "One of these creatures has a skill the game does not know, so it cannot breed for now.";
  const unreadable: Creature = { id: id("lost"), origin: "captured", readable: false, locked: null, teamPosition: null, parts: called("x").parts };
  serverSays({
    nests: view([], { Alder: 5, lost: 5 }),
    creatures: [called("Alder"), unreadable],
    me,
    pair: { mayBreed: false, reason, energyCost: 30, hatchHours: null, mutationChance: null },
  });
  const picks = [id("Alder"), id("lost")];
  const text = words(picks);
  expect(text).toContain("Parents: Alder and Creature.");
  expect(text).toContain("Creature Captured Its class cannot be shown until its missing skill is back. 5 of 5 breeds left. Parent 2 Unpick");
  expect(text).toContain(`You have 45 energy. ${reason} Start breeding`);
  expect(text).not.toContain("Hatch time");
  expect(text).not.toContain("Mutation chance");
  expect(buttons(picks)[0].disabled).toBe(true);
});

test("while the server has not answered about a pair, the screen says it is checking and shows no Start", () => {
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures, me });
  const picks = [id("Alder"), id("Birch")];
  const text = words(picks);
  expect(text).toContain("Parents: Alder and Birch.");
  expect(text).toContain("Checking this pair…");
  expect(text).not.toContain("Start breeding");
});

test("a creature with no breeds left is shown with the reason, and cannot be picked", () => {
  serverSays({ nests: view([], { Alder: 0, Birch: 1 }), creatures: twoCreatures, me });
  const text = words();
  expect(text).toContain("Alder Captured Purity 80% (4 of 5 parts). 0 of 5 breeds left, so it cannot be a parent again. Pick as parent");
  expect(text).toContain("Birch Captured Purity 80% (4 of 5 parts). 1 of 5 breeds left. Pick as parent");
  expect(buttons()).toEqual([
    { label: "Pick as parent", name: undefined, disabled: true },
    { label: "Pick as parent", name: undefined, disabled: false },
  ]);
});

test("a pick that is no longer in the collection is dropped", () => {
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures, me });
  const text = words([id("Alder"), id("released-since")]);
  expect(text).toContain("First parent: Alder. Pick one more below.");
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

test("the Team page opens on the roster, with a switch to breeding", () => {
  serverSays({ nests: view([], twoCounts), creatures: twoCreatures, me });
  const roster = renderToStaticMarkup(<TeamScreen />);
  expect(buttonsIn(roster).slice(0, 2).map((button) => button.label)).toEqual(["Roster &amp; Team", "Breeding"]);
  expect(roster).toMatch(/aria-pressed="true"[^>]*>Roster &amp; Team</);
  expect(read(roster)).toContain("Your team");
  expect(read(roster)).not.toContain("Your nests");

  const breeding = renderToStaticMarkup(<TeamScreen startOn="breeding" />);
  expect(breeding).toMatch(/aria-pressed="true"[^>]*>Breeding</);
  expect(read(breeding)).toContain("Your nests");
  expect(read(breeding)).not.toContain("Your team");
});

test("creatures with names of their own are shown by them, with their class, as parents and in the pair", () => {
  const waiting = egg(1, NOW + HOUR);
  waiting.egg!.parents[0].name = "Mossy";
  serverSays({ nests: view([waiting], twoCounts), creatures: [called("Alder", { name: "Mossy" }), called("Birch")], me, pair: mayBreed });
  const text = words([id("Alder"), id("Birch")]);
  expect(text).toContain("Egg from Mossy (Alder) and Birch.");
  expect(text).toContain("Parents: Mossy (Alder) and Birch.");
  expect(text).toContain("Mossy (Alder) Captured");
});
