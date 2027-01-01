import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { buttonsIn, read } from "../screens/pvpTestKit";
import { AddPhoto, EntryPhoto, notAllSaid, PhotoMark, photosOf, saveEach, type PhotoEntry } from "./EntryPhoto";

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
    button("Add a second photo to Sample run", "Add a second photo"),
  ]);
});

test("two photos can each be changed or deleted alone, and there is no room for a third", () => {
  const html = page({ mine: true, photoAddedAt: 5, secondPhotoAddedAt: 6 });
  expect(buttonsIn(html)).toEqual([
    button("Replace the first photo of Sample run", "Replace"),
    button("Delete the first photo of Sample run", "Delete photo"),
    button("Replace the second photo of Sample run", "Replace"),
    button("Delete the second photo of Sample run", "Delete photo"),
  ]);
  expect(html.split("anc-photo__frame")).toHaveLength(3);
});

test("a photo that is left alone keeps its own place, so replacing it never touches the free one", () => {
  expect(photosOf({ photoAddedAt: 5, secondPhotoAddedAt: 6 }).map(({ place }) => place)).toEqual([1, 2]);
  expect(photosOf({ secondPhotoAddedAt: 6 })).toEqual([{ place: 2, addedAt: 6 }]);
  expect(photosOf({})).toEqual([]);
});

test("a photo that says when it was taken shows it small, and one that does not shows nothing", () => {
  const added = new Date(2026, 11, 28, 20).getTime();
  const taken = new Date(2026, 11, 28, 6, 42).getTime();
  expect(read(page({ photoAddedAt: added, photoTakenAt: taken }))).toMatch(/Taken 0?6:42/);
  expect(page({ photoAddedAt: added })).not.toContain("Taken");
  const both = photosOf({ photoAddedAt: added, secondPhotoAddedAt: added, secondPhotoTakenAt: taken });
  expect(both).toEqual([{ place: 1, addedAt: added }, { place: 2, addedAt: added, takenAt: taken }]);
});

test("one of two that fails takes nothing away from the other, and it is said calmly", async () => {
  const save = (bad: string[]) => async (item: string) => {
    if (bad.includes(item)) throw new Error(`no ${item}`);
  };
  expect(await saveEach(["a", "b"], save([]))).toEqual({ saved: ["a", "b"], failed: 0 });
  expect(await saveEach(["a", "b"], save(["a"]))).toEqual({ saved: ["b"], failed: 1 });
  expect(await saveEach(["a", "b"], save(["b"]))).toEqual({ saved: ["a"], failed: 1 });
  await expect(saveEach(["a", "b"], save(["a", "b"]))).rejects.toThrow("no a");
  expect(notAllSaid({ failed: 1, tooMany: false })).toContain("One photo is saved.");
  expect(notAllSaid({ failed: 0, tooMany: true })).toContain("Two photos fit.");
  expect(notAllSaid({ failed: 0, tooMany: false })).toBeUndefined();
});

test("a removed entry has nothing to press", () => {
  expect(page({ mine: true, removed: true })).toBe("");
  expect(mark({ mine: true, removed: true })).toBe("");
});

test("in the list everyone can open a photo that is there, and only the owner can add one", () => {
  expect(mark()).toBe("");
  expect(buttonsIn(mark({ mine: true }))).toEqual([button("Add a photo to Sample run")]);
  for (const mine of [true, false]) expect(buttonsIn(mark({ mine, photoAddedAt: 5 }))).toEqual([button("See the photo of Sample run")]);
  const both = mark({ photoAddedAt: 5, secondPhotoAddedAt: 6 });
  expect(buttonsIn(both)).toEqual([button("See the photos of Sample run")]);
  expect(both.split("anc-photo-mark__in")).toHaveLength(3);
});

test("the list loads no photo before its row comes near the screen", () => {
  expect(mark({ photoAddedAt: 5 })).not.toContain("<img");
});

test("right after logging there is one small button", () => {
  const html = renderToStaticMarkup(<AddPhoto entryId={entry().id} task="Sample run" />);
  expect(buttonsIn(html)).toEqual([button("Add a photo to Sample run", "Add photo")]);
  expect(read(html)).not.toContain("Photo added");
});
