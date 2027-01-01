import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { FeedFilter, leavesOut, type FeedChoice, type Person } from "./FeedFilter";

const people = ["Ada", "Bea"].map((name, at) => ({ id: name as Person["id"], name, you: at === 0 }));
const bar = (choice: FeedChoice, onProgress?: () => void) => renderToStaticMarkup(<FeedFilter people={people} choice={choice} onChoose={() => {}} onProgress={onProgress} />);
/** The names of the buttons that are pressed in. */
const pressed = (html: string) => [...html.matchAll(/<button[^>]*aria-pressed="true"[^>]*aria-label="([^"]*)"/g)].map(([, name]) => name);

test("every button says in words what it does, as they show only faces and pictures", () => {
  const html = bar({}, () => {});
  const names = [...html.matchAll(/<button[^>]*?>/g)].map(([tag]) => /aria-label="([^"]+)"/.exec(tag)?.[1]);
  expect(names).toEqual([
    "Only you", "Only Bea", "Choose a skill",
    "Only Running", "Only Tennis", "Only Golf", "Only Survival", "Only Cooking", "Only Strength", "Back",
    "Only with a photo", "Newest first, change to oldest first", "Family progress",
  ]);
  expect(bar({})).not.toContain("Family progress");
});

test("what is chosen is pressed in", () => {
  expect(pressed(bar({}))).toEqual([]);
  expect(pressed(bar({ playerId: people[1].id, lifeSkillId: "golf", withPhoto: true }))).toEqual(["Only Bea", "Only Golf", "Only with a photo"]);
  expect(bar({ lifeSkillId: "golf" })).toContain("Only Golf, choose another skill");
  expect(bar({ oldestFirst: true })).toContain("Oldest first, change to newest first");
});

test("the order alone leaves nothing out", () => {
  expect([{}, { oldestFirst: true }, { withPhoto: true }, { lifeSkillId: "golf" as const }, { playerId: people[0].id }].map(leavesOut)).toEqual([false, false, true, true, true]);
});
