// Phone layout pass for Tasks and Feed screens (#170, screens.md §1, §3, §4):
// zero-horizontal-overflow containers, thumb-friendly >= 44px tap targets,
// single-column card stacking on 375px-540px phone viewports, safe bottom clearance
// above #169's fixed mobile bottom dock, and clean SSR rendering of TasksScreen & FeedScreen.
import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { AppShell, breakpoints, MIN_TAP_TARGET } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { AskText } from "./AskText";
import {
  CORE_COMPACT_PHONE_MAX_WIDTH,
  CORE_PHONE_MAX_WIDTH,
  coreScreenCss,
  CoreScreenStyles,
} from "./coreScreenStyles";
import { FeedScreen, RemoveEntry, type FeedEntry } from "./FeedScreen";
import { TasksScreen } from "./TasksScreen";

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(() => Object.assign(vi.fn(), { withOptimisticUpdate: () => vi.fn() })),
}));

const PHONE_QUERY = `@media (max-width: ${CORE_PHONE_MAX_WIDTH})`;
const COMPACT_PHONE_QUERY = `@media (max-width: ${CORE_COMPACT_PHONE_MAX_WIDTH})`;

/** The body of the first `@media` block that starts with `query`, braces matched. */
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

/** The declarations of the first rule in `css` whose exact selector matches `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
  return new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
}

const EM_DASH = "\u2014";

/** Extracts only the `<main>` screen body (excluding `<style>` tags and AppShell chrome). */
const mainContent = (html: string) =>
  (/<main[^>]*>([\s\S]*?)<\/main>/.exec(html)?.[1] ?? "").replace(/<style[\s\S]*?<\/style>/g, "");

const phoneCss = mediaBlock(coreScreenCss, PHONE_QUERY);
const compactPhoneCss = mediaBlock(coreScreenCss, COMPACT_PHONE_QUERY);
const tapToken = `var(--anc-tap, ${MIN_TAP_TARGET}px)`;

type Me = FunctionReturnType<typeof api.players.me>;
type TaskList = FunctionReturnType<typeof api.tasks.list>;
type Feed = FunctionReturnType<typeof api.feed.latest>;
type Unlocks = FunctionReturnType<typeof api.unlocks.list>;

const SAMPLE_ME: NonNullable<Me> = {
  displayName: "Jasper",
  day: "2026-12-28",
  energy: 140,
  resetsAt: Date.parse("2026-12-28T19:00:00Z"),
  totalLevel: 24,
};

const SAMPLE_TASKS: NonNullable<TaskList> = {
  lifeSkills: [
    { id: "running", xp: 180, level: 5, xpIntoLevel: 30, xpForNextLevel: 120 },
    { id: "tennis", xp: 120, level: 4, xpIntoLevel: 20, xpForNextLevel: 100 },
    { id: "golf", xp: 101665, level: 99, xpIntoLevel: 0, xpForNextLevel: null },
    { id: "survival", xp: 80, level: 3, xpIntoLevel: 10, xpForNextLevel: 80 },
    { id: "cooking", xp: 40, level: 2, xpIntoLevel: 5, xpForNextLevel: 60 },
  ],
  tasks: [
    {
      id: "run-5k",
      lifeSkillId: "running",
      activity: "Road run",
      label: "Run 5km outdoors",
      rhythm: "daily",
      xp: 50,
      energy: 100,
      done: true,
    },
    {
      id: "tennis-set",
      lifeSkillId: "tennis",
      activity: "Court match",
      label: "Play 1 full set of tennis",
      rhythm: "daily",
      xp: 50,
      energy: 100,
      done: false,
    },
    {
      id: "run-weekly",
      lifeSkillId: "running",
      activity: "Endurance",
      label: "Run 20km across the week",
      rhythm: "weekly",
      xp: 150,
      energy: 0,
      done: false,
    },
    {
      id: "cooking-monthly",
      lifeSkillId: "cooking",
      activity: "Feast prep",
      label: "Cook 15 home meals this month",
      rhythm: "monthly",
      xp: 300,
      energy: 0,
      done: false,
    },
  ],
};

