// Phone pass of the Battle, Capture, and Collection / Team screens (#172, D-48, screens.md section 1, 3, 4):
// Verifies responsive 375px-430px iPhone styling, >= 44px tap targets, touch-action: manipulation,
// zero horizontal overflow, grounded one-row courtyard 3v3 arena with lore-scaled layered sprites,
// swipeable strict 4:3 skill-card dock, stacked Capture shrine with centered layered creatures,
// non-overlapping Team / Bestiary lore & origin skill cards, and safe clearance above #169's bottom dock.
import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { AppShell, MIN_TAP_TARGET, breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { BattleScreen, type FightView } from "./BattleScreen";
import {
  BATTLE_COMPACT_PHONE_MAX_WIDTH,
  BATTLE_PHONE_MAX_WIDTH,
  battleScreenCss,
} from "./battleScreenStyles";
import type { CaptureChoice, CaptureCreature, CaptureView } from "./captureWords";
import { CollectionScreen } from "./CollectionScreen";
import { ConfirmButton } from "./ConfirmButton";
import { TeamScreen } from "./TeamScreen";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

const PHONE_QUERY = `@media (max-width: ${BATTLE_PHONE_MAX_WIDTH})`;
const COMPACT_PHONE_QUERY = `@media (max-width: ${BATTLE_COMPACT_PHONE_MAX_WIDTH})`;
const SHORT_PHONE_QUERY = `@media (max-width: ${BATTLE_PHONE_MAX_WIDTH}) and (max-height: 620px)`;
const ULTRA_NARROW_QUERY = "@media (max-width: 359.98px)";
const EM_DASH = "\u2014";

/** Extracts the body of the first `@media` block whose header starts with `query` and `{`. */
function mediaBlock(css: string, query: string): string {
  const token = `${query} {`;
  const start = css.indexOf(token);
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

/** Returns the concatenated declarations of every standalone rule in `css` whose exact selector matches `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?:^|[};]|\\*/)\\s*${escaped} \\{([^}]*)\\}`, "g");
  const blocks: string[] = [];
  for (const match of css.matchAll(pattern)) {
    blocks.push(match[1]);
  }
  return blocks.join("\n");
}

/** Extracts only the `<main>` screen body (excluding `<style>` tags and AppShell chrome). */
const mainContent = (html: string) =>
  (/<main[^>]*>([\s\S]*?)<\/main>/.exec(html)?.[1] ?? "").replace(/<style[\s\S]*?<\/style>/g, "");

const phoneCss = mediaBlock(battleScreenCss, PHONE_QUERY);
const compactPhoneCss = mediaBlock(battleScreenCss, COMPACT_PHONE_QUERY);
const shortPhoneCss = mediaBlock(battleScreenCss, SHORT_PHONE_QUERY);
const ultraNarrowCss = mediaBlock(battleScreenCss, ULTRA_NARROW_QUERY);

type Battle = Exclude<FightView, { status: "notStarted" }>;
type BattleCreature = Battle["creatures"][number];
type BattleSkill = Extract<BattleCreature["skills"][number], { hidden?: false }>;
type HiddenSkill = Extract<BattleCreature["skills"][number], { hidden: true }>;
type TurnMove = NonNullable<Battle["turn"]>["moves"][number];
type Collection = NonNullable<FunctionReturnType<typeof api.creatures.list>>;
type CollectionCreature = Collection[number];
type CollectionPart = CollectionCreature["parts"][number];
type Me = FunctionReturnType<typeof api.players.me>;

const ENCOUNTER_ID = "encounter-phone-1" as FightView["encounterId"];

const makeSkill = (skillId: string, name: string, overrides: Partial<BattleSkill> = {}): BattleSkill => ({
  skillId,
  name,
  part: "arms",
  ex: false,
  target: "oneEnemy",
  effects: [{ effect: "strike", strength: 30 }],
  cost: 2,
  ...overrides,
});

const makeHidden = (creatureId: string, part: HiddenSkill["part"]): HiddenSkill => ({
  hidden: true,
  key: `hidden:${creatureId}:${part}`,
  part,
});

const asMove = (skill: BattleSkill, targets: string[] | null): TurnMove => ({
  skillId: skill.skillId,
  name: skill.name,
  part: skill.part,
  cost: skill.cost,
  ex: skill.ex,
  target: skill.target,
  effects: skill.effects,
  targets,
});

const SUNFIRE = makeSkill("sunfire-halo", "Sunfire Halo", {
  part: "crown",
  ex: true,
  target: "allEnemies",
  effects: [{ effect: "sweep", strength: 24 }],
});
const FLAME_WHIP = makeSkill("flame-whip", "Flame Whip", {
  part: "arms",
  target: "oneEnemy",
  effects: [{ effect: "strike", strength: 30 }],
});
const OCEAN_MANTLE = makeSkill("ocean-mantle", "Ocean Mantle", {
  part: "mantle",
  target: "self",
  effects: [{ effect: "shield", strength: 26, turns: 2 }],
  cost: 8,
});
const SPARK_GLANCE = makeSkill("spark-glance", "Spark Glance", {
  part: "eyes",
  target: "oneEnemy",
  effects: [{ effect: "strike", strength: 18 }],
});
const PLAIN_MOVE: TurnMove = {
  skillId: "plain-attack",
  name: "Plain attack",
  part: null,
  cost: 0,
  ex: false,
  target: "oneEnemy",
  effects: [{ effect: "strike", strength: 15 }],
  targets: ["wild-1", "wild-2", "wild-3"],
};

const makeFighter = (
  id: string,
  side: BattleCreature["side"],
  classId: string,
  className: string,
  overrides: Partial<BattleCreature> = {},
): BattleCreature => ({
  id,
  side,
  classId,
  className,
  health: 110,
  fullHealth: 110,
  mana: 5,
  fullMana: 10,
  defeated: false,
  effects: [],
  skills: [],
  ...overrides,
});

const ACTIVE_3V3_BATTLE: Battle = {
  status: "going",
  encounterId: ENCOUNTER_ID,
  kind: "wild",
  creatures: [
    makeFighter("mine-a", "player", "emberoth", "Emberoth", {
      skills: [SUNFIRE, SPARK_GLANCE, FLAME_WHIP, OCEAN_MANTLE],
      effects: [{ kind: "empower", size: 20, turnsLeft: 2 }],
    }),
    makeFighter("mine-b", "player", "gravorn", "Gravorn", { skills: [OCEAN_MANTLE] }),
    makeFighter("mine-c", "player", "thalune", "Thalune", { skills: [SPARK_GLANCE] }),
    makeFighter("wild-1", "wild", "noctharn", "Noctharn", {
      skills: [
        makeHidden("wild-1", "crown"),
        makeHidden("wild-1", "eyes"),
        FLAME_WHIP,
        makeHidden("wild-1", "mantle"),
        makeHidden("wild-1", "tail"),
      ],
    }),
    makeFighter("wild-2", "wild", "zephyrn", "Zephyrn", {
      skills: [makeHidden("wild-2", "crown"), makeHidden("wild-2", "tail")],
    }),
    makeFighter("wild-3", "wild", "briaroth", "Briaroth", {
      skills: [makeHidden("wild-3", "mantle")],
    }),
  ],
  turn: {
    creatureId: "mine-a",
    rest: { gives: 2 },
    moves: [
      asMove(SUNFIRE, null),
      asMove(SPARK_GLANCE, ["wild-1", "wild-2", "wild-3"]),
      asMove(FLAME_WHIP, ["wild-1", "wild-2", "wild-3"]),
      PLAIN_MOVE,
    ],
  },
  upcomingTurns: ["mine-a", "wild-1", "mine-b", "wild-2", "mine-c", "wild-3"],
  tieBreakOrder: ["mine-a", "wild-1", "mine-b", "wild-2", "mine-c", "wild-3"],
  eventsFrom: 0,
  events: [
    { type: "skillUsed", byId: "wild-1", skillId: FLAME_WHIP.skillId, ex: false, targetId: "mine-a" },
    {
      type: "damage",
      byId: "wild-1",
      skillId: FLAME_WHIP.skillId,
      targetId: "mine-a",
      amount: 18,
      lucky: false,
      absorbed: 0,
      healthLost: 18,
      healthLeft: 92,
      defeated: false,
    },
  ],
  eventCount: 2,
  result: null,
  endedBy: null,
  exAwards: [],
  runAway: { offered: true, energy: 2 },
};

const PRE_BATTLE_BOSS: FightView = {
  status: "notStarted",
  encounterId: ENCOUNTER_ID,
  kind: "boss",
  canStart: true,
  entryCost: { energy: 75, canPay: true, opensAgainAt: undefined },
  runAway: { offered: true, energy: 2 },
};

const WON_BATTLE: Battle = {
  ...ACTIVE_3V3_BATTLE,
  status: "over",
  turn: null,
  upcomingTurns: [],
  result: "win",
  endedBy: "played",
  runAway: null,
  creatures: ACTIVE_3V3_BATTLE.creatures.map((creature) =>
    creature.side === "wild" ? { ...creature, health: 0, defeated: true } : creature,
  ),
  exAwards: [
    {
      creatureId: "mine-a" as Battle["exAwards"][number]["creatureId"],
      part: "crown",
      skillId: SUNFIRE.skillId,
      points: 10,
      exPoints: 65,
      exPointsNeeded: 100,
      becameEx: false,
    },
  ],
};

const makeCaptureChoices = (hints: CaptureChoice["hint"][], energy: number): CaptureChoice[] =>
  [0, 15, 45, 100].map((cost, boosts) => ({
    boosts,
    hint: hints[boosts],
    energy: cost,
    canPay: cost <= energy,
  }));

const SAMPLE_CAPTURE: CaptureView = {
  encounterId: ENCOUNTER_ID,
  leftBehind: false,
  leftByYou: false,
  boostPrices: [15, 30, 55],
  creatures: [
    {
      id: "wild-1",
      classId: "noctharn",
      className: "Noctharn",
      attempt: null,
      choices: makeCaptureChoices(["Fair", "Good", "Good", "Strong"], 50),
    } satisfies CaptureCreature,
    {
      id: "wild-2",
      classId: "zephyrn",
      className: "Zephyrn",
      attempt: { boosts: 1, energySpent: 15, caught: true, creatureId: "c-new" as never },
      choices: null,
    } satisfies CaptureCreature,
    {
      id: "wild-3",
      classId: "briaroth",
      className: "Briaroth",
      attempt: { boosts: 0, energySpent: 0, caught: false, creatureId: null },
      choices: null,
    } satisfies CaptureCreature,
  ],
};

const SAMPLE_ME: NonNullable<Me> = {
  displayName: "Jasper",
  day: "2026-12-28",
  energy: 50,
  resetsAt: Date.parse("2026-12-28T16:00:00Z"),
  totalLevel: 24,
};

const makeCollectionPart = (part: CollectionPart["part"], overrides: Partial<CollectionPart> = {}): CollectionPart => ({
  part,
  skillId: `phone-${part}`,
  skill: {
    name: `Sample ${part} skill`,
    effects: [{ effect: "strike", strength: 25 }],
    description: `Strikes one foe with ${part} power.`,
  },
  ex: false,
  exPoints: 40,
  exPointsNeeded: 100,
  ...overrides,
});

const SAMPLE_COLLECTION: Collection = [
  {
    id: "col-1" as CollectionCreature["id"],
    name: "Cinder",
    origin: "starter",
    readable: true,
    classId: "emberoth",
    className: "Emberoth",
    matchingParts: 5,
    purity: 1,
    stats: { health: 120, attack: 18, defense: 12, speed: 17, luck: 0.14 },
    teamHealingShare: 0,
    locked: null,
    teamPosition: 1,
    parts: [
      makeCollectionPart("crown", {
        skillId: "sunfire-halo",
        ex: true,
        exPoints: 100,
        skill: {
          name: "Sunfire Halo",
          effects: [{ effect: "sweep", strength: 24 }],
          description: "Scorches every enemy in a sunlit ring.",
          ...({ originStory: "First kindled above the high shrine stones." } as object),
        } as NonNullable<CollectionPart["skill"]>,
      }),
      makeCollectionPart("eyes", { skillId: "spark-glance" }),
      makeCollectionPart("arms", { skillId: "flame-whip" }),
      makeCollectionPart("mantle", { skillId: "ember-cloak" }),
      makeCollectionPart("tail", { skillId: "cinder-lash" }),
    ],
  },
  {
    id: "col-2" as CollectionCreature["id"],
    origin: "captured",
    readable: true,
    classId: "thalune",
    className: "Thalune",
    matchingParts: 4,
    purity: 0.8,
    stats: { health: 115, attack: 14, defense: 14, speed: 15, luck: 0.1 },
    teamHealingShare: 0.12,
    locked: null,
    teamPosition: 2,
    parts: (["crown", "eyes", "arms", "mantle", "tail"] as const).map((slot) => makeCollectionPart(slot)),
  },
  {
    id: "col-3" as CollectionCreature["id"],
    origin: "bred",
    readable: true,
    classId: "wanderyn",
    className: "Wanderyn",
    matchingParts: 0,
    purity: 0,
    stats: { health: 105, attack: 13, defense: 13, speed: 16, luck: 0.1 },
    teamHealingShare: 0,
    locked: "This creature is locked. You can use it again at total level 30.",
    teamPosition: null,
    parts: (["crown", "eyes", "arms", "mantle", "tail"] as const).map((slot) => makeCollectionPart(slot)),
  },
];

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (args === "skip") return undefined;
    if (name === "walk:here") {
      return {
        regionLabel: "Cinderback",
        position: { region: { x: 0, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 7, y: 7 } },
      };
    }
    if (name === "capture:view") return SAMPLE_CAPTURE;
    if (name === "players:me") return SAMPLE_ME;
    if (name === "creatures:list") return SAMPLE_COLLECTION;
    return undefined;
  }) as typeof useQuery);
});

describe("Phone breakpoints, isolation, zero em dashes & #169 dock clearance (#172)", () => {
  test("matches #169 PHONE_MAX_WIDTH, covers 375px-430px iPhones, and stops below tablet", () => {
    expect(BATTLE_PHONE_MAX_WIDTH).toBe(PHONE_MAX_WIDTH);
    const max = Number.parseFloat(BATTLE_PHONE_MAX_WIDTH);
    const compactMax = Number.parseFloat(BATTLE_COMPACT_PHONE_MAX_WIDTH);
    expect(max).toBeGreaterThanOrEqual(430);
    expect(max).toBeLessThan(breakpoints.tablet);
    expect(compactMax).toBe(540);
    expect(compactMax).toBeGreaterThanOrEqual(430);
    expect(compactMax).toBeLessThan(max);
    expect(MIN_TAP_TARGET).toBe(44);
    expect(phoneCss).not.toBe("");
    expect(compactPhoneCss).not.toBe("");
    expect(shortPhoneCss).not.toBe("");
    expect(ultraNarrowCss).not.toBe("");
  });

  test("contains zero em dashes and zero game-rule or content imports in battleScreenStyles.ts", () => {
    expect(battleScreenCss).not.toContain(EM_DASH);

    const dir = dirname(fileURLToPath(import.meta.url));
    const source = readFileSync(join(dir, "battleScreenStyles.ts"), "utf8");
    expect(source).not.toContain("packages/");
    expect(source).not.toContain("content/");
    expect(source).not.toContain(EM_DASH);
  });

  test("preserves desktop layout rules outside phone media queries", () => {
    const outsidePhone = battleScreenCss
      .replace(phoneCss, "")
      .replace(compactPhoneCss, "")
      .replace(shortPhoneCss, "")
      .replace(ultraNarrowCss, "");
    expect(outsidePhone).toContain("calc(100dvh - 56px)");
    expect(outsidePhone).toContain("grid-template-columns: repeat(5, minmax(0, 1fr))");
    expect(outsidePhone).toContain("flex: 0 1 clamp(104px, min(14.8vw, 19.5dvh), 164px)");
  });

  test("clears #169's raised World bottom dock on Battle, Capture & Collection and relaxes in focus mode", () => {
    for (const [selector, focusSelector] of [
      [".anc-b-deck", ".anc-frame--focus .anc-b-deck"],
      [".anc-b-shell--not-started", ".anc-frame--focus .anc-b-shell--not-started"],
      [".anc-b-inspector-backdrop", ".anc-frame--focus .anc-b-inspector-backdrop"],
      [".anc-b-shell--ended", ".anc-frame--focus .anc-b-shell--ended"],
      [".anc-col-shell", ".anc-frame--focus .anc-col-shell"],
    ]) {
      const normal = rule(phoneCss, selector);
      expect(normal, `${selector} raised dock clearance`).toContain("var(--anc-tap) / 2");
      expect(normal, `${selector} safe-area`).toContain("env(safe-area-inset-bottom");

      const focus = rule(phoneCss, focusSelector);
      expect(focus, `${focusSelector} safe-area`).toContain("env(safe-area-inset-bottom");
      expect(focus, `${focusSelector} no raised dock pad`).not.toContain("var(--anc-tap) / 2");
    }

    const endedMain = rule(
      phoneCss,
      ".anc-frame .anc-frame__main:has(.anc-b-shell--ended),\n  .anc-frame--full-bleed .anc-frame__main:has(.anc-b-shell--ended)",
    );
    expect(endedMain).toContain("var(--anc-tap) / 2");
    expect(endedMain).toContain("overflow-x: clip");
  });

  test("enforces >= 44px tap targets and touch-action: manipulation across all three screens", () => {
    const tapSelectors = [
      ".anc-b-shell .anc-button,\n  .anc-col-shell .anc-button,\n  .anc-team-shell .anc-button",
      ".anc-b-encounter__fight .anc-button",
      ".anc-b-encounter .anc-b-runaway .anc-button",
      ".anc-b-log-trigger",
      ".anc-b-log-popover__close",
      ".anc-b-figure__hit",
      ".anc-b-inspector__close,\n  .anc-b-inspector__back",
      ".anc-b-dock-skill-card",
      ".anc-b-dock .anc-b-runaway .anc-button,\n  .anc-b-target-panel .anc-b-runaway .anc-button",
      ".anc-b-target-chip .anc-button",
      ".anc-b-target-grid > .anc-button",
      ".anc-cap-choice .anc-button",
      ".anc-cap-footer .anc-button",
      ".anc-team-tabs__item .anc-button",
      ".anc-col-card__footer .anc-button",
      ".anc-col-name-form .anc-button",
    ];
    for (const selector of tapSelectors) {
      const body = rule(phoneCss, selector);
      expect(body, `${selector} min-height`).toContain("min-height: var(--anc-tap)");
      expect(body, `${selector} touch-action`).toContain("touch-action: manipulation");
    }
  });
});

describe("Screen 1: BattleScreen on mobile phone (390x844)", () => {
  test("grounds layered 3v3 fighters on one courtyard row with lore-proportional scaling and readable HP plates", () => {
    expect(rule(phoneCss, ".anc-b-arena")).toContain("overflow-x: hidden");
    expect(rule(phoneCss, ".anc-b-arena__field")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(rule(phoneCss, ".anc-b-formation")).toContain("justify-content: flex-end");
    expect(rule(phoneCss, ".anc-b-formation__slots--n1")).toContain("display: grid");
    expect(rule(phoneCss, ".anc-b-formation__slots--n2")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(rule(phoneCss, ".anc-b-formation__slots--n3")).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
    expect(
      rule(phoneCss, ".anc-b-formation__slots--n2 > .anc-b-figure,\n  .anc-b-formation__slots--n3 > .anc-b-figure"),
    ).toContain("grid-row: 1");
    expect(rule(phoneCss, ".anc-b-formation__slots .anc-b-figure")).toContain("align-self: end");

    // Lore-proportional scaling across 1v1, 2v2, and 3v3 with smooth cel-shaded rendering
    expect(rule(phoneCss, ".anc-b-formation__slots--n1 .anc-b-figure__sprite-wrap")).toContain("--anc-fighter-size:");
    expect(rule(phoneCss, ".anc-b-formation__slots--n2 .anc-b-figure__sprite-wrap")).toContain("--anc-fighter-size:");
    expect(rule(phoneCss, ".anc-b-formation__slots--n3 .anc-b-figure__sprite-wrap")).toContain("--anc-fighter-size:");
    expect(rule(phoneCss, ".anc-b-figure__sprite")).toContain("image-rendering: auto");
    expect(phoneCss).toContain("transform: scale(tan(atan2(var(--anc-scaled-fighter-size), 96px)))");

    // Readable single-line HP plates on 3v3 phone formation
    expect(rule(phoneCss, ".anc-b-figure__head strong")).toContain("text-overflow: ellipsis");
    expect(rule(phoneCss, ".anc-b-formation__slots--n3 .anc-b-figure__hp .anc-stat__head > span:first-child")).toContain(
      "display: none",
    );
  });

  test("styles compact topbar + region modifier, swipeable 4:3 skill-card hand, target picker, Run away, and short-phone scroll", () => {
    expect(rule(phoneCss, ".anc-b-topbar")).toContain("flex-direction: column");
    expect(rule(phoneCss, ".anc-b-topbar__modifier .anc-region-banner__headline")).toContain("text-overflow: ellipsis");
    expect(rule(phoneCss, ".anc-b-timeline ol")).toContain("scroll-snap-type: x proximity");
    expect(rule(phoneCss, ".anc-b-log-popover")).toContain("calc(100vw - 12px)");

    // Swipeable skill-card hand preserves strict 4:3 art ratio and auto height so stats never clip
    const hand = rule(phoneCss, ".anc-b-card-hand");
    expect(hand).toContain("display: flex");
    expect(hand).toContain("overflow-x: auto");
    expect(hand).toContain("scroll-snap-type: x proximity");
    expect(hand).toContain("overscroll-behavior-x: contain");

    const slot = rule(phoneCss, ".anc-b-card-slot");
    expect(slot).toContain("flex: 0 0 clamp(116px, 31.5vw, 138px)");
    expect(slot).toContain("scroll-snap-align: start");

    expect(rule(phoneCss, ".anc-b-dock-skill-card")).toContain("height: auto !important");
    expect(rule(phoneCss, ".anc-b-dock-skill-card .anc-skill-card__art")).toContain("aspect-ratio: 4 / 3");
    expect(rule(phoneCss, ".anc-b-inspector__card")).toContain("height: auto !important");
    expect(rule(phoneCss, ".anc-b-inspector__card .anc-skill-card__art")).toContain("aspect-ratio: 4 / 3");

    // Target picker 2-column grid + odd full-width cancel + short-phone arena fallback
    expect(rule(phoneCss, ".anc-b-target-grid")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(rule(phoneCss, ".anc-b-target-grid > .anc-button:last-child:nth-child(odd)")).toContain("grid-column: 1 / -1");
    expect(rule(shortPhoneCss, ".anc-b-arena")).toContain("overflow-y: auto");
  });

  test("renders pre-battle boss shrine, active 3v3 battle with layered sprites, targeting, and skill inspector inside mobile AppShell", () => {
    const status = { energy: 50, resetInMs: 3_600_000, totalLevel: 24, displayName: "Jasper" };
    const regionModifier = { regionName: "Cinderback", classId: "emberoth", damagePercent: 10 };

    const preHtml = renderToStaticMarkup(
      <AppShell activeId="world" fullBleed status={status}>
        <BattleScreen view={PRE_BATTLE_BOSS} onLeave={() => {}} regionModifier={regionModifier} />
      </AppShell>,
    );
    expect(preHtml).toContain("anc-b-shell--not-started");
    expect(preHtml).toContain("anc-b-encounter--boss");
    expect(preHtml).toContain("Fight");
    expect(preHtml).toContain("Run away");
    expect(preHtml).toContain("Cinderback");
    expect(renderToStaticMarkup(<BattleScreen view={PRE_BATTLE_BOSS} onLeave={() => {}} />)).not.toContain(EM_DASH);

    const activeHtml = renderToStaticMarkup(
      <AppShell activeId="world" fullBleed status={status}>
        <BattleScreen view={ACTIVE_3V3_BATTLE} onLeave={() => {}} regionModifier={regionModifier} />
      </AppShell>,
    );
    expect(activeHtml).toContain("anc-b-shell--viewport");
    expect(activeHtml).toContain("anc-b-topbar__modifier");
    expect(activeHtml).toContain("anc-b-timeline");
    expect(activeHtml).toContain("anc-b-formation__slots--n3");
    expect(activeHtml).toContain("anc-creature-sprite");
    expect(activeHtml).toContain("anc-creature__layer");
    expect(activeHtml).toContain("anc-b-card-hand");
    expect(activeHtml).toContain("anc-b-dock-skill-card");
    expect(activeHtml).toContain("anc-b-runaway");
    expect(activeHtml).toContain("Run away");
    expect(activeHtml).toContain("Log (2)");
    expect(renderToStaticMarkup(<BattleScreen view={ACTIVE_3V3_BATTLE} onLeave={() => {}} />)).not.toContain(EM_DASH);

    const targetHtml = renderToStaticMarkup(
      <BattleScreen
        view={ACTIVE_3V3_BATTLE}
        onLeave={() => {}}
        startWith={{ creatureId: "mine-a", skillId: FLAME_WHIP.skillId }}
      />,
    );
    expect(targetHtml).toContain("anc-b-target-panel");
    expect(targetHtml).toContain("anc-b-target-grid");
    expect(targetHtml).toContain('data-targetable="true"');
    expect(targetHtml).toContain("Choose another move");
    expect(targetHtml).not.toContain(EM_DASH);

    const inspectHtml = renderToStaticMarkup(
      <BattleScreen view={ACTIVE_3V3_BATTLE} onLeave={() => {}} initialInspectedId="wild-1" />,
    );
    expect(inspectHtml).toContain('data-inspector="enemy"');
    expect(inspectHtml).toContain("anc-b-inspector__grid");
    expect(inspectHtml).toContain("anc-skill-card--mystery");
    expect(inspectHtml).toContain("anc-b-inspector__close");
    expect(inspectHtml).not.toContain(EM_DASH);
  });
});

describe("Screen 2: Capture screen (CaptureStep) on mobile phone (390x844)", () => {
  test("stacks capture cards in 1 column with centered layered creature display and full-width >= 44px boost buttons", () => {
    expect(rule(phoneCss, ".anc-b-shell--ended")).toContain("overflow-x: clip");
    expect(rule(phoneCss, ".anc-b-shell--ended")).toContain("max-height: none");
    expect(rule(phoneCss, ".anc-b-shell--ended")).toContain("overflow-y: visible");
    expect(rule(phoneCss, ".anc-cap-grid")).toContain("grid-template-columns: minmax(0, 1fr)");

    const head = rule(phoneCss, ".anc-cap-card__head");
    expect(head).toContain("flex-direction: column");
    expect(head).toContain("align-items: center");
    expect(head).toContain("text-align: center");
    expect(rule(phoneCss, ".anc-cap-card__head .anc-creature-avatar--md")).toContain("width: 84px");
    expect(rule(phoneCss, ".anc-cap-card__head .anc-creature-avatar--md")).toContain("height: 84px");

    const choice = rule(phoneCss, ".anc-cap-choice");
    expect(choice).toContain("display: flex");
    expect(choice).toContain("flex-direction: column");
    expect(choice).toContain("align-items: stretch");

    const choiceBtn = rule(phoneCss, ".anc-cap-choice .anc-button");
    expect(choiceBtn).toContain("width: 100%");
    expect(choiceBtn).toContain("min-height: var(--anc-tap)");

    const footerBtn = rule(phoneCss, ".anc-cap-footer .anc-button");
    expect(footerBtn).toContain("width: 100%");
    expect(footerBtn).toContain("min-height: var(--anc-tap)");
  });

  test("renders won battle with CaptureStep, layered wild creatures, boost choices, confirm alert, and zero odds leak inside AppShell", () => {
    const html = renderToStaticMarkup(
      <AppShell activeId="world" fullBleed status={{ energy: 50, totalLevel: 24, displayName: "Jasper" }}>
        <BattleScreen view={WON_BATTLE} onLeave={() => {}} />
      </AppShell>,
    );
    expect(html).toContain("anc-b-shell--ended");
    expect(html).toContain("anc-b-result--win");
    expect(html).toContain("anc-b-ex-awards");
    expect(html).toContain("anc-cap-shrine");
    expect(html).toContain("anc-cap-grid");
    expect(html).toContain("anc-cap-card--open");
    expect(html).toContain("anc-cap-card--caught");
    expect(html).toContain("anc-cap-card--escaped");
    expect(html).toContain("anc-creature-avatar--md");
    expect(html).toContain("anc-creature__layer");
    expect(html).toContain("No boost: Fair, free");
    expect(html).toContain("3 boosts: Strong, 100 energy");
    expect(html).toContain("Leave the rest and go back to the map");
    expect(mainContent(html)).not.toContain(EM_DASH);

    // ConfirmButton confirmation state renders clean alert + stacked Yes/Back buttons inside .anc-cap-choice
    const confirmHtml = renderToStaticMarkup(
      <p className="anc-cap-choice">
        <ConfirmButton
          variant="primary"
          label="1 boost: Good, 15 energy"
          question="Spend 15 energy on 1 boost? You spend it either way."
          yes="Yes, spend 15 energy"
          disabled={false}
          onConfirm={() => {}}
          asking
        />
      </p>,
    );
    expect(confirmHtml).toContain('role="alert"');
    expect(confirmHtml).toContain("Yes, spend 15 energy");
    expect(confirmHtml).toContain("No, go back");
    expect(confirmHtml).not.toContain(EM_DASH);
  });
});

describe("Screen 3: Collection / Team & Bestiary screen on mobile phone (390x844)", () => {
  test("styles full-width 2-column team tabs, compact 3-slot party pedestal, non-overlapping 4:3 lore cards & 1rem iOS-safe rename form", () => {
    expect(rule(phoneCss, ".anc-team-shell")).toContain("overflow-x: clip");
    expect(rule(phoneCss, ".anc-col-shell")).toContain("overflow-x: clip");
    expect(rule(phoneCss, ".anc-team-tabs")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(rule(phoneCss, ".anc-team-tabs")).toContain("width: 100%");

    // Active 3-slot party pedestal stays compact side-by-side at 390px and stacks below 360px
    expect(rule(phoneCss, ".anc-col-pedestal__slots")).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
    expect(rule(ultraNarrowCss, ".anc-col-pedestal__slots")).toContain("grid-template-columns: minmax(0, 1fr)");

    // Centered layered creature stage & 3-column stat chips at portrait phone widths
    expect(rule(phoneCss, ".anc-col-card__hero")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(phoneCss, ".anc-col-card__stage")).toContain("width: 164px");
    expect(rule(phoneCss, ".anc-col-card__sprite")).toContain("image-rendering: auto");
    expect(rule(compactPhoneCss, ".anc-col-stat-chips")).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");

    // Lore/origin SkillCards stack single-column on portrait phone (<= 540px), 2-column on landscape phone, preserving 4:3 art & auto height
    expect(rule(phoneCss, ".anc-col-parts")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(rule(compactPhoneCss, ".anc-col-parts")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(phoneCss, ".anc-col-part__card")).toContain("height: auto !important");
    expect(rule(phoneCss, ".anc-col-part__card")).toContain("max-height: none !important");
    expect(rule(phoneCss, ".anc-col-part__card .anc-skill-card__art")).toContain("aspect-ratio: 4 / 3");
    expect(rule(phoneCss, ".anc-col-part__card .anc-skill-card__origin")).toContain("flex: 0 0 auto");

    // Non-overlapping team footer and iOS anti-zoom 1rem rename input with full-width 44px controls
    expect(rule(phoneCss, ".anc-col-card__footer")).toContain("flex-direction: column");
    expect(rule(phoneCss, ".anc-col-card__footer .anc-button")).toContain("width: 100%");
    expect(rule(phoneCss, ".anc-col-name-form")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(rule(phoneCss, ".anc-col-name-form__input")).toContain("font-size: 1rem");
    expect(rule(phoneCss, ".anc-col-name-form__input")).toContain("min-height: var(--anc-tap)");
    expect(rule(phoneCss, ".anc-col-name-form .anc-button:only-of-type")).toContain("grid-column: 1 / -1");
  });

  test("renders TeamScreen & CollectionScreen inside AppShell with layered sprites, lore, origin skill cards, EX bars, and rename form", () => {
    const html = renderToStaticMarkup(
      <AppShell activeId="team" status={{ energy: 50, totalLevel: 24, displayName: "Jasper" }}>
        <TeamScreen startOn="roster" />
      </AppShell>,
    );
    expect(html).toContain("anc-team-shell");
    expect(html).toContain("anc-team-tabs");
    expect(html).toContain("Roster &amp; Team");
    expect(html).toContain("Breeding");
    expect(html).toContain("anc-col-shell");
    expect(html).toContain("anc-col-pedestal__slots");
    expect(html).toContain("anc-col-pedestal__slot--empty");
    expect(html).toContain("anc-col-card--emberoth");
    expect(html).toContain("anc-col-card--thalune");
    expect(html).toContain("anc-col-card--wanderyn");
    expect(html).toContain("anc-creature-sprite");
    expect(html).toContain("anc-creature__layer");
    expect(html).toContain('data-class-lore="emberoth"');
    expect(html).toContain('data-skill-origin="true"');
    expect(html).toContain("First kindled above the high shrine stones.");
    expect(html).toContain("anc-col-part__ex-bar");
    expect(html).toContain("anc-col-name-form");
    expect(html).toContain("Save name");
    expect(html).toContain("Clear name");
    expect(html).toContain("Take out of team");
    expect(html).toContain("Add to team");
    expect(mainContent(html)).not.toContain(EM_DASH);

    // Direct CollectionScreen render also stays free of em dashes
    expect(renderToStaticMarkup(<CollectionScreen />)).not.toContain(EM_DASH);
  });
});
