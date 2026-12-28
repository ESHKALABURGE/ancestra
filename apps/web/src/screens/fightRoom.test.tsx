import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { handOf, Hand, type FightSkill } from "./FightStage";
import { fightScreenCss } from "./fightScreenStyles";
import { LASH, PLAIN } from "./pvpTestKit";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

// Nothing here can lay a page out, so the sums of the style sheet are done over with numbers.
const TIP = 330;
/** Where the words of a card begin and end in a row this wide. The same sum as `.anc-b-hand .anc-tip`. */
function tipAt(at: number, row: number, card: number, gap: number): [number, number] {
  const half = row / 2 - TIP / 2;
  const middle = at * (card + gap);
  const marginLeft = Math.min(Math.max(-half, middle), half) - middle - TIP / 2;
  const left = row / 2 + middle + marginLeft;
  return [left, left + TIP];
}

test("the words of the first and of the last card stay inside the row, and those of the others stand over their card", () => {
  const css = fightScreenCss.replace(/\s+/g, " ");
  expect(css).toContain(".anc-b-hand .anc-tip { --half: calc(50cqw - 165px); --middle: calc(var(--anc-at, 0) * (var(--card) + var(--gap))); margin-left: calc(clamp(-1 * var(--half), var(--middle), var(--half)) - var(--middle) - 165px); }");

  const skills = ["a", "b", "c", "d", "e"].map((skillId) => ({ ...LASH, skillId }) as FightSkill);
  const html = renderToStaticMarkup(
    <Hand actor={{ id: "a1", classId: "emberoth", className: "Emberoth" }} actorName="Yours" choices={handOf({ skills }, [{ ...PLAIN, targets: ["b1"] }])} picked={null} disabled={false} onPress={vi.fn()} />,
  );
  const places = [...html.matchAll(/--anc-at:(-?[\d.]+)/g)].map(([, at]) => Number(at));
  expect(places).toEqual([-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]);

  // [row, card, gap]: 1440 with the menu and without it, 1280x620, and 820x1180.
  for (const [row, card, gap] of [[1304, 190.6, 32], [1392, 192, 32], [1144, 132, 20], [772, 112, 20]] as const) {
    for (const at of places) {
      const [left, right] = tipAt(at, row, card, gap);
      expect(left, `${at} of ${row}`).toBeGreaterThanOrEqual(0);
      expect(right, `${at} of ${row}`).toBeLessThanOrEqual(row);
    }
    expect(tipAt(0.5, row, card, gap)[0] + TIP / 2).toBeCloseTo(row / 2 + 0.5 * (card + gap), 5);
  }
});