const SAMPLE_UNLOCKS: NonNullable<Unlocks> = {
  total: 9,
  unlocks: [
    { id: "breeding", name: "Breeding", level: 8, reached: true },
    { id: "locked-region", name: "Underglow", level: 10, reached: false },
  ],
};

const SAMPLE_FEED: NonNullable<Feed> = [
  {
    id: "feed-1" as FeedEntry["id"],
    who: "Jasper",
    lifeSkillId: "running",
    task: "Run 5km outdoors",
    xp: 50,
    energy: 100,
    loggedAt: Date.UTC(2026, 11, 28, 7, 30),
    mine: true,
    removed: false,
    canObject: false,
    objections: [
      {
        id: "obj-1" as FeedEntry["objections"][number]["id"],
        who: "Justin",
        reason: "Was that on a treadmill or outdoors?",
        mine: false,
        reply: null,
      },
    ],
  },
  {
    id: "feed-2" as FeedEntry["id"],
    who: "Kristian",
    lifeSkillId: "cooking",
    task: "Cook a full dinner from scratch",
    xp: 50,
    energy: 100,
    loggedAt: Date.UTC(2026, 11, 28, 6, 15),
    mine: false,
    removed: false,
    canObject: true,
    objections: [
      {
        id: "obj-2" as FeedEntry["objections"][number]["id"],
        who: "Jasper",
        reason: "Checking if delivery sides counted.",
        mine: true,
        reply: "Everything was homemade!",
      },
    ],
  },
  {
    id: "feed-3" as FeedEntry["id"],
    who: "Jason",
    lifeSkillId: "golf",
    task: "Hit 50 range balls",
    xp: 50,
    energy: 100,
    loggedAt: Date.UTC(2026, 11, 28, 5, 0),
    mine: false,
    removed: true,
    canObject: false,
    objections: [],
  },
];

function stubServer(state: { me?: Me; tasks?: TaskList; feed?: Feed; unlocks?: Unlocks; removalEffects?: unknown }) {
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(question);
    if (name === "players:me") return state.me;
    if (name === "tasks:list") return state.tasks;
    if (name === "feed:latest") return state.feed;
    if (name === "unlocks:list") return state.unlocks;
    if (name === "tasks:removalEffects") return state.removalEffects;
    throw new Error(`Unexpected query in TasksFeed.phone.test.tsx: ${name}`);
  }) as typeof useQuery);
}

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
});

describe("phone breakpoints for Tasks and Feed (#170)", () => {
  test("phone breakpoint aligns with AppShell (#169) and portrait breakpoint covers 375px-540px", () => {
    expect(CORE_PHONE_MAX_WIDTH).toBe(PHONE_MAX_WIDTH);
    const phoneMax = Number.parseFloat(CORE_PHONE_MAX_WIDTH);
    const compactMax = Number.parseFloat(CORE_COMPACT_PHONE_MAX_WIDTH);
    expect(phoneMax).toBeGreaterThanOrEqual(430);
    expect(phoneMax).toBeLessThan(breakpoints.tablet);
    expect(compactMax).toBe(540);
    expect(compactMax).toBeGreaterThanOrEqual(375);
    expect(compactMax).toBeLessThan(phoneMax);
    expect(phoneCss).not.toBe("");
    expect(compactPhoneCss).not.toBe("");
  });

  test("preserves desktop 2-column laptop grid and bounded desktop viewport outside phone media queries", () => {
    const outsidePhone = coreScreenCss.replace(phoneCss, "").replace(compactPhoneCss, "");
    expect(outsidePhone).toContain("repeat(2, minmax(0, 1fr))");
    expect(outsidePhone).toContain("height: calc(100dvh - 130px)");
  });
});

