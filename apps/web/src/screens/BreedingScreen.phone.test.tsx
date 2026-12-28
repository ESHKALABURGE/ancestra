// Phone pass of the Breeding screen (#173, screens.md section 3-4, D-26, D-48):
// stacked Parent A + Parent B shrine cards at 375px, readable cel-shaded sprites,
// EX gleam + sparkle effects, stacked egg hatch timer cards, >= 44px tap targets,
// touch-action: manipulation, zero horizontal overflow, and safe dock clearance above #169.
import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { breakpoints, MIN_TAP_TARGET } from "../ui-kit";
import { BreedingScreen } from "./BreedingScreen";
import {
  BREEDING_PHONE_MAX_WIDTH,
  breedingScreenCss,
  resolveBreedingCreatureParts,
} from "./breedingScreenStyles";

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

const PHONE_QUERY = `@media (max-width: ${BREEDING_PHONE_MAX_WIDTH})`;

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

const phoneCss = mediaBlock(breedingScreenCss, PHONE_QUERY);
const narrowCss = mediaBlock(breedingScreenCss, "@media (max-width: 359.98px)");
const reducedMotionCss = mediaBlock(breedingScreenCss, "@media (prefers-reduced-motion: reduce)");

const NOW = 1_800_000_000_000;
const HOUR = 60 * 60 * 1000;

