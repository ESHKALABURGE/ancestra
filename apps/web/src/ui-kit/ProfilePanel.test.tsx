import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  DEMO_PROFILE,
  DisputedPanel,
  ProfilePanel,
  formatDisputedPercent,
  formatResetTime,
  taskWords,
  windowWords,
  type DisputedView,
  type ProfileView,
} from "./index";
import { kitCss } from "./styles";
import { breakpoints } from "./tokens";

const html = (el: ReactElement) => renderToStaticMarkup(el);

// The worked example in docs/design/honesty.md §2: 2 of 40 tasks disputed shows 5%.
const example: DisputedView = { percent: 5, disputed: 2, counted: 40, windowDays: 30 };
const nothingCounted: DisputedView = { percent: null, disputed: 0, counted: 0, windowDays: 30 };

const someoneElse: ProfileView = { ...DEMO_PROFILE, displayName: "Basil", isOwn: false };

describe("formatDisputedPercent", () => {
  test.each([
    [0, "0%"],
    [5, "5%"],
    [100, "100%"],
    [4.6, "5%"],
    [-3, "0%"],
    [140, "100%"],
  ])("%s -> %s", (input, expected) => {
    expect(formatDisputedPercent(input)).toBe(expected);
  });

  test.each([[null], [undefined], [Number.NaN], [Number.POSITIVE_INFINITY]])(
    "%s shows no percentage rather than 0%%",
    (input) => {
      expect(formatDisputedPercent(input)).toBe("—");
    },
  );
});

describe("windowWords", () => {
  test.each([
    [30, "the last 30 days"],
    [7, "the last 7 days"],
    [1, "today"],
    [0, "the counted days"],
    [Number.NaN, "the counted days"],
  ])("%s -> %s", (input, expected) => {
    expect(windowWords(input)).toBe(expected);
  });
});

describe("taskWords", () => {
  test.each([
    [0, "0 tasks"],
    [1, "1 task"],
    [40, "40 tasks"],
  ])("%s -> %s", (input, expected) => {
    expect(taskWords(input)).toBe(expected);
  });
});

describe("formatResetTime", () => {
  test("shows the stored time and zone as given, without converting", () => {
    expect(formatResetTime("04:00", "Asia/Manila")).toBe("04:00 · Asia/Manila");
  });

  test("shows only the time when no zone is sent", () => {
    expect(formatResetTime("03:00", undefined)).toBe("03:00");
    expect(formatResetTime("03:00", "  ")).toBe("03:00");
  });

  test("shows a dash when no time is sent", () => {
    expect(formatResetTime(undefined, "Asia/Manila")).toBe("—");
    expect(formatResetTime(" ", undefined)).toBe("—");
  });
});

