import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { creatureLookCss } from "../ui-kit/creatureLook";
import { CollectionView } from "./CollectionScreen";
import { firstShown } from "./collectionView";
import { called, madeUpParts } from "./creature.testkit";
import { heard, heardButtons } from "./fightTestKit";
import { PvpDraft } from "./PvpDraft";
import { draftCreature, draftGoing, hiddenCard, NOW } from "./pvpTestKit";
import { cardOf } from "./skillCardOf";
import { MiniCard } from "./MiniCard";
import { skillFacts } from "./skillFacts";
import { SkillPage } from "./SkillPage";
import { StarterScreen } from "./StarterScreen";
import { TeamPage } from "./TeamPage";

// What a skill costs stands on every card outside a fight too. In a fight: BattleScreen.test.tsx and PvpMatch.test.tsx.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn(() => vi.fn()) }));

/** The numbers in the crystals, in the order they are on the page. */
const crystals = (html: string) => [...html.matchAll(/class="anc-mana" data-mana-cost="(\d+)" aria-hidden="true"><b[^>]*>(\d+)</g)].map(([, said, seen]) => (said === seen ? Number(seen) : NaN));
const COSTS = [3, 0, 1, 10, 5];
const skill = (name: string, cost?: number) => ({ name, target: "oneEnemy" as const, effects: [{ effect: "strike" as const, strength: 30 }], ...(cost !== undefined && { cost }) });
const parts = madeUpParts(Object.fromEntries(["crown", "eyes", "arms", "mantle", "tail"].map((part, place) => [part, { skill: skill(`Made-up ${part}`, COSTS[place]) }])));
const alder = called("Alder", 1, { parts });

describe("every skill card says what the skill costs, also when that is nothing", () => {
  test("on the Team page, on the big card and on the small one of a phone", () => {
    vi.mocked(useQuery).mockReturnValue([alder]);
    const html = renderToStaticMarkup(<TeamPage onCollection={vi.fn()} onFamily={vi.fn()} />);
    expect(crystals(html)).toEqual(COSTS.flatMap((cost) => [cost, cost]));
    expect(heardButtons(html).map(({ label }) => label).filter((label) => /^[A-Z][a-z]+: /.test(label))).toEqual(
      ["Crown", "Eyes", "Arms", "Mantle", "Tail"].map((part, place) => expect.stringMatching(new RegExp(`^${part}: .*Costs ${COSTS[place]} mana\\.$`))),
    );
  });

  test("in the Collection", () => {
    const html = renderToStaticMarkup(<CollectionView creatures={[alder]} shown={firstShown([alder])} onShown={vi.fn()} onDetails={vi.fn()} onFamily={vi.fn()} onCard={vi.fn()} />);
    expect(crystals(html).sort((a, b) => a - b)).toEqual([...COSTS].sort((a, b) => a - b));
    for (const cost of COSTS) expect(html).toContain(`. Costs ${cost} mana."`);
  });

  test("on the page of one skill, on the picture and in the row below it", () => {
    const html = renderToStaticMarkup(<SkillPage cards={parts.map((part) => cardOf(alder, part))} open={1} onOpen={vi.fn()} onClose={vi.fn()} />);
    expect(crystals(html)).toEqual([0, ...COSTS]);
    expect(heard(html)).toContain("Costs 0 mana.");
  });

  test("in the draft, and a skill the player has not met says nothing about its cost", () => {
    const cedar = draftCreature("a1", "Cedar", { crown: { skill: skill("Made-up Spark", 4) }, eyes: { skill: skill("Made-up Look", 0) }, arms: hiddenCard("a1", "arms"), mantle: { skill: skill("Made-up Coat", 2) }, tail: { skill: null } });
    const html = renderToStaticMarkup(<PvpDraft view={draftGoing({ canPick: [cedar] })} now={NOW} />);
    expect(crystals(html)).toEqual([4, 0, 2]);
    expect(heard(html)).toContain("Costs 4 mana.");
  });

  test("when a player meets their first creature", () => {
    const starter = { className: "Emberoth", skills: parts.map(({ part, skill }) => ({ part, ...skill! })) };
    const html = renderToStaticMarkup(<StarterScreen starter={starter as never} onContinue={vi.fn()} />);
    expect(crystals(html)).toEqual(COSTS.flatMap((cost) => [cost, cost]));
  });
});

test("the crystal is the one big shape on a card, and the name keeps clear of it", () => {
  const rule = (selector: string) => creatureLookCss.split("\n").find((line) => line.startsWith(`${selector} {`)) ?? "";
  expect(rule(".anc-mana")).toMatch(/right: -\d+px; top: -\d+px/);
  expect(rule(".anc-mini .anc-mana")).toMatch(/right: -\d+px; top: -\d+px/);
  expect(creatureLookCss).not.toContain("anc-shape");
  // A crystal of 50px that hangs 13px over the edge covers 31px of the header, inside a frame of 6px.
  const [, right] = /padding: 2px (\d+)px 2px \d+px/.exec(rule(".anc-slot .anc-skill-card__header"))!;
  expect(Number(right)).toBeGreaterThanOrEqual(31);
});

test("every card has the line with what the skill does, also one that nobody can read, so a row stays even", () => {
  const mini = (facts?: ReturnType<typeof skillFacts>) => renderToStaticMarkup(<MiniCard art={null} name="Made-up" facts={facts} cost={null} level={null} />);
  expect(mini().match(/class="anc-facts"/g)).toHaveLength(1);
  const html = mini(skillFacts({ effects: [{ effect: "strike", strength: 14 }, { effect: "damageOverTime", kind: "burn", strength: 27, turns: 2 }, { effect: "stun" }, { effect: "mana", strength: 2 }] }));
  expect([...html.matchAll(/data-metric-icon="(\w+)"/g)].map(([, icon]) => icon)).toEqual(["strike", "burn", "stun"]);
  expect([...html.matchAll(/<b>(.*?)<\/b>/g)].map(([, number]) => number)).toEqual(["14", "27"]);
});
