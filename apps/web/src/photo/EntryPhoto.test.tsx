import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { buttonsIn } from "../screens/pvpTestKit";
import { EntryPhoto, type PhotoEntry } from "./EntryPhoto";

vi.mock("convex/react", () => ({ useAction: vi.fn(), useMutation: vi.fn() }));
const page = (details: Partial<PhotoEntry> = {}) =>
  renderToStaticMarkup(<EntryPhoto entry={{ id: "entry-1" as PhotoEntry["id"], task: "Sample run", mine: false, removed: false, ...details }} />);
const labels = (html: string) => buttonsIn(html).map(({ label }) => label);

test("another player's entry only has a button when there is a photo to see", () => {
  expect(page()).toBe("");
  expect(buttonsIn(page({ photoAddedAt: 5 }))).toEqual([{ label: "See photo", name: "See the photo of Sample run", disabled: false }]);
});

test("your own entry can get a photo, and one that has it can lose or change it", () => {
  expect(buttonsIn(page({ mine: true }))).toEqual([{ label: "Add photo", name: "Add a photo to Sample run", disabled: false }]);
  expect(labels(page({ mine: true, photoAddedAt: 5 }))).toEqual(["See photo", "Replace photo", "Delete photo"]);
});

test("a removed entry has nothing to press", () => {
  expect(page({ mine: true, removed: true })).toBe("");
});

test("no photo is loaded before the player asks for it", () => {
  expect(page({ photoAddedAt: 5 })).not.toContain("<img");
});
