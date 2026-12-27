import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card } from "../ui-kit";
import { AskText } from "./AskText";
import { ConfirmButton } from "./ConfirmButton";
import { creatureName } from "./creatureName";
import { durationWords } from "./hatchTime";
import { SKILL_NAMES } from "./TasksScreen";
import { useSending } from "./useSending";
import { when } from "./when";

export type FeedEntry = NonNullable<FunctionReturnType<typeof api.feed.latest>>[number];

/** Asked before an entry is removed: what goes, and that energy already spent is still owed. */
export const removeSureWords = ({ xp, energy }: Pick<FeedEntry, "xp" | "energy">) =>
  energy > 0
    ? `Are you sure? You lose the ${xp} XP and ${energy} energy it gave. Any of that energy you already spent comes off what you earn next.`
    : `Are you sure? You lose the ${xp} XP it gave.`;

/** "Alder", "Alder and Birch", "Alder, Birch and Cedar". */
const listed = new Intl.ListFormat("en-GB");

type RemovalEffects = NonNullable<FunctionReturnType<typeof api.tasks.removalEffects>>;

/** What else removing an entry does, one sentence each. Empty when it only takes back what the entry gave. */
export function removalEffectsWords({ closes, locks, stopsEggs }: RemovalEffects, now: number): string[] {
  const lines: string[] = [];
  if (closes) {
    const { region, forMs, movesTo, afterFight } = closes;
    lines.push(
      `You lose the level for ${region}, and you are in it. It closes to you for ${durationWords(forMs)}, until ${when.format(now + forMs)}, even if you earn the level back sooner.`,
      `${afterFight ? "When your fight is over, you" : "You"} will be moved to map ${movesTo.map.x + 1}, ${movesTo.map.y + 1} of ${movesTo.region}.`,
    );
  }
  for (const level of [...new Set(locks.map((creature) => creature.level))].sort((a, b) => a - b)) {
    const names = locks.filter((creature) => creature.level === level).map(creatureName);
    lines.push(`Locked until total level ${level}: ${listed.format(names)}.`);
  }
  if (locks.length > 0) lines.push("A locked creature leaves your team and cannot fight or breed. You keep it, and everything about it.");
  if (stopsEggs.length > 0) {
    const one = stopsEggs.length === 1;
    lines.push(
      `The ${one ? "egg" : "eggs"} in ${one ? "nest" : "nests"} ${listed.format(stopsEggs.map(String))} will stop hatching, and ${one ? "goes" : "go"} on once you have the level again.`,
    );
  }
  return lines;
}

/** The button that removes an entry. The first press looks up what that would do, and says it before asking to confirm. */
export function RemoveEntry({ entry, sending, onRemove, asking }: { entry: FeedEntry; sending: boolean; onRemove: () => void; asking?: boolean }) {
  const [asked, setAsked] = useState(asking ?? false);
  const effects = useQuery(api.tasks.removalEffects, asked ? { entryId: entry.id } : "skip");
  const waiting = effects === undefined;
  const question = [removeSureWords(entry), ...(effects ? removalEffectsWords(effects, Date.now()) : [])].join(" ");
  return (
    <ConfirmButton
      label="Remove"
      spokenName={`Remove ${entry.task}`}
      question={waiting ? "Checking what you would lose…" : question}
      yes="Yes, remove it"
      variant="danger"
      disabled={sending}
      waiting={waiting}
      onAsk={() => setAsked(true)}
      onConfirm={onRemove}
      asking={asking}
    />
  );
}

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
              <RemoveEntry entry={entry} sending={sending} onRemove={() => send(() => remove({ entryId: entry.id }), `Removed: ${entry.task}.`)} />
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
