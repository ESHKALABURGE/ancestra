import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { creatureLookCss } from "../ui-kit/creatureLook";
import { causeWords, eventSentence } from "./battleWords";
import { handOf, Hand, type FightSkill, type MoveToShow } from "./FightStage";
import { heardButtons } from "./fightTestKit";
import { LASH, PLAIN } from "./pvpTestKit";
import { skillFacts } from "./skillFacts";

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
  expect(html).not.toMatch(/anc-fact--(up|down|fresh)|anc-cause|▲|▼/);
  expect(label(html)).toContain("strength 14.");
});

test("a number that is higher for now has a color and an arrow, and says why where it is pointed at and to a screen reader", () => {
  const html = hand(STRONGER);
  // On the big card and on the small one of a phone.
  expect(html.match(/anc-fact--up/g)).toHaveLength(2);
  expect(html.match(/<b>17<\/b><i>▲<\/i>/g)).toHaveLength(2);
  expect(html).toContain("Empower +20%, from Warm Up.");
  expect(label(html)).toContain("Empower +20%, from Warm Up.");
});

test("Rest says what it gives, and with a full bar that it gives nothing: then it is only for a creature that can do nothing else", () => {
  const rest = (gives: number, moves: MoveToShow[] = [{ ...PLAIN, targets: ["b1"] }]) => {
    const choices = handOf({ skills: [NORMAL as FightSkill] }, moves);
    const html = renderToStaticMarkup(
      <Hand actor={{ id: "a1", classId: "emberoth", className: "Emberoth" }} actorName="Yours" choices={choices} picked={null} disabled={false} onPress={vi.fn()} rest={{ gives }} />,
    );
    return /<button[^>]*anc-b-rest[\s\S]*?<\/button>/.exec(html)![0];
  };
  expect(rest(24)).toContain("+24");
  expect(rest(24)).not.toContain("disabled");
  expect(rest(0)).toContain("Mana is full");
  expect(rest(0)).not.toContain("+0");
  expect(rest(0)).toContain("disabled");
  expect(rest(0, [])).not.toContain("disabled");
});

test("the plain attack stands in the hand before the turn begins too, once, and cannot be pressed yet", () => {
  const actor = { skills: [NORMAL as FightSkill], plainAttack: PLAIN };
  expect(handOf(actor, []).map(({ skill, move }) => [skill.skillId, move])).toEqual([[NORMAL.skillId, undefined], [PLAIN.skillId, undefined]]);
  const move = { ...PLAIN, targets: ["b1"] };
  expect(handOf(actor, [move])).toEqual([{ skill: NORMAL, move: undefined }, { skill: move, move }]);
});

test("a lower one has the other arrow", () => {
  const html = hand(WEAKER);
  expect(html.match(/<b>12<\/b><i>▼<\/i>/g)).toHaveLength(2);
  expect(html).not.toContain("anc-fact--up");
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

test("each number has an arrow of its own: what does not change stays plain", () => {
  const shield = { effect: "shield" as const, strength: 15, turns: 2 };
  const trends = (skill: Parameters<typeof skillFacts>[0]) => skillFacts(skill).map(({ trend }) => trend);
  expect(trends({ effects: [shield, ...strike(20)], changed: { normal: [shield, ...strike(10)] } })).toEqual([null, "up"]);
  expect(trends({ effects: strike(14) })).toEqual([null]);
});

/** How far two colors are apart for the eye, as WCAG counts it: 4.5 is enough for small text. */
function contrast(one: string, two: string) {
  const light = (color: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [high, low] = [light(one), light(two)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

test("both colors read clearly on the dark cards and on the light one of the plain attack", () => {
  const color = (selector: string) => creatureLookCss.split("\n").find((line) => line.startsWith(selector))!.match(/color: (#\w{6})/)![1];
  for (const way of ["up", "down"]) {
    // The dark ground of a small card, and the parchment of the light one.
    expect(contrast(color(`.anc-fact--${way} >`), "#3A1410")).toBeGreaterThan(4.5);
    expect(contrast(color(`.anc-skill-card--plain .anc-fact--${way} >`), "#F0DDB0")).toBeGreaterThan(4.5);
  }
});

test("the pulse plays once, and not at all with reduced motion", () => {
  expect(creatureLookCss).toMatch(/\.anc-fact--fresh \{ animation: anc-fact-fresh 420ms ease-out; \}/);
  expect(creatureLookCss.slice(creatureLookCss.lastIndexOf("prefers-reduced-motion"))).toContain(".anc-fact--fresh { animation: none; }");
  // A card that is seen for the first time has not changed.
  expect(hand(STRONGER)).not.toContain("anc-fact--fresh");
});

test("in the list of what happened a hit and a burn stay two numbers", () => {
  const names = { creature: () => "Wild Cedar 1", skill: () => "Ember Lash" };
  const from = { byId: "a1", skillId: "ember-lash", targetId: "w1", absorbed: 0, defeated: false } as const;
  expect(eventSentence({ type: "damage", ...from, amount: 15, healthLost: 15, healthLeft: 60, lucky: false }, names)).toContain("was hit for 15 damage.");
  expect(eventSentence({ type: "damageOverTime", ...from, kind: "burn", amount: 14, healthLost: 14, healthLeft: 46 }, names)).toContain("took 14 burn damage.");
});
