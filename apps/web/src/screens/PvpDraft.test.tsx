import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { checkIsDue, PvpDraft } from "./PvpDraft";
import type { DraftView } from "./pvpWords";
import {
  ADA,
  BEA,
  buttonsIn,
  DRAFT_NOT_BEGUN,
  draftCreature,
  draftForfeited,
  draftGoing,
  draftSecret,
  hiddenCard,
  NOW,
  pressable,
  read,
  SECOND,
  type DraftCreature,
} from "./pvpTestKit";

// The screen only shows what the server sends, so the server's answer is handed to it here and nothing is sent.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

const page = (view: DraftView, onLeave?: () => void) => renderToStaticMarkup(<PvpDraft view={view} now={NOW} onLeave={onLeave} />);
const words = (view: DraftView, onLeave?: () => void) => read(page(view, onLeave));
/** The buttons that do something: a creature or a skill is only read by pressing it. */
const answers = (html: string) => buttonsIn(html).flatMap(({ label, name, disabled }) => (name === undefined && !disabled ? [label] : []));
const LEAVE_WARNING = "Leaving the draft is a loss, and Bea takes both wagers: 10 energy each.";

test("a draft that has not begun says so, with the size, the wager and what leaving costs", () => {
  const said = words(DRAFT_NOT_BEGUN);
  expect(said).toContain("Draft against Bea");
  expect(said).toContain("The challenge is accepted. The draft is starting…");
  expect(said).toContain("3v3. Wager: 10 energy each.");
  expect(said).toContain(LEAVE_WARNING);
  expect(pressable(page(DRAFT_NOT_BEGUN))).toEqual(["Open the draft", "Leave the draft"]);
});

test("on your pick the screen says who is player A, the order, whose pick it is, and when the pick ends", () => {
  const said = words(draftGoing());
  expect(said).toContain("The server flipped a coin: Bea is player A and you are player B.");
  expect(said).toContain("The order of the picks: Bea, you, you, Bea, Bea, you.");
  expect(said).toContain("You have picked 0 of 3. Bea has picked 1 of 3.");
  expect(said).toContain("It is your pick.");
  expect(said).toContain("Each pick has 60 seconds. This pick ends at 14:03:42. 42 seconds left. A pick that is not made in time forfeits the match.");
  expect(said).toContain(LEAVE_WARNING);
});

test("on your pick each of your creatures that can be picked can be read, and the chosen one can be picked", () => {
  const html = page(draftGoing());
  const said = read(html);
  expect(said).toContain("Your creatures that can be picked");
  expect(said).toContain("Alder");
  expect(said).toContain("Arms: Made-up Alder arms. Strike, strength 30.");
  expect(said).toContain("Arms: Made-up Cedar arms (EX). Strike, strength 30.");
  // The creatures are pressed to read them. Picking is one button of its own, and it says whom.
  expect(buttonsIn(html).flatMap(({ name }) => (name && !name.startsWith("Read ") ? [name] : []))).toEqual(["Birch", "Alder", "Cedar"]);
  expect(html).toMatch(/aria-label="Alder" aria-pressed="true"/);
  expect(answers(html)).toEqual(["Pick Alder", "Leave the draft"]);
});

test("both teams so far are shown: yours, and the other player's picks as the server sent them", () => {
  const said = words(draftGoing({ yourPicks: [draftCreature("a3", "Dogwood")], picksMade: { A: 1, B: 1 } }));
  expect(said).toContain("Your team so far Dogwood");
  expect(said).toContain("Bea's team so far Birch");
  expect(said).toContain("Crown: Made-up Birch crown. Strike, strength 30.");
  expect(words(draftGoing())).toContain("Your team so far You have not picked yet.");
  expect(words(draftGoing({ theirPicks: [], picksMade: { A: 0, B: 0 } }))).toContain("Bea's team so far Bea has not picked yet.");
});

test("on the other player's pick the screen says whose it is and no creature can be picked", () => {
  const view = draftGoing({ yourPick: false, waitingFor: ["A"] });
  expect(words(view)).toContain("It is Bea's pick. Waiting for Bea.");
  expect(words(view)).not.toContain("It is your pick.");
  expect(answers(page(view))).toEqual(["Leave the draft"]);
  expect(buttonsIn(page(view)).find(({ label }) => label === "Pick Alder")?.disabled).toBe(true);
  expect(words(view)).toContain("Bea is picking");
});

test("a creature whose class cannot be read, or with a missing skill, is still drawn", () => {
  const view = draftGoing({ canPick: [draftCreature("a9", null, { tail: { skill: null } })] });
  expect(words(view)).toContain("Creature");
  expect(words(view)).toContain("Tail: Unknown skill. This skill is missing from the game right now.");
});

