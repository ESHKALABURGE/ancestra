import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { ConfirmButton } from "./ConfirmButton";
import { creatureName } from "./creatureName";
import type { FeedEntry } from "./FeedScreen";
import { durationWords } from "./hatchTime";
import { serverNow } from "./serverTime";
import { when } from "./when";

/** What is said about the entry before it goes. */
type Entry = Pick<FeedEntry, "id" | "task" | "xp" | "energy">;

/** Asked before an entry is removed: what goes, and that energy already spent is still owed. */
export const removeSureWords = ({ xp, energy }: Pick<Entry, "xp" | "energy">) =>
  energy > 0
    ? `Are you sure? You lose the ${xp} XP and ${energy} energy it gave. Any of that energy you already spent comes off what you earn next.`
    : `Are you sure? You lose the ${xp} XP it gave.`;

/** "Alder", "Alder and Birch", "Alder, Birch and Cedar". */
const listed = new Intl.ListFormat("en-GB");

type RemovalEffects = NonNullable<FunctionReturnType<typeof api.tasks.removalEffects>>;

/** What else removing an entry does, one sentence each. Empty when it only takes back what the entry gave. */
export function removalEffectsWords({ alsoRemoves = [], closes, locks, stopsEggs }: RemovalEffects, now: number): string[] {
  const lines = alsoRemoves.map(({ task, xp }) => `“${task}” goes too, with its ${xp} XP.`);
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

export interface RemoveEntryProps {
  entry: Entry;
  sending: boolean;
  onRemove: () => void;
  /** Told when the player decides against it. */
  onGoBack?: () => void;
  /** Starts with the question, where the press that led here was the first one already. */
  asking?: boolean;
}

/** The button that removes an entry. The first press looks up what that would do, and says it before asking to confirm. */
export function RemoveEntry({ entry, sending, onRemove, onGoBack, asking }: RemoveEntryProps) {
  const [asked, setAsked] = useState(asking ?? false);
  const effects = useQuery(api.tasks.removalEffects, asked ? { entryId: entry.id } : "skip");
  const waiting = effects === undefined;
  const question = [removeSureWords(entry), ...(effects ? removalEffectsWords(effects, serverNow()) : [])].join(" ");
  return (
    <ConfirmButton
      label="Remove log"
      spokenName={`Remove log: ${entry.task}`}
      question={waiting ? "Checking what you would lose…" : question}
      yes="Yes, remove it"
      variant="danger"
      disabled={sending}
      waiting={waiting}
      onAsk={() => setAsked(true)}
      onConfirm={onRemove}
      onGoBack={onGoBack}
      asking={asking}
    />
  );
}
