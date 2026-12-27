import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Card } from "../ui-kit";
import { PvpRecord } from "./PvpRecord";
import {
  acceptCostWords,
  canTry,
  hasPassed,
  highestWagerWords,
  lapseWords,
  offerTimeWords,
  offerWords,
  playerLine,
  versus,
  wagerLimitWords,
  type Challenge,
  type Challenges,
} from "./pvpWords";
import { useSending } from "./useSending";

// The plain PvP lobby (card #130, docs/design/pvp.md 2.1 to 2.4, screen 9 in docs/design/screens.md): who can
// be challenged, a form to challenge one of them, the offers received and sent, and the record.
//
// Everything on it is the server's: who can be challenged and why not, the sizes that can be offered, the
// highest wager, the caps, and when an offer lapses. The browser keeps only what is typed into a form. It sends
// who, a size and a wager, and the server decides. Its refusals are shown in its own words.
//
// Nothing tells the screen when an offer lapses, because nothing is saved at that moment. So an offer whose
// time has passed by this clock is shown as run out, with no buttons, and a player the server called busy with
// such a challenge can be tried again. The server still has the last word on every one of them.

/** What is typed into the challenge form. */
export interface ChallengeForm {
  playerId?: string;
  size?: number;
  wager?: string;
}

/** A typed wager as the number to send, or null when it is not a number at all. The server checks everything else. */
export function wagerTyped(text: string): number | null {
  const wager = text.trim() === "" ? NaN : Number(text);
  return Number.isFinite(wager) ? wager : null;
}

export const NOT_A_NUMBER = "Type the wager as a number, such as 0.";

type Send = ReturnType<typeof useSending>["send"];

/** One offer on the table, with the answers the player may give. `highestWager` is the server's for the other player, when it has said. */
function Offer({
  challenge,
  sentByYou,
  highestWager,
  now,
  sending,
  send,
}: {
  challenge: Challenge;
  sentByYou: boolean;
  highestWager: number | undefined;
  now: number;
  sending: boolean;
  send: Send;
}) {
  const accept = useMutation(api.challenges.accept);
  const decline = useMutation(api.challenges.decline);
  const counter = useMutation(api.challenges.counter);
  const withdraw = useMutation(api.challenges.withdraw);
  const [counterWith, setCounterWith] = useState("");
  const name = challenge.opponent.displayName;
  const challengeId = challenge.id;
  const lapsed = challenge.answerBy !== null && hasPassed(challenge.answerBy, now);
  const counterWager = wagerTyped(counterWith);
  return (
    <>
      <p>{offerWords(challenge, sentByYou)}</p>
      <p>{lapseWords(challenge.answerBy, now)}</p>
      {!lapsed && challenge.yourTurn && (
        <>
          <p>{acceptCostWords(challenge.wager)}</p>
          <p>
            {/* The wager goes with the answer, so the server can tell if the offer changed in between. */}
            <Button variant="primary" disabled={sending} onClick={() => send(() => accept({ challengeId, wager: challenge.wager }))}>
              Accept
            </Button>{" "}
            <Button disabled={sending} onClick={() => send(() => decline({ challengeId }), `You declined ${name}'s offer.`)}>
              Decline
            </Button>
          </p>
          <p>
            <label htmlFor="pvp-counter-wager">Or counter with a different wager, in energy</label>{" "}
            <input
              id="pvp-counter-wager"
              type="number"
              min={0}
              max={highestWager}
              step={1}
              value={counterWith}
              onChange={(event) => setCounterWith(event.target.value)}
            />{" "}
            <Button
              disabled={sending || counterWager === null}
              onClick={() => counterWager !== null && send(() => counter({ challengeId, wager: counterWager }), `You sent ${name} a counter-offer.`)}
            >
              Counter
            </Button>{" "}
            {highestWager !== undefined && highestWagerWords(name, highestWager)} Only the wager can change. The size stays.
          </p>
        </>
      )}
      {!lapsed && !challenge.yourTurn && (
        <p>
          <Button disabled={sending} onClick={() => send(() => withdraw({ challengeId }), `You withdrew your offer to ${name}.`)}>
            Withdraw
          </Button>{" "}
          Withdrawing costs nothing.
        </p>
      )}
    </>
  );
}

