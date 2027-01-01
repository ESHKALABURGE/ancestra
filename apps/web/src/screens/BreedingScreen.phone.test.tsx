// Breeding on a phone (#173, screens.md section 3-4, D-26, D-48): it fits, every press has room, and what is drawn is right.
import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { MIN_TAP_TARGET } from "../ui-kit";
import { BreedingScreen } from "./BreedingScreen";
import { breedingScreenCss } from "./breedingScreenStyles";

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
}

/** Returns the body of the first `@media` block matching `query`, with balanced braces. */
function mediaBlock(css: string, query: string): string {
  const start = css.indexOf(query);
  if (start < 0) return "";
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}") depth -= 1;
    if (depth === 0) return css.slice(open + 1, i);
  }
  return "";
}

/** Returns the declarations of the first rule in `css` whose selector matches `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
}


const NOW = 1_800_000_000_000;
const HOUR = 60 * 60 * 1000;

const serverSays = (answers: Answers) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (args === "skip") return undefined;
    if (name === "breeding:nests") return answers.nests;
    if (name === "creatures:list") return answers.creatures;
    if (name === "breeding:pair") return answers.pair;
    if (name === "breeding:preview") return undefined;
    throw new Error(`Unexpected query in phone test: ${name}`);
  }) as typeof useQuery);

const creatureId = (name: string) => `creature-${name}` as Creature["id"];

type ReadableCreature = Extract<Creature, { readable: true }>;

const makeCreature = (
  classId: string,
  className: string,
  details: Partial<ReadableCreature> = {},
): ReadableCreature => ({
  id: creatureId(className),
  origin: "captured",
  readable: true,
  classId,
  className,
  matchingParts: 5,
  purity: 1,
  stats: { health: 120, attack: 14, defense: 12, speed: 18, luck: 0.1 },
  teamHealingShare: 0,
  locked: null,
  teamPosition: null,
  parts: (["crown", "arms", "mantle", "tail"] as const).map((part) => ({
    part,
    skillId: `made-up-${classId}-${part}`,
    skill: { name: `Made-up ${part} skill`, effects: [{ effect: "strike", strength: 30 }] },
    ex: false,
    exPoints: 0,
    exPointsNeeded: 100,
  })),
  ...details,
});

const makeEgg = (
  nest: number,
  hatchesAt: number,
  parents: [string, string] = ["Emberoth", "Thalune"],
  pausedWithLeft: number | null = null,
  pausedReason: string | null = null,
): Nest => ({
  nest,
  egg: {
    id: `egg-${nest}` as Egg["id"],
    parents: parents.map((className) => ({
      id: creatureId(className),
      released: false,
      className,
    })) as Egg["parents"],
    hatchesAt,
    pausedWithLeft,
    pausedReason,
  },
});

const makeView = (eggs: Nest[] = [], breedsLeft: Record<string, number> = {}, locked: string | null = null): NonNullable<View> => ({
  locked,
  nests: [1, 2, 3, 4, 5].map((nest) => eggs.find((held) => held.nest === nest) ?? { nest, egg: null }),
  freeNests: 5 - eggs.length,
  energyCost: 50,
  rushHatch: false,
  breedsPerCreature: 5,
  echoes: [],
  creatures: Object.entries(breedsLeft).map(([name, left]) => ({ id: creatureId(name), breedsLeft: left })),
});

const readyPair: NonNullable<Pair> = {
  mayBreed: true,
  reason: null,
  energyCost: 50,
  hatchHours: 36,
  mutationChance: "Medium",
};

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});
afterEach(() => vi.useRealTimers());

const draw = (parents: ReadableCreature[]) => renderToStaticMarkup(<BreedingScreen startWith={parents.map((parent) => parent.id)} />).replace(/<style[\s\S]*?<\/style>/g, "");

describe("the page on a phone", () => {
  const phone = mediaBlock(breedingScreenCss, "@container anc-team (max-width: 767px)");
  const small = mediaBlock(breedingScreenCss, "@container anc-team (max-width: 345px)");

  test("the pair stands side by side and the grids of five fit the narrowest iPhones", () => {
    expect(rule(phone, ".anc-breed__pair")).toContain("grid-template-columns: minmax(0, 1fr) 84px minmax(0, 1fr)");
    expect(rule(phone, ".anc-breed .anc-five")).toContain("--anc-face: 58");
    expect(5 * 58 + 2 * 18).toBeLessThanOrEqual(375);
    // Two figures and the egg between them.
    expect(2 * 106 + 84 + 2 * 18).toBeLessThanOrEqual(375);
    expect(rule(small, ".anc-breed .anc-five, .anc-breed .anc-breed__nests")).toContain("--anc-face: 50");
    expect(5 * 50 + 2 * 18).toBeLessThanOrEqual(320);
  });

  test("everything that can be pressed has room for a finger", () => {
    for (const face of [58, 54, 50]) expect(face).toBeGreaterThanOrEqual(MIN_TAP_TARGET);
    expect(rule(phone, ".anc-breed .anc-breed__go")).toContain("min-height: 48px");
    // Narrower than its place by the width of its rim, which would be cut off there.
    expect(rule(phone, ".anc-breed .anc-breed__go")).toContain("width: calc(100% - 8px)");
  });

  test("many creatures scroll in their own box, so the nests stay where they are", () => {
    expect(rule(breedingScreenCss, ".anc-breed__creatures")).toContain("overflow-y: auto");
    expect(rule(phone, ".anc-breed__creatures")).toContain("max-height: 142px");
    // Two rows of five empty places on a phone, three on a computer.
    expect(phone).toContain(".anc-breed__creatures > .anc-face--none:nth-child(n + 11) { display: none; }");
  });
});

describe("rendering, EX effects and clean copy", () => {
  test("renders waiting, paused, hatched and empty nests, and the pair facing each other", () => {
    const ember = makeCreature("emberoth", "Emberoth");
    const thal = makeCreature("thalune", "Thalune");
    serverSays({
      nests: makeView(
        [makeEgg(1, NOW + 6 * HOUR), makeEgg(2, NOW - 1000), makeEgg(3, NOW + 12 * HOUR, ["Emberoth", "Thalune"], 12 * HOUR, "Breeding opens at total level 40.")],
        { Emberoth: 4, Thalune: 2 },
      ),
      creatures: [ember, thal],
      pair: readyPair,
    });
    const html = draw([ember, thal]);
    expect(html.match(/class="anc-nest anc-nest--egg/g)).toHaveLength(3);
    expect(html.match(/anc-nest--ready"/g)).toHaveLength(1);
    expect(html.match(/anc-nest--paused"/g)).toHaveLength(1);
    expect(html.match(/class="anc-nest"/g)).toHaveLength(2);
    expect(html).toContain('data-facing="right"');
    expect(html).toContain('data-facing="left"');
    expect(html).not.toContain("anc-breed__middle--waiting");
    expect(html).not.toContain("\u2014");
  });

  test("a creature with an EX part gleams, and one without does not", () => {
    const plain = makeCreature("thalune", "Thalune");
    const other = makeCreature("gravorn", "Gravorn");
    const gleaming = makeCreature("emberoth", "Emberoth", { parts: plain.parts.map((part) => ({ ...part, skillId: `made-up-emberoth-${part.part}`, ex: part.part === "crown" })) });
    serverSays({ nests: makeView([], { Emberoth: 5, Thalune: 5, Gravorn: 5 }), creatures: [gleaming, plain, other], pair: readyPair });
    const show = (...parents: ReadableCreature[]) => {
      const html = draw(parents);
      return html.slice(0, html.indexOf("anc-breed__side"));
    };
    expect(show(gleaming, plain)).toContain("anc-creature__layer--ex");
    expect(show(gleaming, plain)).toContain("anc-creature__sparkle");
    expect(show(other, plain)).not.toContain("anc-creature__layer--ex");
    expect(show(other, plain)).not.toContain("anc-creature__sparkle");
  });
});
