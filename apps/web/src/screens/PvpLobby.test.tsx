import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { NOT_A_NUMBER, PvpLobby, wagerTyped, type ChallengeForm } from "./PvpLobby";
import { PvpRecord } from "./PvpRecord";
import type { Challengeable, Challenges, RecordView } from "./pvpWords";
import { ADA, BEA, buttonsIn, CAL, challenges, contest, listed, LIMITS, NOW, offer, pressable, read, record, SECOND } from "./pvpTestKit";

// The screens only show what the server sends, so the server's answers are stubbed here, one for each question.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
interface Answers {
  challengeable?: Challengeable | null;
  mine?: RecordView | null;
  ofPlayer?: RecordView | null;
}
/** What the screen asked about another player's record: the player, or "skip" when it did not ask. */
let askedForRecordOf: unknown[] = [];
const serverSays = (answers: Answers) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (name === "record:ofPlayer") askedForRecordOf.push(args);
    if (args === "skip") return undefined;
    if (name === "challenges:challengeable") return answers.challengeable;
    if (name === "record:mine") return answers.mine;
    if (name === "record:ofPlayer") return answers.ofPlayer;
    throw new Error(`The screen asked something this test does not answer: ${name}`);
  }) as typeof useQuery);
beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  askedForRecordOf = [];
});

const players = (...list: Challengeable["players"]): Challengeable => ({ offerSeconds: 60, wagerLimits: LIMITS, players: list });
const BUSY_CAL = listed(CAL, { canChallenge: false, reason: "Cal is in a match right now.", sizes: [1, 2], highestWager: 5 });
const TWO = players(listed(BEA), BUSY_CAL);

const page = (mine: Challenges = challenges(), startWith?: ChallengeForm, now = NOW) =>
  renderToStaticMarkup(<PvpLobby challenges={mine} now={now} startWith={startWith} />);
const words = (mine?: Challenges, startWith?: ChallengeForm, now?: number) => read(page(mine, startWith, now));

test("while the server has not said who can be challenged, the lobby says it is loading and still shows the limits", () => {
  serverSays({});
  const said = words();
  expect(said).toContain("Players Loading…");
  expect(said).toContain("Challenge a player Loading…");
  expect(said).toContain("The most you can wager on one match is 30 energy.");
  expect(said).toContain("Record Loading…");
});

test("a player who can be challenged and one who cannot are both listed, the second with the server's reason", () => {
  serverSays({ challengeable: TWO, mine: record() });
  const said = words();
  expect(said).toContain("An offer waits 60 seconds for an answer and then lapses. Declining or letting it lapse costs nothing.");
  expect(said).toContain("Bea: Can be challenged at 1v1, 2v2 or 3v3. The highest wager the two of you could agree right now is 20 energy.");
  expect(said).toContain("Cal: Cannot be challenged right now. Cal is in a match right now.");
});

test("the wager limits are shown from the server: the cap for one match, the cap for a day, and what is left today", () => {
  serverSays({ challengeable: TWO, mine: record() });
  expect(words()).toContain(
    "Wager limits The most you can wager on one match is 30 energy. " +
      "The most you can wager in one day is 60 energy. You have wagered 25 energy today, so you can wager 35 energy more.",
  );
  const other = challenges({ wagerLimits: { perMatchCap: 12, perDayCap: 40, wageredToday: 40, leftToday: 0 } });
  expect(words(other)).toContain("The most you can wager on one match is 12 energy.");
  expect(words(other)).toContain("You have wagered 40 energy today, so you can wager 0 energy more.");
});

test("the form offers only players who can be challenged, their sizes, and a wager up to the server's highest", () => {
  serverSays({ challengeable: TWO, mine: record() });
  const html = page();
  expect(html).toContain('<option value="player-bea" selected="">Bea</option>');
  expect(html).not.toContain('<option value="player-cal"');
  expect([...html.matchAll(/<option value="(\d)"[^>]*>([^<]*)<\/option>/g)].map(([, value, label]) => [value, label])).toEqual([
    ["1", "1v1"],
    ["2", "2v2"],
    ["3", "3v3"],
  ]);
  expect(html).toMatch(/<input id="pvp-wager" type="number" min="0" max="20" step="1" value="0"\/>/);
  expect(read(html)).toContain("You and Bea could agree at most 20 energy right now.");
  expect(read(html)).toContain("Nothing is paid or held until a challenge is accepted.");
  expect(pressable(html)).toContain("Send challenge");
});