/**
 * The lobby. `challenges` is the server's answer about the player's own offers, `now` is the browser's clock,
 * and `startWith` is what the challenge form opens with.
 * Plain on purpose: the real lobby is Jasper's to style (#131).
 */
export function PvpLobby({ challenges, now, startWith = {} }: { challenges: Challenges; now: number; startWith?: ChallengeForm }) {
  const view = useQuery(api.challenges.challengeable);
  const sendChallenge = useMutation(api.challenges.send);
  const { message, sending, send } = useSending();
  const [form, setForm] = useState(startWith);

  // Only an offer that is still open belongs here. An accepted one is the draft's.
  const open = (challenge: Challenge | null) => (challenge?.state === "open" ? challenge : null);
  const received = open(challenges.incoming);
  const sent = open(challenges.outgoing);
  const highestFor = (challenge: Challenge) => view?.players.find((player) => player.playerId === challenge.opponent.playerId)?.highestWager;

  // The form offers only what the server sent: the players who can be tried, and for the chosen one their sizes.
  const choices = view?.players.filter((player) => canTry(player, now)) ?? [];
  const chosen = choices.find((player) => player.playerId === form.playerId) ?? choices[0];
  const size = chosen?.sizes.find((offered) => offered === form.size) ?? chosen?.sizes[0];
  const wagerText = form.wager ?? "0";
  const wager = wagerTyped(wagerText);

  return (
    <>
      <p role="status">{message}</p>
      <Card title="Players">
        {!view && <p>Loading…</p>}
        {view && <p>{offerTimeWords(view.offerSeconds)}</p>}
        {view?.players.length === 0 && <p>There are no other players yet.</p>}
        {view?.players.map((player) => (
          <p key={player.playerId}>
            <strong>{player.displayName}:</strong> {playerLine(player, now)}
          </p>
        ))}
      </Card>
      <Card title="Wager limits">
        {wagerLimitWords(challenges.wagerLimits).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Card>
      <Card title="Challenge a player">
        {!view && <p>Loading…</p>}
        {view && !chosen && <p>Nobody can be challenged right now.</p>}
        {chosen && size !== undefined && (
          <>
            <p>
              <label htmlFor="pvp-player">Player</label>{" "}
              <select id="pvp-player" value={chosen.playerId} onChange={(event) => setForm({ ...form, playerId: event.target.value })}>
                {choices.map((player) => (
                  <option key={player.playerId} value={player.playerId}>
                    {player.displayName}
                  </option>
                ))}
              </select>
            </p>
            <p>
              <label htmlFor="pvp-size">Match size</label>{" "}
              <select id="pvp-size" value={size} onChange={(event) => setForm({ ...form, size: Number(event.target.value) })}>
                {chosen.sizes.map((offered) => (
                  <option key={offered} value={offered}>
                    {versus(offered)}
                  </option>
                ))}
              </select>{" "}
              Both of you bring that many creatures.
            </p>
            <p>
              <label htmlFor="pvp-wager">Wager, in energy</label>{" "}
              <input
                id="pvp-wager"
                type="number"
                min={0}
                max={chosen.highestWager}
                step={1}
                value={wagerText}
                onChange={(event) => setForm({ ...form, wager: event.target.value })}
              />{" "}
              {highestWagerWords(chosen.displayName, chosen.highestWager)}
            </p>
            <p>
              <Button
                variant="primary"
                disabled={sending || wager === null}
                onClick={() =>
                  wager !== null &&
                  send(() => sendChallenge({ playerId: chosen.playerId, size, wager }), `You challenged ${chosen.displayName}.`)
                }
              >
                Send challenge
              </Button>{" "}
              {wager === null && NOT_A_NUMBER} Nothing is paid or held until a challenge is accepted.
            </p>
          </>
        )}
      </Card>
      <Card title="Challenges you received">
        {received ? (
          <Offer challenge={received} sentByYou={false} highestWager={highestFor(received)} now={now} sending={sending} send={send} />
        ) : (
          <p>None right now.</p>
        )}
      </Card>
      <Card title="Challenges you sent">
        {sent ? (
          <Offer challenge={sent} sentByYou highestWager={highestFor(sent)} now={now} sending={sending} send={send} />
        ) : (
          <p>None right now.</p>
        )}
      </Card>
      <PvpRecord />
    </>
  );
}
