// The fight, catching and the Team pages on a phone of 375 to 430 px (#172, D-48, screens.md sections 1, 3 and 4):
// a fight stands on one screen without scrolling, everything pressable is at least 44px tall, nothing pushes the page
// wider, and nothing sits under the bar at the bottom of an iPhone.
import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { AppShell, MIN_TAP_TARGET, breakpoints } from "../ui-kit";
import { creatureLookCss } from "../ui-kit/creatureLook";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { BattleScreen, type FightView } from "./BattleScreen";
import type { CaptureChoice, CaptureCreature, CaptureView } from "./captureWords";
import { ConfirmButton } from "./ConfirmButton";
import { fightScreenCss } from "./fightScreenStyles";
import { heardButtons } from "./fightTestKit";
import { TeamScreen } from "./TeamScreen";
import { teamScreenCss } from "./teamScreenStyles";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

const PHONE_QUERY = `@media (max-width: ${PHONE_MAX_WIDTH})`;
const SHORT_PHONE_QUERY = `@media (max-width: ${PHONE_MAX_WIDTH}) and (max-height: 700px)`;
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

const phoneCss = mediaBlock(fightScreenCss, PHONE_QUERY);
const shortPhoneCss = mediaBlock(fightScreenCss, SHORT_PHONE_QUERY);
const SAFE_BOTTOM = "env(safe-area-inset-bottom, 0px)";
const SAFE_TOP = "env(safe-area-inset-top, 0px)";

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
const EMBER_LASH = makeSkill("ember-lash", "Ember Lash", {
  part: "tail",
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
      skills: [SUNFIRE, EMBER_LASH, FLAME_WHIP, OCEAN_MANTLE],
      effects: [{ kind: "empower", size: 20, turnsLeft: 2 }],
    }),
    makeFighter("mine-b", "player", "gravorn", "Gravorn", { skills: [OCEAN_MANTLE] }),
    makeFighter("mine-c", "player", "thalune", "Thalune", { skills: [EMBER_LASH] }),
    makeFighter("wild-1", "wild", "noctharn", "Noctharn", {
      skills: [
        makeHidden("wild-1", "crown"),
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
      asMove(EMBER_LASH, ["wild-1", "wild-2", "wild-3"]),
      asMove(FLAME_WHIP, ["wild-1", "wild-2", "wild-3"]),
      PLAIN_MOVE,
    ],
  },
  upcomingTurns: ["mine-a", "wild-1", "mine-b", "wild-2", "mine-c", "wild-3"],
  upcomingRounds: [1, 1, 1, 1, 1, 1],
  round: 1,
  suddenDeath: { startsAfterRound: 10, share: 0 },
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
  upcomingRounds: [],
  round: 1,
  suddenDeath: { startsAfterRound: 10, share: 0 },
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
  [15, 30, 60, 115].map((cost, boosts) => ({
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
      price: { energy: 15, newSkills: 3, unknownSkills: 2, rareSkills: 0 },
    } satisfies CaptureCreature,
    {
      id: "wild-2",
      classId: "zephyrn",
      className: "Zephyrn",
      attempt: { boosts: 1, energySpent: 15, caught: true, creatureId: "c-new" as never },
      choices: null,
      price: null,
    } satisfies CaptureCreature,
    {
      id: "wild-3",
      classId: "briaroth",
      className: "Briaroth",
      attempt: { boosts: 0, energySpent: 0, caught: false, creatureId: null },
      choices: null,
      price: null,
    } satisfies CaptureCreature,
  ],
};

const SAMPLE_ME: NonNullable<Me> = {
  displayName: "Jasper",
  day: "2026-12-28",
  energy: 50,
  energyEndsToday: 0,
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
    matchingParts: 3,
    purity: 0.75,
    stats: { health: 115, attack: 14, defense: 14, speed: 15, luck: 0.1 },
    teamHealingShare: 0.12,
    locked: null,
    teamPosition: 2,
    parts: (["crown", "arms", "mantle", "tail"] as const).map((slot) => makeCollectionPart(slot)),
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
    parts: (["crown", "arms", "mantle", "tail"] as const).map((slot) => makeCollectionPart(slot)),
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

describe("What holds for the whole fight on a phone (#172)", () => {
  test("the phone rules cover iPhones of 375 to 430 px and stop below a tablet", () => {
    const max = Number.parseFloat(PHONE_MAX_WIDTH);
    expect(max).toBeGreaterThanOrEqual(430);
    expect(max).toBeLessThan(breakpoints.tablet);
    expect(MIN_TAP_TARGET).toBe(44);
    expect(phoneCss).not.toBe("");
    expect(shortPhoneCss).not.toBe("");
  });

  test("contains zero em dashes and zero game-rule or content imports in the styles", () => {
    const dir = dirname(fileURLToPath(import.meta.url));
    for (const file of ["battleScreenStyles.ts", "fightScreenStyles.ts"]) {
      const source = readFileSync(join(dir, file), "utf8");
      expect(source).not.toContain("packages/");
      expect(source).not.toContain("content/");
      expect(source).not.toContain(EM_DASH);
    }
  });

  test("nothing sits under the bar at the bottom of an iPhone or its cutout at the top", () => {
    // Before a fight and in one, the menu is gone, so the page itself keeps clear of both.
    expect(phoneCss).toMatch(/\.anc-frame:has\(\.anc-b-shell--met\) \.anc-frame__nav, \.anc-frame:has\(\.anc-b-shell--going:not\(\.anc-b-shell--ended\)\) \.anc-frame__nav[^{]*\{ display: none; \}/);
    expect(rule(phoneCss, ".anc-b-met")).toContain(SAFE_BOTTOM);
    expect(rule(phoneCss, ".anc-b-deck")).toContain(SAFE_BOTTOM);
    expect(rule(phoneCss, ".anc-b-shell--going")).toContain(SAFE_TOP);
    for (const selector of [".anc-b-order", ".anc-b-log", ".anc-b-run"]) expect(rule(phoneCss, selector), selector).toContain(SAFE_TOP);
  });

  test("everything that can be pressed is at least 44px, and a press never waits for a double tap", () => {
    // The kit makes every button that tall. The two round ones in the narrow strip are 40 and reach 3 further on each side.
    expect(rule(phoneCss, ".anc-b-log .anc-iconbtn")).toContain("height: 40px");
    expect(rule(phoneCss, ".anc-b-log .anc-iconbtn::after")).toContain("inset: -3px");
    expect(rule(phoneCss, ".anc-b-run .anc-button")).toContain("height: 40px");
    expect(rule(phoneCss, ".anc-b-run .anc-button::after")).toContain("inset: -3px");
    // Without this the finger's width of Run away covers the whole page, Fight included.
    expect(phoneCss).toContain(".anc-b-run .anc-button { position: relative; }");
    expect(40 + 2 * 3).toBeGreaterThanOrEqual(MIN_TAP_TARGET);
    expect(rule(phoneCss, ".anc-cap__choice > .anc-button")).toContain("height: 68px");
    expect(rule(fightScreenCss, ".anc-b-end__back > .anc-button")).toContain("min-height: 50px");
    expect(rule(fightScreenCss, ".anc-b-figure__hit")).toContain("touch-action: manipulation");
    expect(rule(phoneCss, ".anc-b-hand .anc-slot")).toContain("touch-action: manipulation");
    expect(rule(fightScreenCss, ".anc-b-shell .anc-button")).toContain("touch-action: manipulation");
  });
});

describe("Screen 1: BattleScreen on mobile phone (390x844)", () => {
  test("three against three stand in two rows, with every Health bar of a side in one line", () => {
    // A third of the width each, side by side, and theirs above yours.
    expect(rule(phoneCss, ".anc-b-arena")).toContain("--side: min(33.333cqw, 150px)");
    const body = rule(phoneCss, ".anc-b-team > .anc-b-figure.anc-b-figure");
    expect(body).toContain("left: calc(50cqw + var(--at) * var(--side) - var(--fighter) / 2)");
    expect(body).toContain("--up: 38px");
    expect(rule(phoneCss, ".anc-b-team--wild > .anc-b-figure.anc-b-figure")).toContain("--up: var(--row)");
    const at = (slot: number) => Number(/--at: (-?[\d.]+)/.exec(rule(phoneCss, `.anc-b-team[data-team-size="3"] > .anc-b-figure[data-slot="${slot}"]`))![1]);
    expect([at(0), at(2)]).toEqual([-1, 1]); // and the second one in the middle
    // Nobody is wider than a third, and heads stay under the bars on a low phone.
    expect(rule(phoneCss, ".anc-b-figure")).toContain("--fighter: min(33cqw, 100cqh - var(--row) - 24px - var(--bars), 150px)");
    // The bars do not follow the heads: theirs are along the top, yours along the bottom.
    expect(rule(phoneCss, ".anc-b-figure .anc-b-plate")).toContain("bottom: -32px");
    expect(rule(phoneCss, ".anc-b-figure--wild .anc-b-plate")).toContain("top: calc(var(--fighter) + var(--row) - 100cqh + var(--bars))");
    // Every class is as tall as the others, by how tall its body is painted, so that nobody is tiny.
    expect(rule(phoneCss, ".anc-b-figure")).toContain("--scale: calc(var(--anc-even, 1)");
    const painted = { gravorn: 460, briaroth: 368, emberoth: 409, noctharn: 419, thalune: 388, zephyrn: 327, wanderyn: 306 };
    for (const [classId, tall] of Object.entries(painted)) {
      const even = Number(/--anc-even: ([\d.]+)/.exec(rule(phoneCss, `.anc-b-figure--${classId}`))![1]);
      expect(even * tall, classId).toBeGreaterThan(395);
      expect(even * tall, classId).toBeLessThan(445);
    }
    expect(rule(phoneCss, ".anc-b-hp > b")).toContain("font-size: 0.8rem");
  });

  test("the four skills are two rows of two equal cards filled by their painting, with nothing to swipe or scroll", () => {
    expect(rule(phoneCss, ".anc-b-hand")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    // The two buttons look small, and can be pressed a little outside their edge.
    const tall = Number(/height: (\d+)px/.exec(rule(phoneCss, ".anc-b-act.anc-button"))![1]);
    const [, above, aside] = /inset: -(\d+)px -(\d+)px/.exec(rule(phoneCss, ".anc-b-act.anc-button::after"))!.map(Number);
    expect(tall + 2 * above!).toBeGreaterThanOrEqual(MIN_TAP_TARGET);
    // Not so far that a press on one lands on the other.
    expect(Number(/[; ]gap: (\d+)px/.exec(rule(phoneCss, ".anc-b-acts"))![1])).toBeGreaterThanOrEqual(2 * aside!);
    expect(rule(phoneCss, ".anc-b-deck")).not.toContain("overflow");
    // On a phone a move is its picture and its name. The words are above the hand, in a place that keeps its height.
    const kitPhone = mediaBlock(creatureLookCss, PHONE_QUERY);
    expect(rule(kitPhone, ".anc-slot__card")).toContain("display: none");
    expect(rule(kitPhone, ".anc-slot__mini")).toContain("display: block");
    // One thin line over the cards, and nothing else: the height is for the cards, and grows with the phone.
    expect(rule(phoneCss, ".anc-b-whose")).toContain("height: 36px");
    expect(rule(phoneCss, ".anc-b-shell")).toMatch(/--card-tall: clamp\(84px, .*dvh.*, 160px\)/);
    expect(rule(phoneCss, ".anc-b-hand .anc-mini img, .anc-b-hand .anc-mini__none")).toContain("height: var(--card-tall)");
    // What a picked skill does comes up over the stage, and a press goes through it.
    expect(rule(phoneCss, ".anc-b-deck .anc-b-say--picked")).toContain("pointer-events: none");
  });

  test("renders pre-battle boss shrine, active 3v3 battle with layered sprites, targeting, and skill inspector inside mobile AppShell", () => {
    const status = { energy: 50, resetInMs: 3_600_000, displayName: "Jasper" };
    const regionModifier = { regionName: "Cinderback", classId: "emberoth", damagePercent: 10 };

    const preHtml = renderToStaticMarkup(
      <AppShell activeId="world" fullBleed status={status}>
        <BattleScreen view={PRE_BATTLE_BOSS} onLeave={() => {}} regionModifier={regionModifier} />
      </AppShell>,
    );
    expect(preHtml).toContain("anc-b-shell--met");
    expect(preHtml).toContain("anc-b-met--boss");
    expect(heardButtons(preHtml).map(({ label }) => label)).toEqual(expect.arrayContaining(["Fight", "Run away"]));
    expect(preHtml).toContain("Cinderback");
    expect(renderToStaticMarkup(<BattleScreen view={PRE_BATTLE_BOSS} onLeave={() => {}} />)).not.toContain(EM_DASH);

    const activeHtml = renderToStaticMarkup(
      <AppShell activeId="world" fullBleed status={status}>
        <BattleScreen view={ACTIVE_3V3_BATTLE} onLeave={() => {}} regionModifier={regionModifier} />
      </AppShell>,
    );
    expect(activeHtml).toContain("anc-b-shell--going");
    expect(activeHtml).toContain("anc-b-modifier");
    expect(activeHtml.match(/data-formation-side="\w+" data-team-size="3"/g)).toHaveLength(2);
    expect(activeHtml).toContain("anc-creature-sprite");
    expect(activeHtml).toContain("anc-creature__layer");
    expect(activeHtml).toContain("anc-b-card-hand");
    expect(activeHtml.match(/class="anc-slot anc-b-move/g)).toHaveLength(4);
    expect(heardButtons(activeHtml).map(({ label }) => label)).toEqual(expect.arrayContaining(["Run away", "What happened"]));
    expect(renderToStaticMarkup(<BattleScreen view={ACTIVE_3V3_BATTLE} onLeave={() => {}} />)).not.toContain(EM_DASH);

    const targetHtml = renderToStaticMarkup(
      <BattleScreen
        view={ACTIVE_3V3_BATTLE}
        onLeave={() => {}}
        startWith={{ creatureId: "mine-a", skillId: FLAME_WHIP.skillId }}
      />,
    );
    expect(targetHtml.match(/data-targetable="true"/g)).toHaveLength(3);
    expect(targetHtml).toContain("Choose an enemy.");
    expect(targetHtml).not.toContain(EM_DASH);

    const inspectHtml = renderToStaticMarkup(
      <BattleScreen view={ACTIVE_3V3_BATTLE} onLeave={() => {}} initialInspectedId="wild-1" />,
    );
    expect(inspectHtml).toContain('data-inspector="enemy"');
    expect(inspectHtml).toContain("anc-b-look__cards");
    expect(inspectHtml).toContain("anc-skill-card--mystery");
    // Nothing can be pointed at on a phone, so there the words of each card stand next to it.
    expect(rule(phoneCss, ".anc-b-look__cards .anc-tip")).toContain("position: static");
    expect(rule(phoneCss, ".anc-b-look__cards .anc-tip")).toContain("display: flex");
    expect(inspectHtml).not.toContain(EM_DASH);
  });
});

describe("Screen 2: Capture screen (CaptureStep) on mobile phone (390x844)", () => {
  test("the creatures are under each other, each with its four choices in one row, and only the result scrolls", () => {
    expect(rule(fightScreenCss, ".anc-b-end")).toContain("overflow-y: auto");
    expect(rule(fightScreenCss, ".anc-b-end")).toContain("overscroll-behavior: contain");
    expect(rule(phoneCss, ".anc-cap__grid")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(fightScreenCss, ".anc-cap__choices")).toContain("grid-template-columns: repeat(4, minmax(0, 1fr))");
    // The question about a boost takes the whole row, so its two answers never squeeze into a quarter of it.
    expect(rule(fightScreenCss, ".anc-b-end__back .anc-ask, .anc-cap__choice .anc-ask")).toContain("position: absolute");
  });

  test("renders won battle with CaptureStep, layered wild creatures, boost choices, confirm alert, and zero odds leak inside AppShell", () => {
    const html = renderToStaticMarkup(
      <AppShell activeId="world" fullBleed status={{ energy: 50, displayName: "Jasper" }}>
        <BattleScreen view={WON_BATTLE} onLeave={() => {}} />
      </AppShell>,
    );
    expect(html).toContain("anc-b-shell--ended");
    expect(html).toContain('data-result="win"');
    expect(html).toContain("anc-b-awards");
    expect([...html.matchAll(/anc-cap__one" data-state="(\w+)"/g)].map(([, state]) => state)).toEqual(["open", "caught", "away"]);
    expect(html).toContain("anc-creature__layer");
    expect(html).toContain("No boost: Fair, 15 energy");
    expect(html).toContain("3 boosts: Strong, 115 energy");
    expect(html).toContain(">Leave<");
    expect(mainContent(html)).not.toContain(EM_DASH);

    // ConfirmButton confirmation state renders clean alert + stacked Yes/Back buttons inside a choice
    const confirmHtml = renderToStaticMarkup(
      <div className="anc-cap__choice">
        <ConfirmButton
          variant="primary"
          label="1 boost: Good, 15 energy"
          question="Spend 15 energy on 1 boost? You spend it either way."
          yes="Yes, spend 15 energy"
          disabled={false}
          onConfirm={() => {}}
          asking
        />
      </div>,
    );
    expect(confirmHtml).toContain('role="alert"');
    expect(confirmHtml).toContain("Yes, spend 15 energy");
    expect(confirmHtml).toContain("No, go back");
    expect(confirmHtml).not.toContain(EM_DASH);
  });
});

describe("Screen 3: Team, Collection and what opens over them on mobile phone (390x844)", () => {
  const teamPhone = teamScreenCss.split("@media (max-width: 767.98px)")[1]!;

  test("the grid of five fits a phone, a name can be typed without the page zooming in, and a finger has 44px", () => {
    // 5 places of 62 between two sides of 18 on the narrowest common iPhone (375), and 52 on the smallest phones (320).
    expect(teamScreenCss).toMatch(/@container anc-team \(max-width: 767px\) \{\s+\.anc-coll \{ --anc-face: 62;[^}]*padding: 16px 18px 24px/);
    expect(teamScreenCss).toContain("@container anc-team (max-width: 345px) { .anc-coll { --anc-face: 52; } }");
    expect(5 * 62 + 2 * 18).toBeLessThanOrEqual(375);
    expect(5 * 52 + 2 * 18).toBeLessThanOrEqual(320);
    expect(rule(teamScreenCss, ".anc-nameform input")).toContain("height: var(--anc-tap)");
    expect(rule(teamScreenCss, ".anc-nameform input")).toContain("font: 600 1rem");
    expect(rule(teamScreenCss, ".anc-teamsheet__info::after, .anc-coll__info::after")).toContain("inset: -5px");
    expect(rule(teamScreenCss, ".anc-nameform label")).toContain("flex: 1");
  });

  test("renders TeamScreen inside AppShell with layered sprites, the team's places and the skills it has", () => {
    const html = renderToStaticMarkup(
      <AppShell activeId="team" status={{ energy: 50, displayName: "Jasper" }}>
        <TeamScreen startOn="collection" />
      </AppShell>,
    );
    expect(html).toContain("anc-team__tabs");
    expect(html).toContain("anc-creature-sprite");
    expect(html).toContain("anc-creature__layer");
    expect(html).toContain("place 1 in your team");
    expect(html).toContain("anc-face--none");
    expect(html).toContain("anc-square");
    expect(mainContent(html)).not.toContain(EM_DASH);
  });
});
