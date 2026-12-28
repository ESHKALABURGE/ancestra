import { useMutation, useQuery } from "convex/react";
import { Fragment, useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card, PixelIcon } from "../ui-kit";
import { ConfirmButton } from "./ConfirmButton";
import { useTournamentScreenStyles } from "./tournamentScreenStyles";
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

// Grand Season Championship Shrine (cards #133, #134, #176, docs/design/pvp.md section 3, screen 10).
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

/** Crisp 16-bit sunlit golden trophy emblem for the Championship Plaque (pure visual SVG, zero text). */
function PixelTrophyEmblem() {
  return (
    <span className="anc-pvp-trophy" aria-hidden="true">
      <svg width="40" height="40" viewBox="0 0 16 16" shapeRendering="crispEdges" focusable="false">
        <rect x="4" y="2" width="8" height="6" fill="#F2B33D" />
        <rect x="5" y="2" width="6" height="2" fill="#FFE17D" />
        <rect x="2" y="3" width="2" height="3" fill="#C98A1B" />
        <rect x="12" y="3" width="2" height="3" fill="#C98A1B" />
        <rect x="5" y="8" width="6" height="2" fill="#C98A1B" />
        <rect x="7" y="10" width="2" height="2" fill="#F2B33D" />
        <rect x="4" y="12" width="8" height="2" fill="#A36A12" />
        <rect x="3" y="14" width="10" height="1" fill="#1E172E" />
        <rect x="7" y="4" width="2" height="2" fill="#FFFFFF" />
      </svg>
    </span>
  );
}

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
    <p className="anc-pvp-choice-row">
      {sure ? (
        <ConfirmButton variant={variant} label={label} {...sure} disabled={disabled} onConfirm={onChoose} />
      ) : (
        <Button variant={variant} disabled={disabled} onClick={onChoose}>
          {label}
        </Button>
      )}{" "}
      <span>{may.reason ?? note}</span>
    </p>
  );
}

function rankCellClass(position: number): string {
  if (position === 1) return "anc-pvp-rank-cell anc-pvp-rank-1";
  if (position === 2) return "anc-pvp-rank-cell anc-pvp-rank-2";
  if (position === 3) return "anc-pvp-rank-cell anc-pvp-rank-3";
  return "anc-pvp-rank-cell";
}

