import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card, PixelIcon, StatBar } from "../ui-kit";
import { PvpRecord } from "./PvpRecord";
import { countdownPercent, usePvpScreenStyles } from "./pvpScreenStyles";
import {
  acceptCostWords,
  canTry,
  energy,
  hasPassed,
  highestWagerWords,
  lapseWords,
  offerTimeWords,
  offerWords,
  playerLine,
  secondsLeft,
  versus,
  wagerLimitWords,
  type Challenge,
  type Challenges,
} from "./pvpWords";
import { useSending } from "./useSending";

// The Daylight Shrine Colosseum Challenge Hall (cards #130, #131, docs/design/pvp.md 2.1 to 2.4, screen 9).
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

/** One offer on the table, with countdown plaque, gold wager seal, and the answers the player may give. */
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
  const [counterWith, setCounterWith] = useState("");
  const name = challenge.opponent.displayName;
  const challengeId = challenge.id;
  const lapsed = challenge.answerBy !== null && hasPassed(challenge.answerBy, now);
  const remaining = challenge.answerBy === null ? 0 : secondsLeft(challenge.answerBy, now);
  const urgent = !lapsed && challenge.answerBy !== null && remaining <= 10;
  const timerPct = countdownPercent(challenge.answerBy, offerSeconds, now);
  const counterWager = wagerTyped(counterWith);

  return (
    <div className={`anc-pvp-offer ${lapsed ? "anc-pvp-offer--lapsed" : challenge.yourTurn ? "anc-pvp-offer--action" : ""}`}>
      <p className="anc-pvp-offer__headline">{offerWords(challenge, sentByYou)}</p>
      <div className={`anc-pvp-offer__timer-box ${urgent ? "anc-pvp-offer__timer-box--urgent" : ""}`}>
        <p className="anc-pvp-offer__timer">{lapseWords(challenge.answerBy, now)}</p>
        {challenge.answerBy !== null && !lapsed && (
          <div className="anc-pvp-clock-track" aria-hidden="true">
            <div
              className={`anc-pvp-clock-fill ${urgent ? "anc-pvp-clock-fill--urgent" : ""}`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}
      </div>
      <div className="anc-pvp-offer__seals">
        <Badge tone="info">{versus(challenge.size)}</Badge>
        <Badge tone={challenge.wager > 0 ? "energy" : "neutral"}>
          {challenge.wager > 0 ? `${energy(challenge.wager)} wager` : "No wager"}
        </Badge>
        {!lapsed && <Badge tone={challenge.yourTurn ? "success" : "locked"}>{challenge.yourTurn ? "Your answer" : "Waiting"}</Badge>}
      </div>
      {!lapsed && challenge.yourTurn && (
        <>
          <p className="anc-pvp-offer__cost">{acceptCostWords(challenge.wager)}</p>
          <p className="anc-pvp-actions">
            {/* The wager goes with the answer, so the server can tell if the offer changed in between. */}
            <Button variant="primary" disabled={sending} onClick={() => send(() => accept({ challengeId, wager: challenge.wager }))}>
              Accept
            </Button>{" "}
            <Button variant="danger" disabled={sending} onClick={() => send(() => decline({ challengeId }), `You declined ${name}'s offer.`)}>
              Decline
            </Button>
          </p>
          <div className="anc-pvp-counter-box">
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
          </div>
        </>
      )}
      {!lapsed && !challenge.yourTurn && (
        <p className="anc-pvp-actions">
          <Button disabled={sending} onClick={() => send(() => withdraw({ challengeId }), `You withdrew your offer to ${name}.`)}>
            Withdraw
          </Button>{" "}
          <span>Withdrawing costs nothing.</span>
        </p>
      )}
    </div>
  );
}

/**
 * The Sunlit Colosseum Challenge Hall (#131). `challenges` is the server's answer about the player's own offers,
 * `now` is the browser's clock, and `startWith` is what the challenge form opens with.
 */
export function PvpLobby({ challenges, now, startWith = {} }: { challenges: Challenges; now: number; startWith?: ChallengeForm }) {
  usePvpScreenStyles();
  const view = useQuery(api.challenges.challengeable);
  const sendChallenge = useMutation(api.challenges.send);
  const { message, sending, send } = useSending();
  const [form, setForm] = useState(startWith);

  // Only an offer that is still open belongs here. An accepted one is the draft's.
  const open = (challenge: Challenge | null) => (challenge?.state === "open" ? challenge : null);
  const received = open(challenges.incoming);
  const sent = open(challenges.outgoing);
  const highestFor = (challenge: Challenge) => view?.players.find((player) => player.playerId === challenge.opponent.playerId)?.highestWager;
  const offerSeconds = view?.offerSeconds ?? 60;

  // The form offers only what the server sent: the players who can be tried, and for the chosen one their sizes.
  const choices = view?.players.filter((player) => canTry(player, now)) ?? [];
  const chosen = choices.find((player) => player.playerId === form.playerId) ?? choices[0];
  const size = chosen?.sizes.find((offered) => offered === form.size) ?? chosen?.sizes[0];
  const wagerText = form.wager ?? "0";
  const wager = wagerTyped(wagerText);

  const limits = challenges.wagerLimits;

  return (
    <>
      <p role="status" className="anc-pvp-status-toast">
        {message}
      </p>
      <div className="anc-pvp-offers-grid">
        <Card title="Challenges you received" tone={received?.yourTurn ? "highlight" : "parchment"}>
          {received ? (
            <Offer
              challenge={received}
              sentByYou={false}
              highestWager={highestFor(received)}
              offerSeconds={offerSeconds}
              now={now}
              sending={sending}
              send={send}
            />
          ) : (
            <p className="anc-pvp-muted">None right now.</p>
          )}
        </Card>
        <Card title="Challenges you sent" tone={sent?.yourTurn ? "highlight" : "parchment"}>
          {sent ? (
            <Offer
              challenge={sent}
              sentByYou
              highestWager={highestFor(sent)}
              offerSeconds={offerSeconds}
              now={now}
              sending={sending}
              send={send}
            />
          ) : (
            <p className="anc-pvp-muted">None right now.</p>
          )}
        </Card>
      </div>
      <div className="anc-pvp-hall-grid">
        <Card title="Players">
          {!view && <p>Loading…</p>}
          {view && (
            <p className="anc-pvp-notice-strip">
              <PixelIcon name="pvp" scale={1} />
              <span>{offerTimeWords(view.offerSeconds)}</span>
            </p>
          )}
          {view?.players.length === 0 && <p className="anc-pvp-muted">There are no other players yet.</p>}
          {view && view.players.length > 0 && (
            <div className="anc-pvp-roster">
              {view.players.map((player) => {
                const ready = canTry(player, now);
                return (
                  <div key={player.playerId} className={`anc-pvp-duelist ${ready ? "anc-pvp-duelist--ready" : "anc-pvp-duelist--busy"}`}>
                    <span className="anc-pvp-duelist__crest" aria-hidden="true">
                      <PixelIcon name={ready ? "pvp" : "bell"} scale={1} />
                    </span>
                    <div className="anc-pvp-duelist__body">
                      <p className="anc-pvp-duelist__line">
                        <strong>{player.displayName}:</strong> {playerLine(player, now)}
                      </p>
                      {player.canChallenge && (
                        <div className="anc-pvp-duelist__chips">
                          {player.sizes.map((offered) => (
                            <Badge key={offered} tone="info">
                              {versus(offered)}
                            </Badge>
                          ))}
                          <Badge tone="energy">Max {energy(player.highestWager)}</Badge>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
        <div className="anc-pvp-shell">
          <Card title="Challenge a player" tone={chosen ? "highlight" : "parchment"}>
            {!view && <p>Loading…</p>}
            {view && !chosen && <p className="anc-pvp-muted">Nobody can be challenged right now.</p>}
            {chosen && size !== undefined && (
              <div className="anc-pvp-form">
                <p className="anc-pvp-field">
                  <label htmlFor="pvp-player">Player</label>{" "}
                  <select id="pvp-player" value={chosen.playerId} onChange={(event) => setForm({ ...form, playerId: event.target.value })}>
                    {choices.map((player) => (
                      <option key={player.playerId} value={player.playerId}>
                        {player.displayName}
                      </option>
                    ))}
                  </select>
                </p>
                <p className="anc-pvp-field">
                  <label htmlFor="pvp-size">Match size</label>{" "}
                  <span className="anc-pvp-field__row">
                    <select id="pvp-size" value={size} onChange={(event) => setForm({ ...form, size: Number(event.target.value) })}>
                      {chosen.sizes.map((offered) => (
                        <option key={offered} value={offered}>
                          {versus(offered)}
                        </option>
                      ))}
                    </select>{" "}
                    <span className="anc-pvp-note">Both of you bring that many creatures.</span>
                  </span>
                </p>
                <p className="anc-pvp-field">
                  <label htmlFor="pvp-wager">Wager, in energy</label>{" "}
                  <span className="anc-pvp-field__row">
                    <input
                      id="pvp-wager"
                      type="number"
                      min={0}
                      max={chosen.highestWager}
                      step={1}
                      value={wagerText}
                      onChange={(event) => setForm({ ...form, wager: event.target.value })}
                    />{" "}
                    <span className="anc-pvp-note">{highestWagerWords(chosen.displayName, chosen.highestWager)}</span>
                  </span>
                </p>
                <p className="anc-pvp-actions">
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
                  <span className="anc-pvp-note">
                    {wager === null && NOT_A_NUMBER} Nothing is paid or held until a challenge is accepted.
                  </span>
                </p>
              </div>
            )}
          </Card>
          <Card title="Wager limits" tone="stone">
            <div className="anc-pvp-limits__lines">
              {wagerLimitWords(limits).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
            {limits.perDayCap !== null && limits.perDayCap > 0 && (
              <div className="anc-pvp-limits__meter">
                <StatBar label="Daily wager used" value={limits.wageredToday} max={limits.perDayCap} tone="energy" />
              </div>
            )}
          </Card>
        </div>
      </div>
      <PvpRecord />
    </>
  );
}
