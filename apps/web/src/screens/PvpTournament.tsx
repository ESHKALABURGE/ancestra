import { useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Card } from "../ui-kit";
import { ConfirmButton } from "./ConfirmButton";
import { sureWords, versus, type ChallengeablePlayer } from "./pvpWords";
import {
  cancelWords,
  concedeWarning,
  endedWords,
  FINAL_ORDER,
  fixtureName,
  fixtureWords,
  FORMAT_WORDS,
  GROUP_NUMBERS,
  joinedWords,
  NO_GROUP_STAGE,
  OPENING_WORDS,
  pastWords,
  stageWords,
  STANDING_HEADINGS,
  standingCells,
  readyWords,
  START_WORDS,
  startNow,
  tieWords,
  type Allowed,
  type Fixture,
  type Opening,
  type PastTournament,
  type StandingRow,
  type Tournament,
} from "./tournamentWords";
import { useSending } from "./useSending";

// The plain tournament screen (card #133, docs/design/pvp.md section 3, screen 10 in docs/design/screens.md).
//
// Everything on it is the server's: the matches, who won them, the standings and their order, how each tie was
// settled, the champion, and what the player may do and why not. The browser sends only a size, which
// tournament, and which of its matches.
//
// A match started here is an ordinary accepted challenge, so the PvP destination leaves this page for the
// draft and then the match by itself (`pvpStep` in PvpScreen.tsx).
//
// The server cannot save anything when a match ends, so it asks the screen to call `tournaments.check` when
// something is due: that adds the final and names the champion.

/**
 * What the screen owes the server a `check` for, or null when nothing is due. It is the same text for as long
 * as the same thing is due, so the screen asks once for each step and not again and again.
 */
export function checkDue(view: Pick<Tournament, "tournamentId" | "needsCheck" | "fixtures" | "coinFlips"> | null | undefined): string | null {
  return view?.needsCheck ? `${view.tournamentId} ${view.fixtures.length} ${view.coinFlips.length}` : null;
}

type Sending = Pick<ReturnType<typeof useSending>, "sending" | "send">;

/** A button the server allows or does not. Beside it: its reason when there is one, or else `note`. */
function Choice({
  label,
  may,
  sending,
  onChoose,
  variant,
  note,
  sure,
}: {
  label: string;
  may: Allowed;
  sending: boolean;
  onChoose: () => void;
  variant?: "primary" | "danger";
  note?: string;
  /** For a choice that cannot be undone: what is asked first, and what going ahead says. */
  sure?: { question: string; yes: string };
}) {
  const disabled = sending || !may.allowed;
  return (
    <p>
      {sure ? (
        <ConfirmButton variant={variant} label={label} {...sure} disabled={disabled} onConfirm={onChoose} />
      ) : (
        <Button variant={variant} disabled={disabled} onClick={onChoose}>
          {label}
        </Button>
      )}{" "}
      {may.reason ?? note}
    </p>
  );
}

