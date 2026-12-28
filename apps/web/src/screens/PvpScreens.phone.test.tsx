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
import { PvpDraft } from "./PvpDraft";
import { PvpLobby } from "./PvpLobby";
import { PvpMatch } from "./PvpMatch";
import { PvpPages } from "./PvpPages";
import { PVP_PHONE_MAX_WIDTH, pvpScreenCss } from "./pvpScreenStyles";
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

const PHONE_QUERY = `@media (max-width: ${PVP_PHONE_MAX_WIDTH})`;
const SHORT_PHONE_QUERY = `@media (max-width: ${PVP_PHONE_MAX_WIDTH}) and (max-height: 620px)`;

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

const phoneCss = mediaBlock(pvpScreenCss, PHONE_QUERY);
const shortPhoneCss = mediaBlock(pvpScreenCss, SHORT_PHONE_QUERY);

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
    const max = Number.parseFloat(PVP_PHONE_MAX_WIDTH);
    expect(max).toBeGreaterThanOrEqual(430);
    expect(max).toBeLessThan(breakpoints.tablet);
    expect(MIN_TAP_TARGET).toBe(44);
    expect(phoneCss).not.toBe("");
    expect(shortPhoneCss).not.toBe("");
  });

  test("has zero em dashes and no game-rule imports", () => {
    expect(pvpScreenCss).not.toContain("\u2014");

    const dir = dirname(fileURLToPath(import.meta.url));
    const source = readFileSync(join(dir, "pvpScreenStyles.ts"), "utf8");
    expect(source).not.toContain("packages/");
    expect(source).not.toContain("content/");
    expect(source).not.toContain("\u2014");
  });

  test("clears #169's raised World mobile dock and guards against horizontal overflow", () => {
    const shell = rule(phoneCss, ".anc-pvp-shell");
    expect(shell).toContain("width: 100%");
    expect(shell).toContain("min-width: 0");
    expect(shell).toContain("overflow-x: clip");
    expect(shell).toContain("var(--anc-tap) / 2");
    expect(shell).toContain("env(safe-area-inset-bottom");

    expect(rule(phoneCss, ".anc-pvp-shell .anc-pvp-shell")).toContain("padding-bottom: 0");
  });

  test("enforces >= 44px tap targets and touch-action: manipulation on every PvP action control", () => {
    const tapSelectors = [
      ".anc-pvp-shell .anc-button",
      ".anc-pvp-tab",
      ".anc-pvp-offer .anc-pvp-actions .anc-button",
      ".anc-pvp-counter-box .anc-button",
      ".anc-pvp-form .anc-pvp-actions .anc-button",
      ".anc-pvp-forfeit-row .anc-button",
      ".anc-pvp-draft-creature__head .anc-button",
    ];
    for (const selector of tapSelectors) {
      const body = rule(phoneCss, selector);
      expect(body, `${selector} min-height`).toContain("min-height: var(--anc-tap)");
      expect(body, `${selector} touch-action`).toContain("touch-action: manipulation");
    }

    const rivalButtons = rule(phoneCss, ".anc-pvp-rival-row .anc-button,\n  .anc-pvp-record .anc-pvp-actions .anc-button");
    expect(rivalButtons).toContain("min-height: var(--anc-tap)");
    expect(rivalButtons).toContain("touch-action: manipulation");
  });
});

