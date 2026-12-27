import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card } from "../ui-kit";
import { AskText } from "./AskText";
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

/** Everyone's ticks and the objections to them, plainly. Jasper styles it later (#90). */
export function FeedScreen() {
  const feed = useQuery(api.feed.latest);
  const remove = useMutation(api.tasks.remove);
  const object = useMutation(api.objections.object);
  const withdraw = useMutation(api.objections.withdraw);
  const reply = useMutation(api.objections.reply);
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
            {entry.canObject && (
              <AskText
                label="Object"
                spokenName={`Object to ${entry.task} by ${entry.who}`}
                question="Why do you object? Everyone will see this."
                yes="Send objection"
                disabled={sending}
                onSend={(reason) => send(() => object({ entryId: entry.id, reason }), "Your objection was sent.")}
              />
            )}
            {entry.objections.length > 0 && (
              <ul aria-label={`Objections to ${entry.task} by ${entry.who}`}>
                {entry.objections.map((one) => (
                  <li key={one.id}>
                    <Badge tone="danger">Objection</Badge> <strong>{one.who}</strong>: {one.reason}{" "}
                    {one.mine && !entry.removed && (
                      <Button
                        size="small"
                        disabled={sending}
                        aria-label={`Withdraw your objection to ${entry.task} by ${entry.who}`}
                        onClick={() => send(() => withdraw({ objectionId: one.id }), "Your objection was withdrawn.")}
                      >
                        Withdraw
                      </Button>
                    )}
                    {entry.mine && !entry.removed && one.reply === null && (
                      <AskText
                        label="Reply"
                        spokenName={`Reply to ${one.who} about ${entry.task}`}
                        question="Your reply. Everyone will see this, and you can only send one."
                        yes="Send reply"
                        disabled={sending}
                        onSend={(text) => send(() => reply({ objectionId: one.id, text }), "Your reply was sent.")}
                      />
                    )}
                    {one.reply !== null && (
                      <p>
                        <strong>{entry.who}</strong> replied: {one.reply}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
