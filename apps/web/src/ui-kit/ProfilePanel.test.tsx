import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  DEMO_PROFILE,
  ProfilePanel,
  disputedSentence,
  formatDisputedPercent,
  formatResetTime,
  taskWords,
  windowWords,
  type DisputedView,
  type ProfileView,
} from "./index";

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

const disputedOnProfile = (disputed: ProfileView["disputed"]) => html(<ProfilePanel profile={{ ...DEMO_PROFILE, disputed }} />);

describe("the disputed percentage", () => {
  test("shows the server's percentage and what it counts", () => {
    const out = disputedOnProfile(example);
    expect(out).toContain("<dt>Disputed</dt><dd>5%</dd>");
    // The number is there to be seen, and the sentence about it only to be heard.
    expect(out).toContain('<p class="anc-sr-only">2 of 40 tasks ticked in the last 30 days are disputed.');
    expect(out).not.toContain("aria-busy");
  });

  test("uses the server's percentage rather than dividing the counts", () => {
    // 1 of 3 would be 33%; the server's number wins (the browser never calculates it).
    const out = disputedOnProfile({ percent: 50, disputed: 1, counted: 3, windowDays: 30 });
    expect(out).toContain("<dd>50%</dd>");
    expect(out).not.toContain("33%");
  });

  test("uses singular words for one disputed task", () => {
    expect(disputedSentence({ percent: 100, disputed: 1, counted: 1, windowDays: 30 })).toBe("1 of 1 task ticked in the last 30 days is disputed.");
  });

  test("shows 0% when tasks were counted and none are disputed", () => {
    const out = disputedOnProfile({ percent: 0, disputed: 0, counted: 12, windowDays: 30 });
    expect(out).toContain("<dd>0%</dd>");
    expect(out).toContain("0 of 12 tasks ticked in the last 30 days are disputed.");
  });

  test("shows no percentage, never 0%, when there are no tasks to count (honesty.md §2)", () => {
    const out = disputedOnProfile(nothingCounted);
    expect(out).toContain("<dt>Disputed</dt><dd>None yet</dd>");
    expect(out).toContain("No tasks ticked in the last 30 days, so there is no percentage yet.");
    expect(out).not.toContain(">0%");
  });

  test("names the window the server sends instead of a fixed 30 days (#138)", () => {
    expect(disputedSentence({ ...example, windowDays: 14 })).toContain("in the last 14 days");
  });

  test("always says the number is only for show (D-12)", () => {
    for (const d of [example, nothingCounted, null, undefined]) {
      expect(disputedOnProfile(d)).toContain("It is only for show and never changes XP or energy.");
    }
  });

  test("shows no number and no loading when the server has none (#504 / #542)", () => {
    const out = disputedOnProfile(null);
    expect(out).toContain("<dd>None yet</dd>");
    expect(out).toContain("No disputed percentage yet.");
    expect(out).not.toContain("aria-busy");
    expect(out).not.toContain(">0%");
    expect(out).not.toContain("30 days");
  });

  test("supports a percentage-only server summary without fabricating counts", () => {
    const out = disputedOnProfile({ percent: 12 });
    expect(out).toContain("<dd>12%</dd>");
    expect(out).toContain("Share of recently ticked tasks that were disputed.");
    expect(out).not.toContain("30 days");
  });

  test("shows a loading state while the data is undefined", () => {
    const out = disputedOnProfile(undefined);
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Disputed percentage loading");
    expect(out).toContain("<dt>Disputed</dt><dd>…</dd>");
  });
});

describe("ProfilePanel", () => {
  test("shows everything screens.md lists for the profile", () => {
    const out = html(<ProfilePanel profile={DEMO_PROFILE} picture={(id) => <i data-picture={id} />} />);
    expect(out).toContain('<h2 class="anc-profile__name">Wren</h2>');
    expect(out).toContain('<span class="anc-profile__avatar" aria-hidden="true">W</span>');
    expect(out).toContain("<b>51</b> total level");
    expect(out).toContain("<dt>Matches won</dt><dd>7</dd>");
    expect(out).toContain("<dt>Matches lost</dt><dd>4</dd>");
    expect(out).toContain("<dt>Caught</dt><dd>12</dd>");
    // The reset time is only read here
    expect(out).toContain("Your day starts at 04:00 · Asia/Manila.");
    expect(out).not.toContain("<input");
    expect(out).not.toContain("<select");
    // Every skill with its picture, level and XP
    expect(out.match(/data-picture=/g)).toHaveLength(DEMO_PROFILE.levels.skills.length);
    for (const skill of DEMO_PROFILE.levels.skills) expect(out).toContain(`Level ${skill.level}. `);
    expect(out).not.toContain("aria-busy");
  });

  test("never renders an h1, because the app frame owns the page heading", () => {
    expect(html(<ProfilePanel profile={DEMO_PROFILE} />)).not.toContain("<h1");
  });

  test("says whose day it is on another player's profile", () => {
    const other = html(<ProfilePanel profile={someoneElse} />);
    expect(other).toContain("Their day starts at 04:00");
    expect(other).toContain('<h2 class="anc-profile__name">Basil</h2>');
  });

  test("still shows another player's disputed percentage", () => {
    expect(html(<ProfilePanel profile={{ ...someoneElse, disputed: { ...example, percent: 12 } }} />)).toContain("<dd>12%</dd>");
  });

  test("leaves out what the server does not send yet, instead of a made-up number", () => {
    const { wins: _w, losses: _l, captures: _c, resetTime: _r, ...bare } = DEMO_PROFILE;
    const out = html(<ProfilePanel profile={bare} />);
    for (const label of ["Matches won", "Matches lost", "Caught", "day starts at"]) expect(out).not.toContain(label);
    expect(html(<ProfilePanel profile={{ ...bare, levels: { totalLevel: Number.NaN, skills: [] } }} />)).not.toContain("total level");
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
    const out = html(<ProfilePanel profile={undefined} />);
    expect(out).toContain('class="anc-pn anc-profile" aria-label="Profile" aria-busy="true"');
    expect(out).toContain("Loading profile…");
    expect(out).toContain("Disputed percentage loading");
    expect(out).not.toContain("Matches won");
  });
});

describe("DEMO_PROFILE", () => {
  test("matches the honesty.md worked example so previews look realistic", () => {
    expect(DEMO_PROFILE.disputed).toEqual(example);
    expect(DEMO_PROFILE.resetTime).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
  });
});
