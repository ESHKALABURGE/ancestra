import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button } from "../ui-kit";
import {
  attemptWords,
  boostPricesWords,
  cannotPayWords,
  CAPTURE_LEAD,
  CAUGHT,
  choiceLabel,
  choiceSpokenName,
  energyWords,
  GAMBLE_RULES,
  GOT_AWAY,
  HINT_RULE,
  LEFT_BEHIND,
  leftBehindWords,
  NOTHING_LEFT,
  ROLLING,
  TRY_OR_LEAVE,
  type CaptureView,
  boostSureWords,
  boostYesWords,
  LEAVE_REST,
  LEAVE_REST_YES,
  leaveRestSureWords,
  LEFT,
  leftWords,
} from "./captureWords";
import { ConfirmButton } from "./ConfirmButton";

// The plain capture step (card #107). The design is docs/design/capture.md; the server is convex/capture.ts.
//
// It sits inside the battle screen's result, after a win. Everything on it comes from the server's one answer,
// `api.capture.view`: which wild creatures can be tried, the word and the price for each number of boosts, and
// what happened to the ones already tried. The browser works nothing out and keeps nothing: it sends only which
// creature and how many boosts, and the answer that comes back is the new screen. The chance and the number
// rolled are never sent, so "the roll" here is the moment of trying and its outcome, in words.

/**
 * The capture step of one won fight, and the way back to the map. Only the way back when the server says the
 * fight offers nothing to capture. While something is undecided, going back means leaving the rest.
 *
 * `nameOf` is the battle screen's own name for a creature, so each one is called here what it was called in the
 * fight. `send` and `sending` are the battle screen's: a try is sent the way its other choices are, a refusal
 * lands in its status line, and nothing can be pressed while one is on its way.
 * Plain on purpose: the real capture step is Jasper's to style (#111).
 */
export function CaptureStep({
  encounterId,
  nameOf,
  sending,
  send,
  onLeave,
}: {
  encounterId: CaptureView["encounterId"];
  nameOf: (creatureId: string) => string;
  sending: boolean;
  send: (choice: () => Promise<unknown>) => void;
  onLeave: () => void;
}) {
  const view = useQuery(api.capture.view, { encounterId });
  const me = useQuery(api.players.me);
  const attempt = useMutation(api.capture.attempt);
  const leaveRest = useMutation(api.capture.leaveRest);
  if (!view) return <BackToTheMap sending={sending} onLeave={onLeave} />;

  const energy = me?.energy ?? null;
  const prices = boostPricesWords(view.boostPrices);
  // The server takes the choices away once a creature has been tried or left behind.
  const canTry = (creature: CaptureView["creatures"][number]) => !view.leftBehind && !creature.attempt && creature.choices !== null;
  const undecided = view.creatures.filter(canTry);
  const open = undecided.length > 0;
  const tryIt = (wildId: string, boosts: number) => send(() => attempt({ encounterId: view.encounterId, wildId, boosts }));

  return (
    <>
      {open ? (
        <>
          <p>
            <strong>{CAPTURE_LEAD}</strong> {TRY_OR_LEAVE}
          </p>
          <p>{GAMBLE_RULES}</p>
          <p>
            {HINT_RULE} {prices}
          </p>
          {energy !== null && <p>{energyWords(energy)}</p>}
        </>
      ) : (
        <p>
          <strong>{NOTHING_LEFT}</strong>
        </p>
      )}
      {sending && <p>{ROLLING}</p>}
      {view.creatures.map((creature) => {
        const name = nameOf(creature.id);
        if (creature.attempt) {
          return (
            <div key={creature.id}>
              <p>
                <strong>{name}</strong>{" "}
                {creature.attempt.caught ? <Badge tone="success">{CAUGHT}</Badge> : <Badge>{GOT_AWAY}</Badge>}
              </p>
              <p>{attemptWords(name, creature.attempt)}</p>
            </div>
          );
        }
        if (!canTry(creature)) {
          return (
            <div key={creature.id}>
              <p>
                <strong>{name}</strong> <Badge>{view.leftByYou ? LEFT : LEFT_BEHIND}</Badge>
              </p>
              <p>{view.leftByYou ? leftWords(name) : leftBehindWords(name)}</p>
            </div>
          );
        }
        return (
          <div key={creature.id}>
            <p>
              <strong>{name}</strong>
            </p>
            {(creature.choices ?? []).map((choice) => (
              <p key={choice.boosts}>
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
                {!choice.canPay && ` ${cannotPayWords(choice.energy, energy)}`}
              </p>
            ))}
          </div>
        );
      })}
      {open ? (
        <p>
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
    </>
  );
}

/** The way back to the map once a fight is over and there is nothing left to decide. */
export function BackToTheMap({ sending, onLeave }: { sending: boolean; onLeave: () => void }) {
  return (
    <p>
      <Button variant="primary" disabled={sending} onClick={onLeave}>
        Back to the map
      </Button>
    </p>
  );
}
