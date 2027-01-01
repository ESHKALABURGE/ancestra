import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { LIFE_SKILL_IDS } from "../../../../packages/contracts/src/index.ts";
import { FamilyProgress, MyProgress, weekWords, type PlayerProgress, type Progress } from "./ProgressScreen";

const player = (name: string, level: number, more: Partial<PlayerProgress> = {}) =>
  ({
    id: name,
    name,
    you: name === "Alder",
    total: level * 6,
    lifeSkills: LIFE_SKILL_IDS.map((id) => ({ id, level, xpIntoLevel: 30, xpForNextLevel: 100 })),
    weeks: [
      { xp: { golf: 40 }, days: 2 },
      { xp: { running: level * 100 }, days: 3 },
    ],
    caught: 4,
    bred: 1,
    wins: 2,
    maps: 9,
    skills: 31,
    ...more,
  }) as PlayerProgress;
const progress: Progress = { weeks: ["2027-01-04", "2027-01-11"], players: [player("Alder", 5), player("Birch", 7, { caught: 4 })], mapsInGame: 27, skillsInGame: 100 };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("your own page: this week, each skill with what is left to the next level, and the island", () => {
  const seen = text(renderToStaticMarkup(<MyProgress progress={progress} />));
  expect(seen).toContain("This week 500 XP");
  expect(seen).toContain("70 XP to 6 +500 this week");
  expect(seen).toContain("3 of 7 days");
  expect(seen).toContain("31 of 100");
  expect(seen).toContain("9 of 27");
  expect(seen).not.toContain("Birch");
});

test("the family page adds everybody up, and a plate for each player opens their skill tree", () => {
  const html = renderToStaticMarkup(<FamilyProgress progress={progress} onVisit={() => {}} />);
  expect(text(html)).toContain("This week 1200 XP");
  expect(html).toContain('aria-label="Your skill tree"');
  expect(html).toContain('aria-label="Birch&#x27;s skill tree"');
});

test("side by side the highest number shines, and nothing does when all are equal", () => {
  const html = renderToStaticMarkup(<FamilyProgress progress={progress} onVisit={() => {}} />);
  const row = (title: string) => html.split("<tr").find((one) => one.includes(`<span>${title}</span>`))!;
  expect(row("Running").match(/data-most/g)).toHaveLength(1);
  expect(row("Running")).toMatch(/data-most="true">7</);
  expect(row("Caught")).not.toContain("data-most");
});

test("a week is called by how long ago it is", () => {
  const weeks = ["2027-01-04", "2027-01-11", "2027-01-18"];
  expect(weeks.map((_, index) => weekWords(weeks, index))).toEqual(["Week of 4 Jan", "Last week", "This week"]);
});
