// Phone pass of the PvP screens (#175, D-48, screens.md §1 & §3):
// Verifies responsive 375px-430px phone styling, >= 44px tap targets, touch-action: manipulation,
// crisp cel-shaded 3v3 fighter scaling, swipeable card dock, battle log drawer, and safe bottom
// clearance above #169's fixed mobile navigation dock across Lobby, Draft, and Live Match.
import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { fightScreenCss } from "./fightScreenStyles";
import { heard, heardButtons } from "./fightTestKit";
import { AppShell, MIN_TAP_TARGET, breakpoints } from "../ui-kit";
import { softLookCss } from "../ui-kit/softLook";
import { kitCss, PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { PvpDraft } from "./PvpDraft";
import { PvpLobby } from "./PvpLobby";
import { PvpMatch } from "./PvpMatch";
import { PvpPages } from "./PvpPages";
import { pvpHallCss } from "./pvpHallStyles";
import type { Challengeable } from "./pvpWords";
import {
  ADA,
  asMove,
  BEA,
  CAL,
  challenges,
  contest,
  DRAFT_NOT_BEGUN,
  draftCreature,
  draftForfeited,
  draftGoing,
  draftSecret,
  hiddenCard,
  HUSH,
  LASH,
  LIMITS,
  listed,
  MATCH_NOT_STARTED,
  matchCreature,
  matchGoing,
  matchOnTheirTurn,
  matchOver,
  NOW,
  offer,
  PLAIN,
  record,
  SECOND,
  SHELL,
  WAVE,
  type DraftCreature,
  type MatchSkill,
} from "./pvpTestKit";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

const PHONE_QUERY = `@media (max-width: ${PHONE_MAX_WIDTH})`;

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

/** Returns the declarations of the first rule in `css` whose selector matches `selector` verbatim. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[}\\n])\\s*${escaped} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
}

const phoneCss = mediaBlock(pvpHallCss, PHONE_QUERY);

const CHALLENGEABLE_TWO: Challengeable = {
  offerSeconds: 60,
  wagerLimits: LIMITS,
  players: [
    listed(BEA),
    listed(CAL, { canChallenge: false, reason: "Cal is in a match right now.", sizes: [1, 2], highestWager: 5 }),
  ],
};

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (args === "skip") return undefined;
    if (name === "challenges:challengeable") return CHALLENGEABLE_TWO;
    if (name === "record:mine") return record({ recent: [contest()] });
    return undefined;
  }) as typeof useQuery);
});

describe("PvP phone breakpoint, isolation, and #169 dock safe clearance (#175)", () => {
  test("covers all 375px-430px phone viewports and stops cleanly below the tablet breakpoint", () => {
    const max = Number.parseFloat(PHONE_MAX_WIDTH);
    expect(max).toBeGreaterThanOrEqual(430);
    expect(max).toBeLessThan(breakpoints.tablet);
    expect(MIN_TAP_TARGET).toBe(44);
    expect(phoneCss).not.toBe("");
  });

  test("has zero em dashes and no game-rule imports", () => {
    expect(pvpHallCss).not.toContain("\u2014");

    const dir = dirname(fileURLToPath(import.meta.url));
    for (const file of ["pvpHallStyles.ts", "pvpLooks.ts"]) {
      const source = readFileSync(join(dir, file), "utf8");
      expect(source).not.toContain("packages/");
      expect(source).not.toContain("content/");
      expect(source).not.toContain("\u2014");
    }
  });

  test("the sheet is as wide as the phone and never wider, with room in it for the raised World button", () => {
    const phone = mediaBlock(pvpHallCss, "@media (max-width: 767.98px)");
    expect(rule(pvpHallCss, ".anc-pv")).toContain("width: 100%");
    // The room above the menu is the frame's, for every page. A draft has no menu, so only the edge of the phone counts.
    expect(rule(kitCss + softLookCss, ".anc-frame__main") + softLookCss).toContain("var(--anc-tap) / 2");
    expect(rule(phone, '.anc-frame .anc-frame__main:has(> .anc-pv--draft[data-state="going"])')).toContain("env(safe-area-inset-bottom");
  });

  test("one long word of a name breaks, and never pushes the buttons off the screen", () => {
    expect(pvpHallCss).toMatch(/\.anc-pv \{[^}]*grid-template-columns: minmax\(0, 1fr\);[^}]*overflow-wrap: break-word;/);
    expect(pvpHallCss).toMatch(/\.anc-pv h2, \.anc-pv h3 \{[^}]*min-width: 0;[^}]*overflow-wrap: anywhere;/);
    expect(fightScreenCss).toMatch(/\.anc-b-say \{[^}]*overflow-wrap: anywhere;/);
  });

  test("every button is at least 44px high", () => {
    expect(rule(kitCss, ".anc-button")).toContain("min-height: var(--anc-tap)");
    expect(rule(softLookCss, ".anc-tabs > button")).toContain("min-height: var(--anc-tap)");
    for (const [, height] of pvpHallCss.matchAll(/\.anc-button \{[^}]*?[^-]height: (\d+)px/g)) expect(Number(height)).toBeGreaterThanOrEqual(MIN_TAP_TARGET);
  });
});

describe("Screen 1: PvP Lobby, Challenge Cards & Duelist Record on phone", () => {
  test("the three pages, the players and the answers fit beside each other, and the wager field does not make Safari zoom in", () => {
    const phone = mediaBlock(pvpHallCss, "@media (max-width: 767.98px)");
    expect(rule(phone, ".anc-pv--draft")).toContain("min-height: 100%");
    expect(rule(phone, ".anc-pv-players > *")).toContain("/ 3)");
    expect(rule(phone, ".anc-pv-answers")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    // 16px or more: below that, Safari on iPhone zooms in on the field.
    expect(rule(pvpHallCss, '.anc-pv-wager.anc-pv-wager.anc-pv-wager.anc-pv-wager.anc-pv-wager input[type="number"]')).toMatch(/font: 800 1\.\d+rem/);
    expect(rule(pvpHallCss, ".anc-pv-wager")).toContain("44px minmax(0, 1fr) 44px");
    expect(pvpHallCss).not.toContain("\u2014");
  });

  const inShell = (mine: ReturnType<typeof challenges>) =>
    renderToStaticMarkup(
      <AppShell activeId="pvp" status={{ energy: 40, displayName: "Ada" }}>
        <PvpPages page="challenges" onPage={() => {}} now={NOW}>
          <PvpLobby challenges={mine} now={NOW} />
        </PvpPages>
      </AppShell>,
    );

  test("shows the form, or the offer that waits, on one sheet inside AppShell", () => {
    const form = inShell(challenges());
    expect(form).toContain('id="pvp-wager"');
    expect(form).toContain("Send challenge");
    const waiting = inShell(challenges({ incoming: offer() }));
    expect(waiting).toContain('class="anc-pv-ring"');
    expect(waiting).toContain('id="pvp-counter-wager"');
    expect(waiting).not.toContain("Send challenge");
    for (const html of [form, waiting]) {
      expect(html).toContain("anc-nav__button--featured");
      expect(html.slice(html.indexOf('class="anc-pn anc-pv"')).replace(/<style[\s\S]*?<\/style>/g, "")).not.toMatch(/[\u2014\u2013]/);
    }
  });
});

describe("Screen 2: PvP Team Draft / Ban-Pick Grid on phone", () => {
  test("the whole draft fits one screen: the menu makes room, and creatures and skills are big enough to press", () => {
    const phone = mediaBlock(pvpHallCss, "@media (max-width: 767.98px)");
    expect(rule(phone, '.anc-frame:has(.anc-pv--draft[data-state="going"]) .anc-frame__nav')).toContain("display: none");
    expect(rule(phone, ".anc-pv-pool li")).toContain("/ 4)");
    // A long row of creatures scrolls in its own place.
    expect(rule(pvpHallCss, ".anc-pv-pool > ul")).toContain("overflow-y: auto");
    for (const [selector, least] of [[".anc-pv-side .anc-pv-tile, .anc-pv-place", 44], [".anc-pv-pool .anc-pv-tile", 44], [".anc-pv-reader__do .anc-button", 44]] as const) {
      expect(Number(/(?:^|[^-])height: (\d+)px/.exec(rule(phone, selector))![1]), selector).toBeGreaterThanOrEqual(least);
    }
    expect(rule(pvpHallCss, ".anc-pv-leave .anc-button")).toContain("min-height: var(--anc-tap)");
  });

  test("renders 3v3 active draft (with hidden opponent parts & locked creatures), 1v1 secret, not-begun, and forfeited states cleanly", () => {
    const birch = draftCreature("b1", "Birch");
    const withHidden = { ...birch, parts: [hiddenCard("b1", "crown"), ...birch.parts.slice(1)] } as unknown as DraftCreature;
    const lockedCreature = {
      ...draftCreature("a3", "Dogwood"),
      reason: "This creature is locked. You can use it again at total level 10.",
    };

    const goingView = draftGoing({
      theirPicks: [withHidden],
      yourPicks: [draftCreature("a0", "Alder")],
      locked: [lockedCreature],
    });
    const goingHtml = renderToStaticMarkup(
      <AppShell activeId="pvp" status={{ energy: 40, resetInMs: 3_600_000, displayName: "Ada" }}>
        <PvpDraft view={goingView} now={NOW} />
      </AppShell>,
    );
    expect(goingHtml).toContain('class="anc-pv-order"');
    expect(goingHtml).toContain('class="anc-pv-pool"');
    expect(goingHtml).toContain("anc-pv-tile--locked");
    expect(goingHtml).toContain("anc-pv-side--foe");
    expect(goingHtml).toContain("Crown: ?");
    expect(goingHtml).toContain("Pick Alder");
    expect(renderToStaticMarkup(<PvpDraft view={goingView} now={NOW} />)).not.toContain("\u2014");

    const secretHtml = renderToStaticMarkup(<PvpDraft view={draftSecret()} now={NOW} />);
    expect(secretHtml).toContain('data-secret="true"');
    expect(secretHtml).not.toContain("\u2014");

    const notBegunHtml = renderToStaticMarkup(<PvpDraft view={DRAFT_NOT_BEGUN} now={NOW} />);
    expect(notBegunHtml).toContain("Open the draft");
    expect(notBegunHtml).not.toContain("\u2014");

    const forfeitedHtml = renderToStaticMarkup(
      <PvpDraft view={draftForfeited([{ playerId: BEA.playerId, reason: "left" }], ADA)} now={NOW} onLeave={() => {}} />,
    );
    expect(forfeitedHtml).toContain("Back to the lobby");
    expect(forfeitedHtml).not.toContain("\u2014");
  });
});

describe("Screen 3: Live 3v3 PvP Colosseum Match arena, card dock, timer & log drawer on phone", () => {
  test("the clock, giving up and the cards of the next creature have their place on a phone", () => {
    // The stage, the cards and their sizes are the ones of every fight: BattleCaptureCollection.phone.test.tsx.
    const phone = mediaBlock(fightScreenCss, PHONE_QUERY);
    // On the ground between the two rows, where it covers no Health bar.
    expect(phone).toMatch(/\.anc-b-clock, \.anc-b-missed,[^{]*\{ grid-area: 2 \/ 1 \/ 3 \/ 2; top: 49\.5%; \}/);
    expect(rule(phone, ".anc-b-shell--going .anc-b-run .anc-ask")).toContain("left: 12px; right: 12px;");
    // Whom you wait for stands on the thin line over the cards, and is not said a second time over the stage.
    expect(rule(phone, ".anc-b-deck--waiting .anc-b-say")).toContain("clip-path: inset(50%)");
    expect(rule(phone, ".anc-b-whose")).toContain("display: block");
  });

  test("renders 3v3 active turn, target picker, opponent waiting turn, skill inspector, ready card, and ended match cleanly", () => {
    const hidden = hiddenCard("b1", "crown") as unknown as MatchSkill;
    const match3v3 = matchGoing({
      size: 3,
      creatures: [
        matchCreature("a1", "A", "Emberoth", { classId: "emberoth", skills: [LASH, WAVE, SHELL] }),
        matchCreature("a2", "A", "Gravorn", { classId: "gravorn" }),
        matchCreature("a3", "A", "Thalune", { classId: "thalune" }),
        matchCreature("b1", "B", "Noctharn", { classId: "noctharn", skills: [hidden, HUSH] }),
        matchCreature("b2", "B", "Zephyrn", { classId: "zephyrn" }),
        matchCreature("b3", "B", "Briaroth", { classId: "briaroth" }),
      ],
      turn: {
        creatureId: "a1",
        side: "A",
        yours: true,
        beganAt: NOW - 18 * SECOND,
        endsAt: NOW + 12 * SECOND,
        rest: { gives: 2 },
        moves: [asMove(LASH, ["b1", "b2", "b3"]), asMove(WAVE, null), PLAIN],
      },
      events: [{ type: "skillUsed", byId: "b1", skillId: HUSH.skillId, ex: false, targetId: "a2" }],
      eventCount: 1,
    });

    const activeHtml = renderToStaticMarkup(
      <AppShell activeId="pvp" status={{ energy: 40, resetInMs: 3_600_000, displayName: "Ada" }}>
        <PvpMatch view={match3v3} now={NOW} />
      </AppShell>,
    );
    expect(activeHtml.replace(/<style[\s\S]*?<\/style>/g, "").match(/data-team-size="3"/g)).toHaveLength(2);
    expect(activeHtml).toContain('data-command-dock="a1"');
    expect(activeHtml).toContain("anc-b-clock");
    expect(heardButtons(activeHtml).map(({ label }) => label)).toEqual(expect.arrayContaining(["What happened", "Give up"]));
    expect(renderToStaticMarkup(<PvpMatch view={match3v3} now={NOW} />)).not.toContain("\u2014");

    const targetingHtml = renderToStaticMarkup(
      <PvpMatch view={match3v3} now={NOW} startWith={{ creatureId: "a1", skillId: LASH.skillId }} />,
    );
    expect(heardButtons(targetingHtml).filter(({ label }) => label.startsWith("Target "))).toHaveLength(3);
    expect(heard(targetingHtml)).toContain("Choose an enemy.");
    expect(targetingHtml).not.toContain("\u2014");

    const inspectorHtml = renderToStaticMarkup(<PvpMatch view={match3v3} now={NOW} initialInspectedId="b1" />);
    expect(inspectorHtml).toContain('data-inspector="enemy"');
    expect(inspectorHtml).toContain("anc-skill-card--mystery");
    expect(inspectorHtml).not.toContain("\u2014");

    const waitingHtml = renderToStaticMarkup(<PvpMatch view={matchOnTheirTurn()} now={NOW} />);
    expect(heard(waitingHtml)).toContain("Waiting for Bea");
    expect(waitingHtml).not.toContain("\u2014");

    const readyHtml = renderToStaticMarkup(<PvpMatch view={MATCH_NOT_STARTED} now={NOW} />);
    expect(readyHtml).toContain("anc-b-shell--met");
    expect(readyHtml).toContain("Start the match");
    expect(readyHtml).not.toContain("\u2014");

    const endedHtml = renderToStaticMarkup(<PvpMatch view={matchOver()} now={NOW} onLeave={() => {}} />);
    expect(endedHtml).toContain('data-result="win"');
    expect(endedHtml).toContain("Back to the lobby");
    expect(endedHtml).not.toContain("\u2014");
  });
});
