import { useMutation } from "convex/react";
import { getFunctionName } from "convex/server";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { BattleScreen, type FightView } from "./BattleScreen";
import type * as Stage from "./FightStage";
import { Hand, manaLookedAt } from "./FightStage";
import { fightScreenCss } from "./fightScreenStyles";
import { heardButtons } from "./fightTestKit";
import { PvpMatch } from "./PvpMatch";
import { asMove, LASH, matchGoing, matchOnTheirTurn, NOW, PLAIN, SHELL, WAVE } from "./pvpTestKit";
import type { MatchView } from "./pvpWords";
import { TOO_SOON } from "./useSettled";

// Paying for moves and resting, in both kinds of fight. When mana is seen to change is in fightPlayback.test.tsx.
const handProps = vi.hoisted(() => ({ last: null as unknown }));
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
vi.mock("./FightStage", async (original) => {
  const stage = await original<typeof Stage>();
  return { ...stage, Hand: (props: ComponentProps<typeof Stage.Hand>) => ((handProps.last = props), stage.Hand(props)) };
});
type HandProps = ComponentProps<typeof Hand>;
const sent = vi.fn(async (_name: string, _args: unknown) => null);
beforeEach(() => {
  sent.mockClear();
  vi.mocked(useMutation).mockImplementation(((ref: never) => (args: unknown) => sent(getFunctionName(ref), args)) as never);
});

const unstyled = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "");
const match = (view: MatchView) => unstyled(renderToStaticMarkup(<PvpMatch view={view} now={NOW} />));
const { turn, creatures, ...rest } = matchGoing();
/** The same fight against wild creatures: what a player is sent about it has the same shape. */
const wild = {
  ...rest,
  status: "going",
  kind: "wild",
  encounterId: "encounter-1",
  creatures: creatures.map((creature) => ({ ...creature, side: creature.side === "A" ? "player" : "wild" })),
  turn: { creatureId: turn!.creatureId, moves: turn!.moves!, rest: turn!.rest! },
  tieBreakOrder: [],
  result: null,
  endedBy: null,
  exAwards: [],
  runAway: { offered: true, energy: 2 },
} as unknown as FightView;
const fight = (view: FightView) => unstyled(renderToStaticMarkup(<BattleScreen view={view} onLeave={vi.fn()} />));
const kinds = [
  ["a fight against wild creatures", () => fight(wild), "battles:move"],
  ["a match against another player", () => match(matchGoing()), "matches:move"],
] as const;

describe.each(kinds)("in %s", (_, page, move) => {
  test("every card says its cost, and the plain attack is a button that says it costs nothing", () => {
    const cost = [...page().matchAll(/data-mana-cost="(\d+)"/g)].map(([, number]) => Number(number));
    // On the big card and on the small one of a phone.
    expect(cost).toEqual([LASH, WAVE, SHELL].flatMap((card) => [card.cost, card.cost]));
    expect(heardButtons(page()).map(({ label }) => label)).toContainEqual(expect.stringMatching(/^Plain attack\..* Costs 0 mana\./));
  });

  test("a card that costs too much is dark, cannot be pressed, and says why", () => {
    const html = page();
    expect(heardButtons(html).filter(({ disabled }) => disabled)).toEqual([{ label: expect.stringMatching(/^Made-up Shell\..* Not enough mana\. It costs 8\.$/), disabled: true }]);
    expect(html.match(/anc-b-move--costly/g)).toHaveLength(1);
  });

  test("Rest shows what the server says it gives, and sends the rest move without a target", async () => {
    expect(page()).toMatch(/class="anc-b-rest__gives" aria-hidden="true">\+(<!-- -->)?2</);
    // The second tap of a double tap on the turn before is not meant for this turn.
    const clock = vi.spyOn(performance, "now").mockReturnValue(performance.now());
    page();
    (handProps.last as HandProps).onRest!();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(sent).not.toHaveBeenCalled();
    clock.mockReturnValue(performance.now() + TOO_SOON + 1);
    (handProps.last as HandProps).onRest!();
    clock.mockRestore();
    await vi.waitFor(() => expect(sent).toHaveBeenCalled());
    // With how much of the fight was seen, so that it can only count for this turn.
    expect(sent.mock.calls).toEqual([[move, { skillId: "rest", seen: matchGoing().eventCount }]]);
  });

  test("nothing on the screen speaks of waiting turns or cooldowns", () => {
    expect(page()).not.toMatch(/cooldown|\bwait \d|turns? left until|anc-b-wait/i);
  });
});

test("Rest always follows the server's number, also when the bar is full", () => {
  const giving = (gives: number) => heardButtons(match(matchGoing({ turn: { ...turn!, rest: { gives } } }))).map(({ label }) => label).filter((label) => label.startsWith("Rest"));
  expect(giving(3)).toEqual(["Rest. Gives 3 more mana."]);
  expect(giving(0)).toEqual(["Rest. Its mana is full already."]);
});

test("while the other player chooses there is no Rest, and no card is dark for its cost", () => {
  const html = match(matchOnTheirTurn());
  expect(heardButtons(html).some(({ label }) => label.startsWith("Rest"))).toBe(false);
  expect(html).not.toContain("anc-b-move--costly");
});

test("the mana a skill would take lights up, for the one pointed at before the one picked, and never for one that costs too much", () => {
  const moves = [asMove(LASH, ["b1"]), asMove({ ...WAVE, cost: 4 }, null), PLAIN];
  expect(manaLookedAt(moves, null, null)).toBe(0);
  expect(manaLookedAt(moves, LASH.skillId, null)).toBe(2);
  expect(manaLookedAt(moves, LASH.skillId, WAVE.skillId)).toBe(4);
  expect(manaLookedAt(moves, null, SHELL.skillId)).toBe(0);
  expect(manaLookedAt(null, null, LASH.skillId)).toBe(0);
  // It holds 5: the last two of them.
  const html = renderToStaticMarkup(<PvpMatch view={matchGoing()} now={NOW} startWith={{ creatureId: "a1", skillId: LASH.skillId }} />);
  expect([...html.matchAll(/--notch:(\d+)" data-spends="true"/g)].map(([, notch]) => notch)).toEqual(["3", "4"]);
});

test("with reduced motion the bar jumps and the gain only fades", () => {
  const calm = fightScreenCss.slice(fightScreenCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  expect(calm).toContain(".anc-b-mana { transition: none; }");
  expect(calm).toContain(".anc-b-mana > b { animation-name: anc-b-gain-still; }");
  expect(fightScreenCss).toMatch(/animation: anc-b-gain 1100ms ease-out;/);
});
