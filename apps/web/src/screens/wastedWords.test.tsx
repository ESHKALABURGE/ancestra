import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { parseEventCastBeats } from "./BattleScreen";
import { handOf, Hand, popupsToShow, type FightSkill, type MoveToShow } from "./FightStage";
import { heardButtons } from "./fightTestKit";
import { LASH, PLAIN } from "./pvpTestKit";
import { parsePvpCastBeats } from "./PvpMatch";
import { doesNothing, wastedPopup, wastedSigns, type WastedAim } from "./wastedWords";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

// A player sees when a skill, or a part of it, does nothing: on the creature before the move, on the card, and after it.
const slowed = (aimedAt: string, whole = true): WastedAim => ({ aimedAt, whole, effects: [{ onId: aimedAt, effect: "speed", reason: "strongerAlreadyThere" }] });
const friend = (id: string) => id.startsWith("a");

test("the sign over a creature says what is wasted on it and why", () => {
  expect(wastedSigns([slowed("b1")], friend)).toEqual({ b1: { what: "Slow wasted", why: "Has a stronger slow" } });
  expect(wastedSigns(undefined, friend)).toEqual({});
});

test("the same effect has a good name on a friend and a bad one on an enemy", () => {
  expect(wastedSigns([slowed("a1")], friend).a1.what).toBe("Haste wasted");
  expect(wastedPopup({ effect: "empowerExpose", reason: "strongerAlreadyThere" }, true)).toBe("EMPOWER WASTED");
  expect(wastedPopup({ effect: "empowerExpose", reason: "strongerAlreadyThere" }, false)).toBe("EXPOSE WASTED");
});

test("two that are wasted on one creature share a sign, and what a skill does for its user is said once", () => {
  const heal = { onId: "a1", effect: "heal", reason: "fullHealth" } as const;
  const shield = { onId: "a1", effect: "shield", reason: "strongerAlreadyThere" } as const;
  const haste = { onId: "a1", effect: "speed", reason: "strongerAlreadyThere" } as const;
  expect(wastedSigns([{ aimedAt: "b1", whole: false, effects: [heal] }, { aimedAt: "b2", whole: false, effects: [heal] }], friend)).toEqual({ a1: { what: "Heal wasted", why: "Full Health" } });
  expect(wastedSigns([{ aimedAt: null, whole: false, effects: [shield, haste] }], friend)).toEqual({ a1: { what: "Shield and haste wasted", why: "Has stronger ones" } });
});

test("nothing rises for an effect that was not needed because the hit defeated the creature", () => {
  expect(wastedPopup({ effect: "speed", reason: "targetDefeated" }, false)).toBeNull();
});

test("a move does nothing only when no aim of it does anything", () => {
  expect(doesNothing({ targets: ["b1", "b2"], wasted: [slowed("b1")] })).toBe(false);
  expect(doesNothing({ targets: ["b1", "b2"], wasted: [slowed("b1"), slowed("b2")] })).toBe(true);
  expect(doesNothing({ targets: ["b1"], wasted: [slowed("b1", false)] })).toBe(false);
  expect(doesNothing({ targets: null, wasted: [{ aimedAt: null, whole: true, effects: [] }] })).toBe(true);
  expect(doesNothing({ targets: ["b1"] })).toBe(false);
});

test("the card says so, and can be used all the same", () => {
  const hand = (wasted?: WastedAim[]) => {
    const move = { ...LASH, targets: ["b1"], ...(wasted && { wasted }) } as MoveToShow;
    return renderToStaticMarkup(
      <Hand actor={{ id: "a1", classId: "emberoth", className: "Emberoth" }} actorName="Yours" choices={handOf({ skills: [LASH as FightSkill] }, [move, { ...PLAIN, targets: ["b1"] }])} picked={null} disabled={false} onPress={vi.fn()} />,
    );
  };
  expect(hand()).not.toContain("No effect");
  const html = hand([slowed("b1")]);
  expect(html).toContain("anc-b-useless");
  expect(heardButtons(html)[0].label).toContain("No effect right now.");
  expect(/<button[^>]*data-dock-skill[^>]*>/.exec(html)![0]).not.toContain("disabled");
});

test("after the move the word rises off the creature, in a wild fight and in a live match, and the move itself is shown as before", () => {
  const events = [
    { type: "skillUsed", byId: "a1", skillId: "lash", ex: false, targetId: "b1" },
    { type: "damage", byId: "a1", skillId: "lash", targetId: "b1", amount: 12, lucky: false, absorbed: 0, healthLost: 12, healthLeft: 50, defeated: false },
    { type: "effectDidNothing", byId: "a1", skillId: "lash", targetId: "b1", effect: "speed", reason: "strongerAlreadyThere" },
    { type: "effectDidNothing", byId: "a1", skillId: "lash", targetId: "a1", effect: "heal", reason: "fullHealth" },
  ];
  const creatures = (mine: string, theirs: string) => [{ id: "a1", side: mine, classId: "emberoth", skills: [] }, { id: "b1", side: theirs, classId: "gravorn", skills: [] }];
  const wild = parseEventCastBeats(events as never, creatures("player", "wild") as never, { skill: () => undefined } as never, () => 1);
  const live = parsePvpCastBeats(events as never, creatures("A", "B") as never, "A", () => 1);
  for (const [beat] of [wild, live]) {
    expect(beat.popups).toEqual({ b1: [{ text: "-12", tone: "damage" }, { text: "SLOW WASTED", tone: "wasted" }], a1: [{ text: "HEAL WASTED", tone: "wasted" }] });
    expect(beat.targetIds).toEqual(["b1"]);
  }
});

test("of many words on one creature, the one that says something was wasted is always seen", () => {
  const hits = ["-4", "-4", "-4"].map((text) => ({ text, tone: "damage" }));
  const slow = { text: "SLOW WASTED", tone: "wasted" };
  expect(popupsToShow([...hits, slow])).toEqual([hits[0], slow]);
  expect(popupsToShow(hits)).toHaveLength(2);
  expect(popupsToShow(undefined)).toEqual([]);
});