describe("Tasks screen phone CSS rules (#170)", () => {
  test("switches Quest Chronicle to single-scroll natural height with overflow-x guard and bottom dock clearance", () => {
    const qb = rule(phoneCss, ".anc-qb");
    expect(qb).toContain("height: auto");
    expect(qb).toContain("min-height: 0");
    expect(qb).toContain("max-width: 100%");
    expect(qb).toContain("overflow-x: hidden");
    expect(qb).toContain(tapToken);
    expect(qb).toContain("env(safe-area-inset-bottom");

    const pane = rule(phoneCss, ".anc-qb-pane");
    expect(pane).toContain("overflow-y: visible");
    expect(pane).toContain("overflow-x: hidden");
    expect(pane).toContain("env(safe-area-inset-bottom");
  });

  test("enforces >= 44px tap targets and touch-action: manipulation on tabs, skill pills, Tick, and CTA buttons", () => {
    expect(MIN_TAP_TARGET).toBe(44);
    for (const selector of [
      ".anc-qb-tab",
      ".anc-qb-subtab",
      ".anc-core-tick-btn, .anc-core-tick-btn.anc-button--small",
      ".anc-qb-empty .anc-button, .anc-core-notice-card__actions .anc-button",
    ]) {
      const decl = rule(phoneCss, selector);
      expect(decl, selector).toContain(`min-height: ${tapToken}`);
      expect(decl, selector).toContain(`min-width: ${tapToken}`);
      expect(decl, selector).toContain("touch-action: manipulation");
      expect(decl, selector).toContain("-webkit-tap-highlight-color: transparent");
    }

    expect(rule(phoneCss, ".anc-qb-tabs")).toContain("overscroll-behavior-x: contain");
    expect(rule(phoneCss, ".anc-qb-tabs")).toContain("scroll-snap-type: x proximity");
    expect(rule(phoneCss, ".anc-qb-subtabs")).toContain("overscroll-behavior-x: contain");
    expect(rule(phoneCss, ".anc-qb-subtabs")).toContain("scroll-snap-type: x proximity");
  });

  test("stacks task cards, header strip, skill strip, and unlocks ladder into clean single-column layout at <= 540px", () => {
    expect(rule(phoneCss, ".anc-qb-grid")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(phoneCss, ".anc-qb-skill-strip")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(phoneCss, ".anc-core-ladder")).toContain("grid-template-columns: minmax(0, 1fr)");

    const headerRow = rule(compactPhoneCss, ".anc-qb-header__row");
    expect(headerRow).toContain("flex-direction: column");
    expect(headerRow).toContain("align-items: stretch");

    const card = rule(compactPhoneCss, ".anc-qb-card");
    expect(card).toContain("flex-direction: column");
    expect(card).toContain("align-items: stretch");

    expect(rule(compactPhoneCss, ".anc-core-tick-btn, .anc-core-tick-btn.anc-button--small")).toContain("width: 100%");
    expect(rule(compactPhoneCss, ".anc-core-unlocks__header")).toContain("flex-direction: column");
  });
});

