import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Card, PixelIcon } from "../ui-kit";
import { usePvpScreenStyles } from "./pvpScreenStyles";
import { againstWords, contestWords, totalWords } from "./pvpWords";

/**
 * Duelist Record Banner & Chronicle: totals with Win/Loss shield crests, head-to-head rival rows, and recent
 * contests in words, all as the server counted them (docs/design/pvp.md 2.6, #131). It opens on the player's
 * own record, and a button beside each other player shows theirs. `startWith` is the player whose record to open on.
 */
export function PvpRecord({ startWith = null }: { startWith?: string | null }) {
  usePvpScreenStyles();
  const [lookingAt, setLookingAt] = useState(startWith);
  const mine = useQuery(api.record.mine);
  const theirs = useQuery(api.record.ofPlayer, lookingAt ? { playerId: lookingAt } : "skip");
  const record = lookingAt ? theirs : mine;
  const backToMine = lookingAt !== null && (
    <p className="anc-pvp-actions">
      <Button size="small" onClick={() => setLookingAt(null)}>
        Back to your record
      </Button>
    </p>
  );

  if (record === undefined) return <Card title="Record">Loading…</Card>;
  if (record === null) {
    return (
      <Card title="Record">
        <p className="anc-pvp-muted">That record cannot be shown.</p>
        {backToMine}
      </Card>
    );
  }

  const totalContests = record.total.wins + record.total.losses;
  const winRate = totalContests === 0 ? "—" : `${Math.round((record.total.wins / totalContests) * 100)}%`;

  return (
    <Card className="anc-pvp-record" title={record.yours ? "Your record" : `${record.player.displayName}'s record`}>
      <p className="anc-pvp-record__summary">
        <strong>{totalWords(record)}</strong> Every finished match counts, forfeits and matches with no wager included.
      </p>
      <div className="anc-pvp-crests" aria-hidden="true">
        <div className="anc-pvp-crest anc-pvp-crest--win">
          <PixelIcon name="crown" scale={1} />
          <span className="anc-pvp-crest__num">{record.total.wins}</span>
          <span className="anc-pvp-crest__label">Wins</span>
        </div>
        <div className="anc-pvp-crest anc-pvp-crest--loss">
          <PixelIcon name="pvp" scale={1} />
          <span className="anc-pvp-crest__num">{record.total.losses}</span>
          <span className="anc-pvp-crest__label">Losses</span>
        </div>
        <div className="anc-pvp-crest anc-pvp-crest--gold">
          <PixelIcon name="sparkle" scale={1} />
          <span className="anc-pvp-crest__num">{winRate}</span>
          <span className="anc-pvp-crest__label">Win rate</span>
        </div>
      </div>
      {record.against.length > 0 && (
        <div className="anc-pvp-record__rivals">
          {record.against.map((row) => (
            <p key={row.playerId} className="anc-pvp-rival-row">
              <span>{againstWords(row)}</span>{" "}
              {/* The row for the player who is reading leads back to their own record. */}
              <Button size="small" onClick={() => setLookingAt(row.playerId === mine?.player.playerId ? null : row.playerId)}>
                {row.playerId === mine?.player.playerId ? "See your record" : `See ${row.displayName}'s record`}
              </Button>
            </p>
          ))}
        </div>
      )}
      <p className="anc-pvp-record__heading">
        <strong>Most recent contests</strong>
      </p>
      {record.recent.length === 0 ? (
        <p className="anc-pvp-muted">No finished contests yet.</p>
      ) : (
        <ol className="anc-pvp-record__list">
          {record.recent.map((contest) => (
            <li
              key={`${contest.endedAt} ${contest.opponent.playerId}`}
              className={`anc-pvp-record__item ${contest.result === "win" ? "anc-pvp-record__item--win" : contest.result === "loss" ? "anc-pvp-record__item--loss" : ""}`}
            >
              {contestWords(contest, record)}
            </li>
          ))}
        </ol>
      )}
      {!record.yours && backToMine}
    </Card>
  );
}