describe("Screen 1: PvP Lobby, Challenge Cards & Duelist Record on phone", () => {
  test("styles compact two-tab sub-nav, 16px iOS-safe form inputs, offer actions, and stacked record rows", () => {
    expect(rule(phoneCss, ".anc-pvp-subnav")).toContain("flex-wrap: nowrap");
    expect(rule(phoneCss, ".anc-pvp-subnav__tabs")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");

    expect(rule(phoneCss, "#pvp-counter-wager")).toContain("font-size: 1rem");
    expect(rule(phoneCss, "#pvp-counter-wager")).toContain("min-height: var(--anc-tap)");
    expect(rule(phoneCss, "#pvp-player,\n  #pvp-size")).toContain("width: 100%");
    expect(rule(phoneCss, ".anc-pvp-field__row")).toContain("flex-direction: column");
    expect(rule(phoneCss, ".anc-pvp-rival-row")).toContain("flex-direction: column");
    expect(rule(phoneCss, ".anc-pvp-offer__headline,\n  .anc-pvp-offer__timer,\n  .anc-pvp-offer__cost")).toContain(
      "overflow-wrap: anywhere",
    );
  });

  test("renders PvP Lobby with received/sent challenges, counter box, challenge form, and record inside AppShell", () => {
    const html = renderToStaticMarkup(
      <AppShell activeId="pvp" status={{ energy: 40, displayName: "Ada" }}>
        <div className="anc-pvp-shell">
          <PvpPages page="challenges" onPage={() => {}} now={NOW}>
            <PvpLobby
              challenges={challenges({
                incoming: offer(),
                outgoing: offer({ id: "challenge-2" as ReturnType<typeof offer>["id"], opponent: CAL, yourTurn: false, size: 1, wager: 0 }),
              })}
              now={NOW}
            />
          </PvpPages>
        </div>
      </AppShell>,
    );

    expect(html).toContain('class="anc-pvp-subnav"');
    expect(html).toContain("anc-pvp-offers-grid");
    expect(html).toContain("anc-pvp-offer anc-pvp-offer--action");
    expect(html).toContain("anc-pvp-counter-box");
    expect(html).toContain('id="pvp-counter-wager"');
    expect(html).toContain("anc-pvp-hall-grid");
    expect(html).toContain("anc-pvp-form");
    expect(html).toContain("Send challenge");
    expect(html).toContain("anc-pvp-record");
    expect(html).toContain("anc-pvp-crests");
    expect(html).toContain("anc-nav__button--featured");
  });
});

describe("Screen 2: PvP Team Draft / Ban-Pick Grid on phone", () => {
  test("stacks draft teams and creature pool into 1 column with compact cel-shaded sprite cards and 44px Pick buttons", () => {
    const grids = rule(phoneCss, ".anc-pvp-draft-teams,\n  .anc-pvp-draft-pool");
    expect(grids).toContain("grid-template-columns: minmax(0, 1fr)");

    const card = rule(phoneCss, ".anc-pvp-draft-creature");
    expect(card).toContain("grid-template-columns: 76px minmax(0, 1fr)");
    expect(card).toContain("min-width: 0");

    const art = rule(phoneCss, ".anc-pvp-draft-creature__art");
    expect(art).toContain("width: 76px");
    expect(art).toContain("height: 76px");

    const sprite = rule(phoneCss, ".anc-pvp-draft-creature__art .anc-creature-sprite");
    expect(sprite).toContain("image-rendering: auto");

    const pickBtn = rule(phoneCss, ".anc-pvp-draft-creature__head .anc-button");
    expect(pickBtn).toContain("min-height: var(--anc-tap)");
    expect(pickBtn).toContain("touch-action: manipulation");

    expect(rule(phoneCss, ".anc-pvp-mystery-tray .anc-mystery-card--compact")).toContain("max-width: 100%");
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
        <div className="anc-pvp-shell">
          <PvpDraft view={goingView} now={NOW} />
        </div>
      </AppShell>,
    );
    expect(goingHtml).toContain("anc-pvp-draft-order-pips");
    expect(goingHtml).toContain("anc-pvp-draft-callout");
    expect(goingHtml).toContain("anc-pvp-draft-pool");
    expect(goingHtml).toContain("anc-pvp-draft-pool--locked");
    expect(goingHtml).toContain("anc-pvp-draft-teams");
    expect(goingHtml).toContain("anc-pvp-draft-creature__art");
    expect(goingHtml).toContain("anc-pvp-mystery-tray");
    expect(goingHtml).toContain("anc-mystery-card--compact");
    expect(goingHtml).toContain('aria-label="Pick Alder"');
    expect(renderToStaticMarkup(<PvpDraft view={goingView} now={NOW} />)).not.toContain("\u2014");

    const secretHtml = renderToStaticMarkup(<PvpDraft view={draftSecret()} now={NOW} />);
    expect(secretHtml).toContain("anc-pvp-empty-slot--secret");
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
    // The stage, the six cards and their sizes are the ones of every fight: BattleCaptureCollection.phone.test.tsx.
    const phone = mediaBlock(fightScreenCss, PHONE_QUERY);
    expect(rule(phone, ".anc-b-clock")).toContain("env(safe-area-inset-top");
    expect(rule(phone, ".anc-b-missed")).toContain("env(safe-area-inset-top");
    expect(rule(phone, ".anc-b-shell--going .anc-b-run .anc-ask")).toContain("left: 12px; right: 12px;");
    expect(rule(phone, ".anc-b-deck--waiting .anc-b-say")).toContain("position: static");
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