describe("DisputedPanel", () => {
  test("shows the server's percentage, what it counts and a progress bar", () => {
    const out = html(<DisputedPanel disputed={example} />);
    expect(out).toContain('class="anc-card anc-disputed"');
    expect(out).toContain("Disputed</span></h2>");
    expect(out).toContain('<span class="anc-sr-only">5% disputed</span>');
    expect(out).toContain('<span aria-hidden="true">5%</span>');
    expect(out).toContain("2 of 40 tasks ticked in the last 30 days are disputed.");
    expect(out).toContain('role="progressbar"');
    expect(out).toContain('aria-valuenow="5"');
    expect(out).toContain('aria-valuemax="100"');
    expect(out).not.toContain("aria-busy");
  });

  test("uses the server's percentage rather than dividing the counts", () => {
    // 1 of 3 would be 33%; the server's number wins (the browser never calculates it).
    const out = html(<DisputedPanel disputed={{ percent: 50, disputed: 1, counted: 3, windowDays: 30 }} />);
    expect(out).toContain('<span aria-hidden="true">50%</span>');
    expect(out).not.toContain("33%");
  });

  test("uses singular words for one disputed task", () => {
    const out = html(<DisputedPanel disputed={{ percent: 100, disputed: 1, counted: 1, windowDays: 30 }} />);
    expect(out).toContain("1 of 1 task ticked in the last 30 days is disputed.");
  });

  test("shows 0% when tasks were counted and none are disputed", () => {
    const out = html(<DisputedPanel disputed={{ percent: 0, disputed: 0, counted: 12, windowDays: 30 }} />);
    expect(out).toContain('<span aria-hidden="true">0%</span>');
    expect(out).toContain("0 of 12 tasks ticked in the last 30 days are disputed.");
    expect(out).not.toContain("anc-disputed--empty");
  });

  test("shows no percentage, never 0%, when there are no tasks to count (honesty.md §2)", () => {
    const out = html(<DisputedPanel disputed={nothingCounted} />);
    expect(out).toContain("anc-disputed--empty");
    expect(out).toContain('<span aria-hidden="true">—</span>');
    expect(out).toContain("No disputed percentage yet");
    expect(out).toContain("No tasks ticked in the last 30 days, so there is no percentage yet.");
    expect(out).not.toContain("0%");
    expect(out).not.toContain('role="progressbar"');
  });

  test("names the window the server sends instead of a fixed 30 days (#138)", () => {
    const out = html(<DisputedPanel disputed={{ ...example, windowDays: 14 }} />);
    expect(out).toContain("in the last 14 days");
    expect(out).not.toContain("30 days");
  });

  test("always says the number is only for show (D-12)", () => {
    for (const d of [example, nothingCounted, null, undefined]) {
      const out = html(<DisputedPanel disputed={d} />);
      expect(out).toContain("For show");
      expect(out).toContain("It never changes XP, energy or what anyone can do.");
    }
  });

  test("shows a dash and never 0% or loading when disputed is null (#504 / #542 unavailable or no player)", () => {
    const out = html(<DisputedPanel disputed={null} />);
    expect(out).toContain("anc-disputed--empty");
    expect(out).toContain('<span aria-hidden="true">—</span>');
    expect(out).toContain("No disputed percentage yet.");
    expect(out).not.toContain("aria-busy");
    expect(out).not.toContain("0%");
    expect(out).not.toContain("30 days");
    expect(out).not.toContain('role="progressbar"');
  });

  test("supports a percentage-only server summary without fabricating counts", () => {
    const out = html(<DisputedPanel disputed={{ percent: 12 }} />);
    expect(out).toContain('<span aria-hidden="true">12%</span>');
    expect(out).toContain('role="progressbar"');
    expect(out).toContain('aria-valuenow="12"');
    expect(out).toContain("Share of recently ticked tasks that were disputed.");
    expect(out).not.toContain("30 days");
  });

  test("shows a loading state while the data is undefined", () => {
    const out = html(<DisputedPanel disputed={undefined} />);
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Disputed percentage loading");
    expect(out).toContain('<span aria-hidden="true">…</span>');
    expect(out).not.toContain('role="progressbar"');
    expect(out).not.toContain("anc-disputed__detail");
  });

  test("keeps extra classes", () => {
    expect(html(<DisputedPanel disputed={example} className="extra" />)).toContain("anc-disputed extra");
  });
});