test("in a 1v1 both pick in secret, and before the reveal nothing of the other player's pick is shown", () => {
  const said = words(draftSecret());
  expect(said).toContain("1v1.");
  expect(said).toContain("Both of you pick in secret at the same time. The two creatures are shown together once both of you have picked.");
  expect(said).toContain("Pick your creature now. Bea has not picked yet.");
  expect(said).toContain("Bea's team so far Bea has not picked yet. You will see the pick once both of you have picked.");
  expect(said).not.toContain("The order of the picks");
  expect(answers(page(draftSecret()))).toEqual(["Pick Alder", "Leave the draft"]);
});

test("in a 1v1 the other player locking in is said, and never what they picked", () => {
  const said = words(draftSecret({ picksMade: { A: 0, B: 1 }, waitingFor: ["A"] }));
  expect(said).toContain("Pick your creature now. Bea has locked in a pick.");
  expect(said).toContain("Bea's team so far Bea has locked in a pick. You will see it once both of you have picked.");
  expect(said).not.toContain("Birch");
});

test("in a 1v1 once you have locked in, you wait and can pick nothing more", () => {
  const view = draftSecret({ picksMade: { A: 1, B: 0 }, waitingFor: ["B"], yourPick: false, yourPicks: [draftCreature("a1", "Alder")], canPick: [] });
  expect(words(view)).toContain("You have locked in your pick. Waiting for Bea.");
  expect(words(view)).toContain("Your team is full.");
  expect(words(view)).toContain("Your team so far Alder");
  expect(answers(page(view))).toEqual(["Leave the draft"]);
});

test("after the reveal a complete draft shows both teams and nothing more can be picked or left", () => {
  const view = draftSecret({
    state: "complete",
    picksMade: { A: 1, B: 1 },
    waitingFor: [],
    yourPick: false,
    pickBy: null,
    yourPicks: [draftCreature("a1", "Alder")],
    theirPicks: [draftCreature("b1", "Birch")],
    canPick: [],
    completedAt: NOW,
  });
  const said = words(view);
  expect(said).toContain("The draft is finished. Both teams are fixed.");
  expect(said).toContain("Your team so far Alder");
  expect(said).toContain("Bea's team so far Birch");
  expect(said).toContain("Mantle: Made-up Birch mantle. Strike, strength 30.");
  expect(said).not.toContain("This pick ends at");
  expect(answers(page(view))).toEqual([]);
});

test("a draft the other player forfeited says who, why, and that you took the wagers", () => {
  const said = words(draftForfeited([{ playerId: BEA.playerId, reason: "left" }], ADA));
  expect(said).toContain("The draft against Bea was forfeited");
  expect(said).toContain("Bea left the draft. You won. You took both wagers: 10 energy each.");
});

test("a draft you forfeited says why in plain words and that the other player took the wagers", () => {
  const missed = words(draftForfeited([{ playerId: ADA.playerId, reason: "missedPick" }], BEA));
  expect(missed).toContain("You did not pick in time. Bea won. Bea took both wagers: 10 energy each.");
  expect(words(draftForfeited([{ playerId: ADA.playerId, reason: "left" }], BEA))).toContain("You left the draft.");
  expect(words(draftForfeited([{ playerId: ADA.playerId, reason: "cannotField" }], BEA))).toContain("You could no longer bring a full team.");
});

test("a draft both players forfeited says nobody won and each got their own wager back", () => {
  const both = draftForfeited([{ playerId: ADA.playerId, reason: "missedPick" }, { playerId: BEA.playerId, reason: "missedPick" }], null);
  expect(words(both)).toContain("You did not pick in time. Bea did not pick in time. Nobody won. You both got your 10 energy back.");
});

test("a forfeit that is not saved yet says the wagers are being settled, and is checked with the server", () => {
  const unsaved = draftForfeited([{ playerId: BEA.playerId, reason: "missedPick" }], ADA, {}, false);
  expect(words(unsaved)).toContain("Bea did not pick in time. You won. The server is settling the wagers now.");
  expect(words(unsaved)).not.toContain("You took both wagers");
  expect(checkIsDue(unsaved, NOW)).toBe(true);
});

test("a forfeited draft has no Pick or Leave button, and Back to the lobby only when there is a way back", () => {
  const view = draftForfeited([{ playerId: BEA.playerId, reason: "left" }], ADA);
  expect(answers(page(view))).toEqual([]);
  expect(answers(page(view, () => {}))).toEqual(["Back to the lobby"]);
});

test("a forfeited secret draft does not say anything about the other player's hidden pick", () => {
  const view = draftForfeited([{ playerId: BEA.playerId, reason: "left" }], ADA, { secret: true, order: null, size: 1, theirPicks: [] });
  expect(words(view)).not.toContain("team so far");
});

