// Phone pass of the Grand Season Tournament screen (#176, screens.md section 1 & 4, D-48, D-82):
// zero page-level overflow at 375px to 430px, >= 44px tap targets on every action button,
// vertical round stacking with readable contender badges, pinned standings columns, and
// safe bottom clearance above #169's fixed mobile dock.
import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { breakpoints, MIN_TAP_TARGET } from "../ui-kit";
import { PvpTournament } from "./PvpTournament";
import { ADA, BEA, CAL, LIMITS, NOW, buttonsIn, listed, pressable } from "./pvpTestKit";
import type { Challengeable } from "./pvpWords";
import { TOURNAMENT_PHONE_MAX_WIDTH, tournamentScreenCss } from "./tournamentScreenStyles";
import { finished, fixture, no, opening, pastOne, result, running, tournament, YES } from "./tournamentTestKit";
import type { Opening, PastTournament, Tournament } from "./tournamentWords";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

interface Answers {
  current?: Tournament | null;
  opening?: Opening | null;
  past?: PastTournament[] | null;
  players?: Challengeable["players"];
}

const serverSays = (answers: Answers) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">) => {
    const name = getFunctionName(question);
    if (name === "tournaments:current") return answers.current;
    if (name === "tournaments:opening") return answers.opening;
    if (name === "tournaments:past") return answers.past;
    if (name === "challenges:challengeable") return { offerSeconds: 60, wagerLimits: LIMITS, players: answers.players ?? [listed(BEA), listed(CAL)] };
    throw new Error(`Unexpected query in phone test: ${name}`);
  }) as typeof useQuery);

beforeEach(() => void vi.mocked(useQuery).mockReset());

const renderPage = (answers: Answers, now = NOW) => {
  serverSays({ opening: opening(), past: [], ...answers });
  return renderToStaticMarkup(<PvpTournament now={now} />);
};

const PHONE_QUERY = `@media (max-width: ${TOURNAMENT_PHONE_MAX_WIDTH})`;

/** The body of the first `@media` block starting with `query`, braces matched. */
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

