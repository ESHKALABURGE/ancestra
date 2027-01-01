import { useMutation } from "convex/react";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { ConfirmButton } from "./ConfirmButton";
import { PART_NAMES } from "./CreatureDetails";
import { shortName, StatRow } from "./CreatureLook";
import { creatureName } from "./creatureName";
import { FighterFace, fightCardOf } from "./FightStage";
import { draftPartWords, isHiddenCard } from "./matchWords";
import { Bolt, Crest, Ring, YourCrest } from "./PvpBits";
import { PvpHallStyles } from "./pvpHallStyles";
import { partsForDraftCreature } from "./pvpLooks";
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
  theyHaveLockedIn,
  versus,
  whosePickWords,
  type DraftBegun,
  type DraftView,
} from "./pvpWords";
import { MiniCard } from "./MiniCard";
import { MISSING_SKILL } from "./skillCardOf";
import { conditionIn, costWords } from "./skillFacts";
import { useDraftCheck } from "./useDraftCheck";
import { useSending } from "./useSending";
import { useSettled } from "./useSettled";

// The draft: both players pick their creatures in turn (cards #130, #131, docs/design/pvp.md 2.5, screen 9).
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

/**
 * True when the screen owes the server a `check`: the draft has not begun, a pick's time has passed by this
 * clock, or a forfeit is due and not saved yet.
 */
export function checkIsDue(view: DraftView, now: number): boolean {
  if (view.state === "notBegun") return true;
  if (view.state === "forfeited") return view.forfeit !== null && !view.forfeit.saved;
  return view.state === "going" && view.pickBy !== null && hasPassed(view.pickBy, now);
}

/** Whom a creature on the page belongs to, which is all that decides how it is drawn. */
interface Shown {
  creature: DraftCreature;
  /** Why the server says it cannot be picked. */
  reason?: string;
}

/** A skill as a small card, and the words that are read when it is pressed. */
function smallCard(creature: DraftCreature, part: DraftCreature["parts"][number]): { card: ReactNode; name: string; words: string; cost?: number; own?: string } {
  if (isHiddenCard(part)) {
    const name = PART_NAMES[part.part];
    return { card: <MiniCard art={null} name={name} cost={null} level={null} />, name, words: "You have not met this skill yet." };
  }
  if (!part.skill) return { card: <MiniCard art={null} name="Unknown skill" cost={null} level={null} />, name: "Unknown skill", words: MISSING_SKILL };
  const { look, name, facts, level, full, own } = fightCardOf({ ...part.skill, skillId: part.skillId, part: part.part, ex: part.ex } as Parameters<typeof fightCardOf>[0], creature.classId ?? "wanderyn");
  return { card: <MiniCard art={look.artUrl ?? null} name={name} facts={facts} cost={part.skill.cost} level={level} ex={part.ex} target={part.skill.target} />, name, words: full, cost: part.skill.cost, own };
}

/** A creature to press. What its four skills are is read out right after it. */
function CreatureTile({ creature, chosen, locked, onPress }: { creature: DraftCreature; chosen: boolean; locked?: boolean; onPress: () => void }) {
  return (
    <>
      <button type="button" className={cx("anc-pv-tile", locked && "anc-pv-tile--locked")} aria-label={creatureName(creature)} aria-pressed={chosen} onClick={onPress}>
        <FighterFace classId={creature.classId ?? "wanderyn"} parts={partsForDraftCreature(creature)} />
        <b>{shortName(creature)}</b>
      </button>
      <ul className="anc-sr-only">
        {creature.parts.map((part) => (
          <li key={isHiddenCard(part) ? part.key : part.part}>{draftPartWords(part, PART_NAMES)}</li>
        ))}
      </ul>
    </>
  );
}

/** One creature to read: its four skills as cards, the words of one of them, and what can be done with it. */
function Reader({ shown: { creature, reason }, children }: { shown: Shown; children?: ReactNode }) {
  const [read, setRead] = useState(0);
  const cards = creature.parts.map((part) => smallCard(creature, part));
  const card = cards[read] ?? cards[0];
  return (
    <section className="anc-pv-reader" aria-label={`About ${creatureName(creature)}`}>
      <div className="anc-pv-reader__who">
        <FighterFace classId={creature.classId ?? "wanderyn"} parts={partsForDraftCreature(creature)} />
        <h3>
          {shortName(creature)}
          {creature.name && creature.className && <small>{creature.className}</small>}
        </h3>
      </div>
      {creature.stats && <StatRow stats={creature.stats} />}
      <div className="anc-pv-reader__cards">
        {cards.map(({ card: small, name }, index) => (
          <button key={index} type="button" className={cx("anc-minibtn", index === read && "anc-minibtn--on")} aria-label={`Read ${name}`} aria-pressed={index === read} onClick={() => setRead(index)}>
            {small}
          </button>
        ))}
      </div>
      {card && (
        <p className="anc-pv-reader__words" aria-live="polite">
          <b>{card.name}</b> {card.words} {card.cost !== undefined && <span className="anc-sr-only">{costWords(card.cost)} </span>}
          {conditionIn(card.own) && <span className="anc-if">{card.own}</span>}
        </p>
      )}
      <div className="anc-pv-reader__do">{reason ? <p>{reason}</p> : children}</div>
    </section>
  );
}

