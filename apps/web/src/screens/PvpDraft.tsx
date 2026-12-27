import { useMutation } from "convex/react";
import { useEffect, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import {
  Badge,
  Button,
  Card,
  ClassBadge,
  CreatureSprite,
  isCreatureClassId,
  MysterySkillCard,
  PixelIcon,
  type CreatureAnimation,
  type CreatureFacing,
} from "../ui-kit";
import { ConfirmButton } from "./ConfirmButton";
import { PART_NAMES } from "./CollectionScreen";
import { draftPartWords, isHiddenCard } from "./matchWords";
import { countdownPercent, partsForDraftCreature, usePvpScreenStyles } from "./pvpScreenStyles";
import {
  coinFlipWords,
  draftForfeitWords,
  forfeitWarning,
  hasPassed,
  heldWagerWords,
  hiddenPickWords,
  pickOrderWords,
  picksMadeWords,
  pickTimeWords,
  secondsLeft,
  sureWords,
  versus,
  whosePickWords,
  type DraftBegun,
  type DraftView,
} from "./pvpWords";
import { useSending } from "./useSending";

// Tactical Head-to-Head Draft Board (cards #130, #131, docs/design/pvp.md 2.5, screen 9).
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

/** One creature pedestal in a draft: layered 96×96 sprite, class badge, and genetic skill slots (with MysterySkillCard for hidden enemy parts). */
function DraftCreatureCard({
  creature,
  facing = "right",
  animate = "none",
  children,
}: {
  creature: DraftCreature;
  facing?: CreatureFacing;
  animate?: CreatureAnimation;
  children?: ReactNode;
}) {
  const spriteParts = partsForDraftCreature(creature);
  const hiddenParts = creature.parts.filter(isHiddenCard);
  const showClassBadge = creature.classId !== null && isCreatureClassId(creature.classId);

  return (
    <div className="anc-pvp-draft-creature">
      <div className="anc-pvp-draft-creature__art">
        <CreatureSprite
          classId={creature.classId ?? "wanderyn"}
          parts={spriteParts}
          facing={facing}
          scale={1}
          animate={animate}
          label={nameOf(creature)}
        />
      </div>
      <p className="anc-pvp-draft-creature__head">
        <strong>{nameOf(creature)}</strong> {children}
      </p>
      <ul className="anc-pvp-parts-list">
        {creature.parts.map((part) =>
          isHiddenCard(part) ? (
            // Preserves exact "Part: ?" text stream for screen readers and tests while MysterySkillCard renders the iconic "?" plaque below.
            <li key={part.key} className="anc-sr-only">
              {draftPartWords(part, PART_NAMES)}
            </li>
          ) : (
            <li key={part.part} className={`anc-pvp-part-row ${part.ex ? "anc-pvp-part-row--ex" : ""}`}>
              <PixelIcon name={part.part} scale={1} className="anc-pvp-part-row__icon" />
              <span>{draftPartWords(part, PART_NAMES)}</span>
            </li>
          ),
        )}
      </ul>
      {hiddenParts.length > 0 && (
        <div className="anc-pvp-mystery-tray">
          {hiddenParts.map((part) => (
            <MysterySkillCard key={part.key} part={part.part} compact />
          ))}
        </div>
      )}
      {showClassBadge && (
        <div className="anc-pvp-draft-creature__class">
          <ClassBadge classId={creature.classId!} size="sm" showElement />
        </div>
      )}
    </div>
  );
}

/**
 * Tactical Head-to-Head Draft Board (#131). `view` is the server's answer, `now` is the browser's clock,
 * and `onLeave` goes back to the lobby from a draft that was forfeited.
 */
export function PvpDraft({ view, now, onLeave }: { view: DraftView; now: number; onLeave?: () => void }) {
  usePvpScreenStyles();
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
    <p className="anc-pvp-forfeit-row">
      <ConfirmButton
        variant="danger"
        label="Leave the draft"
        question={sureWords("Leaving the draft")}
        yes="Yes, leave the draft"
        disabled={sending}
        onConfirm={() => send(() => leave())}
      />{" "}
      <span>{forfeitWarning("Leaving the draft", view.wager, name)}</span>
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
        <p role="status" className="anc-pvp-status-toast">
          {message}
        </p>
        <Card tone="highlight" title={`Draft against ${name}`}>
          <p>The challenge is accepted. The draft is starting…</p>
          {terms}
          <p className="anc-pvp-actions">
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
  const yourEmptySlots = Math.max(0, view.size - view.yourPicks.length);
  const theirEmptySlots = Math.max(0, view.size - view.theirPicks.length);
  const teams = (
    <div className="anc-pvp-draft-teams">
      <Card className="anc-pvp-draft-side anc-pvp-draft-side--yours" title="Your team so far">
        {view.yourPicks.length === 0 && <p className="anc-pvp-muted">You have not picked yet.</p>}
        {view.yourPicks.length > 0 && (
          <div className="anc-pvp-draft-pedestals">
            {view.yourPicks.map((creature) => (
              <DraftCreatureCard key={creature.id} creature={creature} facing="right" animate={going ? "idle" : "none"} />
            ))}
          </div>
        )}
        {yourEmptySlots > 0 && (
          <div className="anc-pvp-empty-slots" aria-hidden="true">
            {Array.from({ length: yourEmptySlots }, (_, idx) => (
              <span key={idx} className="anc-pvp-empty-slot" />
            ))}
          </div>
        )}
      </Card>
      <Card className="anc-pvp-draft-side anc-pvp-draft-side--theirs" title={`${name}'s team so far`}>
        {view.theirPicks.length === 0 && (
          <p className="anc-pvp-muted">{view.secret && going ? hiddenPickWords(view) : `${name} has not picked yet.`}</p>
        )}
        {view.theirPicks.length > 0 && (
          <div className="anc-pvp-draft-pedestals">
            {view.theirPicks.map((creature) => (
              <DraftCreatureCard key={creature.id} creature={creature} facing="left" animate={going ? "idle" : "none"} />
            ))}
          </div>
        )}
        {theirEmptySlots > 0 && (
          <div className="anc-pvp-empty-slots" aria-hidden="true">
            {Array.from({ length: theirEmptySlots }, (_, idx) => (
              <span key={idx} className={`anc-pvp-empty-slot ${view.secret && going ? "anc-pvp-empty-slot--secret" : ""}`}>
                {view.secret && going && <PixelIcon name="mystery" scale={1} />}
              </span>
            ))}
          </div>
        )}
      </Card>
    </div>
  );

  if (view.state === "forfeited") {
    return (
      <>
        <p role="status" className="anc-pvp-status-toast">
          {message}
        </p>
        <Card tone="stone" title={`The draft against ${name} was forfeited`}>
          {view.forfeit &&
            draftForfeitWords(view, view.forfeit).map((line, place) => (
              <p key={line}>{place === 0 ? <strong>{line}</strong> : line}</p>
            ))}
          <p className="anc-pvp-note">The match was not played. It still counts on both records.</p>
          {onLeave && (
            <p className="anc-pvp-actions">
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

  const totalPicked = view.picksMade.A + view.picksMade.B;
  const pickRemaining = view.pickBy === null ? 0 : secondsLeft(view.pickBy, now);
  const pickUrgent = view.pickBy !== null && !hasPassed(view.pickBy, now) && pickRemaining <= 10;
  const pickPct = countdownPercent(view.pickBy, view.pickSeconds, now);

  return (
    <>
      <p role="status" className="anc-pvp-status-toast">
        {message}
      </p>
      <Card tone={going && view.yourPick ? "highlight" : "parchment"} title={`Draft against ${name}`}>
        <div className="anc-pvp-draft-banner__meta">
          {terms}
          <p>{coinFlipWords(view)}</p>
          <p>{pickOrderWords(view)}</p>
          {view.order && (
            <div className="anc-pvp-draft-order-pips" aria-hidden="true">
              {view.order.map((side, index) => (
                <span
                  key={index}
                  className={`anc-pvp-order-pip ${side === view.youAre ? "anc-pvp-order-pip--yours" : "anc-pvp-order-pip--theirs"} ${going && index === totalPicked ? "anc-pvp-order-pip--active" : ""}`}
                />
              ))}
            </div>
          )}
          <p>{picksMadeWords(view)}</p>
        </div>
        {going ? (
          <>
            <div className={`anc-pvp-draft-callout ${view.yourPick ? "" : "anc-pvp-draft-callout--waiting"}`}>
              <p>
                <strong>{whosePickWords(view)}</strong>
              </p>
              {view.pickBy !== null && (
                <>
                  <p>{pickTimeWords(view.pickBy, view.pickSeconds, now)}</p>
                  <div className="anc-pvp-clock-track" aria-hidden="true">
                    <div
                      className={`anc-pvp-clock-fill ${pickUrgent ? "anc-pvp-clock-fill--urgent" : ""}`}
                      style={{ width: `${pickPct}%` }}
                    />
                  </div>
                </>
              )}
            </div>
            {leaveChoice}
          </>
        ) : (
          <div className="anc-pvp-draft-callout">
            <p>
              <strong>The draft is finished. Both teams are fixed.</strong>
            </p>
          </div>
        )}
      </Card>
      {going && (
        <Card title="Your creatures that can be picked">
          {view.canPick.length === 0 && (
            <p className="anc-pvp-muted">
              {view.picksMade[view.youAre] >= view.size ? "Your team is full." : "You have no creature left that can be picked."}
            </p>
          )}
          {view.canPick.length > 0 && (
            <div className="anc-pvp-draft-pool">
              {view.canPick.map((creature) => (
                <DraftCreatureCard key={creature.id} creature={creature} facing="right" animate={view.yourPick ? "idle" : "none"}>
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
                </DraftCreatureCard>
              ))}
            </div>
          )}
        </Card>
      )}
      {teams}
    </>
  );
}
