import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Card } from "../ui-kit";
import { SKILL_NAMES } from "./TasksScreen";

const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Everyone's ticks, plainly. Jasper styles it later (#90); objections come with Jason's cards. */
export function FeedScreen() {
  const feed = useQuery(api.feed.latest);
  if (!feed) return <Card>Loading…</Card>;
  return (
    <Card title="What everyone did">
      {feed.length === 0 && <p>Nobody has ticked anything yet.</p>}
      <ul>
        {feed.map((entry) => (
          <li key={entry.id}>
            <strong>{entry.who}</strong>: {entry.task} ({SKILL_NAMES[entry.lifeSkillId]}){" "}
            <Badge tone="level">+{entry.xp} XP</Badge> <time>{when.format(entry.loggedAt)}</time>
          </li>
        ))}
      </ul>
    </Card>
  );
}
