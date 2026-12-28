import { expect, test } from "vitest";
import { capturePrice, type CapturePriceSettings, type SeenPart } from "./capture-price";

// Made-up amounts, all different, so a mix-up between them would show.
const SETTINGS: CapturePriceSettings = { start: 5, byNewSkills: [0, 10, 10, 15, 20, 30], perRareSkill: 25 };
const owned: SeenPart = { rare: false, isNew: false };
const isNew: SeenPart = { rare: false, isNew: true };
const energy = (...parts: SeenPart[]) => capturePrice(parts, SETTINGS).energy;

test("every try costs something, also for a creature with nothing new on it", () => {
  expect(energy(owned, owned, owned, owned, owned)).toBe(5);
});

test("new skills and rare ones make it dearer, and a skill that is both counts as both", () => {
  expect(energy(isNew, owned, owned, owned, owned)).toBe(15);
  expect(energy(isNew, isNew, isNew, isNew, isNew)).toBe(35);
  expect(energy({ rare: true, isNew: false }, owned, owned, owned, owned)).toBe(30);
  expect(energy({ rare: true, isNew: true }, owned, owned, owned, owned)).toBe(40);
});

test("a ? costs what a new skill costs and is told apart in the reason, never in the price", () => {
  expect(energy("unknown", "unknown", owned, owned, owned)).toBe(energy(isNew, isNew, owned, owned, owned));
  expect(capturePrice(["unknown", isNew, { rare: true, isNew: true }, owned, "unknown"], SETTINGS)).toEqual({
    energy: 50,
    newSkills: 2,
    unknownSkills: 2,
    rareSkills: 1,
  });
});

test("the order of the parts changes nothing, and a number of skills without a price is an error", () => {
  const parts: SeenPart[] = ["unknown", isNew, owned, { rare: true, isNew: false }, owned];
  expect(capturePrice([...parts].reverse(), SETTINGS)).toEqual(capturePrice(parts, SETTINGS));
  expect(() => capturePrice([isNew, isNew], { ...SETTINGS, byNewSkills: [0, 5] })).toThrow("no price for 2 new skills");
});
