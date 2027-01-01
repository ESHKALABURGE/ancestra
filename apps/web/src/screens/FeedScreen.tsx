import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { EntryPhoto, PhotoMark, photosOf } from "../photo/EntryPhoto";
import { Button, Loading, PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { AskText } from "./AskText";
import { ConfirmButton } from "./ConfirmButton";
import { CorePixelIcon } from "./coreScreenStyles";
import { creatureName } from "./creatureName";
import { FeedFilter, leavesOut, useFeedChoice } from "./FeedFilter";
import { FeedScreenStyles } from "./feedScreenStyles";
import { durationWords } from "./hatchTime";
import { Over } from "./Over";
import { FaceByName } from "./PlayerFace";
import { serverNow, useServerNow } from "./serverTime";
import { VisitMap } from "./SkillMapScreen";
import { SkillMedal } from "./SkillPicture";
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

/** The button that removes an entry. The first press looks up what that would do, and says it before asking to confirm. */
export function RemoveEntry({ entry, sending, onRemove, asking }: { entry: FeedEntry; sending: boolean; onRemove: () => void; asking?: boolean }) {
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
      asking={asking}
    />
  );
}

const clock = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });
const date = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" });
const DAY = 24 * 60 * 60 * 1000;

/** "Today", "Yesterday", or the date, on the calendar of the player who reads it. */
export function dayWords(at: number, now: number): string {
  const day = new Date(at).toDateString();
  if (day === new Date(now).toDateString()) return "Today";
  return day === new Date(now - DAY).toDateString() ? "Yesterday" : date.format(at);
}

/** The entries under the day they were logged, in the server's order. */
export function byDay(feed: readonly FeedEntry[], now: number): { day: string; entries: FeedEntry[] }[] {
  const days: { day: string; entries: FeedEntry[] }[] = [];
  for (const entry of feed) {
    const day = dayWords(entry.loggedAt, now);
    if (days.at(-1)?.day === day) days.at(-1)!.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }
  return days;
}

/** Whether there is more to an entry than its row: something to do with it, a photo, an objection to read in full, or somebody else's skill map. */
export const hasMore = (entry: FeedEntry) =>
  (entry.mine && !entry.removed && !entry.byItself) || entry.canObject || entry.objections.length > 0 || photosOf(entry).length > 0 || entry.playerId !== undefined;

const Time = ({ at }: { at: number }) => <time dateTime={new Date(at).toISOString()}>{clock.format(at)}</time>;

/** One entry as a row, with what was said about it in short. The row opens the entry if there is more to it. */
function Row({ entry, onOpen }: { entry: FeedEntry; onOpen: () => void }) {
  const { who, task, xp, removed, lifeSkillId, loggedAt, objections } = entry;
  const row = (
    <>
      <SkillMedal id={lifeSkillId} off={removed} />
      <span className="anc-fd-row__task">{task}</span>
      <span className="anc-fd-row__who">
        <FaceByName name={who} />
        <span>
          {who}, <Time at={loggedAt} />
        </span>
      </span>
      <span className="anc-fd-row__xp">{removed ? "Removed" : `+${xp} XP`}</span>
      <span className="anc-fd-row__more" aria-hidden="true">
        {hasMore(entry) && "···"}
      </span>
      {objections.map((one) => (
        <span key={one.id} className="anc-fd-row__said">
          <FaceByName name={one.who} />
          <span>
            {one.who}: {one.reason}
          </span>
        </span>
      ))}
    </>
  );
  const look = cx("anc-fd-row", removed && "anc-fd-row--removed");
  return hasMore(entry) ? (
    <button type="button" className={look} aria-haspopup="dialog" onClick={onOpen}>
      {row}
    </button>
  ) : (
    <div className={look}>{row}</div>
  );
}