test("the sizes and the highest wager in the form are the chosen player's own, as the server sent them", () => {
  serverSays({ challengeable: players(listed(BEA), listed(CAL, { sizes: [1], highestWager: 7 })), mine: record() });
  const html = page(challenges(), { playerId: CAL.playerId, size: 3, wager: "5" });
  expect(html).toContain('<option value="player-cal" selected="">Cal</option>');
  expect([...html.matchAll(/<option value="(\d)"/g)].map(([, value]) => value)).toEqual(["1"]);
  expect(html).toMatch(/<input id="pvp-wager" type="number" min="0" max="7" step="1" value="5"\/>/);
  expect(read(html)).toContain("You and Cal could agree at most 7 energy right now.");
});

test("a wager that is not a number cannot be sent, and the form says why", () => {
  serverSays({ challengeable: TWO, mine: record() });
  const html = page(challenges(), { wager: "" });
  expect(read(html)).toContain(NOT_A_NUMBER);
  expect(buttonsIn(html).find((button) => button.label === "Send challenge")?.disabled).toBe(true);
  expect(wagerTyped("")).toBeNull();
  expect(wagerTyped("  ")).toBeNull();
  expect(wagerTyped("ten")).toBeNull();
  expect(wagerTyped("10")).toBe(10);
  // A wager the rules do not allow is still sent: the server refuses it in its own words.
  expect(wagerTyped("2.5")).toBe(2.5);
  expect(wagerTyped("-1")).toBe(-1);
});

test("when nobody can be challenged the form says so", () => {
  serverSays({ challengeable: players(BUSY_CAL), mine: record() });
  expect(words()).toContain("Challenge a player Nobody can be challenged right now.");
  expect(pressable(page())).not.toContain("Send challenge");
  serverSays({ challengeable: players(), mine: record() });
  expect(words()).toContain("There are no other players yet.");
});

test("with no offers on the table both lists say so", () => {
  serverSays({ challengeable: TWO, mine: record() });
  expect(words()).toContain("Challenges you received None right now.");
  expect(words()).toContain("Challenges you sent None right now.");
});

test("a challenge received says who, the size, the wager and when it lapses, and can be accepted, declined or countered", () => {
  serverSays({ challengeable: TWO, mine: record() });
  const html = page(challenges({ incoming: offer() }));
  const said = read(html);
  expect(said).toContain("Challenges you received Bea challenges you. The offer is 3v3, wager 10 energy each. It is waiting for your answer.");
  expect(said).toContain("It lapses at 14:03:42 if nobody answers: 42 seconds left.");
  expect(said).toContain("If you accept, 10 energy is held from each of you at once, and the winner takes both. Once you accept, leaving the draft or the match is a forfeit.");
  expect(said).toContain("Or counter with a different wager, in energy");
  expect(said).toContain("You and Bea could agree at most 20 energy right now. Only the wager can change. The size stays.");
  expect(html).toMatch(/<input id="pvp-counter-wager" type="number" min="0" max="20" step="1" value=""\/>/);
  const answers = buttonsIn(html).filter((button) => ["Accept", "Decline", "Counter", "Withdraw"].includes(button.label));
  // Counter waits for a wager to be typed.
  expect(answers.map(({ label, disabled }) => [label, disabled])).toEqual([["Accept", false], ["Decline", false], ["Counter", true]]);
  expect(said).toContain("Challenges you sent None right now.");
});

test("a challenge sent says who, the size, the wager and when it lapses, and can only be withdrawn", () => {
  serverSays({ challengeable: TWO, mine: record() });
  const html = page(challenges({ outgoing: offer({ yourTurn: false, opponent: CAL, size: 1, wager: 0, answerBy: NOW + 5 * SECOND }) }));
  const said = read(html);
  expect(said).toContain("Challenges you sent You challenged Cal. The offer is 1v1, wager 0 energy each. It is waiting for Cal's answer.");
  expect(said).toContain("It lapses at 14:03:05 if nobody answers: 5 seconds left.");
  expect(said).toContain("Withdrawing costs nothing.");
  const answers = buttonsIn(html).filter((button) => ["Accept", "Decline", "Counter", "Withdraw"].includes(button.label));
  expect(answers.map((button) => button.label)).toEqual(["Withdraw"]);
  expect(said).toContain("Challenges you received None right now.");
});

test("a counter-offer changes whose answer the offer waits for, whoever sent the challenge first", () => {
  serverSays({ challengeable: TWO, mine: record() });
  const countered = read(page(challenges({ outgoing: offer({ yourTurn: true, wager: 15 }) })));
  expect(countered).toContain("Challenges you sent Bea countered your challenge. The offer is now 3v3, wager 15 energy each. It is waiting for your answer.");
  expect(pressable(page(challenges({ outgoing: offer({ yourTurn: true }) })))).toEqual(expect.arrayContaining(["Accept", "Decline"]));
  const youCountered = page(challenges({ incoming: offer({ yourTurn: false }) }));
  expect(read(youCountered)).toContain("Bea challenged you and you countered.");
  expect(pressable(youCountered)).toContain("Withdraw");
  expect(pressable(youCountered)).not.toContain("Accept");
});

