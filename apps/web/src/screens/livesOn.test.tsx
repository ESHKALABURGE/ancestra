import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { LivesHere, LivesOnView } from "./livesOn";
import type { SkillBook } from "./skillCardOf";
import type { WorldMapData } from "./WorldMapCard";

const known = (skillId: string, name: string): SkillBook["discovered"][number] => ({
  skillId,
  part: "arms",
  ex: false,
  skill: { name, classId: "emberoth", rare: false, target: "oneEnemy", cost: 2, effects: [{ effect: "strike", strength: 15 }] } as never,
});
const book = { discovered: [known("fiery-fists", "Fiery Fists")], count: {} } as SkillBook;
const entry = (x: number, found: string[], notFound: string[]) => ({ map: { x, y: 0 }, boss: false, visited: false, classIds: ["emberoth", "thalune"], lives: { found, notFound }, travelCost: null });
const world = { regions: [{ id: "region-1", label: "Wakeshore", maps: [entry(0, ["fiery-fists"], []), entry(1, [], ["emberoth"]), entry(2, ["fiery-fists"], [])] }, { id: "region-2", label: "Cinderback", maps: [entry(0, [], ["emberoth"])] }] } as unknown as WorldMapData;
const card = (skillId: string, rare = false) => ({ part: { skillId } as never, rare });

describe("what lives on a map", () => {
  test("shows the cards that were found, and a dark one that only tells its class for each that was not", () => {
    const html = renderToStaticMarkup(<LivesHere entry={entry(0, ["fiery-fists"], ["emberoth", "thalune"])} book={book} />);
    expect(html).toContain("Lives on map 1, 1");
    expect(html).toContain("Fiery Fists");
    expect(html.match(/class="anc-lives__dark"/g)).toHaveLength(2);
    expect(html).toContain("A skill of Thalune you have not found yet");
  });

  test("says nothing where the server says nothing", () => {
    expect(renderToStaticMarkup(<LivesHere entry={entry(0, [], [])} book={book} />)).toBe("");
    expect(renderToStaticMarkup(<LivesHere entry={entry(0, ["fiery-fists"], [])} />)).toBe("");
  });
});

describe("where a skill lives", () => {
  test("lights its maps on a small map of each region it lives in", () => {
    const html = renderToStaticMarkup(<LivesOnView card={card("fiery-fists")} world={world} />);
    expect(html.match(/<i/g)).toHaveLength(9);
    expect(html.match(/data-lit="true"/g)).toHaveLength(2);
    expect(html).toContain("Wakeshore, map 1, 1 and 3, 1");
    expect(html).not.toContain("Cinderback");
  });

  test("says nothing of a rare skill, not even that it is on no map", () => {
    expect(renderToStaticMarkup(<LivesOnView card={card("sunrise-wings", true)} world={world} />)).toBe("");
    expect(renderToStaticMarkup(<LivesOnView card={card("ash-coat")} world={world} />)).toContain("Lives on no map you can go to yet.");
  });
});
