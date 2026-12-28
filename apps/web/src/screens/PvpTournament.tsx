import { useMutation, useQuery } from "convex/react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { ConfirmButton } from "./ConfirmButton";
import { Crest, Pills } from "./PvpBits";
import { hasPassed, secondsLeft, sureWords, versus, type ChallengeablePlayer } from "./pvpWords";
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
  readyWords,
  stageWords,
  STANDING_HEADINGS,
  standingCells,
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
import { useSettled } from "./useSettled";

// The tournament (cards #133, #134, #176, docs/design/pvp.md section 3, screen 10), on the PvP sheet.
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

/** A button the server allows, with `note` beside it. When it does not, there is only the reason why. */
function Choice({
  label,
  may,
  sending,
  onChoose,
  variant,
  note,
  quietly,
  sure,
}: {
  label: string;
  may: Allowed;
  sending: boolean;
  onChoose: () => void;
  variant?: "primary" | "danger";
  note?: string;
  /** What is only read out: the note, or the reason too. */
  quietly?: "note" | "all";
  /** For a choice that cannot be undone: what is asked first, and what going ahead says. */
  sure?: { question: string; yes: string };
}) {
  const settled = useSettled(label);
  if (!may.allowed) return may.reason ? <p className={quietly === "all" ? "anc-sr-only" : "anc-pv-small"}>{may.reason}</p> : null;
  const disabled = sending;
  const beside = may.reason ?? note;
  return (
    <div className="anc-pv-choice">
      {sure ? (
        <ConfirmButton variant={variant} label={label} {...sure} disabled={disabled} onConfirm={onChoose} />
      ) : (
        <Button variant={variant} disabled={disabled} onClick={() => settled() && onChoose()}>
          {label}
        </Button>
      )}{" "}
      {beside && <span className={quietly && !may.reason ? "anc-sr-only" : undefined}>{beside}</span>}
    </div>
  );
}

/** More about something, behind one line. */
const More = ({ title, children }: { title: string; children: ReactNode }) => (
  <details className="anc-pv-more">
    <summary>{title}</summary>
    {children}
  </details>
);

/** The creatures knocked out and lost are only read out: the difference between them says it. */
const QUIET_CELLS: readonly number[] = [6, 7];
/** On a phone only the place, the name, the wins, the losses and the points stand in the table. */
const WIDE_CELLS: readonly number[] = [2, 8];
/** Some headings are long, so the eye gets a short one. */
const SHORT_HEADINGS: Record<string, string> = { Position: "#", Player: "", "Knockout difference": "+/-" };

