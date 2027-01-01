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
  expect(seen).toContain("70 XP to 6 +500 XP");
  expect(seen).toContain("3 of 7 days");
  expect(seen).toContain("31 of 100");
  expect(seen).toContain("9 of 27");
  expect(seen).not.toContain("Birch");
});

test("the family page adds everybody up, crowns the best of the week, and each player's line opens their skill tree", () => {
  const html = renderToStaticMarkup(<FamilyProgress progress={progress} onVisit={() => {}} />);
  expect(text(html)).toContain("This week 1200 XP");
  expect(html.split('class="anc-pg-people__face"').slice(1).filter((face) => face.split("</button>")[0]!.split("anc-meter")[0]!.includes("<svg"))).toHaveLength(1);
  expect(html).toContain('aria-label="Your skill tree"');
  expect(html).toContain('aria-label="Birch&#x27;s skill tree"');
});

test("side by side the highest number is on a coin, and nothing is when all are equal", () => {
  const html = renderToStaticMarkup(<FamilyProgress progress={progress} onVisit={() => {}} />);
  const shelf = (title: string) => html.split("<section").find((one) => one.includes(`aria-label="${title}"`))!;
  expect(shelf("Levels").match(/data-most="true"><span>7</g)).toHaveLength(LIFE_SKILL_IDS.length);
  expect(shelf("Levels")).not.toMatch(/data-most="true"><span>5</);
  expect(shelf("On the island")).not.toContain("data-most");
});

test("a week is called by how long ago it is", () => {
  const weeks = ["2027-01-04", "2027-01-11", "2027-01-18"];
  expect(weeks.map((_, index) => weekWords(weeks, index))).toEqual(["Week of 4 Jan", "Last week", "This week"]);
});
