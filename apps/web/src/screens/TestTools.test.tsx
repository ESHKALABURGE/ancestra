import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import type { OwnCreature } from "./CreatureLook";
import { read } from "./pvpTestKit";
import { MakeEx, TestToolsButton, TestToolsView, type Tools } from "./TestTools";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn(() => vi.fn()) }));

const tools: Tools = {
  energy: 100,
  opens: [
    { id: "breeding", name: "Breeding", level: 40, reached: true },
    { id: "rare", name: "Rare creatures", level: 60, reached: false },
  ],
  lifeSkills: [{ id: "running", level: 14 }],
  classes: [
    { id: "a", name: "Alder" },
    { id: "b", name: "Birch" },
  ],
  skills: [{ skillId: "a-crown", name: "Leaf Crown", part: "crown", className: "Alder" }],
  bosses: [{ region: "The Shore", beaten: false }],
  needsCode: false,
  clock: null,
} as Tools;
const does = Object.fromEntries(["energy", "reachLevel", "raiseSkill", "makeCreature", "surprise", "fillTeam", "visitBoss", "markBoss", "endDay", "runOutMyTime", "startOver"].map((name) => [name, vi.fn()])) as never;
const view = (change: Partial<Tools> = {}) => renderToStaticMarkup(<TestToolsView tools={{ ...tools, ...change }} me={{ energy: 60, totalLevel: 47 }} sending={false} message={null} does={does} />);
/** The button with these words, as it is written on the page. */
const button = (html: string, words: string) => html.match(/<button.*?<\/button>/gs)!.find((one) => read(one).includes(words))!;

const creature = (ex: boolean) =>
  ({ id: "c1", name: "Mossy", className: "Alder", parts: [{ part: "crown", skillId: "a-crown", ex, skill: {} }] }) as unknown as OwnCreature;
const makeEx = (creatures: OwnCreature[], skillId = "a-crown") => renderToStaticMarkup(<MakeEx creatures={creatures} skillId={skillId} />);

beforeEach(() => void vi.mocked(useQuery).mockReturnValue(tools));

test("nothing is shown unless the server says that the tools work", () => {
  for (const answer of [null, undefined]) {
    vi.mocked(useQuery).mockReturnValue(answer);
    expect(renderToStaticMarkup(<TestToolsButton />)).toBe("");
    expect(makeEx([creature(false)])).toBe("");
  }
});

test("where they work there is one button, which opens them", () => {
  expect(read(renderToStaticMarkup(<TestToolsButton />))).toMatch(/^ ?Test tools ?$/);
});

test("Make EX is there for a skill of an own creature that is not EX yet", () => {
  expect(makeEx([creature(true), creature(false)])).toContain("Make EX on Mossy");
  expect(makeEx([creature(true)])).toBe("");
  expect(makeEx([])).toBe("");
  expect(makeEx([creature(false)], "another-skill")).toBe("");
});

test("they are marked as test, and what is open already cannot be pressed", () => {
  const html = view();
  expect(read(html)).toMatch(/^ ?Test tools Test /);
  expect(button(html, "Breeding, level 40")).toContain("disabled");
  expect(button(html, "Rare creatures, level 60")).not.toContain("disabled");
});

test("a part can be chosen only from what the server named", () => {
  const html = view();
  expect(html.match(/<option value="a-crown">/g)).toHaveLength(1);
  // A class without a met skill for that part is not mentioned there either.
  expect(html).toContain('<optgroup label="Alder">');
  expect(html).not.toContain('<optgroup label="Birch">');
});

test("the clock can run out only while it runs, and says whether it is a turn or a pick", () => {
  expect(button(view(), "run out")).toContain("disabled");
  expect(button(view({ clock: "match" }), "Let my turn run out")).not.toContain("disabled");
  expect(button(view({ clock: "draft" }), "Let my pick run out")).not.toContain("disabled");
});

test("a beaten boss can be marked not beaten, several are told apart, and without one there is nothing to press", () => {
  expect(read(view())).toContain("Mark beaten");
  const two = read(view({ bosses: [{ region: "The Shore", beaten: true }, { region: "The Peak", beaten: false }] }));
  for (const words of ["The Shore", "Mark not beaten", "The Peak", "Mark beaten"]) expect(two).toContain(words);
  expect(view({ bosses: [] })).not.toContain("Boss");
});

test("starting over asks first", () => {
  expect(read(view())).toContain("Start over as new");
  expect(read(view())).not.toContain("Yes, start over");
});
