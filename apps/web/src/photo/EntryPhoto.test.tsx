import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { buttonsIn, read } from "../screens/pvpTestKit";
import { AddPhoto, EntryPhoto, PhotoMark, type PhotoEntry } from "./EntryPhoto";

vi.mock("convex/react", () => ({ useAction: vi.fn(), useMutation: vi.fn() }));
const entry = (details: Partial<PhotoEntry> = {}): PhotoEntry => ({ id: "entry-1" as PhotoEntry["id"], task: "Sample run", mine: false, removed: false, ...details });
const page = (details?: Partial<PhotoEntry>) => renderToStaticMarkup(<EntryPhoto entry={entry(details)} />);
const mark = (details?: Partial<PhotoEntry>) => renderToStaticMarkup(<PhotoMark entry={entry(details)} onOpen={() => {}} />);
const button = (name: string, label = "") => ({ label, name, disabled: false });

test("another player's opened entry shows its photo, and nothing to press", () => {
  expect(page()).toBe("");
  expect(page({ photoAddedAt: 5 })).toContain("anc-photo__frame");
  expect(buttonsIn(page({ photoAddedAt: 5 }))).toEqual([]);
});

test("your own entry can get a photo, and one that has it can lose or change it", () => {
  expect(buttonsIn(page({ mine: true }))).toEqual([button("Add a photo to Sample run", "Add photo")]);
  expect(buttonsIn(page({ mine: true, photoAddedAt: 5 }))).toEqual([
    button("Replace the photo of Sample run", "Replace"),
    button("Delete the photo of Sample run", "Delete photo"),
  ]);
});

test("a removed entry has nothing to press", () => {
  expect(page({ mine: true, removed: true })).toBe("");
  expect(mark({ mine: true, removed: true })).toBe("");
});

test("in the list everyone can open a photo that is there, and only the owner can add one", () => {
  expect(mark()).toBe("");
  expect(buttonsIn(mark({ mine: true }))).toEqual([button("Add a photo to Sample run")]);
  for (const mine of [true, false]) expect(buttonsIn(mark({ mine, photoAddedAt: 5 }))).toEqual([button("See the photo of Sample run")]);
});

test("the list never loads a photo", () => {
  expect(mark({ photoAddedAt: 5 })).not.toContain("<img");
});

test("right after logging there is one small button", () => {
  const html = renderToStaticMarkup(<AddPhoto entryId={entry().id} task="Sample run" />);
  expect(buttonsIn(html)).toEqual([button("Add a photo to Sample run", "Add photo")]);
  expect(read(html)).not.toContain("Photo added");
});
