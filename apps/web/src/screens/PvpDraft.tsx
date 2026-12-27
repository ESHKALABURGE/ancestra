import { useMutation } from "convex/react";
import { useEffect, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card } from "../ui-kit";
import { ConfirmButton } from "./ConfirmButton";
import { PART_NAMES } from "./CollectionScreen";
import { draftPartWords, isHiddenCard } from "./matchWords";
import {
  coinFlipWords,
  draftForfeitWords,
  forfeitWarning,
  sureWords,
  hasPassed,
  heldWagerWords,
  hiddenPickWords,
  pickOrderWords,
  picksMadeWords,
  pickTimeWords,
  versus,
  whosePickWords,
  type DraftBegun,
  type DraftView,
} from "./pvpWords";
import { useSending } from "./useSending";

// The plain draft screen (card #130, docs/design/pvp.md 2.5, screen 9 in docs/design/screens.md).
//
// Everything on it is the server's one answer, `api.draft.mine`: who is player A, the order of the picks, whose
// pick it is, when the pick ends, the player's creatures that can be picked, and both teams as far as this
// player may see them. In a 1v1 the other player's pick is not sent until both are in, so it cannot be shown.
// The browser sends only which creature to pick, or that the player leaves.
//
// A draft cannot save anything by itself, so the server asks the screen to call `draft.check` when it opens
// (that begins the draft) and when the time for a pick has passed (that saves the forfeit). The screen does so
// from its own clock. Whether a pick was in time is decided by the server alone.

type DraftCreature = DraftBegun["yourPicks"][number];

/** While a check is due and nothing has changed, the server is asked again this often, in milliseconds. */
const CHECK_AGAIN = 5000;

/**
 * True when the screen owes the server a `check`: the draft has not begun, a pick's time has passed by this
 * clock, or a forfeit is due and not saved yet.
 */
export function checkIsDue(view: DraftView, now: number): boolean {
  if (view.state === "notBegun") return true;
  if (view.state === "forfeited") return view.forfeit !== null && !view.forfeit.saved;
  return view.state === "going" && view.pickBy !== null && hasPassed(view.pickBy, now);
}

/** What a creature is called in a draft: its class, or "Creature" while its class cannot be worked out. */
const nameOf = (creature: DraftCreature) => creature.className ?? "Creature";

/** One creature in a draft: its class and its five parts. `children` go beside its name. */
function DraftCreatureLines({ creature, children }: { creature: DraftCreature; children?: ReactNode }) {
  return (
    <div>
      <p>
        <strong>{nameOf(creature)}</strong> {children}
      </p>
      <ul>
        {creature.parts.map((part) => (
          // A "?" card has no skill to name it by, so the server gives it a key.
          <li key={isHiddenCard(part) ? part.key : part.part}>{draftPartWords(part, PART_NAMES)}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A plain draft screen. `view` is the server's answer, `now` is the browser's clock, and `onLeave` goes back to
 * the lobby from a draft that was forfeited. Plain on purpose: the real draft screen is Jasper's to style (#131).
 */
export function PvpDraft({ view, now, onLeave }: { view: DraftView; now: number; onLeave?: () => void }) {
  const check = useMutation(api.draft.check);
  const pick = useMutation(api.draft.pick);
  const leave = useMutation(api.draft.leave);
  const { message, sending, send } = useSending();

  const due = checkIsDue(view, now);
  // Changes every few seconds while a check is due, so the server is asked again if this clock ran ahead of its own.
  const attempt = due ? Math.floor(now / CHECK_AGAIN) : null;
  useEffect(() => {
    // A check that finds nothing to do is not a mistake, so nothing is said about it.
    if (due) void check().catch(() => undefined);
  }, [due, attempt, check]);

  const name = view.opponent.displayName;
  const leaveChoice = (
    <p>
      <ConfirmButton
        variant="danger"
        label="Leave the draft"
        question={sureWords("Leaving the draft")}
        yes="Yes, leave the draft"
        disabled={sending}
        onConfirm={() => send(() => leave())}
      />{" "}
      {forfeitWarning("Leaving the draft", view.wager, name)}
    </p>
  );
  const terms = (
    <p>
      {versus(view.size)}. {heldWagerWords(view.wager)}
    </p>
  );

  if (view.state === "notBegun") {
    return (
      <>
        <p role="status">{message}</p>
        <Card title={`Draft against ${name}`}>
          <p>The challenge is accepted. The draft is starting…</p>
          {terms}
          <p>
            <Button variant="primary" disabled={sending} onClick={() => send(() => check())}>
              Open the draft
            </Button>
          </p>
          {leaveChoice}
        </Card>
      </>
    );
  }

  const going = view.state === "going";
  const teams = (
    <>
      <Card title="Your team so far">
        {view.yourPicks.length === 0 && <p>You have not picked yet.</p>}
        {view.yourPicks.map((creature) => (
          <DraftCreatureLines key={creature.id} creature={creature} />
        ))}
      </Card>
      <Card title={`${name}'s team so far`}>
        {view.theirPicks.length === 0 && <p>{view.secret && going ? hiddenPickWords(view) : `${name} has not picked yet.`}</p>}
        {view.theirPicks.map((creature) => (
          <DraftCreatureLines key={creature.id} creature={creature} />
        ))}
      </Card>
    </>
  );

  if (view.state === "forfeited") {
    return (
      <>
        <p role="status">{message}</p>
        <Card title={`The draft against ${name} was forfeited`}>
          {view.forfeit &&
            draftForfeitWords(view, view.forfeit).map((line, place) => (
              <p key={line}>{place === 0 ? <strong>{line}</strong> : line}</p>
            ))}
          <p>The match was not played. It still counts on both records.</p>
          {onLeave && (
            <p>
              <Button variant="primary" onClick={onLeave}>
                Back to the lobby
              </Button>
            </p>
          )}
        </Card>
        {/* In a secret draft the other player's pick is never sent unless both are in, so there are no teams to show. */}
        {!view.secret && teams}
      </>
    );
  }

  return (
    <>
      <p role="status">{message}</p>
      <Card title={`Draft against ${name}`}>
        {terms}
        <p>{coinFlipWords(view)}</p>
        <p>{pickOrderWords(view)}</p>
        <p>{picksMadeWords(view)}</p>
        {going ? (
          <>
            <p>
              <strong>{whosePickWords(view)}</strong>
            </p>
            {view.pickBy !== null && <p>{pickTimeWords(view.pickBy, view.pickSeconds, now)}</p>}
            {leaveChoice}
          </>
        ) : (
          <p>
            <strong>The draft is finished. Both teams are fixed.</strong>
          </p>
        )}
      </Card>
      {going && (
        <Card title="Your creatures that can be picked">
          {view.canPick.length === 0 && (
            <p>{view.picksMade[view.youAre] >= view.size ? "Your team is full." : "You have no creature left that can be picked."}</p>
          )}
          {view.canPick.map((creature) => (
            <DraftCreatureLines key={creature.id} creature={creature}>
              <Button
                variant="primary"
                size="small"
                disabled={sending || !view.yourPick}
                aria-label={`Pick ${nameOf(creature)}`}
                onClick={() => send(() => pick({ creatureId: creature.id }))}
              >
                Pick
              </Button>{" "}
              {!view.yourPick && <Badge>Not your pick</Badge>}
            </DraftCreatureLines>
          ))}
        </Card>
      )}
      {teams}
    </>
  );
}
