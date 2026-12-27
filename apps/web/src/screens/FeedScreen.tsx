import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { Badge, Card } from "../ui-kit";
import { ConfirmButton } from "./ConfirmButton";
import { SKILL_NAMES } from "./TasksScreen";
import { useSending } from "./useSending";

export type FeedEntry = NonNullable<FunctionReturnType<typeof api.feed.latest>>[number];

const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Asked before an entry is removed: what goes, and that energy already spent is still owed. */
export const removeSureWords = ({ xp, energy }: Pick<FeedEntry, "xp" | "energy">) =>
  energy > 0
    ? `Are you sure? You lose the ${xp} XP and ${energy} energy it gave. Any of that energy you already spent comes off what you earn next.`
    : `Are you sure? You lose the ${xp} XP it gave.`;

/** Everyone's ticks, plainly. Jasper styles it later (#90); objections come with Jason's cards. */
export function FeedScreen() {
  const feed = useQuery(api.feed.latest);
  const remove = useMutation(api.tasks.remove);
  const { message, sending, send } = useSending();
  if (!feed) return <Card>Loading…</Card>;
  return (
    <Card title="What everyone did">
      <p role="status">{message}</p>
      {feed.length === 0 && <p>Nobody has ticked anything yet.</p>}
      <ul>
        {feed.map((entry) => (
          <li key={entry.id}>
            <strong>{entry.who}</strong>: {entry.task} ({SKILL_NAMES[entry.lifeSkillId]}){" "}
            {entry.removed ? <Badge>Removed</Badge> : <Badge tone="level">+{entry.xp} XP</Badge>}{" "}
            <time>{when.format(entry.loggedAt)}</time>{" "}
            {entry.mine && !entry.removed && (
              <ConfirmButton
                label="Remove"
                spokenName={`Remove ${entry.task}`}
                question={removeSureWords(entry)}
                yes="Yes, remove it"
                variant="danger"
                disabled={sending}
                onConfirm={() => send(() => remove({ entryId: entry.id }), `Removed: ${entry.task}.`)}
              />
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
