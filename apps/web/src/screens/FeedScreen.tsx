import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card, initialOf, PixelIcon } from "../ui-kit";
import { AskText } from "./AskText";
import { ConfirmButton } from "./ConfirmButton";
import { CorePixelIcon, LIFE_SKILL_GUILD_META } from "./coreScreenStyles";
import { creatureName } from "./creatureName";
import { durationWords } from "./hatchTime";
import { SKILL_NAMES } from "./TasksScreen";
import { useSending } from "./useSending";
import { when } from "./when";

export type FeedEntry = NonNullable<FunctionReturnType<typeof api.feed.latest>>[number];

/** Deterministic avatar crest colour slot (0..5) spread cleanly across similar names (e.g. Jasper/Justin/Jason). */
function crestToneIndex(name: string): number {
  let hash = 2166136261;
  for (let i = 0; i < name.length; i += 1) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 6;
}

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

/** Town Noticeboard / Guild Chronicle showing everyone's real-life deeds and honesty notices (D-11, D-12, #90). */
export function FeedScreen() {
  const feed = useQuery(api.feed.latest);
  const remove = useMutation(api.tasks.remove);
  const object = useMutation(api.objections.object);
  const withdraw = useMutation(api.objections.withdraw);
  const reply = useMutation(api.objections.reply);
  const { message, sending, send } = useSending();

  if (!feed) {
    return (
      <div className="anc-core-stack">
        <Card className="anc-core-loading-card">
          <span className="anc-core-loading-card__crest" aria-hidden="true">
            <PixelIcon name="feed" scale={2} />
          </span>
          <p className="anc-core-loading-card__text" role="status">
            Loading…
          </p>
        </Card>
      </div>
    );
  }

  const travelerCount = new Set(feed.map((entry) => entry.who)).size;

  return (
    <div className="anc-core-stack">
      <Card tone="parchment" className="anc-core-chronicle" aria-label="Adventure Chronicle">
        <header className="anc-core-chronicle__header">
          <div>
            <span className="anc-core-chronicle__eyebrow">
              <PixelIcon name="feed" scale={1} />
              <span>GUILD CHRONICLE &bull; TOWN NOTICEBOARD</span>
            </span>
            <h2 className="anc-core-chronicle__title">Adventure Chronicle</h2>
            <p className="anc-core-chronicle__subtitle">What everyone did across the five real-life guilds</p>
          </div>
          <div className="anc-core-chronicle__stats">
            <Badge tone="energy">
              {feed.length} {feed.length === 1 ? "deed" : "deeds"}
            </Badge>
            <Badge tone="neutral">
              {travelerCount} {travelerCount === 1 ? "traveler" : "travelers"}
            </Badge>
          </div>
        </header>

        <div className="anc-core-chronicle__body">
          <p role="status" className={message ? "anc-core-status-banner anc-core-chronicle__status" : "anc-sr-only"}>
            {message}
          </p>

          {feed.length === 0 ? (
            <div className="anc-core-chronicle__empty">
              <span className="anc-core-chronicle__empty-crest" aria-hidden="true">
                <CorePixelIcon name="scroll" scale={2} />
              </span>
              <h3 className="anc-core-chronicle__empty-title">The Chronicle Awaits Its First Deed</h3>
              <p className="anc-core-chronicle__empty-copy">Nobody has ticked anything yet.</p>
              <p className="anc-core-chronicle__empty-hint">
                Complete a real-life quest on the Tasks board to seal the first entry on the town noticeboard.
              </p>
            </div>
          ) : (
            <ol className="anc-core-timeline">
              {feed.map((entry) => {
                const guildMeta = LIFE_SKILL_GUILD_META[entry.lifeSkillId];
                const toneIdx = crestToneIndex(entry.who);
                const isoTime = Number.isFinite(entry.loggedAt) ? new Date(entry.loggedAt).toISOString() : undefined;
                const canRemove = entry.mine && !entry.removed;
                const hasActions = canRemove || entry.canObject;

                return (
                  <li
                    key={entry.id}
                    className={`anc-core-entry anc-core-entry--${entry.lifeSkillId}${entry.removed ? " anc-core-entry--removed" : ""}`}
                  >
                    <span
                      className={`anc-core-avatar-crest anc-core-avatar-crest--${toneIdx}`}
                      aria-hidden="true"
                      title={entry.who}
                    >
                      {initialOf(entry.who)}
                    </span>
                    <article className="anc-core-entry__card">
                      <div className="anc-core-entry__top">
                        <strong className="anc-core-entry__who">{entry.who}</strong>
                        <time className="anc-core-entry__time" dateTime={isoTime}>
                          {when.format(entry.loggedAt)}
                        </time>
                      </div>

                      <div className="anc-core-entry__body">
                        <div className="anc-core-entry__deed">
                          <p className="anc-core-entry__task">{entry.task}</p>
                          <span className="anc-core-skill-pill">
                            <CorePixelIcon name={guildMeta.glyph} scale={1} />
                            <span>({SKILL_NAMES[entry.lifeSkillId]})</span>
                          </span>
                        </div>
                        {entry.removed ? (
                          <Badge className="anc-core-removed-badge">Removed</Badge>
                        ) : (
                          <Badge tone="level" className="anc-core-xp-ribbon">
                            <CorePixelIcon name="xp" scale={1} />
                            <span>+{entry.xp} XP</span>
                          </Badge>
                        )}
                      </div>

                      {hasActions && (
                        <div className="anc-core-entry__actions">
                          {canRemove && (
                            <div className="anc-core-honesty-control">
                              <RemoveEntry
                                entry={entry}
                                sending={sending}
                                onRemove={() => send(() => remove({ entryId: entry.id }), `Removed: ${entry.task}.`)}
                              />
                            </div>
                          )}
                          {entry.canObject && (
                            <div className="anc-core-honesty-control">
                              <AskText
                                label="Object"
                                spokenName={`Object to ${entry.task} by ${entry.who}`}
                                question="Why do you object? Everyone will see this."
                                yes="Send objection"
                                disabled={sending}
                                onSend={(reason) => send(() => object({ entryId: entry.id, reason }), "Your objection was sent.")}
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {entry.objections.length > 0 && (
                        <ul className="anc-core-objections" aria-label={`Objections to ${entry.task} by ${entry.who}`}>
                          {entry.objections.map((one) => {
                            const canWithdraw = one.mine && !entry.removed;
                            const canReply = entry.mine && !entry.removed && one.reply === null;

                            return (
                              <li key={one.id} className="anc-core-objection">
                                <div className="anc-core-objection__row">
                                  <div className="anc-core-objection__copy">
                                    <Badge tone="danger">Objection</Badge>{" "}
                                    <strong className="anc-core-objection__who">{one.who}</strong>: {one.reason}
                                  </div>
                                  {(canWithdraw || canReply) && (
                                    <div className="anc-core-objection__actions">
                                      {canWithdraw && (
                                        <Button
                                          size="small"
                                          disabled={sending}
                                          aria-label={`Withdraw your objection to ${entry.task} by ${entry.who}`}
                                          onClick={() => send(() => withdraw({ objectionId: one.id }), "Your objection was withdrawn.")}
                                        >
                                          Withdraw
                                        </Button>
                                      )}
                                      {canReply && (
                                        <div className="anc-core-honesty-control">
                                          <AskText
                                            label="Reply"
                                            spokenName={`Reply to ${one.who} about ${entry.task}`}
                                            question="Your reply. Everyone will see this, and you can only send one."
                                            yes="Send reply"
                                            disabled={sending}
                                            onSend={(text) => send(() => reply({ objectionId: one.id, text }), "Your reply was sent.")}
                                          />
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                                {one.reply !== null && (
                                  <p className="anc-core-objection__reply">
                                    <strong>{entry.who}</strong> replied: {one.reply}
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </Card>
    </div>
  );
}