/** The declarations of the first rule in `css` whose selector matches `selector` verbatim. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
}

const phoneCss = mediaBlock(tournamentScreenCss, PHONE_QUERY);
const narrowPhoneCss = mediaBlock(tournamentScreenCss, "@media (max-width: 400px)");

describe("phone breakpoint and desktop isolation (#176)", () => {
  test("covers every phone width (375px to 430px) and stops just before tablet", () => {
    const max = Number.parseFloat(TOURNAMENT_PHONE_MAX_WIDTH);
    expect(max).toBeGreaterThanOrEqual(430);
    expect(max).toBeLessThan(breakpoints.tablet);
    expect(phoneCss).not.toBe("");
    expect(narrowPhoneCss).not.toBe("");
  });

  test("phone-only stacking, dock clearance, and sticky table rules do not leak outside the phone media block", () => {
    const outsidePhone = tournamentScreenCss.replace(phoneCss, "").replace(narrowPhoneCss, "");
    expect(outsidePhone).not.toContain("env(safe-area-inset-bottom");
    expect(outsidePhone).not.toContain("position: sticky");
    expect(outsidePhone).not.toContain("order: 1");
  });
});

describe("phone layout: zero page-level overflow and safe clearance above mobile dock", () => {
  test("root tournament container constrains every child to 1fr with zero horizontal overflow", () => {
    const baseStack = rule(tournamentScreenCss, ".anc-pvp-stack,\n.anc-tourney-screen");
    expect(baseStack).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(baseStack).toContain("min-width: 0");
    expect(baseStack).toContain("max-width: 100%");

    const phoneScreen = rule(phoneCss, ".anc-tourney-screen");
    expect(phoneScreen).toContain("overflow-x: clip");
    expect(phoneScreen).toContain("padding-bottom: calc(var(--anc-tap) + var(--anc-space-lg) + env(safe-area-inset-bottom, 0px))");
  });

  test("cards, fixtures, and past archive entries constrain their width on narrow 375px screens", () => {
    expect(rule(phoneCss, ".anc-tourney-screen .anc-card")).toContain("min-width: 0");
    expect(rule(phoneCss, ".anc-tourney-screen .anc-card")).toContain("max-width: 100%");
    expect(rule(phoneCss, ".anc-tourney-screen .anc-pvp-fixtures")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(tournamentScreenCss, ".anc-pvp-past-entry")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(tournamentScreenCss, ".anc-pvp-past-entry")).toContain("min-width: 0");
    expect(rule(narrowPhoneCss, ".anc-tourney-screen .anc-card")).toContain("padding: var(--anc-space-sm)");
  });

  test("standings table scrolls cleanly inside its wrapper with sticky Position and Player columns", () => {
    const wrap = rule(phoneCss, ".anc-tourney-screen .anc-pvp-table-wrap");
    expect(wrap).toContain("overflow-x: auto");
    expect(wrap).toContain("-webkit-overflow-scrolling: touch");
    expect(wrap).toContain("overscroll-behavior-x: contain");
    expect(wrap).toContain("touch-action: pan-x pan-y");

    const table = rule(phoneCss, ".anc-tourney-screen .anc-pvp-table");
    expect(table).toContain("border-collapse: separate");

    const posCol = rule(phoneCss, ".anc-tourney-screen .anc-pvp-table th:nth-child(1),\n  .anc-tourney-screen .anc-pvp-table td:nth-child(1)");
    expect(posCol).toContain("position: sticky");
    expect(posCol).toContain("left: 0");

    const playerCol = rule(phoneCss, ".anc-tourney-screen .anc-pvp-table th:nth-child(2),\n  .anc-tourney-screen .anc-pvp-table td:nth-child(2)");
    expect(playerCol).toContain("position: sticky");
    expect(playerCol).toContain("left: 72px");
    expect(playerCol).toContain("text-overflow: ellipsis");
  });
});

describe("phone touch targets and action rows (>= 44px)", () => {
  test("every tournament button meets the 44px minimum tap target with instant touch handling", () => {
    expect(MIN_TAP_TARGET).toBeGreaterThanOrEqual(44);
    const btn = rule(phoneCss, ".anc-tourney-screen .anc-button");
    expect(btn).toContain("width: 100%");
    expect(btn).toContain("min-height: var(--anc-tap)");
    expect(btn).toContain("min-width: var(--anc-tap)");
    expect(btn).toContain("touch-action: manipulation");
    expect(btn).toContain("-webkit-tap-highlight-color: transparent");
  });

  test("match size picker uses 44px height and 16px font size to avoid iOS Safari auto-zoom", () => {
    const select = rule(phoneCss, ".anc-tourney-screen #tournament-size");
    expect(select).toContain("width: 100%");
    expect(select).toContain("min-height: var(--anc-tap)");
    expect(select).toContain("font-size: 1rem");
    expect(select).toContain("touch-action: manipulation");
  });

  test("choice rows, form rows, and confirmation alerts stack vertically without colliding", () => {
    const choiceRow = rule(phoneCss, ".anc-tourney-screen .anc-pvp-choice-row");
    expect(choiceRow).toContain("flex-direction: column");
    expect(choiceRow).toContain("align-items: stretch");

    const actions = rule(phoneCss, ".anc-tourney-screen .anc-pvp-actions");
    expect(actions).toContain("flex-direction: column");
    expect(actions).toContain("align-items: stretch");

    const alert = rule(phoneCss, '.anc-tourney-screen .anc-pvp-choice-row strong[role="alert"]');
    expect(alert).toContain("display: block");
  });
});

describe("phone match cards, contender badges, banners, and clean rendering", () => {
  test("match cards lift status badges and contender badges cleanly above details on phone", () => {
    const card = rule(phoneCss, ".anc-tourney-screen .anc-pvp-fixture");
    expect(card).toContain("display: flex");
    expect(card).toContain("flex-direction: column");
    expect(rule(phoneCss, ".anc-tourney-screen .anc-pvp-fixture__badges")).toContain("order: 1");
    expect(rule(phoneCss, ".anc-tourney-screen .anc-tourney-matchup")).toContain("order: 2");
    expect(rule(phoneCss, ".anc-tourney-screen .anc-pvp-fixture__head")).toContain("order: 3");
    expect(rule(phoneCss, ".anc-tourney-screen .anc-pvp-fixture .anc-pvp-choice-row")).toContain("order: 4");

    const contender = rule(phoneCss, ".anc-tourney-screen .anc-tourney-contender");
    expect(contender).toContain("flex: 1 1 0");
    expect(contender).toContain("justify-content: center");
  });

  test("rules banner and champion trophy plaque stack crisply on phone", () => {
    const rules = rule(phoneCss, ".anc-tourney-screen .anc-pvp-tourney-rules");
    expect(rules).toContain("flex-direction: column");

    const champion = rule(phoneCss, ".anc-tourney-screen .anc-pvp-champion-plaque .anc-pvp-champion-plaque__inner");
    expect(champion).toContain("flex-direction: column");
    expect(champion).toContain("align-items: center");
    expect(champion).toContain("text-align: center");
  });

  test("renders the phone-ready tournament container across open, running, finished, and archive states", () => {
    const openHtml = renderPage({
      current: tournament({
        openedBy: BEA,
        entrants: [BEA],
        you: {
          entered: false,
          join: YES,
          leave: no("You are not in this tournament."),
          start: no("Only Bea, who opened this tournament, can start it."),
          voteToCancel: no("Only a player in this tournament can vote to cancel it."),
          takeBackVote: no("Only a player in this tournament can vote to cancel it."),
        },
      }),
    });
    expect(openHtml).toContain('class="anc-pvp-stack anc-tourney-screen"');
    expect(openHtml).toContain('class="anc-tourney-join-copy"');
    expect(pressable(openHtml)).toEqual(["Join"]);

    const runningHtml = renderPage({
      current: running({
        fixtures: [
          fixture(0, ADA, BEA),
          fixture(1, BEA, CAL, { status: "playing" }),
          fixture(2, ADA, CAL, { stage: "final", status: "finished", result: result(ADA, CAL) }, [1, 3]),
        ],
      }),
    });
    expect(runningHtml).toContain("anc-pvp-fixture--group");
    expect(runningHtml).toContain("anc-pvp-fixture--final");
    expect(runningHtml).toContain("Your match");
    expect(runningHtml).toContain('class="anc-tourney-matchup" aria-hidden="true"');
    expect(runningHtml).toContain('class="anc-tourney-contender anc-tourney-contender--winner">Ada</span>');
    expect(buttonsIn(runningHtml).map((button) => button.label)).toEqual(["Ready", "Concede this match", "Vote to cancel"]);

    const finishedHtml = renderPage({
      current: finished(),
      past: [pastOne(), pastOne({ tournamentId: "tournament-9" as PastTournament["tournamentId"], state: "cancelled", champion: null, standings: [] })],
    });
    expect(finishedHtml).toContain("anc-pvp-champion-plaque");
    expect(finishedHtml).toContain("anc-pvp-past-entry--finished");
    expect(finishedHtml).toContain("anc-pvp-past-entry--cancelled");
    expect(pressable(finishedHtml)).toEqual(["Open tournament"]);
  });

  test("keeps zero em dashes and zero game-rule or content imports in tournament UI files", () => {
    const folder = dirname(fileURLToPath(import.meta.url));
    for (const name of ["PvpTournament.tsx", "tournamentScreenStyles.ts"]) {
      const source = readFileSync(join(folder, name), "utf8");
      expect(source, name).not.toContain("\u2014");
      expect(source, name).not.toMatch(/from "[^"]*(packages|content)\//);
    }
  });
});
