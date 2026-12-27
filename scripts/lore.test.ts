import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const lore = JSON.parse(read("content/lore.json")) as { paragraphs: string[] };

test("the background of the island is the same in the game's file and in the design note", () => {
  expect(lore.paragraphs.length).toBeGreaterThan(0);
  expect(read("docs/design/world.md")).toContain(lore.paragraphs.map((paragraph) => `> ${paragraph}`).join("\n>\n"));
});

test("the background calls the three regions by the names players see", () => {
  for (const id of ["region-1", "region-2", "locked-region"]) {
    const { label } = JSON.parse(read(`content/regions/${id}.json`)) as { label: string };
    expect(lore.paragraphs.join(" ")).toContain(label);
  }
});