export interface EntryPageProps {
  entry: FeedEntry;
  /** The place for its photo. */
  photo?: ReactNode;
  sending: boolean;
  onRemove: () => void;
  onObject: (reason: string) => void;
  onWithdraw: (objection: FeedEntry["objections"][number]) => void;
  onReply: (objection: FeedEntry["objections"][number], text: string) => void;
  /** Opens the skill map of whoever ticked it. */
  onMap?: () => void;
}

/** One entry in full: what it gave, what was said about it, and what this player can do. */
export function EntryPage({ entry, photo, sending, onRemove, onObject, onWithdraw, onReply, onMap }: EntryPageProps) {
  const { who, task, xp, energy, mine, removed, canObject, lifeSkillId, loggedAt, objections } = entry;
  return (
    <>
      <header className="anc-fd-entry__head">
        <SkillMedal id={lifeSkillId} off={removed} />
        <div>
          <h2>{task}</h2>
          <p className="anc-quiet">
            {who}, {dayWords(loggedAt, serverNow())}, <Time at={loggedAt} />
          </p>
        </div>
      </header>
      <p className="anc-fd-entry__gave">
        {removed ? (
          "Removed"
        ) : (
          <>
            <span>+{xp} XP</span>
            {energy > 0 && (
              <span>
                <PixelIcon name="energy" scale={1} />
                <span className="anc-sr-only">Energy </span>
                {energy}
              </span>
            )}
          </>
        )}
      </p>
      {photo}
      {objections.map((one) => (
        <section key={one.id} className="anc-fd-talk" aria-label={`Objection by ${one.who}`}>
          <p>
            <b>{one.who} objects</b>
            {one.reason}
          </p>
          {one.reply !== null && (
            <p className="anc-fd-talk__reply">
              <b>{who} replied</b>
              {one.reply}
            </p>
          )}
          {one.mine && !removed && (
            <Button disabled={sending} aria-label={`Withdraw your objection to ${task} by ${who}`} onClick={() => onWithdraw(one)}>
              Withdraw
            </Button>
          )}
          {mine && !removed && one.reply === null && (
            <AskText
              label="Reply"
              spokenName={`Reply to ${one.who} about ${task}`}
              question="Your reply. Everyone will see this, and you can only send one."
              yes="Send reply"
              disabled={sending}
              onSend={(text) => onReply(one, text)}
            />
          )}
        </section>
      ))}
      {canObject && (
        <AskText
          label="Object"
          spokenName={`Object to ${task} by ${who}`}
          question="Why do you object? Everyone will see this."
          yes="Send objection"
          disabled={sending}
          onSend={onObject}
        />
      )}
      {entry.playerId && onMap && (
        <Button variant="secondary" onClick={onMap}>
          {who}&rsquo;s skill map
        </Button>
      )}
      {mine && !removed && !entry.byItself && (
        <div className="anc-fd-entry__remove">
          <RemoveEntry entry={entry} sending={sending} onRemove={onRemove} />
        </div>
      )}
    </>
  );
}

