import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { Bolt, Crest, Pills, Ring, WagerField } from "./PvpBits";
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
  type Challengeable,
  type Challenges,
  type WagerLimits,
} from "./pvpWords";
import { useSending } from "./useSending";

// Challenging another player (cards #130, #131, docs/design/pvp.md 2.1 to 2.4, screen 9).
//
// Everything on it is the server's: who can be challenged and why not, the sizes that can be offered, the
// highest wager, the caps, and when an offer lapses. The browser keeps only what is typed into a form. It sends
// who, a size and a wager, and the server decides. Its refusals are shown in its own words.
//
// Nothing tells the screen when an offer lapses, because nothing is saved at that moment. So an offer whose
// time has passed by this clock is shown as run out, with no buttons, and a player the server called busy with
// such a challenge can be tried again. The server still has the last word on every one of them.

/** What is chosen or typed in the challenge form. */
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

/** What an offer is about, in a few words. The whole sentence is read out in its place. */
function headline(challenge: Challenge, sentByYou: boolean): string {
  const name = challenge.opponent.displayName;
  if (!challenge.yourTurn) return `Waiting for ${name}`;
  return sentByYou ? `${name} wants another wager` : `${name} challenges you`;
}

/** An offer on the table: both players, the size and the wager between them, the time that is left, and the answers. */
function Offer({
  challenge,
  sentByYou,
  highestWager,
  offerSeconds,
  now,
  sending,
  send,
}: {
  challenge: Challenge;
  sentByYou: boolean;
  highestWager: number | undefined;
  offerSeconds: number;
  now: number;
  sending: boolean;
  send: Send;
}) {
  const accept = useMutation(api.challenges.accept);
  const decline = useMutation(api.challenges.decline);
  const counter = useMutation(api.challenges.counter);
  const withdraw = useMutation(api.challenges.withdraw);
  const [counterWith, setCounterWith] = useState(String(challenge.wager));
  const name = challenge.opponent.displayName;
  const challengeId = challenge.id;
  const counterWager = wagerTyped(counterWith);

  return (
    <section className="anc-pv-offer" aria-label={sentByYou ? "The challenge you sent" : "The challenge you received"}>
      <h2 className="anc-orn">
        <span aria-hidden="true">{headline(challenge, sentByYou)}</span>
        <span className="anc-sr-only">{offerWords(challenge, sentByYou)}</span>
      </h2>
      <div className="anc-pv-duel" aria-hidden="true">
        <span className="anc-pv-duel__side">
          <Crest name="You" big />
          You
        </span>
        <span className="anc-pv-duel__terms">
          <b>{versus(challenge.size)}</b>
          <span>{challenge.wager > 0 ? <Bolt>{challenge.wager} each</Bolt> : "No wager"}</span>
          {challenge.answerBy !== null && <Ring until={challenge.answerBy} seconds={offerSeconds} now={now} />}
        </span>
        <span className="anc-pv-duel__side">
          <Crest name={name} big foe />
          {name}
        </span>
      </div>
      <p className="anc-sr-only">{lapseWords(challenge.answerBy, now)}</p>
      {challenge.yourTurn ? (
        <>
          <div className="anc-pv-answers">
            {/* The wager goes with the answer, so the server can tell if the offer changed in between. */}
            <Button variant="primary" disabled={sending} onClick={() => send(() => accept({ challengeId, wager: challenge.wager }))}>
              Accept
            </Button>
            <Button disabled={sending} onClick={() => send(() => decline({ challengeId }), `You declined ${name}'s offer.`)}>
              Decline
            </Button>
          </div>
          <p className="anc-pv-small">{acceptCostWords(challenge.wager)}</p>
          <details className="anc-pv-more">
            <summary>Ask for another wager</summary>
            <div className="anc-pv-counter">
              <WagerField id="pvp-counter-wager" label="Another wager, in energy" value={counterWith} highest={highestWager} onChange={setCounterWith} />
              <Button
                disabled={sending || counterWager === null || counterWager === challenge.wager}
                onClick={() => counterWager !== null && send(() => counter({ challengeId, wager: counterWager }), `You sent ${name} a counter-offer.`)}
              >
                Ask {name}
              </Button>
              {highestWager !== undefined && <p className="anc-pv-small">{highestWagerWords(name, highestWager)}</p>}
            </div>
          </details>
        </>
      ) : (
        <div className="anc-pv-answers anc-pv-answers--one">
          <Button disabled={sending} onClick={() => send(() => withdraw({ challengeId }), `You withdrew your offer to ${name}.`)}>
            Withdraw
          </Button>
        </div>
      )}
    </section>
  );
}

/** The players as equal tiles. One who cannot be challenged now says why. */
function Players({ players, chosen, now, onChoose }: { players: Challengeable["players"]; chosen: string | undefined; now: number; onChoose: (playerId: string) => void }) {
  return (
    <div className="anc-pv-players" role="group" aria-label="Players">
      {players.map((player) => {
        const ready = canTry(player, now);
        return (
          <button
            key={player.playerId}
            type="button"
            className="anc-pv-player"
            aria-pressed={ready ? player.playerId === chosen : undefined}
            disabled={!ready}
            onClick={() => onChoose(player.playerId)}
          >
            <Crest name={player.displayName} foe />
            <b>{player.displayName}</b>
            {!ready && <small aria-hidden="true">{player.reason}</small>}
            <span className="anc-sr-only">{playerLine(player, now)}</span>
          </button>
        );
      })}
    </div>
  );
}