describe("Feed screen phone CSS rules (#170)", () => {
  test("guards against horizontal overflow and reserves bottom clearance above #169 mobile dock", () => {
    const stack = rule(phoneCss, ".anc-core-stack");
    expect(stack).toContain("max-width: 100%");
    expect(stack).toContain("overflow-x: hidden");
    expect(stack).toContain(tapToken);
    expect(stack).toContain("env(safe-area-inset-bottom");

    const chronicle = rule(phoneCss, ".anc-core-chronicle");
    expect(chronicle).toContain("max-width: 100%");
    expect(chronicle).toContain("overflow-x: hidden");
  });

  test("enforces >= 44px tap targets, touch-action: manipulation, and 1rem anti-zoom inputs on honesty controls", () => {
    const actionButtons = rule(
      phoneCss,
      ".anc-core-entry__actions .anc-button, .anc-core-objection__actions .anc-button, .anc-core-honesty-control .anc-button",
    );
    expect(actionButtons).toContain(`min-height: ${tapToken}`);
    expect(actionButtons).toContain(`min-width: ${tapToken}`);
    expect(actionButtons).toContain("touch-action: manipulation");
    expect(actionButtons).toContain("-webkit-tap-highlight-color: transparent");

    const inputRule = rule(
      phoneCss,
      '.anc-core-honesty-control input, .anc-frame .anc-core-honesty-control input:not([type="checkbox"]):not([type="radio"]):not([type="range"])',
    );
    expect(inputRule).toContain(`min-height: ${tapToken}`);
    expect(inputRule).toContain("font-size: 1rem");
  });

  test("collapses timeline rail and stacks feed cards, objections, and honesty forms cleanly at <= 540px", () => {
    expect(rule(compactPhoneCss, ".anc-core-timeline::before")).toContain("display: none");
    expect(rule(compactPhoneCss, ".anc-core-entry")).toContain("grid-template-columns: minmax(0, 1fr)");

    const crest = rule(compactPhoneCss, ".anc-core-avatar-crest");
    expect(crest).toContain("position: absolute");
    expect(crest).toContain("width: 36px");
    expect(crest).toContain("height: 36px");

    const top = rule(compactPhoneCss, ".anc-core-entry__top");
    expect(top).toContain("flex-direction: column");
    expect(top).toContain("padding-left: 46px");

    expect(rule(compactPhoneCss, ".anc-core-chronicle__header")).toContain("flex-direction: column");
    expect(rule(compactPhoneCss, ".anc-core-entry__body")).toContain("flex-direction: column");
    expect(rule(compactPhoneCss, ".anc-core-entry__actions")).toContain("flex-direction: column");
    expect(rule(compactPhoneCss, ".anc-core-honesty-control form")).toContain("flex-direction: column");
    expect(rule(compactPhoneCss, ".anc-core-objection__row")).toContain("flex-direction: column");
    expect(rule(compactPhoneCss, ".anc-core-objection__actions")).toContain("flex-direction: column");
    expect(
      rule(
        compactPhoneCss,
        ".anc-core-honesty-control .anc-button, .anc-core-entry__actions .anc-button, .anc-core-objection__actions .anc-button",
      ),
    ).toContain("width: 100%");
  });
});

