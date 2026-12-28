import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, CreatureAvatar, PixelIcon, playCapturePulse, playUiClick, type CreatureSpritePart } from "../ui-kit";
import { resolveDefaultClassParts, useBattleScreenStyles } from "./battleScreenStyles";
import {
  attemptWords,
  boostPricesWords,
  boostSureWords,
  boostYesWords,
  cannotPayWords,
  CAPTURE_LEAD,
  CAUGHT,
  choiceLabel,
  choiceSpokenName,
  energyWords,
  GAMBLE_RULES,
  GOT_AWAY,
  HINT_RULE,
  LEAVE_REST,
  LEAVE_REST_YES,
  leaveRestSureWords,
  LEFT,
  LEFT_BEHIND,
  leftBehindWords,
  leftWords,
  NOTHING_LEFT,
  ROLLING,
  TRY_OR_LEAVE,
  type CaptureView,
} from "./captureWords";
import { ConfirmButton } from "./ConfirmButton";

// Daylight Shrine post-victory capture step (cards #107, #111).
// Design: docs/design/capture.md; server: convex/capture.ts.
//
// Sits inside the battle screen's victory shrine. Everything shown comes directly from the server's
// `api.capture.view`: eligible wild creatures, boost tier labels and prices, and attempt outcomes.
// The browser never computes or reveals numeric odds or rolls.

const BOOST_PIPS = [1, 2, 3] as const;

/**
 * The capture step of one won fight, and the way back to the map. Only the way back when the server says the
 * fight offers nothing to capture. While something is undecided, going back means leaving the rest.
 */