const Rules = ({ offerSeconds, limits }: { offerSeconds: number | undefined; limits: WagerLimits }) => (
  <details className="anc-pv-more">
    <summary>How it works</summary>
    <ul>
      {offerSeconds !== undefined && <li>{offerTimeWords(offerSeconds)}</li>}
      {wagerLimitWords(limits).map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  </details>
);

/**
 * The challenges (#131). `challenges` is the server's answer about the player's own offers, `now` is the browser's
 * clock, and `startWith` is what the challenge form opens with. While an offer is on the table there is only that.
 */
export function PvpLobby({ challenges, now, startWith = {} }: { challenges: Challenges; now: number; startWith?: ChallengeForm }) {
  const view = useQuery(api.challenges.challengeable);
  const sendChallenge = useMutation(api.challenges.send);
  const { message, sending, send } = useSending();
  const [form, setForm] = useState(startWith);

  // Only an offer that is still open belongs here. An accepted one is the draft's.
  const offers = [
    { challenge: challenges.incoming, sentByYou: false },
    { challenge: challenges.outgoing, sentByYou: true },
  ].flatMap(({ challenge, sentByYou }) => (challenge?.state === "open" ? [{ challenge, sentByYou }] : []));
  const isOver = ({ answerBy }: Challenge) => answerBy !== null && hasPassed(answerBy, now);
  const going = offers.filter(({ challenge }) => !isOver(challenge));
  const highestFor = (challenge: Challenge) => view?.players.find((player) => player.playerId === challenge.opponent.playerId)?.highestWager;

  // The form offers only what the server sent: the players who can be tried, and for the chosen one their sizes.
  const choices = view?.players.filter((player) => canTry(player, now)) ?? [];
  const chosen = choices.find((player) => player.playerId === form.playerId) ?? choices[0];
  const size = chosen?.sizes.find((offered) => offered === form.size) ?? chosen?.sizes[0];
  const wagerText = form.wager ?? "0";
  const wager = wagerTyped(wagerText);

  return (
    <div className={cx("anc-pv-hall", going.length > 0 && "anc-pv-hall--offer")}>
      <p role="status" className="anc-pv-message">
        {message}
      </p>
      {going.map(({ challenge, sentByYou }) => (
        <Offer
          key={challenge.id}
          challenge={challenge}
          sentByYou={sentByYou}
          highestWager={highestFor(challenge)}
          offerSeconds={view?.offerSeconds ?? 60}
          now={now}
          sending={sending}
          send={send}
        />
      ))}
      {going.length === 0 && (
        <section className="anc-pv-form" aria-labelledby="anc-pv-choose">
          {offers.length > 0 && <p className="anc-pv-lapsed">{lapseWords(offers[0]!.challenge.answerBy, now)}</p>}
          <h2 className="anc-orn" id="anc-pv-choose">
            Challenge a player
          </h2>
          {!view && <p className="anc-pv-empty">Loading…</p>}
          {view?.players.length === 0 && <p className="anc-pv-empty">There are no other players yet.</p>}
          {view && view.players.length > 0 && (
            <Players players={view.players} chosen={chosen?.playerId} now={now} onChoose={(playerId) => setForm({ ...form, playerId })} />
          )}
          {view && view.players.length > 0 && !chosen && <p className="anc-pv-empty">Nobody can be challenged right now.</p>}
          {chosen && size !== undefined && (
            <>
              <div className="anc-pv-terms">
                <div>
                  <h3>Creatures each</h3>
                  <Pills label="Match size" options={chosen.sizes} chosen={size} say={versus} onChoose={(offered) => setForm({ ...form, size: offered })} />
                </div>
                <div>
                  <h3>
                    Wager <small>up to {chosen.highestWager}</small>
                  </h3>
                  <WagerField id="pvp-wager" label="Wager, in energy" value={wagerText} highest={chosen.highestWager} onChange={(typed) => setForm({ ...form, wager: typed })} />
                </div>
              </div>
              <div className="anc-pv-go">
                <Button
                  variant="primary"
                  disabled={sending || wager === null}
                  onClick={() => wager !== null && send(() => sendChallenge({ playerId: chosen.playerId, size, wager }), `You challenged ${chosen.displayName}.`)}
                >
                  <PixelIcon name="pvp" scale={2} />
                  Send challenge
                </Button>
                <p className="anc-pv-small">{wager === null ? NOT_A_NUMBER : `Nothing is paid until ${chosen.displayName} accepts.`}</p>
              </div>
            </>
          )}
          <Rules offerSeconds={view?.offerSeconds} limits={challenges.wagerLimits} />
        </section>
      )}
    </div>
  );
}
