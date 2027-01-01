import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { BODY_PARTS } from "../../../../packages/contracts/src/index.ts";
import { called } from "./creature.testkit";
import { EggPreview, EggPreviewView, goldAfterPress, mustChooseGold, otherWords, partWords, type Preview } from "./EggPreview";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
beforeEach(() => {
  vi.mocked(useQuery).mockReset();
});

// MADE-UP TEST CONTENT, in the shape the server sends.
type Row = Preview["parts"][number];
const look = {} as Row["parents"][number]["look"];
const skill = (name: string) => ({ skillId: `made-up-${name}`, name, look });
const row = (more: Partial<Row> = {}): Row => ({
  part: "crown",
  parents: [
    { ...skill("Alder Crown"), from: "first", percent: 49 },
    { ...skill("Birch Crown"), from: "second", percent: 49 },
  ],
  other: { percent: 2, known: [skill("Cedar Crown")], undiscovered: true },
  ...more,
});
const preview: Preview = {
  parts: BODY_PARTS.map((part) => row({ part })),
  rare: { parts: [], percent: 0 },
  gold: { parts: [], choices: [], most: 2, ultras: [] },
  mutationPercent: 10,
  classes: [
    { classId: "made-up-a", className: "Alderling", percent: 70, fewestParts: 2, mostParts: 4 },
    { classId: "made-up-b", className: "Birchling", percent: 30, fewestParts: 3, mostParts: 3 },
  ],
};
const [first, second] = [called("Alder", null), called("Birch", null)];
const read = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const draw = (shown: Preview) => renderToStaticMarkup(<EggPreviewView first={first} second={second} preview={shown} />);

test("every part has a row with what each parent could give and how likely that is", () => {
  const html = draw(preview);
  expect(html.match(/class="anc-egg-row"/g)).toHaveLength(BODY_PARTS.length);
  expect(html).toContain('aria-label="Crown: Alder Crown 49%, Birch Crown 49%, something else 2%"');
  expect(read(html)).toContain("Alder Birch");
});

test("a part both parents have is there once, and a part that cannot change says nothing of a change", () => {
  const same = row({ parents: [{ ...skill("Alder Crown"), from: "both", percent: 100 }], other: null });
  expect(partWords(same)).toBe("Crown: Alder Crown 100%");
  expect(otherWords(same)).toBe("");
  expect(draw({ ...preview, parts: [same] })).not.toContain("anc-egg-other");
});

test("what the player has not discovered stays a question mark without a name", () => {
  expect(otherWords(row())).toBe("2%: Cedar Crown or one you have not discovered");
  const hidden = row({ other: { percent: 2, known: [], undiscovered: true } });
  expect(otherWords(hidden)).toBe("2%: a crown skill you have not discovered");
  const html = draw({ ...preview, parts: [hidden] });
  expect(html.match(/class="anc-egg-other__pictures">[\s\S]*?<b>/)![0].match(/class="anc-bead/g)).toHaveLength(1);
  expect(html).toContain("?");
});

test("the chance of a mutation, and for each class its chance and its purity", () => {
  const words = read(draw(preview));
  expect(words).toMatch(/Mutation: 10% ?chance that at least one part changes/);
  // The word is the one the page has said already.
  expect(read(renderToStaticMarkup(<EggPreviewView first={first} second={second} preview={preview} mutation="Low" />))).toMatch(/Mutation: low\. ?10% ?chance/);
  expect(words).toContain("Alderling 70% Purity 50 to 100%");
  // A single number when it can only be that.
  expect(words).toContain("Birchling 30% Purity 75%");
});

test("it waits for the server, and says when these two have no chances", () => {
  const sheet = () => read(renderToStaticMarkup(<EggPreview pair={{ firstId: first.id, secondId: second.id }} first={first} second={second} onClose={vi.fn()} />));
  vi.mocked(useQuery).mockReturnValue(undefined);
  expect(sheet()).toContain("Loading…");
  vi.mocked(useQuery).mockReturnValue(null);
  expect(sheet()).toContain("cannot be shown");
  vi.mocked(useQuery).mockReturnValue(preview);
  expect(sheet()).toContain("What could hatch");
});

describe("gold parts", () => {
  const gold = (parts: Preview["gold"]["parts"]): Preview => ({ ...preview, gold: { parts, choices: ["arms", "mantle", "tail"], most: 2, ultras: [] } });
  const buttons = (shown: Preview) => [...draw(shown).matchAll(/<button type="button"( disabled="")? aria-pressed="(\w+)">(\w+)</g)].map(([, off, on, name]) => `${name}${on === "true" ? " gold" : off !== undefined ? " off" : ""}`);

  test("nothing is asked when two or fewer parts could hatch rare", () => {
    expect(draw(preview)).not.toContain("gold part");
    expect(draw({ ...preview, gold: { parts: ["arms"], choices: [], most: 2, ultras: [] } })).not.toContain("data-gold");
    expect(mustChooseGold(preview)).toBe(false);
  });

  test("with more, the player chooses two, and only a part that could hatch rare can be one", () => {
    expect(buttons(gold(["arms"]))).toEqual(["Crown off", "Arms gold", "Mantle", "Tail"]);
    expect(buttons(gold(["arms", "tail"]))).toEqual(["Crown off", "Arms gold", "Mantle off", "Tail gold"]);
    expect(draw(gold(["arms", "tail"])).match(/data-gold/g)).toHaveLength(2);
    expect(mustChooseGold(gold(["arms"]))).toBe(true);
    expect(mustChooseGold(gold(["arms", "tail"]))).toBe(false);
  });

  test("a press makes a part gold, a second press frees it, and a third part has to wait", () => {
    expect(goldAfterPress(gold([]).gold, "arms")).toEqual(["arms"]);
    expect(goldAfterPress(gold(["arms", "tail"]).gold, "arms")).toEqual(["tail"]);
    expect(goldAfterPress(gold(["arms", "tail"]).gold, "mantle")).toEqual(["arms", "tail"]);
    // Two parts that could hatch ultra are never gold together.
    expect(goldAfterPress({ ...gold(["arms"]).gold, ultras: ["arms", "tail"] }, "tail")).toEqual(["arms"]);
    expect(goldAfterPress({ ...gold(["arms"]).gold, ultras: ["arms", "tail"] }, "mantle")).toEqual(["arms", "mantle"]);
  });
});