/** Asks for more as soon as the end of the list comes near the screen. */
function NearTheEnd({ loading, onNear }: { loading: boolean; onNear: () => void }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const ask = useRef(onNear);
  ask.current = onNear;
  useEffect(() => {
    if (loading || !ref.current) return;
    if (typeof IntersectionObserver === "undefined") return ask.current();
    const watcher = new IntersectionObserver((seen) => seen.some((one) => one.isIntersecting) && ask.current(), { rootMargin: "700px" });
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [loading]);
  return (
    <p ref={ref} className="anc-fd-more" role="status">
      {loading && "Loading…"}
    </p>
  );
}

export interface FeedViewProps {
  feed: readonly FeedEntry[];
  now: number;
  onOpen: (id: FeedEntry["id"]) => void;
  /** Set while a filter is on: shows everything again. */
  onShowAll?: () => void;
  /** Another choice is on its way, and these are still the entries of the last one. */
  changing?: boolean;
  /** What stands at the end of the list while there is more of it. */
  end?: ReactNode;
}

/** What everyone did in real life, day by day. */
export function FeedView({ feed, now, onOpen, onShowAll, changing, end }: FeedViewProps) {
  if (feed.length === 0) {
    return (
      <div className="anc-pn anc-note">
        <CorePixelIcon name="scroll" scale={3} />
        <p>{onShowAll ? "Nothing like this yet." : "Nobody has ticked anything yet."}</p>
        {onShowAll && <Button onClick={onShowAll}>Show everything</Button>}
      </div>
    );
  }
  return (
    <div className="anc-pn anc-fd" aria-busy={changing || undefined}>
      {byDay(feed, now).map(({ day, entries }) => (
        <section key={day} aria-label={day}>
          <h2>{day}</h2>
          <ol>
            {entries.map((entry) => (
              <li key={entry.id}>
                <Row entry={entry} onOpen={() => onOpen(entry.id)} />
                <PhotoMark entry={entry} onOpen={() => onOpen(entry.id)} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      {end}
    </div>
  );
}

/** How many entries come at a time. */
const AT_ONCE = 25;

/**
 * Everyone's real-life ticks and what was said about them (D-11, D-12), a part at a time as the player goes down. What
 * is left out is left out by the server, so it is never only what was loaded already. `startWith` opens one entry at once.
 */
export function FeedScreen({ startWith = null, onRecords }: { startWith?: FeedEntry["id"] | null; onRecords?: () => void } = {}) {
  const [choice, choose] = useFeedChoice();
  const people = useQuery(api.feed.people);
  const { results, status, loadMore } = usePaginatedQuery(api.feed.page, { ...choice }, { initialNumItems: AT_ONCE });
  const coming = status === "LoadingFirstPage";
  // The entries of the last choice stay until those of the new one are here, so the page does not jump.
  const last = useRef<readonly FeedEntry[] | null>(null);
  if (!coming) last.current = results;
  const feed = last.current;
  const now = useServerNow();
  const remove = useMutation(api.tasks.remove);
  const object = useMutation(api.objections.object);
  const withdraw = useMutation(api.objections.withdraw);
  const reply = useMutation(api.objections.reply);
  const { message, sending, send } = useSending();
  const [open, setOpen] = useState<FeedEntry["id"] | null>(startWith);
  const [visiting, setVisiting] = useState<string | null>(null);
  if (!feed || !people) return <Loading />;
  if (visiting) return <VisitMap playerId={visiting} onLeave={() => setVisiting(null)} />;
  const entry = feed.find((one) => one.id === open);
  return (
    <>
      <FeedScreenStyles />
      <FeedFilter people={people} choice={choice} onChoose={choose} onRecords={onRecords} />
      <FeedView
        feed={feed}
        now={now}
        onOpen={setOpen}
        onShowAll={leavesOut(choice) ? () => choose({ oldestFirst: choice.oldestFirst }) : undefined}
        changing={coming}
        end={(status === "CanLoadMore" || status === "LoadingMore") && <NearTheEnd loading={status === "LoadingMore"} onNear={() => loadMore(AT_ONCE)} />}
      />
      {entry && (
        <Over label={entry.task} className="anc-fd-entry" onClose={() => setOpen(null)}>
          <EntryPage
            key={entry.id}
            entry={entry}
            photo={<EntryPhoto entry={entry} />}
            sending={sending}
            onRemove={() => send(() => remove({ entryId: entry.id }), `Removed: ${entry.task}.`)}
            onObject={(reason) => send(() => object({ entryId: entry.id, reason }), "Your objection was sent.")}
            onWithdraw={(one) => send(() => withdraw({ objectionId: one.id }), "Your objection was withdrawn.")}
            onReply={(one, text) => send(() => reply({ objectionId: one.id, text }), "Your reply was sent.")}
            onMap={() => setVisiting(entry.playerId ?? null)}
          />
          <p role="status">{message}</p>
        </Over>
      )}
    </>
  );
}