/**
 * The draft (#131). `view` is the server's answer, `now` is the browser's clock,
 * and `onLeave` goes back to the lobby, or to what `backTo` says, from a draft that was forfeited.
 */
export function PvpDraft({ view, now, onLeave, backTo = "Back to the lobby" }: { view: DraftView; now: number; onLeave?: () => void; backTo?: string }) {
  const check = useMutation(api.draft.check);
  const pick = useMutation(api.draft.pick);
  const leave = useMutation(api.draft.leave);
  const { message, sending, send } = useSending();
  const [pressed, setPressed] = useState<string | null>(null);
  const [pool, setPool] = useState<"yours" | "theirs" | null>(null);

  // A second pick can follow at once, and this same button then picks somebody else.
  const settled = useSettled(view.state === "going" ? view.picksMade[view.youAre] : null);
  useDraftCheck(checkIsDue(view, now), now);

  const name = view.opponent.displayName;
  const wager = view.wager > 0 ? <Bolt>{view.wager} each</Bolt> : "No wager";
  const terms = `${versus(view.size)}. ${heldWagerWords(view.wager)}`;
  const leaveChoice = (
    <div className="anc-pv-leave">
      <ConfirmButton
        variant="danger"
        label="Leave the draft"
        question={`Are you sure? ${forfeitWarning("Leaving the draft", view.wager, name)}`}
        yes="Yes, leave the draft"
        disabled={sending}
        onConfirm={() => send(() => leave())}
      />
    </div>
  );
  const sheet = (state: string, children: ReactNode) => (
    <div className="anc-pn anc-pv anc-pv--draft" data-state={state}>
      <PvpHallStyles />
      <p role="status" className="anc-pv-message">
        {message}
      </p>
      {children}
    </div>
  );

  if (view.state === "notBegun") {
    return sheet(
      "notBegun",
      <div className="anc-pv-offer">
        <h2 className="anc-orn">Draft against {name}</h2>
        <div className="anc-pv-duel" aria-hidden="true">
          <span className="anc-pv-duel__side">
            <YourCrest big />
            You
          </span>
          <span className="anc-pv-duel__terms">
            <b>{versus(view.size)}</b>
            <span>{wager}</span>
          </span>
          <span className="anc-pv-duel__side">
            <Crest name={name} big foe />
            {name}
          </span>
        </div>
        <p className="anc-pv-small">The challenge is accepted. The draft is starting…</p>
        <p className="anc-sr-only">{terms}</p>
        <div className="anc-pv-answers anc-pv-answers--one">
          <Button variant="primary" disabled={sending} onClick={() => send(() => check())}>
            Open the draft
          </Button>
        </div>
        <p className="anc-pv-small">{forfeitWarning("Leaving the draft", view.wager, name)}</p>
        {leaveChoice}
      </div>,
    );
  }

  const going = view.state === "going";
  const hiding = view.secret && going;
  const yourPool: readonly Shown[] = going ? [...view.canPick.map((creature) => ({ creature })), ...view.locked.map((creature) => ({ creature, reason: creature.reason }))] : [];
  const theirPool: readonly Shown[] = view.theirPool.map((creature) => ({ creature }));
  // Theirs by itself once there is nothing of yours left to choose from.
  const showsTheirs = theirPool.length > 0 && (pool ?? (yourPool.length > 0 ? "yours" : "theirs")) === "theirs";
  const everyone: readonly Shown[] = [
    ...(showsTheirs ? [...theirPool, ...yourPool] : [...yourPool, ...theirPool]),
    ...view.yourPicks.map((creature) => ({ creature })),
    ...view.theirPicks.map((creature) => ({ creature })),
  ];
  const shown = everyone.find(({ creature }) => creature.id === pressed) ?? (view.state === "forfeited" ? undefined : everyone[0]);
  const canPickShown = going && shown !== undefined && view.canPick.includes(shown.creature);
  const tile = (creature: DraftCreature, locked?: boolean) => (
    <li key={creature.id}>
      <CreatureTile creature={creature} chosen={creature === shown?.creature} locked={locked} onPress={() => setPressed(creature.id)} />
    </li>
  );

  /** One player's places: what is picked, and what is still to come. */
  const side = (picks: readonly DraftCreature[], title: string, empty: string, foe: boolean) => (
    <section className={cx("anc-pv-side", foe && "anc-pv-side--foe")} aria-label={title}>
      <h3>
        {foe ? <Crest name={name} foe /> : <YourCrest />}
        <span aria-hidden="true">{foe ? name : "You"}</span>
        <span className="anc-sr-only">{title}</span>
      </h3>
      {picks.length === 0 && <p className="anc-sr-only">{empty}</p>}
      <ul>
        {picks.map((creature) => tile(creature))}
        {Array.from({ length: Math.max(0, view.size - picks.length) }, (_, place) => (
          <li key={place} className="anc-pv-place" aria-hidden="true" data-secret={(foe && hiding) || undefined} data-in={(foe && hiding && theyHaveLockedIn(view)) || undefined}>
            {foe && hiding ? "?" : null}
          </li>
        ))}
      </ul>
    </section>
  );
  const yours = side(view.yourPicks, "Your team so far", "You have not picked yet.", false);
  const theirs = side(view.theirPicks, `${name}'s team so far`, hiding ? hiddenPickWords(view) : `${name} has not picked yet.`, true);

  if (view.state === "forfeited") {
    const [first, ...others] = view.forfeit ? draftForfeitWords(view, view.forfeit) : [];
    return sheet(
      "forfeited",
      <div className="anc-pv-offer">
        <h2 className="anc-orn">
          <span aria-hidden="true">Draft forfeited</span>
          <span className="anc-sr-only">{`The draft against ${name} was forfeited`}</span>
        </h2>
        <p className="anc-pv-said">
          <b>{first}</b> {others.join(" ")}
        </p>
        {/* In a secret draft the other player's pick is never sent unless both are in, so there are no teams to show. */}
        {!view.secret && (
          <div className="anc-pv-teams">
            {yours}
            {theirs}
          </div>
        )}
        {onLeave && (
          <div className="anc-pv-answers anc-pv-answers--one">
            <Button variant="primary" onClick={onLeave}>
              {backTo}
            </Button>
          </div>
        )}
      </div>,
    );
  }

  const made = view.picksMade.A + view.picksMade.B;
  const headline = !going ? "Both teams are ready" : view.yourPick ? "Your pick" : `${name} is picking`;
  return sheet(
    view.state,
    <>
      <h2 className="anc-orn">
        <span aria-hidden="true">{headline}</span>
        <span className="anc-sr-only">Draft against {name}</span>
      </h2>
      <p className="anc-sr-only">{going ? whosePickWords(view) : "The draft is finished. Both teams are fixed."}</p>
      <div className="anc-pv-teams">
        {yours}
        <div className="anc-pv-middle" aria-hidden="true">
          <span>
            <b>{versus(view.size)}</b> {wager}
          </span>
          {going && view.pickBy !== null && <Ring until={view.pickBy} seconds={view.pickSeconds} now={now} />}
          {view.order && (
            <span className="anc-pv-order">
              {view.order.map((who, index) => (
                <i key={index} data-yours={who === view.youAre || undefined} data-state={index < made ? "made" : going && index === made ? "now" : undefined} />
              ))}
            </span>
          )}
        </div>
        {theirs}
      </div>
      {going && (
        <section className="anc-pv-pool" aria-label={showsTheirs ? `What ${name} can still pick` : "Your creatures that can be picked"}>
          <h3 className="anc-sr-only">{showsTheirs ? `What ${name} can still pick` : "Your creatures that can be picked"}</h3>
          {theirPool.length > 0 && (
            <div className="anc-tabs anc-pv-whose">
              {(["yours", "theirs"] as const).map((whose) => (
                <button
                  key={whose}
                  type="button"
                  aria-pressed={showsTheirs === (whose === "theirs")}
                  onClick={() => {
                    setPool(whose);
                    setPressed(null);
                  }}
                >
                  {whose === "yours" ? "You" : name}
                </button>
              ))}
            </div>
          )}
          {showsTheirs && <ul>{view.theirPool.map((creature) => tile(creature))}</ul>}
          {!showsTheirs && view.canPick.length === 0 && (
            <p className="anc-pv-small">{view.picksMade[view.youAre] >= view.size ? "Your team is full." : "You have no creature left that can be picked."}</p>
          )}
          {!showsTheirs && view.canPick.length + view.locked.length > 0 && (
            <ul>
              {view.canPick.map((creature) => tile(creature))}
              {view.locked.map((creature) => tile(creature, true))}
            </ul>
          )}
        </section>
      )}
      {shown && (
        <Reader key={shown.creature.id} shown={shown}>
          {canPickShown && (
            <Button variant="primary" disabled={sending || !view.yourPick} onClick={() => settled() && send(() => pick({ creatureId: shown.creature.id }))}>
              Pick {creatureName(shown.creature)}
            </Button>
          )}
        </Reader>
      )}
      {going && (
        <div className="anc-pv-foot">
          {/* The page shows all of this. The rules are in How to play. */}
          <ul className="anc-sr-only">
            <li>{coinFlipWords(view)}</li>
            <li>{pickOrderWords(view)}</li>
            <li>{picksMadeWords(view)}</li>
            {view.pickBy !== null && <li>{pickTimeWords(view.pickBy, view.pickSeconds, now)}</li>}
            <li>{terms}</li>
            <li>{forfeitWarning("Leaving the draft", view.wager, name)}</li>
          </ul>
          {leaveChoice}
        </div>
      )}
    </>,
  );
}