function Standings({ rows, note, ties }: { rows: readonly StandingRow[]; note: string; ties: readonly string[] }) {
  return (
    <>
      <table>
        <thead>
          <tr>
            {STANDING_HEADINGS.map((heading) => (
              <th key={heading} scope="col">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.playerId}>
              {standingCells(row).map((cell, index) => (
                <td key={STANDING_HEADINGS[index]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>{note}</p>
      {ties.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </>
  );
}

/** The form to open a tournament, or the server's reason why the player cannot. */
function OpenOne({ opening, sending, send }: Sending & { opening: Opening | null | undefined }) {
  const open = useMutation(api.tournaments.open);
  const [chosen, setChosen] = useState<number>();
  const size = opening?.sizes.find((offered) => offered === chosen) ?? opening?.sizes[0];
  return (
    <Card title="Open a tournament">
      {!opening && <p>Loading…</p>}
      {opening && !opening.open.allowed && <p>You cannot open a tournament right now. {opening.open.reason}</p>}
      {opening?.open.allowed && size !== undefined && (
        <>
          <p>
            <label htmlFor="tournament-size">Match size</label>{" "}
            <select id="tournament-size" value={size} onChange={(event) => setChosen(Number(event.target.value))}>
              {opening.sizes.map((offered) => (
                <option key={offered} value={offered}>
                  {versus(offered)}
                </option>
              ))}
            </select>{" "}
            {OPENING_WORDS}
          </p>
          <p>
            <Button variant="primary" disabled={sending} onClick={() => send(() => open({ size }))}>
              Open tournament
            </Button>{" "}
            It can have {opening.fewestEntrants} to {opening.mostEntrants} players.
          </p>
        </>
      )}
    </Card>
  );
}

/** A tournament that players can still join. */
function Joining({ view, sending, send }: Sending & { view: Tournament }) {
  const join = useMutation(api.tournaments.join);
  const leave = useMutation(api.tournaments.leave);
  const start = useMutation(api.tournaments.start);
  const { tournamentId, you } = view;
  return (
    <Card title="Open for joining">
      {joinedWords(view).map((line) => (
        <p key={line}>{line}</p>
      ))}
      {you.entered ? (
        <Choice label="Leave" may={you.leave} sending={sending} onChoose={() => send(() => leave({ tournamentId }))} note="Leaving costs nothing." />
      ) : (
        <Choice label="Join" variant="primary" may={you.join} sending={sending} onChoose={() => send(() => join({ tournamentId }))} />
      )}
      <Choice label="Start the tournament" variant="primary" may={you.start} sending={sending} onChoose={() => send(() => start({ tournamentId }))} note={START_WORDS} />
    </Card>
  );
}

/** One match, with what the player may do about it when it is theirs and not over. `opponent` is the server's line about the other player. */
function Match({
  view,
  fixture,
  opponent,
  now,
  sending,
  send,
}: Sending & { view: Tournament; fixture: Fixture; opponent: ChallengeablePlayer | undefined; now: number }) {
  const startMatch = useMutation(api.tournaments.startMatch);
  const concede = useMutation(api.tournaments.concede);
  const which = { tournamentId: view.tournamentId, fixture: fixture.fixture };
  const other = opponent?.displayName ?? "the other player";
  return (
    <li>
      <p>
        <strong>{fixtureName(fixture)}.</strong> {fixture.yours && "This match is yours. "}
        {fixtureWords(fixture, view.state)}
      </p>
      {view.state === "running" && fixture.yours && fixture.result === null && (
        <>
          <Choice
            label="Ready"
            variant="primary"
            may={startNow(fixture.start, opponent, now)}
            sending={sending}
            onChoose={() => send(() => startMatch(which))}
            note={readyWords(fixture.ready, other, view.readySeconds, now)}
          />
          <Choice
            label="Concede this match"
            variant="danger"
            may={fixture.concede}
            sending={sending}
            onChoose={() => send(() => concede(which))}
            note={concedeWarning(other)}
            sure={{ question: sureWords("Conceding"), yes: "Yes, concede" }}
          />
        </>
      )}
    </li>
  );
}

/** The matches and the standings of a tournament that has started, whether or not it is over. */
function Played({ view, now, sending, send }: Sending & { view: Tournament; now: number }) {
  // Only for the player's own matches: who their opponent is, and until when a challenge keeps them busy.
  const challengeable = useQuery(api.challenges.challengeable);
  const waiting = stageWords(view);
  const noGroupStage = view.fixtures.every((fixture) => fixture.stage !== "group");
  const note = noGroupStage ? NO_GROUP_STAGE : view.state === "finished" ? FINAL_ORDER : GROUP_NUMBERS;
  return (
    <>
      <Card title="Matches">
        {/* The server's own order: the group stage, then the final. */}
        <ul>
          {view.fixtures.map((fixture) => (
            <Match
              key={fixture.fixture}
              view={view}
              fixture={fixture}
              opponent={challengeable?.players.find((player) => fixture.players.some(({ playerId }) => playerId === player.playerId))}
              now={now}
              sending={sending}
              send={send}
            />
          ))}
        </ul>
        {waiting && <p>{waiting}</p>}
      </Card>
      <Card title={view.state === "finished" ? "Final standings" : "Standings"}>
        <Standings rows={view.standings} note={note} ties={tieWords(view.standings, view.groupStageComplete, view.fixtures)} />
      </Card>
    </>
  );
}

function Cancelling({ view, sending, send }: Sending & { view: Tournament }) {
  const voteToCancel = useMutation(api.tournaments.voteToCancel);
  const takeBackVote = useMutation(api.tournaments.takeBackVote);
  const { tournamentId, you } = view;
  return (
    <Card title="Cancel the tournament">
      <p>{cancelWords(view.cancel)}</p>
      {you.takeBackVote.allowed ? (
        <Choice label="Take back my vote" may={you.takeBackVote} sending={sending} onChoose={() => send(() => takeBackVote({ tournamentId }))} />
      ) : (
        <Choice label="Vote to cancel" variant="danger" may={you.voteToCancel} sending={sending} onChoose={() => send(() => voteToCancel({ tournamentId }))} />
      )}
    </Card>
  );
}

function Past({ past }: { past: readonly PastTournament[] | null | undefined }) {
  return (
    <Card title="Past tournaments">
      {!past && <p>Loading…</p>}
      {past?.length === 0 && <p>None yet.</p>}
      {past?.map((each) => (
        <div key={each.tournamentId}>
          <p>
            <strong>{pastWords(each)}</strong>
          </p>
          {each.standings.length > 0 && (
            // With no group match played by anyone, there was no group stage.
            <Standings
              rows={each.standings}
              note={each.standings.every((row) => row.played === 0) ? NO_GROUP_STAGE : FINAL_ORDER}
              ties={tieWords(each.standings, true)}
            />
          )}
        </div>
      ))}
    </Card>
  );
}

/** The tournament page of the PvP destination. `now` is the browser's clock. Plain on purpose: the real screen is Jasper's to style (#134). */
export function PvpTournament({ now }: { now: number }) {
  const view = useQuery(api.tournaments.current);
  const opening = useQuery(api.tournaments.opening);
  const past = useQuery(api.tournaments.past);
  const check = useMutation(api.tournaments.check);
  const { message, sending, send } = useSending();

  const due = checkDue(view);
  useEffect(() => {
    // Any player's screen may ask, and a check that finds nothing to do is not a mistake, so nothing is said about it.
    if (due !== null) void check().catch(() => undefined);
  }, [due, check]);

  const active = view?.state === "open" || view?.state === "running";
  return (
    <>
      <p role="status">{message}</p>
      <Card title="How a tournament works">
        {FORMAT_WORDS.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Card>
      {view === undefined && <Card title="Tournament">Loading…</Card>}
      {view === null && (
        <Card title="Tournament">
          <p>There has not been a tournament yet.</p>
        </Card>
      )}
      {view && !active && (
        <Card title={view.champion ? `Champion: ${view.champion.displayName}` : "The last tournament was cancelled"}>
          <p>{endedWords(view)}</p>
        </Card>
      )}
      {view !== undefined && !active && <OpenOne opening={opening} sending={sending} send={send} />}
      {view?.state === "open" && <Joining view={view} sending={sending} send={send} />}
      {view && view.startedAt !== null && <Played view={view} now={now} sending={sending} send={send} />}
      {view && active && <Cancelling view={view} sending={sending} send={send} />}
      <Past past={past} />
    </>
  );
}
