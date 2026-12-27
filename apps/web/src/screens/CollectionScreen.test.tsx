import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { CollectionScreen } from "./CollectionScreen";

// The screen only shows what the server sends, so the server's answer is stubbed here.
vi.mock("convex/react", () => ({ useQuery: vi.fn() }));
type Answer = FunctionReturnType<typeof api.creatures.list> | undefined;
const serverSays = (answer: Answer) => vi.mocked(useQuery).mockReturnValue(answer);
const page = () => renderToStaticMarkup(<CollectionScreen />);
/** The page as a reader sees it: no tags, and one space wherever the markup had a gap. */
const words = () => page().replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
beforeEach(() => vi.mocked(useQuery).mockReset());

type Creature = NonNullable<Answer>[number];
type Part = Creature["parts"][number];

// MADE-UP TEST CONTENT, in the shape the server sends.
const part = (name: Part["part"], details: Partial<Part> = {}): Part => ({
  part: name,
  skillId: `made-up-${name}`,
  skill: { name: `Made-up ${name} skill`, effects: [{ effect: "strike", strength: 30 }] },
  ex: false,
  exPoints: 0,
  exPointsNeeded: 100,
  ...details,
});
const parts = (details: Partial<Record<Part["part"], Partial<Part>>> = {}): Part[] =>
  (["crown", "eyes", "arms", "mantle", "tail"] as const).map((name) => part(name, details[name]));

const madeUp: Creature = {
  id: "creature-1" as Creature["id"],
  origin: "captured",
  readable: true,
  classId: "made-up-class",
  className: "Made-up Class",
  matchingParts: 4,
  purity: 0.8,
  stats: { health: 110, attack: 10, defense: 10.35, speed: 20, luck: 0.1 },
  teamHealingShare: 0,
  parts: parts({
    arms: { ex: true, exPoints: 100 },
    mantle: { exPoints: 35, skill: { name: "Made-up shell", effects: [{ effect: "shield", strength: 25, turns: 2 }, { effect: "cleanse" }] } },
  }),
};

test("while the server has not answered, the screen says it is loading", () => {
  serverSays(undefined);
  expect(words()).toContain("Loading…");
});

test("a player with no creatures is told so in plain words", () => {
  serverSays([]);
  expect(words()).toContain("You do not own any creatures yet.");
});

test("a creature card shows its class, purity with the count, its stats and where it came from", () => {
  serverSays([madeUp]);
  const text = words();
  expect(text).toContain("Made-up Class");
  expect(text).toContain("Purity 80% (4 of 5 parts)");
  expect(text).toContain("Health 110, Attack 10, Defense 10.35, Speed 20, Luck 10%");
  expect(text).toContain("Captured");
  expect(text).not.toContain("Heals its team");
});

test("each of the five parts shows its skill and what the skill does", () => {
  serverSays([madeUp]);
  const text = words();
  for (const name of ["Crown", "Eyes", "Arms", "Mantle", "Tail"]) expect(text).toContain(`${name}:`);
  expect(text).toContain("Made-up crown skill");
  expect(text).toContain("Strike, strength 30");
  expect(text).toContain("Made-up shell");
  expect(text).toContain("Shield 25 for 2 turns plus Cleanse");
});

test("an EX gene has an EX mark and no bar, and every other gene has a bar of its EX progress", () => {
  serverSays([madeUp]);
  const html = page();
  expect(html.match(/anc-badge--ex/g)).toHaveLength(1);
  expect(html.match(/role="progressbar"/g)).toHaveLength(4);
  expect(html).not.toContain('aria-label="Arms EX progress"');
  expect(html).toMatch(/aria-label="Mantle EX progress"[^>]*aria-valuemax="100"[^>]*aria-valuenow="35"/);
  expect(words()).toContain("35 / 100");
});

test("a Wanderyn and a team healer are shown as the server describes them", () => {
  serverSays([
    { ...madeUp, classId: "wanderyn", className: "Wanderyn", matchingParts: 0, purity: 0, origin: "bred" },
    { ...madeUp, id: "creature-2" as Creature["id"], origin: "starter", teamHealingShare: 0.12 },
  ]);
  const text = words();
  expect(text).toContain("Wanderyn");
  expect(text).toContain("Purity 0% (0 of 5 parts)");
  expect(text).toContain("Bred");
  expect(text).toContain("Starter");
  expect(text).toContain("Heals its team for 12% of the damage it deals.");
});

test("a creature with a missing skill is still shown, without a class or stats", () => {
  serverSays([
    { id: madeUp.id, origin: "captured", readable: false, parts: parts({ tail: { skill: null, exPoints: 40 } }) },
  ]);
  const text = words();
  expect(text).toContain("its class and stats cannot be shown until its missing skill is back");
  expect(text).toContain("Tail: Unknown skill");
  expect(text).toContain("Made-up crown skill");
  expect(text).not.toContain("Purity");
  expect(text).not.toContain("Health");
});
