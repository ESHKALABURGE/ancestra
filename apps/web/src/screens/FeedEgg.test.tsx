import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { BODY_PARTS } from "../../../../packages/contracts/src/index.ts";
import type { OwnCreature } from "./CreatureLook";
import type { Preview } from "./EggPreview";
import { dearIn, FeedEgg, foodThatCan, LoseThem, NO_FOOD, whyNotFood, type Food } from "./FeedEgg";
import { WhoHatched } from "./HatchedCreature";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

// MADE-UP TEST CONTENT, in the shape the server sends.
const skill = (name: string, tier = 1) => ({ name, effects: [{ effect: "strike", strength: 30 }], tier, rare: tier === 3 });
const called = (name: string, more: object = {}, tier = 1, ex = false) =>
  ({
    id: `id-${name}`,
    name,
    origin: "captured",
    readable: true,
    classId: "made-up",
    className: "Alderling",
    matchingParts: 4,
    purity: 1,
    stats: { health: 110, attack: 10, defense: 10, speed: 20, luck: 0.1 },
    teamHealingShare: 0,
    locked: null,
    teamPosition: null,
    parts: BODY_PARTS.map((part) => ({ part, skillId: `${name}-${part}`, skill: skill(`${name} ${part}`, part === "tail" ? tier : 1), ex: ex && part === "mantle", exPoints: 0, exPointsNeeded: 100 })),
    ...more,
  }) as unknown as OwnCreature;
const [mum, dad, fern, moss] = [called("Mum"), called("Dad"), called("Fern"), called("Moss")];
const read = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const draw = (food: Food, rareParts: string[] = ["crown"]) => {
  vi.mocked(useQuery).mockReturnValue({
    parts: BODY_PARTS.map((part) => ({ part, parents: [{ skillId: `Fern-${part}`, name: "x", look: {}, from: "fed", percent: 19 }], other: null })),
    mutationPercent: 5,
    rare: { parts: rareParts, percent: 2 },
    gold: { parts: [], choices: [], most: 2, ultras: [] },
    classes: [],
  } as unknown as Preview);
  return renderToStaticMarkup(<FeedEgg pair={{ firstId: mum!.id, secondId: dad!.id }} creatures={[mum!, dad!, fern!, moss!]} food={food} onFood={() => {}} onClose={() => {}} />);
};

describe("feeding an egg", () => {
  test("it offers everybody but the parents, and says that they are gone for good", () => {
    const html = draw(NO_FOOD);
    expect(html).toContain('aria-label="Fern');
    expect(html).not.toContain('aria-label="Mum');
    expect(read(html)).toContain("gone for good");
    expect(read(html)).not.toContain("Rare roll");
  });

  test("whoever is fed shows the part it helps with the server's chance, and the rare roll opens", () => {
    const html = draw({ fed: [{ id: fern!.id, part: "arms" }], rarePart: "crown" });
    expect(html).toMatch(/aria-label="Arms: Fern arms" aria-pressed="true"/);
    expect(read(html)).toContain("19%");
    expect(read(html)).toMatch(/Rare roll 2%/);
    // Only a part with an open rare skill can be chosen.
    expect(html.match(/<button type="button" disabled=""/g)).toHaveLength(3);
    expect(read(draw({ fed: [{ id: fern!.id, part: "arms" }] }, []))).toContain("no rare skills open yet");
  });

  test("a creature in the team or a locked one cannot be fed, and one who became a parent is taken off", () => {
    expect(whyNotFood(called("Kit", { teamPosition: 1 }))).toContain("in your team");
    expect(whyNotFood(called("Kit", { locked: "Locked until level 60." }))).toBe("Locked until level 60.");
    const food: Food = { fed: [{ id: fern!.id, part: "arms" }], rarePart: "crown" };
    expect(foodThatCan(food, [fern!], [])).toEqual(food);
    expect(foodThatCan(food, [fern!], [fern!.id])).toEqual(NO_FOOD);
    expect(foodThatCan(food, [], [])).toEqual(NO_FOOD);
  });

  test("before anybody is lost it names what is dear", () => {
    expect([fern!, called("Kit", {}, 3), called("Kit", {}, 1, true), called("Kit", {}, 3, true)].map(dearIn)).toEqual([null, "a rare skill", "an EX skill", "a rare skill and an EX skill"]);
    const gem = called("Gem", {}, 3);
    const html = renderToStaticMarkup(<LoseThem food={{ fed: [{ id: gem.id, part: "crown" }] }} creatures={[gem]} sending={false} onYes={() => {}} onClose={() => {}} />);
    expect(read(html)).toContain("Lose 1 creature?");
    expect(read(html)).toContain("Has a rare skill");
  });
});

test("a rare skill that came with a creature can be taken or passed, and nothing is asked without one", () => {
  const show = (creature: OwnCreature) => read(renderToStaticMarkup(<WhoHatched creature={creature} onFamily={() => {}} onClose={() => {}} />));
  const lucky = show(called("Pip", { rareOffer: { part: "crown", skillId: "gold", skill: skill("Gold Crown", 3) } }));
  for (const words of ["A rare skill came with it", "Pip crown", "Gold Crown", "Take it", "Pass"]) expect(lucky).toContain(words);
  expect(show(fern!)).not.toContain("Take it");
});