function Standings({ rows, note, ties }: { rows: readonly StandingRow[]; note: string; ties: readonly string[] }) {
  return (
    <>
      <table className="anc-pv-table">
        <thead>
          <tr>
            {STANDING_HEADINGS.map((heading, index) => (
              <th key={heading} scope="col" aria-label={heading} data-wide={WIDE_CELLS.includes(index) || undefined} className={QUIET_CELLS.includes(index) ? "anc-sr-only" : undefined}>
                {SHORT_HEADINGS[heading] ?? heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.playerId}>
              {standingCells(row).map((cell, index) => (
                <td key={STANDING_HEADINGS[index]} data-wide={WIDE_CELLS.includes(index) || undefined} className={QUIET_CELLS.includes(index) ? "anc-sr-only" : undefined}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {ties.map((line) => (
        <p key={line} className="anc-pv-small">
          {line}
        </p>
      ))}
      <p className="anc-sr-only">{note}</p>
    </>
  );
}

/** Opening a tournament, or the server's reason why the player cannot. */
function OpenOne({ opening, sending, send }: Sending & { opening: Opening | null | undefined }) {
  const open = useMutation(api.tournaments.open);
  const [chosen, setChosen] = useState<number>();
  const size = opening?.sizes.find((offered) => offered === chosen) ?? opening?.sizes[0];
  if (!opening) return null;
  if (!opening.open.allowed) return <p className="anc-pv-small">You cannot open a tournament right now. {opening.open.reason}</p>;
  if (size === undefined) return null;
  return (
    <section className="anc-pv-open" aria-label="Open a tournament">
      <Pills label="Creatures each" options={opening.sizes} chosen={size} say={versus} onChoose={setChosen} />
      <Button variant="primary" disabled={sending} onClick={() => send(() => open({ size }))}>
        Open tournament
      </Button>
      <p className="anc-pv-small">
        It can have {opening.fewestEntrants} to {opening.mostEntrants} players.
      </p>
      <p className="anc-sr-only">{OPENING_WORDS}</p>
    </section>
  );
}

/** A tournament that players can still join: a place for everybody who can be in it. */
function Joining({ view, sending, send }: Sending & { view: Tournament }) {
  const join = useMutation(api.tournaments.join);
  const leave = useMutation(api.tournaments.leave);
  const start = useMutation(api.tournaments.start);
  const { tournamentId, you } = view;
  return (
    <section className="anc-pv-cup" aria-label="Open for joining">
      <h2 className="anc-orn">{versus(view.size)} tournament</h2>
      {joinedWords(view).map((line) => (
        <p key={line} className="anc-sr-only">
          {line}
        </p>
      ))}
      <ul className="anc-pv-seats" aria-hidden="true">
        {Array.from({ length: Math.max(view.mostEntrants, view.entrants.length) }, (_, place) => {
          const player = view.entrants[place];
          return (
            <li key={place} data-empty={!player || undefined}>
              {player ? <Crest name={player.displayName} foe /> : <span className="anc-pv-crest anc-pv-crest--none" />}
              <b>{player?.displayName ?? "Free"}</b>
            </li>
          );
        })}
      </ul>
      <div className="anc-pv-choices">
        {you.entered ? (
          <Choice label="Leave" may={you.leave} sending={sending} onChoose={() => send(() => leave({ tournamentId }))} note="Leaving costs nothing." quietly="all" />
        ) : (
          <Choice label="Join" variant="primary" may={you.join} sending={sending} onChoose={() => send(() => join({ tournamentId }))} />
        )}
        <Choice label="Start the tournament" variant="primary" may={you.start} sending={sending} onChoose={() => send(() => start({ tournamentId }))} note={START_WORDS} />
      </div>
    </section>
  );
}

/** Where a match stands, in a word or two. */
function standsAt(fixture: Fixture, state: Tournament["state"]): string {
  if (fixture.status === "conceded") return "Given up";
  if (fixture.result) return fixture.result.winnerId === null ? "No winner" : "Finished";
  if (fixture.status === "playing") return "Being played";
  if (fixture.status === "drafting") return "Picking teams";
  return state === "running" ? "To play" : "Not played";
}

/** Who has pressed Ready, while it still counts. */
function readyNow(ready: Fixture["ready"], now: number): string | null {
  if (!ready || hasPassed(ready.until, now)) return null;
  const left = `${secondsLeft(ready.until, now)} s`;
  return ready.yours ? `${left} left` : `${ready.displayName} waits, ${left}`;
}

/** One match, with what the player may do about it when it is theirs and not over. */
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
  const { result } = fixture;
  const toPlay = view.state === "running" && fixture.yours && result === null;
  // Pressed, and still counting. When the minute is over the button is there to be pressed again.
  const youWait = fixture.ready !== null && fixture.ready.yours && !hasPassed(fixture.ready.until, now);

  return (
    <li className={cx("anc-pv-match", fixture.stage === "final" && "anc-pv-match--final")} data-yours={toPlay || undefined}>
      <p className="anc-sr-only">
        {fixtureName(fixture)}. {fixture.yours && "This match is yours. "}
        {fixtureWords(fixture, view.state)}
      </p>
      <div className="anc-pv-match__line" aria-hidden="true">
        {fixture.players.map((player, index) => (
          <span key={`${player.playerId}-${index}`} data-won={(result && result.winnerId === player.playerId) || undefined} data-lost={(result && result.winnerId !== player.playerId) || undefined}>
            <Crest name={player.displayName} foe={index === 1} />
            <b>{player.displayName}</b>
          </span>
        ))}
        <small>
          {fixture.stage === "final" && (
            <strong>
              <PixelIcon name="crown" scale={1} /> Final
            </strong>
          )}
          {(result === null && readyNow(fixture.ready, now)) || standsAt(fixture, view.state)}
        </small>
      </div>
      {toPlay && (
        <div className="anc-pv-match__do">
          <Choice
            label={youWait ? `Waiting for ${other}` : "Ready"}
            variant="primary"
            may={startNow(fixture.start, opponent, now)}
            sending={sending || youWait}
            onChoose={() => send(() => startMatch(which))}
            note={readyWords(fixture.ready, other, view.readySeconds, now)}
            quietly="note"
          />
          <Choice
            label="Concede"
            may={fixture.concede}
            sending={sending}
            onChoose={() => send(() => concede(which))}
            note={concedeWarning(other)}
            quietly="all"
            sure={{ question: `${sureWords("Conceding")} It counts as a loss for you and a win for ${other}.`, yes: "Yes, concede" }}
          />
        </div>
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
  // Before the first match is over everybody is level, which says nothing.
  const ties = view.standings.some((row) => row.played > 0) ? tieWords(view.standings, view.groupStageComplete, view.fixtures) : [];
  const note = noGroupStage ? NO_GROUP_STAGE : view.state === "finished" ? FINAL_ORDER : GROUP_NUMBERS;
  return (
    <div className="anc-pv-played">
      <section aria-label="Matches">
        <h3 className="anc-orn">Matches</h3>
        {/* The server's own order: the group stage, then the final. */}
        <ul className="anc-pv-matches">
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
        {waiting && <p className="anc-pv-small">{waiting}</p>}
      </section>
      <section aria-label={view.state === "finished" ? "Final standings" : "Standings"}>
        <h3 className="anc-orn">{view.state === "finished" ? "Final standings" : "Standings"}</h3>
        <Standings rows={view.standings} note={note} ties={ties} />
      </section>
    </div>
  );
}

function Cancelling({ view, sending, send }: Sending & { view: Tournament }) {
  const voteToCancel = useMutation(api.tournaments.voteToCancel);
  const takeBackVote = useMutation(api.tournaments.takeBackVote);
  const { tournamentId, you } = view;
  return (
    <More title="Cancel the tournament">
      <p>{cancelWords(view.cancel)}</p>
      {you.takeBackVote.allowed ? (
        <Choice label="Take back my vote" may={you.takeBackVote} sending={sending} onChoose={() => send(() => takeBackVote({ tournamentId }))} />
      ) : (
        <Choice label="Vote to cancel" variant="danger" may={you.voteToCancel} sending={sending} onChoose={() => send(() => voteToCancel({ tournamentId }))} />
      )}
    </More>
  );
}

function Past({ past }: { past: readonly PastTournament[] | null | undefined }) {
  if (!past || past.length === 0) return null;
  return (
    <More title="Past tournaments">
      {past.map((each) => (
        <section key={each.tournamentId} className="anc-pv-past" data-state={each.state}>
          <p>{pastWords(each)}</p>
          {each.standings.length > 0 && (
            // With no group match played by anyone, there was no group stage.
            <Standings
              rows={each.standings}
              note={each.standings.every((row) => row.played === 0) ? NO_GROUP_STAGE : FINAL_ORDER}
              ties={tieWords(each.standings, true)}
            />
          )}
        </section>
      ))}
    </More>
  );
}

/** The tournament (#134, #176). `now` is the browser's clock. */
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
    <div className="anc-pv-tourney">
      <p role="status" className="anc-pv-message">
        {message}
      </p>
      {view === undefined && <p className="anc-pv-empty">Loading…</p>}
      {view === null && <p className="anc-pv-empty">There has not been a tournament yet.</p>}
      {view && !active && (
        <section className="anc-pv-champion" data-won={Boolean(view.champion) || undefined}>
          {view.champion && (
            <span className="anc-pv-champion__crest" aria-hidden="true">
              <PixelIcon name="crown" scale={3} />
              <Crest name={view.champion.displayName} big />
            </span>
          )}
          <h2>{view.champion ? `Champion: ${view.champion.displayName}` : "The last tournament was cancelled"}</h2>
          <p className="anc-pv-small">{endedWords(view)}</p>
        </section>
      )}
      {view !== undefined && !active && <OpenOne opening={opening} sending={sending} send={send} />}
      {view?.state === "open" && <Joining view={view} sending={sending} send={send} />}
      {view && view.startedAt !== null && <Played view={view} now={now} sending={sending} send={send} />}
      <div className="anc-pv-mores">
        <More title="How a tournament works">
          <ul>
            {FORMAT_WORDS.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </More>
        {view && active && <Cancelling view={view} sending={sending} send={send} />}
        <Past past={past} />
      </div>
    </div>
  );
}
