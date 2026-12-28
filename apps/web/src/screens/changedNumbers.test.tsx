import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { creatureLookCss } from "../ui-kit/creatureLook";
import { causeWords, eventSentence } from "./battleWords";
import { handOf, Hand, type FightSkill, type MoveToShow } from "./FightStage";
import { heardButtons } from "./fightTestKit";
import { LASH, PLAIN } from "./pvpTestKit";
import { badgeTrend } from "./skillFacts";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

// A card shows what its creature really does. The server sends the number and why it is not the normal one; here it is
// only checked that it is seen and heard. How it is worked out is tested in packages/game-rules.
const strike = (strength: number) => [{ effect: "strike" as const, strength }];
const card = (more: object) => ({ ...LASH, ...more }) as MoveToShow;
const NORMAL = card({ effects: strike(14) });
const STRONGER = card({ effects: strike(17), changed: { normal: strike(14), causes: [{ kind: "empower", percent: 20, skill: "Warm Up" }] } });
const WEAKER = card({ effects: strike(12), changed: { normal: strike(14), causes: [{ kind: "region", percent: -10 }] } });
const hand = (one: MoveToShow, picked: string | null = null) =>
  renderToStaticMarkup(
    <Hand
      actor={{ id: "a1", classId: "emberoth", className: "Emberoth" }}
      actorName="Your Emberoth 1"
      choices={handOf({ skills: [one as FightSkill] }, [{ ...one, targets: ["b1"] }, { ...PLAIN, targets: ["b1"] }])}
      picked={picked}
      disabled={false}
      onPress={vi.fn()}
    />,
  );
const label = (html: string) => heardButtons(html)[0].label;

test("the creature's normal number is plain: no color, no arrow and no reason", () => {
  const html = hand(NORMAL);
  expect(html).toContain(">14</b>");
  expect(html).not.toMatch(/anc-shape--(up|down|fresh)|anc-shape__rim|anc-cause|▲|▼/);
  expect(label(html)).toContain("strength 14.");
});

test("a number that is higher for now has a colored rim and an arrow, and says why where it is pointed at and to a screen reader", () => {
  const html = hand(STRONGER);
  // On the big card and on the small one of a phone.
  expect(html.match(/anc-shape--up/g)).toHaveLength(2);
  expect(html.match(/anc-shape__rim/g)).toHaveLength(2);
  expect(html.match(/anc-shape__trend">▲/g)).toHaveLength(2);
  expect(html).toContain("Empower +20%, from Warm Up.");
  expect(label(html)).toContain("Empower +20%, from Warm Up.");
});

test("a lower one has the other arrow", () => {
  const html = hand(WEAKER);
  expect(html.match(/anc-shape__trend">▼/g)).toHaveLength(2);
  expect(html).not.toContain("anc-shape--up");
  expect(label(html)).toContain("This region -10%.");
});

test("on a phone the reason stands in the text of the picked card", () => {
  const picked = hand(STRONGER, STRONGER.skillId);
  const text = picked.slice(picked.indexOf('role="status"'), picked.indexOf('role="group"'));
  expect(text).toContain("Empower +20%, from Warm Up.");
});

test("every cause has words, without a skill that is not known", () => {
  expect(causeWords({ kind: "empower", percent: 20 })).toBe("Empower +20%");
  expect(causeWords({ kind: "combo", percent: 50, has: "shield", skill: "Stone Wall" })).toBe("Shield +50%, from Stone Wall");
  expect(causeWords({ kind: "classEffect", percent: 20, effectId: "flare-up" })).toBe("Flare Up +20%");
  expect(causeWords({ kind: "region", percent: 10 })).toBe("This region +10%");
});

test("only the number on the badge gets the arrow: a change of the second effect is in the words", () => {
  const shield = { effect: "shield" as const, strength: 15, turns: 2 };
  expect(badgeTrend({ effects: [shield, ...strike(20)], changed: { normal: [shield, ...strike(10)] } })).toBeNull();
  expect(badgeTrend({ effects: strike(14) })).toBeNull();
});

test("the digits keep their color on a changed number, so they are read on every badge", () => {
  expect(creatureLookCss).not.toMatch(/\.anc-shape--(up|down)[^{]*> b/);
});

test("the pulse plays once, and not at all with reduced motion", () => {
  expect(creatureLookCss).toMatch(/\.anc-shape--fresh \{ animation: anc-shape-fresh 420ms ease-out; \}/);
  expect(creatureLookCss.slice(creatureLookCss.lastIndexOf("prefers-reduced-motion"))).toContain(".anc-shape--fresh { animation: none; }");
  // A card that is seen for the first time has not changed.
  expect(hand(STRONGER)).not.toContain("anc-shape--fresh");
});

test("in the list of what happened a hit and a burn stay two numbers", () => {
  const names = { creature: () => "Wild Cedar 1", skill: () => "Ember Lash" };
  const from = { byId: "a1", skillId: "ember-lash", targetId: "w1", absorbed: 0, defeated: false } as const;
  expect(eventSentence({ type: "damage", ...from, amount: 15, healthLost: 15, healthLeft: 60, lucky: false }, names)).toContain("was hit for 15 damage.");
  expect(eventSentence({ type: "damageOverTime", ...from, kind: "burn", amount: 14, healthLost: 14, healthLeft: 46 }, names)).toContain("took 14 burn damage.");
});
