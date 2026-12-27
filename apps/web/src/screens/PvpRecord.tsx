import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Card } from "../ui-kit";
import { againstWords, contestWords, totalWords } from "./pvpWords";

/**
 * A plain win and loss record: the totals, a row against each other player and the most recent contests in
 * words, all as the server counted them (docs/design/pvp.md 2.6). It opens on the player's own record, and a
 * button beside each other player shows theirs. `startWith` is the player whose record to open on.
 */
export function PvpRecord({ startWith = null }: { startWith?: string | null }) {
  const [lookingAt, setLookingAt] = useState(startWith);
  const mine = useQuery(api.record.mine);
  const theirs = useQuery(api.record.ofPlayer, lookingAt ? { playerId: lookingAt } : "skip");
  const record = lookingAt ? theirs : mine;
  const backToMine = lookingAt !== null && (
    <p>
      <Button size="small" onClick={() => setLookingAt(null)}>
        Back to your record
      </Button>
    </p>
  );

  if (record === undefined) return <Card title="Record">Loading…</Card>;
  if (record === null) {
    return (
      <Card title="Record">
        <p>That record cannot be shown.</p>
        {backToMine}
      </Card>
    );
  }
  return (
    <Card title={record.yours ? "Your record" : `${record.player.displayName}'s record`}>
      <p>
        <strong>{totalWords(record)}</strong> Every finished match counts, forfeits and matches with no wager included.
      </p>
      {record.against.map((row) => (
        <p key={row.playerId}>
          {againstWords(row)}{" "}
          {/* The row for the player who is reading leads back to their own record. */}
          <Button size="small" onClick={() => setLookingAt(row.playerId === mine?.player.playerId ? null : row.playerId)}>
            {row.playerId === mine?.player.playerId ? "See your record" : `See ${row.displayName}'s record`}
          </Button>
        </p>
      ))}
      <p>
        <strong>Most recent contests</strong>
      </p>
      {record.recent.length === 0 ? (
        <p>No finished contests yet.</p>
      ) : (
        <ol>
          {record.recent.map((contest) => (
            <li key={`${contest.endedAt} ${contest.opponent.playerId}`}>{contestWords(contest, record)}</li>
          ))}
        </ol>
      )}
      {!record.yours && backToMine}
    </Card>
  );
}