test("an offer whose time has passed by this clock is shown as run out, with nothing to press", () => {
  serverSays({ challengeable: TWO, mine: record() });
  const html = page(challenges({ incoming: offer() }), undefined, NOW + 42 * SECOND);
  expect(read(html)).toContain("This offer has run out of time. It cost nothing.");
  const answers = buttonsIn(html).filter((button) => ["Accept", "Decline", "Counter", "Withdraw"].includes(button.label));
  expect(answers).toEqual([]);
});

test("a player the server called busy with a challenge can be tried again once that challenge's time has passed", () => {
  const waiting = listed(BEA, { canChallenge: false, reason: "You already have a challenge open. A player can have one at a time.", busyUntil: NOW + 30 * SECOND });
  serverSays({ challengeable: players(waiting), mine: record() });
  expect(words()).toContain("That challenge lapses at 14:03:30 if nobody answers it.");
  expect(words()).toContain("Nobody can be challenged right now.");
  const later = page(challenges(), undefined, NOW + 31 * SECOND);
  expect(read(later)).toContain("That challenge has run out of time by now, so you can try.");
  expect(pressable(later)).toContain("Send challenge");
});

test("an accepted challenge is the draft's and is not listed as an offer", () => {
  serverSays({ challengeable: TWO, mine: record() });
  expect(words(challenges({ incoming: offer({ state: "accepted", yourTurn: false, answerBy: null, acceptedAt: NOW }) }))).toContain(
    "Challenges you received None right now.",
  );
});

test("the player's record shows the totals, a row against each other player, and recent contests in words", () => {
  const recent = [
    contest(),
    contest({ draftId: "draft-2" as RecordView["recent"][number]["draftId"], result: "loss", how: "matchForfeited", forfeitedBy: [{ playerId: ADA.playerId, reason: "timedOut" }], wager: 0, size: 1 }),
  ];
  serverSays({ challengeable: TWO, mine: record({ recent }) });
  const html = page();
  const said = read(html);
  expect(said).toContain("Your record You have 8 wins and 1 loss in all. Every finished match counts, forfeits and matches with no wager included.");
  expect(said).toContain("Against Bea: 5 wins and 1 loss.");
  expect(said).toContain("Against Cal: 3 wins and 0 losses.");
  expect(said).toContain("You won against Bea: 3v3, wager 10 energy each. It was played to the end. It ended on 15 January 2027 at 14:03.");
  expect(said).toContain("You lost to Bea: 1v1, wager 0 energy each. You let too many turns in a row run out of time.");
  expect(pressable(html)).toEqual(expect.arrayContaining(["See Bea's record", "See Cal's record"]));
  expect(askedForRecordOf.every((asked) => asked === "skip")).toBe(true);
});

test("the numbers on a record are the server's", () => {
  serverSays({ mine: record({ total: { wins: 0, losses: 12 }, against: [{ ...BEA, wins: 0, losses: 12 }] }) });
  const said = read(renderToStaticMarkup(<PvpRecord />));
  expect(said).toContain("You have 0 wins and 12 losses in all.");
  expect(said).toContain("Against Bea: 0 wins and 12 losses.");
  expect(said).toContain("No finished contests yet.");
});

test("another player's record can be looked at, told from their side, with a way back", () => {
  const beas = record({
    player: BEA,
    yours: false,
    total: { wins: 2, losses: 6 },
    against: [
      { ...ADA, wins: 1, losses: 5 },
      { ...CAL, wins: 1, losses: 1 },
    ],
    recent: [contest({ opponent: ADA, result: "loss" })],
  });
  serverSays({ mine: record(), ofPlayer: beas });
  const html = renderToStaticMarkup(<PvpRecord startWith={BEA.playerId} />);
  const said = read(html);
  expect(askedForRecordOf).toEqual([{ playerId: BEA.playerId }]);
  expect(said).toContain("Bea's record Bea has 2 wins and 6 losses in all.");
  expect(said).toContain("Against Ada: 1 win and 5 losses.");
  expect(said).toContain("Bea lost to Ada: 3v3, wager 10 energy each. It was played to the end.");
  expect(pressable(html)).toEqual(["See your record", "See Cal's record", "Back to your record"]);
});

test("a record the server has not sent yet says it is loading, and one it does not have says so", () => {
  serverSays({ mine: record() });
  expect(read(renderToStaticMarkup(<PvpRecord startWith={BEA.playerId} />))).toContain("Record Loading…");
  serverSays({ mine: record(), ofPlayer: null });
  const html = renderToStaticMarkup(<PvpRecord startWith="nobody" />);
  expect(read(html)).toContain("That record cannot be shown.");
  expect(pressable(html)).toEqual(["Back to your record"]);
});