test("each skill in a draft that may be read says what it does in its own words, and an EX one what EX adds", () => {
  const effects = [{ effect: "strike" as const, strength: 30 }];
  const mine = draftCreature("a1", "Alder", { arms: { skill: { name: "Made-up Drizzle", description: "It rains.", effects } } });
  const theirs = draftCreature("b1", "Birch", {
    arms: { ex: true, skill: { name: "Made-up Pour", description: "It pours.", exDescription: "It floods.", effects } },
  });
  const said = words(draftGoing({ canPick: [mine], theirPicks: [theirs] }));
  expect(said).toContain("Arms: Made-up Drizzle. Strike, strength 30. It rains.");
  expect(said).toContain("Arms: Made-up Pour (EX). Strike, strength 30. It pours. EX: It floods.");
});

test("a skill the server sends as a hidden card is drawn as its part and a question mark, and nothing breaks", () => {
  const birch = draftCreature("b1", "Birch");
  const withHidden = { ...birch, parts: [hiddenCard("b1", "crown"), ...birch.parts.slice(1)] } as unknown as DraftCreature;
  const said = words(draftGoing({ theirPicks: [withHidden] }));
  expect(said).toContain("Bea's team so far Birch Crown: ? Arms: Made-up Birch arms. Strike, strength 30.");
  expect(said).not.toContain("Made-up Birch crown");
});

test("every number on the draft is the server's: the size, the wager, the seconds a pick has and the picks made", () => {
  const said = words(draftGoing({ size: 2, wager: 7, pickSeconds: 45, picksMade: { A: 2, B: 1 }, order: ["A", "B", "B", "A"] }));
  expect(said).toContain("2v2. Wager: 7 energy each");
  expect(said).toContain("Each pick has 45 seconds.");
  expect(said).toContain("You have picked 1 of 2. Bea has picked 2 of 2.");
  expect(said).toContain("Bea takes both wagers: 7 energy each.");
  expect(said).not.toContain("60 seconds");
});

test("a draft with nothing wagered says so, and that leaving still counts as a loss", () => {
  const said = words(draftGoing({ wager: 0 }));
  expect(said).toContain("3v3. No wager.");
  expect(said).toContain("Leaving the draft is a loss.");
});

test("the server is asked to check when the draft has not begun and when a pick's time has passed, and not before", () => {
  expect(checkIsDue(DRAFT_NOT_BEGUN, NOW)).toBe(true);
  expect(checkIsDue(draftGoing(), NOW)).toBe(false);
  expect(checkIsDue(draftGoing(), NOW + 42 * SECOND)).toBe(true);
  expect(checkIsDue(draftGoing({ state: "complete", pickBy: null }), NOW)).toBe(false);
  expect(checkIsDue(draftForfeited([{ playerId: BEA.playerId, reason: "left" }], ADA), NOW)).toBe(false);
});

test("once a pick's time has passed by this clock the screen says the time is up", () => {
  const late = read(renderToStaticMarkup(<PvpDraft view={draftGoing()} now={NOW + 50 * SECOND} />));
  expect(late).toContain("This pick ends at 14:03:42. The time is up.");
});

test("a creature with a name of its own is shown by it, with its class, on both teams and on its button", () => {
  const named = (id: string, className: string, name: string) => ({ ...draftCreature(id, className), name });
  const html = page(draftGoing({ canPick: [named("a1", "Alder", "Mossy")], theirPicks: [named("b1", "Birch", "<b>Bo</b>")] }));
  expect(read(html)).toContain("Mossy (Alder)");
  expect(answers(html)).toContain("Pick Mossy (Alder)");
  // A name is only ever text.
  expect(html).toContain("&lt;b&gt;Bo&lt;/b&gt; (Birch)");
});

test("a locked creature can be read, says why it is locked, and has no button to pick it", () => {
  const reason = "This creature is locked. You can use it again at total level 10.";
  const html = page(draftGoing({ canPick: [], locked: [{ ...draftCreature("a2", "Cedar"), reason }] }));
  expect(html).toContain(reason);
  expect(answers(html)).toEqual(["Leave the draft"]);
});

test("the other player's creatures can be looked at while drafting, with their stats", () => {
  const stats = { health: 132, attack: 104, defense: 96, speed: 101, luck: 0.1 };
  const view = draftGoing({ canPick: [], picksMade: { A: 1, B: 3 }, yourPick: false, theirPool: [{ ...draftCreature("b2", "Hazel"), stats }] });
  // Nothing of yours is left to choose, so theirs is what is open.
  const said = words(view);
  expect(said).toContain("What Bea can still pick");
  expect(said).toContain("132 Health 104 Attack 96 Defense 101 Speed 10% Luck");
  expect(page(view)).not.toContain("Pick Hazel");
  // With something of yours to pick, that comes first, and theirs is one press away.
  const yours = page(draftGoing({ theirPool: [draftCreature("b2", "Hazel")] }));
  expect(yours).toContain('aria-pressed="true">You</button>');
  expect(yours).toContain('aria-pressed="false">Bea</button>');
});