describe("clean SSR rendering of TasksScreen and FeedScreen inside mobile AppShell (#170)", () => {
  test("renders TasksScreen across tabs inside AppShell with all phone CSS hooks and zero em dashes", () => {
    stubServer({ me: SAMPLE_ME, tasks: SAMPLE_TASKS, unlocks: SAMPLE_UNLOCKS });

    const dailiesHtml = renderToStaticMarkup(
      <AppShell activeId="tasks" status={{ energy: SAMPLE_ME.energy, totalLevel: SAMPLE_ME.totalLevel, displayName: SAMPLE_ME.displayName }}>
        <CoreScreenStyles />
        <TasksScreen />
      </AppShell>,
    );
    expect(dailiesHtml).toContain("data-ancestra-core-screens");
    expect(dailiesHtml).toContain(`@media (max-width: ${CORE_PHONE_MAX_WIDTH})`);
    expect(dailiesHtml).toContain(`@media (max-width: ${CORE_COMPACT_PHONE_MAX_WIDTH})`);
    expect(dailiesHtml).toContain('class="anc-qb"');
    expect(dailiesHtml).toContain('class="anc-qb-tabs"');
    expect(dailiesHtml).toContain('class="anc-qb-subtabs"');
    expect(dailiesHtml).toContain('class="anc-qb-grid"');
    expect(dailiesHtml).toContain("anc-core-tick-btn");
    expect(dailiesHtml).toContain("Run 5km outdoors");
    expect(dailiesHtml).toContain("Play 1 full set of tennis");
    expect(coreScreenCss).not.toContain(EM_DASH);
    expect(mainContent(dailiesHtml)).not.toContain(EM_DASH);
    expect(renderToStaticMarkup(<TasksScreen />)).not.toContain(EM_DASH);

    const filteredHtml = renderToStaticMarkup(<TasksScreen initialTab="dailies" initialSkill="tennis" />);
    expect(filteredHtml).toContain("anc-qb-skill-strip");
    expect(filteredHtml).toContain("Play 1 full set of tennis");
    expect(filteredHtml).not.toContain(EM_DASH);

    const skillsHtml = renderToStaticMarkup(<TasksScreen initialTab="skills" />);
    expect(skillsHtml).toContain("anc-qb-skills-pane");
    expect(skillsHtml).toContain("anc-core-unlocks");
    expect(skillsHtml).toContain("anc-core-ladder");
    expect(skillsHtml).toContain("Underglow");
    expect(skillsHtml).not.toContain(EM_DASH);
  });

  test("renders FeedScreen inside AppShell with timeline cards, objections, replies, and open honesty controls cleanly", () => {
    stubServer({
      me: SAMPLE_ME,
      feed: SAMPLE_FEED,
      removalEffects: { closes: null, locks: [], stopsEggs: [] },
    });

    const feedHtml = renderToStaticMarkup(
      <AppShell activeId="feed" status={{ energy: SAMPLE_ME.energy, totalLevel: SAMPLE_ME.totalLevel, displayName: SAMPLE_ME.displayName }}>
        <CoreScreenStyles />
        <FeedScreen />
      </AppShell>,
    );
    expect(feedHtml).toContain("data-ancestra-core-screens");
    expect(feedHtml).toContain("anc-core-stack");
    expect(feedHtml).toContain("anc-core-chronicle");
    expect(feedHtml).toContain("anc-core-timeline");
    expect(feedHtml).toContain("anc-core-entry");
    expect(feedHtml).toContain("anc-core-avatar-crest");
    expect(feedHtml).toContain("anc-core-entry__card");
    expect(feedHtml).toContain("anc-core-entry__actions");
    expect(feedHtml).toContain("anc-core-objections");
    expect(feedHtml).toContain("anc-core-objection__actions");
    expect(feedHtml).toContain("anc-core-objection__reply");
    expect(feedHtml).toContain("anc-core-entry--removed");
    expect(feedHtml).toContain("Run 5km outdoors");
    expect(feedHtml).toContain("Cook a full dinner from scratch");
    expect(feedHtml).toContain("Everything was homemade!");
    expect(mainContent(feedHtml)).not.toContain(EM_DASH);
    expect(renderToStaticMarkup(<FeedScreen />)).not.toContain(EM_DASH);

    // Open honesty controls (Remove confirmation + Object/Reply form) render clean form/alert hooks
    const removeAskHtml = renderToStaticMarkup(
      <div className="anc-core-honesty-control">
        <RemoveEntry entry={SAMPLE_FEED[0]} sending={false} onRemove={() => {}} asking />
      </div>,
    );
    expect(removeAskHtml).toContain('role="alert"');
    expect(removeAskHtml).toContain("Yes, remove it");
    expect(removeAskHtml).toContain("No, go back");
    expect(removeAskHtml).not.toContain(EM_DASH);

    const askTextHtml = renderToStaticMarkup(
      <div className="anc-core-honesty-control">
        <AskText
          label="Object"
          question="Why do you object? Everyone will see this."
          yes="Send objection"
          disabled={false}
          onSend={() => {}}
          asking
        />
      </div>,
    );
    expect(askTextHtml).toContain("<form");
    expect(askTextHtml).toContain("<input");
    expect(askTextHtml).toContain("Send objection");
    expect(askTextHtml).toContain("No, go back");
    expect(askTextHtml).not.toContain(EM_DASH);
  });
});