function Standings({ rows, note, ties }: { rows: readonly StandingRow[]; note: string; ties: readonly string[] }) {
  return (
    <>
      <div className="anc-pvp-table-wrap">
        <table className="anc-pvp-table">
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
                {standingCells(row).map((cell, index) => {
                  const cellClass =
                    index === 0
                      ? rankCellClass(row.position)
                      : index === 1
                        ? "anc-pvp-player-cell"
                        : index === 5
                          ? "anc-pvp-points-cell"
                          : undefined;
                  return (
                    <td key={STANDING_HEADINGS[index]} className={cellClass}>
                      {cell}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="anc-pvp-table-notes">
        <p>{note}</p>
        {ties.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </>
  );
}

/** The form to open a tournament, or the server's reason why the player cannot. */
function OpenOne({ opening, sending, send }: Sending & { opening: Opening | null | undefined }) {
  const open = useMutation(api.tournaments.open);
  const [chosen, setChosen] = useState<number>();
  const size = opening?.sizes.find((offered) => offered === chosen) ?? opening?.sizes[0];
  return (
    <Card title="Open a tournament" tone={opening?.open.allowed ? "highlight" : "parchment"}>
      {!opening && <p>Loading…</p>}
      {opening && !opening.open.allowed && <p className="anc-pvp-muted">You cannot open a tournament right now. {opening.open.reason}</p>}
      {opening?.open.allowed && size !== undefined && (
        <div className="anc-pvp-form">
          <p className="anc-pvp-field">
            <label htmlFor="tournament-size">Match size</label>{" "}
            <span className="anc-pvp-field__row">
              <select id="tournament-size" value={size} onChange={(event) => setChosen(Number(event.target.value))}>
                {opening.sizes.map((offered) => (
                  <option key={offered} value={offered}>
                    {versus(offered)}
                  </option>
                ))}
              </select>{" "}
              <span className="anc-pvp-note">{OPENING_WORDS}</span>
            </span>
          </p>
          <p className="anc-pvp-actions">
            <Button variant="primary" disabled={sending} onClick={() => send(() => open({ size }))}>
              Open tournament
            </Button>{" "}
            <span className="anc-pvp-note">
              It can have {opening.fewestEntrants} to {opening.mostEntrants} players.
            </span>
          </p>
        </div>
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
    <Card title="Open for joining" tone="highlight">
      {joinedWords(view).map((line) => (
        <p key={line} className="anc-tourney-join-copy">
          {line}
        </p>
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

function fixtureStatusBadge(fixture: Fixture, state: Tournament["state"]): { label: string; tone: "info" | "success" | "danger" | "neutral" | "energy" } {
  if (fixture.status === "conceded") return { label: "Conceded", tone: "danger" };
  if (fixture.status === "finished" || fixture.result !== null) return { label: "Finished", tone: "success" };
  if (fixture.status === "playing") return { label: "Live", tone: "info" };
  if (fixture.status === "drafting") return { label: "Drafting", tone: "energy" };
  return { label: state === "running" ? "Ready" : "Unplayed", tone: "neutral" };
}

/** One match fixture card, with what the player may do about it when it is theirs and not over. */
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
  const statusBadge = fixtureStatusBadge(fixture, view.state);
  const isLive = fixture.status === "drafting" || fixture.status === "playing";
  const isDone = fixture.result !== null || fixture.status === "finished" || fixture.status === "conceded";

  return (
    <li
      className={`anc-pvp-fixture ${fixture.stage === "final" ? "anc-pvp-fixture--final" : "anc-pvp-fixture--group"} ${fixture.yours ? "anc-pvp-fixture--yours" : ""} ${isLive ? "anc-pvp-fixture--live" : ""} ${isDone ? "anc-pvp-fixture--done" : ""}`}
    >
      <p className="anc-pvp-fixture__head">
        <strong>{fixtureName(fixture)}.</strong> {fixture.yours && "This match is yours. "}
        {fixtureWords(fixture, view.state)}
      </p>
      <div className="anc-pvp-fixture__badges">
        <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
        <Badge tone={fixture.stage === "final" ? "ex" : "level"}>{fixture.stage === "final" ? "Final" : "Group"}</Badge>
        {fixture.yours && <Badge tone="energy">Your match</Badge>}
      </div>
      <div className="anc-tourney-matchup" aria-hidden="true">
        {fixture.players.map((player, index) => {
          const isWinner = fixture.result?.winnerId === player.playerId;
          return (
            <Fragment key={`${player.playerId}-${index}`}>
              {index > 0 && <span className="anc-tourney-matchup__vs">vs</span>}
              <span className={`anc-tourney-contender${isWinner ? " anc-tourney-contender--winner" : ""}`}>{player.displayName}</span>
            </Fragment>
          );
        })}
      </div>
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
        <ul className="anc-pvp-fixtures">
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
        {waiting && <p className="anc-pvp-note">{waiting}</p>}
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
    <Card tone="stone" title="Cancel the tournament">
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
      {past?.length === 0 && <p className="anc-pvp-muted">None yet.</p>}
      {past?.map((each) => (
        <div key={each.tournamentId} className={`anc-pvp-past-entry anc-pvp-past-entry--${each.state}`}>
          <p className="anc-pvp-past-entry__title">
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

/** Grand Season Championship Shrine (#134, #176). `now` is the browser's clock. */
export function PvpTournament({ now }: { now: number }) {
  useTournamentScreenStyles();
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
    <div className="anc-pvp-stack anc-tourney-screen">
      <p role="status" className="anc-pvp-status-toast">
        {message}
      </p>
      <Card className="anc-pvp-tourney-banner" title="How a tournament works">
        <div className="anc-pvp-tourney-rules">
          <span className="anc-pvp-tourney-crest" aria-hidden="true">
            <PixelIcon name="crown" scale={2} />
          </span>
          <div className="anc-pvp-tourney-rules__text">
            {FORMAT_WORDS.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
      </Card>
      {view === undefined && <Card title="Tournament">Loading…</Card>}
      {view === null && (
        <Card title="Tournament">
          <p className="anc-pvp-muted">There has not been a tournament yet.</p>
        </Card>
      )}
      {view && !active && (
        <Card
          tone={view.champion ? "highlight" : "stone"}
          className={view.champion ? "anc-pvp-champion-plaque" : undefined}
          title={view.champion ? `Champion: ${view.champion.displayName}` : "The last tournament was cancelled"}
        >
          <div className="anc-pvp-champion-plaque__inner">
            {view.champion && <PixelTrophyEmblem />}
            <p>{endedWords(view)}</p>
          </div>
        </Card>
      )}
      {view !== undefined && !active && <OpenOne opening={opening} sending={sending} send={send} />}
      {view?.state === "open" && <Joining view={view} sending={sending} send={send} />}
      {view && view.startedAt !== null && <Played view={view} now={now} sending={sending} send={send} />}
      {view && active && <Cancelling view={view} sending={sending} send={send} />}
      <Past past={past} />
    </div>
  );
}