const serverSays = (answers: Answers) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (args === "skip") return undefined;
    if (name === "breeding:nests") return answers.nests;
    if (name === "creatures:list") return answers.creatures;
    if (name === "players:me") return answers.me;
    if (name === "breeding:pair") return answers.pair;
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
  parts: (["crown", "eyes", "arms", "mantle", "tail"] as const).map((part) => ({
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
  breedsPerCreature: 5,
  creatures: Object.entries(breedsLeft).map(([name, left]) => ({ id: creatureId(name), breedsLeft: left })),
});

const me: NonNullable<Me> = { displayName: "Jasper", day: "2027-01-15", energy: 120, resetsAt: Date.parse("2027-01-15T20:00:00Z"), totalLevel: 45 };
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

describe("phone breakpoint coverage and isolation", () => {
  test("covers every iPhone width (375px to 430px) and stops cleanly before tablet", () => {
    const max = Number.parseFloat(BREEDING_PHONE_MAX_WIDTH);
    expect(max).toBeGreaterThanOrEqual(430);
    expect(max).toBeLessThan(breakpoints.tablet);
    expect(phoneCss).not.toBe("");
  });

  test("preserves tablet and laptop multi-column nest and pedestal grids outside phone", () => {
    const outsidePhone = breedingScreenCss.replace(phoneCss, "");
    expect(outsidePhone).toContain(`@media (min-width: ${breakpoints.tablet}px)`);
    expect(outsidePhone).toContain("@media (min-width: 932px)");
    expect(outsidePhone).toContain("grid-template-columns: repeat(5, minmax(0, 1fr))");
    expect(rule(outsidePhone, ".anc-brd-shell .anc-brd-pedestal")).toContain(
      "grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)",
    );
  });

  test("does not leave stale 600px breakpoint rules fighting the canonical phone breakpoint", () => {
    expect(breedingScreenCss).not.toContain("@media (max-width: 600px)");
  });
});

describe("phone layout: overflow protection and safe dock padding above #169", () => {
  test("clears #169's bottom mobile dock and safe-area inset and prevents horizontal overflow", () => {
    const shellBase = rule(breedingScreenCss, ".anc-brd-shell");
    expect(shellBase).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(shellBase).toContain("max-width: 100%");
    expect(shellBase).toContain("box-sizing: border-box");

    const shellPhone = rule(phoneCss, ".anc-brd-shell");
    expect(shellPhone).toContain("overflow-x: clip");
    expect(shellPhone).toContain("padding-bottom:");
    expect(shellPhone).toContain(`var(--anc-tap, ${MIN_TAP_TARGET}px)`);
    expect(shellPhone).toContain("env(safe-area-inset-bottom, 0px)");
  });

  test("badges and long copy wrap inside picker cards instead of blowing out 375px width", () => {
    const badgePhone = rule(phoneCss, ".anc-brd-shell .anc-brd-picker-card .anc-badge");
    expect(badgePhone).toContain("max-width: 100%");
    expect(badgePhone).toContain("white-space: normal");

    const pickerBodyPhone = rule(phoneCss, ".anc-brd-shell .anc-brd-picker-card__body");
    expect(pickerBodyPhone).toContain("min-width: 0");
    expect(pickerBodyPhone).toContain("overflow-wrap: anywhere");
    expect(pickerBodyPhone).toContain("margin: 0");
  });
});

describe("phone touch controls: >= 44px tap targets and touch-action manipulation", () => {
  test("every button in BreedingScreen disables double-tap zoom delay and grey iOS tap flash", () => {
    const baseBtn = rule(breedingScreenCss, ".anc-brd-shell .anc-button");
    expect(baseBtn).toContain("touch-action: manipulation");
    expect(baseBtn).toContain("-webkit-tap-highlight-color: transparent");
  });

  test("all Breed, Collect, Pick and Unpick buttons enforce >= 44px tap targets on phone", () => {
    const phoneButtons = rule(phoneCss, ".anc-brd-shell .anc-button,\n  .anc-brd-shell .anc-button--small");
    expect(phoneButtons).toContain(`min-height: var(--anc-tap, ${MIN_TAP_TARGET}px)`);
    expect(phoneButtons).toContain(`min-width: var(--anc-tap, ${MIN_TAP_TARGET}px)`);
    expect(phoneButtons).toContain("touch-action: manipulation");
    expect(phoneButtons).toContain("-webkit-tap-highlight-color: transparent");
  });

  test("Collect, Start breeding, and Pick/Unpick buttons expand to full thumb width on phone", () => {
    expect(rule(phoneCss, ".anc-brd-shell .anc-brd-nest__text .anc-button")).toContain("width: 100%");
    expect(rule(phoneCss, ".anc-brd-shell .anc-brd-pair__action .anc-button")).toContain("width: 100%");
    const pickerBtn = rule(phoneCss, ".anc-brd-shell .anc-brd-picker-card__body .anc-button");
    expect(pickerBtn).toContain("flex: 1 0 100%");
    expect(pickerBtn).toContain("width: 100%");
  });
});

describe("phone Breeding Nest Incubator and Parent Pairing Shrine layout", () => {
  test("egg hatch timer cards stack cleanly in a single column with compact horizontal nest rows", () => {
    expect(rule(phoneCss, ".anc-brd-shell .anc-brd-nest-grid")).toContain("grid-template-columns: minmax(0, 1fr)");
    const nestPhone = rule(phoneCss, ".anc-brd-shell .anc-brd-nest");
    expect(nestPhone).toContain("display: grid");
    expect(nestPhone).toContain("grid-template-columns: 64px minmax(0, 1fr)");
    expect(nestPhone).toContain("text-align: left");
    expect(rule(phoneCss, ".anc-brd-shell .anc-brd-nest__egg")).toContain("width: 64px");
    expect(rule(narrowCss, ".anc-brd-shell .anc-brd-nest")).toContain("grid-template-columns: 48px minmax(0, 1fr)");
  });

  test("Parent A and Parent B shrine cards stack full-width at 375px with readable cel-shaded sprites", () => {
    const pedestalPhone = rule(phoneCss, ".anc-brd-shell .anc-brd-pedestal");
    expect(pedestalPhone).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(pedestalPhone).toContain("justify-items: stretch");

    const slotPhone = rule(phoneCss, ".anc-brd-shell .anc-brd-pedestal__slot");
    expect(slotPhone).toContain("width: 100%");
    expect(slotPhone).toContain("min-height: 148px");

    const emptySlotPhone = rule(phoneCss, ".anc-brd-shell .anc-brd-pedestal__slot--empty");
    expect(emptySlotPhone).toContain("min-height: 84px");

    const spritePhone = rule(phoneCss, ".anc-brd-shell .anc-brd-pedestal__sprite");
    expect(spritePhone).toContain("transform: scale(0.8)");

    const crestPhone = rule(phoneCss, ".anc-brd-shell .anc-brd-pedestal__crest");
    expect(crestPhone).toContain("justify-self: center");
    expect(crestPhone).toContain("width: 44px");
    expect(crestPhone).toContain("height: 44px");
  });

  test("hatch time and mutation runes stack full-width on phone and style Low, Medium, High tiers", () => {
    expect(rule(phoneCss, ".anc-brd-shell .anc-brd-pair__runes")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(phoneCss, ".anc-brd-shell .anc-brd-rune")).toContain("width: 100%");
    expect(breedingScreenCss).toContain(".anc-brd-rune--low");
    expect(breedingScreenCss).toContain(".anc-brd-rune--medium");
    expect(breedingScreenCss).toContain(".anc-brd-rune--high");
  });

  test("respects prefers-reduced-motion for incubator eggs and EX pulse", () => {
    expect(reducedMotionCss).toContain(".anc-brd-nest--incubating .anc-brd-nest__egg");
    expect(reducedMotionCss).toContain(".anc-brd-nest--hatched .anc-brd-nest__egg");
    expect(reducedMotionCss).toContain(".anc-brd-pedestal__ex-gem");
    expect(reducedMotionCss).toContain("animation: none");
  });
});

describe("phone rendering, EX effects, and clean copy", () => {
  test("renders stacked nests (incubating, paused, hatched, empty), parent shrine, and picker cards cleanly", () => {
    const ember = makeCreature("emberoth", "Emberoth");
    const thal = makeCreature("thalune", "Thalune");
    const nests = makeView(
      [
        makeEgg(1, NOW + 6 * HOUR, ["Emberoth", "Thalune"]),
        makeEgg(2, NOW - 1000, ["Emberoth", "Thalune"]),
        makeEgg(3, NOW + 12 * HOUR, ["Emberoth", "Thalune"], 12 * HOUR, "Breeding opens at total level 40."),
      ],
      { Emberoth: 4, Thalune: 2 },
    );
    serverSays({ nests, creatures: [ember, thal], me, pair: readyPair });

    const html = renderToStaticMarkup(<BreedingScreen startWith={[ember.id, thal.id]} />);

    expect(html).toContain('class="anc-brd-shell"');
    expect(html).toContain("anc-brd-nest--incubating");
    expect(html).toContain("anc-brd-nest--hatched");
    expect(html).toContain("anc-brd-nest--paused");
    expect(html).toContain("anc-brd-nest--empty");
    expect(html).toContain("anc-brd-pedestal__crest--ready");
    expect(html).toContain('data-facing="right"');
    expect(html).toContain('data-facing="left"');
    expect(html).toContain("Hatch time: 1 day 12 hours.");
    expect(html).toContain("Mutation chance: Medium.");
    expect(html).toContain("Start breeding");
    expect(html).toContain("Collect");
    // Zero em dashes in UI markup.
    expect(html).not.toContain("\u2014");
  });

  test("EX creatures show the EX effect in both the Parent Pairing Shrine and the creature picker", () => {
    const exParent = makeCreature("emberoth", "Emberoth", {
      parts: (["crown", "eyes", "arms", "mantle", "tail"] as const).map((part) => ({
        part,
        skillId: `made-up-emberoth-${part}`,
        skill: { name: `Made-up ${part} skill`, effects: [{ effect: "strike", strength: 30 }] },
        ex: part === "crown" || part === "arms",
        exPoints: part === "crown" || part === "arms" ? 100 : 20,
        exPointsNeeded: 100,
      })),
    });
    const plainParent = makeCreature("thalune", "Thalune");

    const resolvedEx = resolveBreedingCreatureParts(exParent.classId, exParent.parts);
    expect(resolvedEx.filter((p) => p.ex).map((p) => p.part)).toEqual(["crown", "arms"]);

    serverSays({
      nests: makeView([], { Emberoth: 5, Thalune: 5 }),
      creatures: [exParent, plainParent],
      me,
      pair: { ...readyPair, mutationChance: "Low" },
    });

    const html = renderToStaticMarkup(<BreedingScreen startWith={[exParent.id, plainParent.id]} />);

    // Pedestal slot EX treatment + layered EX gleam & sparkle on the sprite.
    expect(html).toContain("anc-brd-pedestal__slot--ex");
    expect(html).toContain("anc-brd-pedestal__ex-gem");
    expect(html).toContain("anc-creature__layer--ex");
    expect(html).toContain("anc-creature__sparkle");

    // Picker card EX treatment + CreatureAvatar EX star gem.
    expect(html).toContain("anc-brd-picker-card--ex");
    expect(html).toContain("anc-creature-avatar__ex");
    expect(html).toContain("anc-brd-rune--low");

    // Only the EX creature gets data-has-ex="true" (once in pedestal, once in picker card).
    expect(html.match(/data-has-ex="true"/g)).toHaveLength(2);
    expect(html).not.toContain("\u2014");
  });

  test("non-EX creatures render without EX shimmer markers", () => {
    const plainA = makeCreature("gravorn", "Gravorn");
    const plainB = makeCreature("briaroth", "Briaroth");
    serverSays({
      nests: makeView([], { Gravorn: 5, Briaroth: 5 }),
      creatures: [plainA, plainB],
      me,
      pair: readyPair,
    });

    const html = renderToStaticMarkup(<BreedingScreen startWith={[plainA.id, plainB.id]} />);

    expect(html).not.toContain("anc-brd-pedestal__slot--ex");
    expect(html).not.toContain("anc-brd-pedestal__ex-gem");
    expect(html).not.toContain("anc-brd-picker-card--ex");
    expect(html).not.toContain("anc-creature-avatar__ex");
    expect(html).not.toContain("anc-creature__layer--ex");
    expect(html).not.toContain("anc-creature__sparkle");
    expect(html).not.toContain("\u2014");
  });
});
