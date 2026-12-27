import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  DEMO_SKILL_LEVELS,
  SkillLevelRow,
  SkillLevelsPanel,
  TotalLevelBadge,
  formatXpCount,
  formatLevel,
  type SkillLevelView,
} from "./index";
import { kitCss } from "./styles";

const html = (el: ReactElement) => renderToStaticMarkup(el);

const running: SkillLevelView = { id: "running", name: "Running", level: 12, xpIntoLevel: 1234, xpForNextLevel: 5000 };
const maxed: SkillLevelView = { id: "golf", name: "Golf", level: 99, xpIntoLevel: 0, xpForNextLevel: null };

describe("formatXpCount", () => {
  test.each([
    [0, "0"],
    [101665, "101,665"],
    [12.6, "13"],
    [-5, "0"],
    [Number.NaN, "–"],
    [Number.POSITIVE_INFINITY, "–"],
  ])("%s -> %s", (input, expected) => {
    expect(formatXpCount(input)).toBe(expected);
  });
});

describe("formatLevel", () => {
  test.each([
    [1, "1"],
    [99, "99"],
    [12.9, "12"],
    [-3, "0"],
    [Number.NaN, "–"],
  ])("%s -> %s", (input, expected) => {
    expect(formatLevel(input)).toBe(expected);
  });
});

describe("TotalLevelBadge", () => {
  test("shows the server's total as a level pill with a spoken label", () => {
    const out = html(<TotalLevelBadge totalLevel={47} />);
    expect(out).toContain("anc-badge--level");
    expect(out).toContain("anc-total-level");
    expect(out).toContain('<span class="anc-sr-only">Total level 47</span>');
    expect(out).toContain('<span aria-hidden="true">Total Lv</span>');
    expect(out).toContain('<span class="anc-total-level__value" aria-hidden="true">47</span>');
    expect(out).not.toContain("aria-busy");
  });

  test("shows a loading state while the total is unknown", () => {
    const out = html(<TotalLevelBadge totalLevel={undefined} />);
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Total level loading");
    expect(out).toContain(">…</span>");
  });

  test("keeps extra classes", () => {
    expect(html(<TotalLevelBadge totalLevel={5} className="extra" />)).toContain("anc-total-level extra");
  });
});

describe("SkillLevelRow", () => {
  test("renders name, level and an XP bar from the props as given", () => {
    const out = html(<SkillLevelRow skill={running} />);
    expect(out.startsWith('<li class="anc-skill">')).toBe(true);
    expect(out).toContain('<span class="anc-skill__name">Running</span>');
    expect(out).toContain('<span class="anc-sr-only">Level 12</span>');
    expect(out).toContain('<span aria-hidden="true">Lv 12</span>');
    expect(out).toContain('role="progressbar"');
    expect(out).toContain('aria-label="Running level progress"');
    expect(out).toContain('aria-valuenow="1234"');
    expect(out).toContain('aria-valuemax="5000"');
    expect(out).toContain("1,234 / 5,000 XP");
    expect(out).toContain("anc-stat--xp");
    expect(out).not.toContain("Max");
  });

  test("a skill at max level shows a full bar and a Max badge", () => {
    const out = html(<SkillLevelRow skill={maxed} />);
    expect(out).toContain("anc-skill--max");
    expect(out).toContain('<span class="anc-badge anc-badge--ex">Max</span>');
    expect(out).toContain("Max level reached");
    expect(out).toContain("width:100%");
    expect(out).not.toContain(" XP</span>");
  });

  test("never shows more than a full bar when XP overshoots", () => {
    const out = html(<SkillLevelRow skill={{ ...running, xpIntoLevel: 9000 }} />);
    expect(out).toContain("width:100%");
    expect(out).toContain('aria-valuenow="5000"');
  });
});

describe("SkillLevelsPanel", () => {
  test("shows a loading note while levels are undefined", () => {
    const out = html(<SkillLevelsPanel levels={undefined} />);
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Loading levels…");
    expect(out).not.toContain("<ul");
  });

  test("shows the total and one row per skill, in the order given", () => {
    const out = html(<SkillLevelsPanel levels={{ totalLevel: 111, skills: [running, maxed] }} />);
    expect(out).toContain(">Skill levels</h2>");
    expect(out).toContain('<span class="anc-skills__total-value">111</span>');
    expect(out.match(/<li class="anc-skill/g)).toHaveLength(2);
    expect(out.indexOf("Running")).toBeLessThan(out.indexOf("Golf"));
    expect(out).not.toContain("aria-busy");
  });

  test("uses the server's total rather than adding up the rows", () => {
    const out = html(<SkillLevelsPanel levels={{ totalLevel: 7, skills: [running] }} />);
    expect(out).toContain('<span class="anc-skills__total-value">7</span>');
  });

  test("shows a note when there are no skills", () => {
    const out = html(<SkillLevelsPanel levels={{ totalLevel: 0, skills: [] }} title="Profile skills" />);
    expect(out).toContain(">Profile skills</h2>");
    expect(out).toContain("No skills to show yet.");
    expect(out).not.toContain("<ul");
  });

  test("renders the demo stand-in data", () => {
    const out = html(<SkillLevelsPanel levels={DEMO_SKILL_LEVELS} />);
    expect(out.match(/<li class="anc-skill/g)).toHaveLength(5);
    for (const name of ["Running", "Tennis", "Golf", "Survival", "Cooking"]) expect(out).toContain(name);
  });
});

describe("DEMO_SKILL_LEVELS", () => {
  test("is internally consistent so previews look realistic", () => {
    const sum = DEMO_SKILL_LEVELS.skills.reduce((n, s) => n + s.level, 0);
    expect(DEMO_SKILL_LEVELS.totalLevel).toBe(sum);
    expect(new Set(DEMO_SKILL_LEVELS.skills.map((s) => s.id)).size).toBe(DEMO_SKILL_LEVELS.skills.length);
    for (const s of DEMO_SKILL_LEVELS.skills) {
      expect(s.xpForNextLevel).not.toBeNull();
      expect(s.xpIntoLevel).toBeLessThan(s.xpForNextLevel ?? 0);
    }
  });
});

describe("kit stylesheet", () => {
  test("includes the levels styles and a laptop grid", () => {
    expect(kitCss).toContain(".anc-sr-only");
    expect(kitCss).toContain(".anc-skills__list");
    expect(kitCss).toContain("minmax(240px, 1fr)");
  });
});