describe("ProfilePanel", () => {
  test("shows everything screens.md lists for the profile", () => {
    const out = html(<ProfilePanel profile={DEMO_PROFILE} onSignOut={() => {}} />);
    expect(out).toContain('<h2 class="anc-profile__name">Wren</h2>');
    expect(out).toContain('<span class="anc-profile__avatar" aria-hidden="true">W</span>');
    expect(out).toContain("Total level 51");
    expect(out).toContain(">You</span>");
    // Disputed %
    expect(out).toContain('<span aria-hidden="true">5%</span>');
    // Lifetime record
    expect(out).toContain("<dt>Wins</dt><dd>7</dd>");
    expect(out).toContain("<dt>Losses</dt><dd>4</dd>");
    expect(out).toContain("<dt>Captures</dt><dd>12</dd>");
    // Read-only reset time
    expect(out).toContain('<p class="anc-profile__reset-time">04:00 · Asia/Manila</p>');
    expect(out).toContain("cannot be changed");
    expect(out).not.toContain("<input");
    expect(out).not.toContain("<select");
    // Skill levels
    expect(out.match(/<li class="anc-skill/g)).toHaveLength(5);
    // Sign out
    expect(out).toContain(">Sign out</button>");
    expect(out).not.toContain("aria-busy");
  });

  test("never renders an h1, because the app frame owns the page heading", () => {
    expect(html(<ProfilePanel profile={DEMO_PROFILE} />)).not.toContain("<h1");
  });

  test("puts the disputed percentage before the skill levels", () => {
    const out = html(<ProfilePanel profile={DEMO_PROFILE} />);
    expect(out.indexOf("anc-disputed")).toBeGreaterThan(-1);
    expect(out.indexOf("anc-disputed")).toBeLessThan(out.indexOf("anc-skills"));
  });

  test("offers Sign out only on the player's own profile", () => {
    expect(html(<ProfilePanel profile={DEMO_PROFILE} />)).not.toContain("Sign out");
    const other = html(<ProfilePanel profile={someoneElse} onSignOut={() => {}} />);
    expect(other).not.toContain("Sign out");
    expect(other).not.toContain(">You</span>");
    expect(other).toContain("Their day starts here.");
    expect(other).toContain('<h2 class="anc-profile__name">Basil</h2>');
  });

  test("still shows another player's disputed percentage", () => {
    const out = html(<ProfilePanel profile={{ ...someoneElse, disputed: { ...example, percent: 12 } }} />);
    expect(out).toContain('<span aria-hidden="true">12%</span>');
  });

  test("shows dashes for lifetime numbers the server does not send yet", () => {
    const { wins: _w, losses: _l, captures: _c, resetTime: _r, ...bare } = DEMO_PROFILE;
    const out = html(<ProfilePanel profile={bare} />);
    expect(out).toContain("<dt>Wins</dt><dd>—</dd>");
    expect(out).toContain("<dt>Losses</dt><dd>—</dd>");
    expect(out).toContain("<dt>Captures</dt><dd>—</dd>");
    expect(out).toContain('<p class="anc-profile__reset-time">—</p>');
  });

  test("falls back to a placeholder name and '?' avatar for a blank name", () => {
    const out = html(<ProfilePanel profile={{ ...DEMO_PROFILE, displayName: "   " }} />);
    expect(out).toContain("Unnamed player");
    expect(out).toContain('<span class="anc-profile__avatar" aria-hidden="true">?</span>');
  });

  test("escapes a display name instead of rendering it as markup", () => {
    const out = html(<ProfilePanel profile={{ ...DEMO_PROFILE, displayName: "<b>x</b>" }} />);
    expect(out).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(out).not.toContain("<b>x</b>");
  });

  test("shows a loading state while the profile is undefined", () => {
    const out = html(<ProfilePanel profile={undefined} onSignOut={() => {}} />);
    expect(out).toContain('class="anc-profile" aria-busy="true"');
    expect(out).toContain("Loading profile…");
    expect(out).toContain("Disputed percentage loading");
    expect(out).toContain("Loading levels…");
    expect(out).toContain("<dt>Wins</dt><dd>—</dd>");
    expect(out).not.toContain("Sign out");
  });

  test("keeps extra classes", () => {
    expect(html(<ProfilePanel profile={DEMO_PROFILE} className="extra" />)).toContain('class="anc-profile extra"');
  });
});

describe("DEMO_PROFILE", () => {
  test("matches the honesty.md worked example so previews look realistic", () => {
    expect(DEMO_PROFILE.disputed).toEqual(example);
    expect(DEMO_PROFILE.resetTime).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
  });
});

describe("kit stylesheet", () => {
  test("includes the profile and disputed styles", () => {
    for (const cls of [".anc-profile__head", ".anc-profile__grid", ".anc-profile__stats", ".anc-disputed__value", ".anc-disputed--empty"]) {
      expect(kitCss).toContain(cls);
    }
  });

  test("lays the profile cards out for phone, tablet and laptop", () => {
    const tablet = kitCss.indexOf(`@media (min-width: ${breakpoints.tablet}px) {\n  .anc-profile__grid`);
    const laptop = kitCss.indexOf(`@media (min-width: ${breakpoints.laptop}px) {\n  .anc-profile__grid`);
    expect(tablet).toBeGreaterThan(-1);
    expect(laptop).toBeGreaterThan(tablet);
    expect(kitCss).toContain(".anc-profile__grid { display: grid; grid-template-columns: minmax(0, 1fr);");
  });

  test("keeps the card-title pixel icons crisp", () => {
    expect(kitCss).toMatch(/\.anc-profile__card-title \.anc-icon \{[^}]*image-rendering: pixelated;[^}]*crisp-edges/);
  });
});