export function CaptureStep({
  encounterId,
  nameOf,
  sending,
  send,
  onLeave,
  wildPartsById,
}: {
  encounterId: CaptureView["encounterId"];
  nameOf: (creatureId: string) => string;
  sending: boolean;
  send: (choice: () => Promise<unknown>) => void;
  onLeave: () => void;
  /** Resolved battle sprite parts keyed by wild creature id so captured creatures match what the player just fought. */
  wildPartsById?: Readonly<Record<string, readonly CreatureSpritePart[]>>;
}) {
  useBattleScreenStyles();

  const view = useQuery(api.capture.view, { encounterId });
  const me = useQuery(api.players.me);
  const attempt = useMutation(api.capture.attempt);
  const leaveRest = useMutation(api.capture.leaveRest);
  const resolvedAttemptsRef = useRef<Map<string, boolean> | null>(null);

  useEffect(() => {
    if (!view) return;
    if (resolvedAttemptsRef.current === null) {
      const initial = new Map<string, boolean>();
      for (const creature of view.creatures) {
        if (creature.attempt) {
          initial.set(creature.id, creature.attempt.caught);
        }
      }
      resolvedAttemptsRef.current = initial;
      return;
    }
    for (const creature of view.creatures) {
      if (creature.attempt && !resolvedAttemptsRef.current.has(creature.id)) {
        resolvedAttemptsRef.current.set(creature.id, creature.attempt.caught);
        playCapturePulse(creature.attempt.caught);
      }
    }
  }, [view]);

  if (!view) return <BackToTheMap sending={sending} onLeave={onLeave} />;

  const energy = me?.energy ?? null;
  const prices = boostPricesWords(view.boostPrices);
  // The server takes the choices away once a creature has been tried or left behind.
  const canTry = (creature: CaptureView["creatures"][number]) => !view.leftBehind && !creature.attempt && creature.choices !== null;
  const undecided = view.creatures.filter(canTry);
  const open = undecided.length > 0;
  const tryIt = (wildId: string, boosts: number) => {
    playCapturePulse();
    send(() => attempt({ encounterId: view.encounterId, wildId, boosts }));
  };

  return (
    <div className="anc-cap-shrine">
      {open ? (
        <div className="anc-cap-intro">
          <p>
            <strong>{CAPTURE_LEAD}</strong> {TRY_OR_LEAVE}
          </p>
          <p>{GAMBLE_RULES}</p>
          <p>
            {HINT_RULE} {prices}
          </p>
          {energy !== null && (
            <p className="anc-cap-energy-pill">
              <PixelIcon name="sparkle" scale={1} />
              <span>{energyWords(energy)}</span>
            </p>
          )}
        </div>
      ) : (
        <p className="anc-cap-card__note">
          <strong>{NOTHING_LEFT}</strong>
        </p>
      )}
      {sending && (
        <p className="anc-cap-rolling">
          <PixelIcon name="sparkle" scale={1} />
          <span>{ROLLING}</span>
        </p>
      )}
      <div className="anc-cap-grid">
        {view.creatures.map((creature) => {
          const name = nameOf(creature.id);
          const spriteParts = wildPartsById?.[creature.id] ?? resolveDefaultClassParts(creature.classId);

          if (creature.attempt) {
            return (
              <div
                key={creature.id}
                className={`anc-cap-card ${creature.attempt.caught ? "anc-cap-card--caught" : "anc-cap-card--escaped"}`}
              >
                <div className="anc-cap-card__head">
                  <CreatureAvatar
                    classId={creature.classId}
                    parts={spriteParts}
                    facing="left"
                    size="md"
                    active={creature.attempt.caught}
                    defeated={!creature.attempt.caught}
                    label={name}
                  />
                  <p className="anc-cap-card__title">
                    <strong>{name}</strong>{" "}
                    {creature.attempt.caught ? <Badge tone="success">{CAUGHT}</Badge> : <Badge>{GOT_AWAY}</Badge>}
                  </p>
                </div>
                <p className="anc-cap-card__note">{attemptWords(name, creature.attempt)}</p>
              </div>
            );
          }

          if (!canTry(creature)) {
            return (
              <div key={creature.id} className="anc-cap-card anc-cap-card--left">
                <div className="anc-cap-card__head">
                  <CreatureAvatar
                    classId={creature.classId}
                    parts={spriteParts}
                    facing="left"
                    size="md"
                    defeated
                    label={name}
                  />
                  <p className="anc-cap-card__title">
                    <strong>{name}</strong> <Badge>{view.leftByYou ? LEFT : LEFT_BEHIND}</Badge>
                  </p>
                </div>
                <p className="anc-cap-card__note">{view.leftByYou ? leftWords(name) : leftBehindWords(name)}</p>
              </div>
            );
          }

          return (
            <div key={creature.id} className="anc-cap-card anc-cap-card--open">
              <div className="anc-cap-card__head">
                <CreatureAvatar
                  classId={creature.classId}
                  parts={spriteParts}
                  facing="left"
                  size="md"
                  label={name}
                />
                <p className="anc-cap-card__title">
                  <strong>{name}</strong>
                </p>
              </div>
              <div className="anc-cap-choices">
                {(creature.choices ?? []).map((choice) => (
                  <p key={choice.boosts} className={`anc-cap-choice anc-cap-choice--hint-${choice.hint.toLowerCase()}`}>
                    <span className="anc-cap-pips" aria-hidden="true">
                      {BOOST_PIPS.map((pip) => (
                        <span key={pip} className={`anc-cap-pip ${choice.boosts >= pip ? "anc-cap-pip--lit" : ""}`} />
                      ))}
                    </span>
                    {/* A boost is spent whether or not it works, so it is asked about first. A plain try is free. */}
                    {choice.energy > 0 ? (
                      <ConfirmButton
                        variant="primary"
                        label={choiceLabel(choice)}
                        spokenName={choiceSpokenName(name, choice)}
                        question={boostSureWords(choice.energy)}
                        yes={boostYesWords(choice.energy)}
                        disabled={sending || !choice.canPay}
                        onConfirm={() => tryIt(creature.id, choice.boosts)}
                      />
                    ) : (
                      <Button
                        variant="primary"
                        disabled={sending || !choice.canPay}
                        aria-label={choiceSpokenName(name, choice)}
                        onClick={() => tryIt(creature.id, choice.boosts)}
                      >
                        {choiceLabel(choice)}
                      </Button>
                    )}
                    {!choice.canPay && <span className="anc-cap-cannot-pay"> {cannotPayWords(choice.energy, energy)}</span>}
                  </p>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {open ? (
        <p className="anc-cap-footer">
          <ConfirmButton
            label={LEAVE_REST}
            question={leaveRestSureWords(undecided.map((creature) => nameOf(creature.id)))}
            yes={LEAVE_REST_YES}
            disabled={sending}
            onConfirm={() =>
              send(async () => {
                await leaveRest({ encounterId: view.encounterId });
                onLeave();
              })
            }
          />
        </p>
      ) : (
        <BackToTheMap sending={sending} onLeave={onLeave} />
      )}
    </div>
  );
}

/** The way back to the map once a fight is over and there is nothing left to decide. */
export function BackToTheMap({ sending, onLeave }: { sending: boolean; onLeave: () => void }) {
  return (
    <p className="anc-cap-footer">
      <Button
        variant="primary"
        disabled={sending}
        onClick={() => {
          playUiClick("back");
          onLeave();
        }}
      >
        Back to the map
      </Button>
    </p>
  );
}
