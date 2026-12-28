// The tournament on a phone (#176, screens.md section 1 and 4): nothing wider than the page, and buttons big enough.
import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { MIN_TAP_TARGET } from "../ui-kit";
import { PvpTournament } from "./PvpTournament";
import { ADA, BEA, CAL, LIMITS, NOW, buttonsIn, listed, pressable } from "./pvpTestKit";
import type { Challengeable } from "./pvpWords";
import { pvpHallCss } from "./pvpHallStyles";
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

const phoneCss = mediaBlock(pvpHallCss, "@media (max-width: 767.98px)");

describe("the tournament on a phone (#176)", () => {
  test("matches and standings stand under each other, and nothing is wider than the phone", () => {
    const narrow = mediaBlock(pvpHallCss, "@media (max-width: 1023.98px)");
    expect(rule(narrow, ".anc-pv-played")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(phoneCss, ".anc-pv-match__line")).toContain("repeat(2, minmax(0, 1fr)) 76px");
    expect(rule(phoneCss, ".anc-pv-seats")).toContain("repeat(2, minmax(0, 1fr))");
    // The table shows fewer columns, so it does not scroll sideways.
    expect(rule(phoneCss, ".anc-pv-table [data-wide]")).toContain("display: none");
  });

  test("every button is at least 44px high", () => {
    for (const selector of [".anc-pv-open .anc-button", ".anc-pv-choices .anc-button", ".anc-pv-match__do .anc-button"]) {
      expect(Number(/(?:^|[^-])height: (\d+)px/.exec(rule(phoneCss, selector))![1]), selector).toBeGreaterThanOrEqual(MIN_TAP_TARGET);
    }
    expect(rule(pvpHallCss, ".anc-pv-more > summary")).toContain("min-height: var(--anc-tap)");
  });

  test("draws a tournament to join, one that runs, a finished one and the past", () => {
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
    // One place for everybody who can be in it.
    expect(openHtml.match(/data-empty="true"/g)).toHaveLength(3);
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
    expect(runningHtml.match(/class="anc-pv-match[ "]/g)).toHaveLength(3);
    expect(runningHtml).toContain("anc-pv-match--final");
    expect(runningHtml.match(/data-yours="true"/g)).toHaveLength(1);
    expect(runningHtml).toMatch(/data-won="true"><span[^>]*>A<\/span><b>Ada/);
    expect(buttonsIn(runningHtml).map((button) => button.label)).toEqual(["Ready", "Concede", "Vote to cancel"]);

    const finishedHtml = renderPage({
      current: finished(),
      past: [pastOne(), pastOne({ tournamentId: "tournament-9" as PastTournament["tournamentId"], state: "cancelled", champion: null, standings: [] })],
    });
    expect(finishedHtml).toContain('class="anc-pv-champion" data-won="true"');
    expect(finishedHtml).toContain('class="anc-pv-past" data-state="finished"');
    expect(finishedHtml).toContain('class="anc-pv-past" data-state="cancelled"');
    expect(pressable(finishedHtml).at(-1)).toBe("Open tournament");
  });

  test("the files have no long dashes and import nothing from the game rules or the content", () => {
    const folder = dirname(fileURLToPath(import.meta.url));
    for (const name of ["PvpTournament.tsx", "pvpHallStyles.ts", "PvpBits.tsx"]) {
      const source = readFileSync(join(folder, name), "utf8");
      expect(source, name).not.toContain("\u2014");
      expect(source, name).not.toMatch(/from "[^"]*(packages|content)\//);
    }
  });
});
