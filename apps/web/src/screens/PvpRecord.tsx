import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Chevron } from "../ui-kit";
import { Bolt, Crest } from "./PvpBits";
import { againstWords, contestWords, totalWords, versus, type RecordContest } from "./pvpWords";

const RESULTS: Record<RecordContest["result"], string> = { win: "Won", loss: "Lost", none: "No winner" };

/** "15 Jan", on the player's own calendar. */
const shortDay = (moment: number) => new Date(moment).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/**
 * A player's record: wins and losses, the same against each other player, and the last contests, all as the server
 * counted them (docs/design/pvp.md 2.6, #131). It opens on the player's own, and pressing another player shows theirs.
 * `startWith` is the player whose record to open on, and `onMap` opens the skill map of the one shown.
 */
export function PvpRecord({ startWith = null, onMap }: { startWith?: string | null; onMap?: (playerId: string) => void }) {
  const [lookingAt, setLookingAt] = useState(startWith);
  const mine = useQuery(api.record.mine);
  const theirs = useQuery(api.record.ofPlayer, lookingAt ? { playerId: lookingAt } : "skip");
  const record = lookingAt ? theirs : mine;

  if (record === undefined) return <p className="anc-pv-empty">Loading…</p>;
  if (record === null) {
    return (
      <div className="anc-pv-empty">
        <p>That record cannot be shown.</p>
        {lookingAt !== null && <Button onClick={() => setLookingAt(null)}>Back to your record</Button>}
      </div>
    );
  }

  return (
    <section className="anc-pv-record" aria-label={record.yours ? "Your record" : `${record.player.displayName}'s record`}>
      <header className="anc-pv-record__head">
        {!record.yours && (
          <button type="button" className="anc-round" aria-label="Back to your record" onClick={() => setLookingAt(null)}>
            <Chevron to="left" />
          </button>
        )}
        <Crest name={record.player.displayName} foe={!record.yours} big />
        <h2>{record.player.displayName}</h2>
        <p className="anc-sr-only">{totalWords(record)}</p>
        <p className="anc-pv-score" aria-hidden="true">
          <span>
            <b>{record.total.wins}</b> won
          </span>
          <span>
            <b>{record.total.losses}</b> lost
          </span>
        </p>
      </header>
      {!record.yours && onMap && (
        <div className="anc-pv-record__map">
          <Button variant="secondary" onClick={() => onMap(record.player.playerId)}>
            Skill map
          </Button>
        </div>
      )}
      {record.against.length > 0 && (
        <div className="anc-pv-players" role="group" aria-label="Against each player">
          {record.against.map((row) => {
            const isYou = row.playerId === mine?.player.playerId;
            return (
              // The player who is reading leads back to their own record.
              <button key={row.playerId} type="button" className="anc-pv-player anc-pv-player--row" onClick={() => setLookingAt(isYou ? null : row.playerId)}>
                <Crest name={row.displayName} foe={!isYou} />
                <b aria-hidden="true">{row.displayName}</b>
                <span className="anc-pv-tally" aria-hidden="true">
                  {row.wins} : {row.losses}
                </span>
                <span className="anc-sr-only">
                  {againstWords(row)} {isYou ? "See your record" : `See ${row.displayName}'s record`}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <h3 className="anc-orn">Last matches</h3>
      {record.recent.length === 0 ? (
        <p className="anc-pv-empty">No finished matches yet.</p>
      ) : (
        <ol className="anc-pv-list">
          {record.recent.map((contest) => (
            <li key={`${contest.endedAt} ${contest.opponent.playerId}`} data-result={contest.result}>
              <span className="anc-sr-only">{contestWords(contest, record)}</span>
              <b aria-hidden="true">{RESULTS[contest.result]}</b>
              <span aria-hidden="true">
                {contest.opponent.displayName}
                {contest.how !== "played" && <small>given up</small>}
              </span>
              <span aria-hidden="true">{versus(contest.size)}</span>
              <span aria-hidden="true">{contest.wager > 0 && <Bolt>{contest.wager}</Bolt>}</span>
              <time aria-hidden="true">{shortDay(contest.endedAt)}</time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
