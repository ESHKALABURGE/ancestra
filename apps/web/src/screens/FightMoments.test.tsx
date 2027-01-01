import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { BattleEvent } from "../../../../packages/game-rules/src/battle/state.ts";
import { FightOpening, metWords, TurnCall, useFightOpening } from "./FightMoments";
import { FIGHT_PACE, signLasts, useFightPlayback, type Playable } from "./fightPlayback";
import type { Fighter } from "./FightStage";
import { heard } from "./fightTestKit";

// MADE-UP TEST CONTENT.
const fighter = (id: string, side: "player" | "wild", skills: unknown[] = []) =>
  ({ id, side, classId: `made-up-${id}`, className: "Cedar", health: 60, fullHealth: 100, mana: 1, fullMana: 10, defeated: false, effects: [], skills }) as unknown as Fighter;
const mine = fighter("mine", "player");
const wild = fighter("wild", "wild", [{ skillId: "bite", name: "Made-up Bite", part: "arms", ex: false, target: "oneEnemy", effects: [{ effect: "strike", strength: 30 }], cost: 2 }]);
const nameOf = (id: string) => (id === "mine" ? "Your Alder" : "Wild Cedar");
const noParts = new Map();

test("the title names one that stands alone, and counts more", () => {
  expect(metWords([{ className: "Cedar" }])).toBe("A wild Cedar!");
  expect(metWords([{ className: "Cedar" }, { className: "Dune" }, { className: "Dune" }])).toBe("3 wild creatures!");
});

test("a fight opens when it has just begun, and not for somebody who comes back to it", () => {
  const Probe = ({ fightId, begins }: { fightId: string | null; begins: boolean }) => <p>{String(useFightOpening(fightId, begins).opening)}</p>;
  expect(renderToStaticMarkup(<Probe fightId="f" begins />)).toBe("<p>true</p>");
  expect(renderToStaticMarkup(<Probe fightId="f" begins={false} />)).toBe("<p>false</p>");
  expect(renderToStaticMarkup(<Probe fightId={null} begins />)).toBe("<p>false</p>");
});

test("while it opens everybody stands there whole, and what the other side has done already is still to come", () => {
  const events = [
    { type: "skillUsed", byId: "wild", skillId: "bite", ex: false, targetId: "mine" },
    { type: "damage", byId: "wild", skillId: "bite", targetId: "mine", amount: 40, lucky: false, absorbed: 0, healthLost: 40, healthLeft: 60, defeated: false },
  ] as BattleEvent[];
  const Probe = ({ opening }: { opening: boolean }) => {
    const { shown, ahead, playing } = useFightPlayback<{ key: number; targetIds: string[]; impactMs: number }, Playable, BattleEvent>({
      fightId: "f", eventCount: 2, events, creatures: [mine, wild] as unknown as Playable[], turnId: "mine", round: 1, beatsOf: () => [], first: null, opening,
    });
    return <p>{[...shown.map(({ health }) => health), ahead.map(({ id, round }) => `${id}:${round}`).join(), playing].join(" ")}</p>;
  };
  expect(renderToStaticMarkup(<Probe opening />)).toBe("<p>100 100 wild:1 true</p>");
  // Opened again in the middle of a fight, it is shown as it is.
  expect(renderToStaticMarkup(<Probe opening={false} />)).toBe("<p>60 60  false</p>");
});

test("the sign says who goes first, shows who comes after, and a press takes it away", () => {
  const html = renderToStaticMarkup(<FightOpening order={["wild", "mine", "wild", "mine"]} creatures={[mine, wild]} partsById={noParts} words="Wild Cedar goes first" onSkip={() => {}} />);
  expect(html).toContain('<h2 role="status">Wild Cedar goes first</h2>');
  expect(html.match(/<li /g)).toHaveLength(3);
  expect(html).toContain('aria-label="Skip"');
});

test("in a boss fight the sign is the entrance of the boss: its name on top, and who goes first under it", () => {
  const boss = { ...wild, name: "Made-up Boss" };
  const html = renderToStaticMarkup(<FightOpening order={["mine", "wild"]} creatures={[mine, boss]} partsById={noParts} words="Alder goes first" boss={boss} onSkip={() => {}} />);
  expect(heard(html)).toMatch(/Made-up Boss.*Alder goes first/);
  expect(html.match(/<li /g)).toHaveLength(2);
});

test("a sign that was up while the last effect faded is not waited for twice", () => {
  expect(signLasts()).toBe(FIGHT_PACE.announce);
  expect(signLasts(300)).toBe(FIGHT_PACE.announce - 300);
  expect(signLasts(5000)).toBe(FIGHT_PACE.gain);
});

test("a turn is called with who acts, the card and on whom; a card nobody knows stays a question mark", () => {
  const call = (skillId: string) =>
    renderToStaticMarkup(
      <TurnCall move={{ key: 1, byId: "wild", beat: { skillId, ex: false, targetIds: ["mine"] } } as never} creatures={[mine, wild]} partsById={noParts} nameOf={nameOf} />,
    );
  const known = heard(call("bite"));
  expect(known).toContain("Made-up Bite");
  expect(known).toContain("Wild Cedar");
  expect(known).toContain("Your Alder");
  const unknown = call("hidden:wild:arms");
  expect(unknown).toContain("?");
  expect(unknown).not.toContain("hidden:wild");
  expect(renderToStaticMarkup(<TurnCall move={null} creatures={[mine, wild]} partsById={noParts} nameOf={nameOf} />)).toBe("");
});
