import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, CreatureSprite, isUndiscoveredSkillCard, PixelIcon, playCapturePulse, playUiClick, Rarity, rarityName, type CreatureSpritePart, picture } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { resolveDefaultClassParts } from "./battleScreenStyles";
import {
  attemptWords,
  cannotPayWords,
  captureLead,
  CAUGHT,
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
  priceMarks,
  priceWords,
  TOO_LITTLE_ENERGY,
  trySureWords,
  tryYesWords,
  leftBehindWords,
  leftWords,
  ROLLING,
  TRY_OR_LEAVE,
  YOUR_CHANCE,
  type CapturePrice,
  type CaptureResult,
  type CaptureView,
} from "./captureWords";
import { ConfirmButton } from "./ConfirmButton";
import { PART_NAMES } from "./CreatureDetails";
import { fightCardOf, type FightSkill } from "./FightStage";
import { Aim } from "./MiniCard";
import { costWords } from "./skillFacts";
import { celebrate } from "./moments/moments";
import { useCreatureChoices } from "./teamChoice";

// Catching what was beaten, after a win (docs/design/capture.md; the server is convex/capture.ts).
//
// Everything shown comes from the server's `api.capture.view`: the creatures, the word for the chance, the prices
// and how each try went. The browser never works out or shows a chance in numbers.

const BOOSTS = [1, 2, 3] as const;

/** What a wild creature is made of, as far as the player has seen it: worth reading before paying for it. A press opens the words of a skill. */
function WildSkills({ skills, classId }: { skills: readonly FightSkill[]; classId: string }) {
  const [reading, setReading] = useState<number | null>(null);
  if (skills.length === 0) return null;
  const cards = skills.map((card) => {
    const facts = card.hidden || isUndiscoveredSkillCard(card) ? null : fightCardOf(card, classId);
    const ex = !card.hidden && Boolean(card.ex);
    const part = card.part ? PART_NAMES[card.part] : "";
    return { facts, ex, part, words: facts ? [facts.name, rarityName(facts.level), ex ? "EX" : null].filter(Boolean).join(", ") : `${part}: ?` };
  });
  const open = reading === null ? null : cards[reading];
  return (
    <>
      <ul className="anc-cap-skills">
        {cards.map(({ facts, ex, words }, index) => (
          <li key={skills[index].part ?? index}>
            <button type="button" aria-label={words} aria-expanded={index === reading} onClick={() => setReading(index === reading ? null : index)}>
              <span aria-hidden="true" className={cx("anc-square", facts && ex && "anc-square--ex", !facts && "anc-square--none")}>
                <span className="anc-square__art">{facts?.look.artUrl ? <img src={picture(facts.look.artUrl)} alt="" draggable={false} /> : "?"}</span>
                {facts && <Rarity level={facts.level} />}
                {facts && <Aim target={facts.skill.target} />}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <p className="anc-cap-read" role="status">
          <b>{open.facts ? open.facts.name : `${open.part}: ?`}</b>
          {open.facts ? ` ${open.facts.full} ${costWords(open.facts.skill.cost)}` : " You have not seen this skill yet."}
        </p>
      )}
    </>
  );
}

/** What a try costs and what the creature has, in marks: the price, then how many skills are new, unknown and rare. */
function Price({ price }: { price: CapturePrice }) {
  return (
    <span className="anc-cap__why">
      <span className="anc-sr-only">{priceWords(price)}</span>
      <span className="anc-cap__price" aria-hidden="true">
        <PixelIcon name="energy" scale={1} />
        {price.energy}
      </span>
      {priceMarks(price).map((mark) => (
        <i key={mark} aria-hidden="true">
          {mark}
        </i>
      ))}
    </span>
  );
}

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
  wildSkillsById: skillsNow,
}: {
  encounterId: CaptureView["encounterId"];
  nameOf: (creatureId: string) => string;
  sending: boolean;
  send: (choice: () => Promise<unknown>) => void;
  onLeave: () => void;
  /** Resolved battle sprite parts keyed by wild creature id so captured creatures match what the player just fought. */
  wildPartsById?: Readonly<Record<string, readonly CreatureSpritePart[]>>;
  /** The skill cards of each creature as the fight showed them, a "?" for each one nobody has seen. */
  wildSkillsById?: Readonly<Record<string, readonly FightSkill[]>>;
}) {
  const viewNow = useQuery(api.capture.view, { encounterId });
  /** How everything stood before a try. It stays like that until the player has been told how the try went. */
  const [held, setHeld] = useState<{ view: typeof viewNow; skills: typeof skillsNow } | null>(null);
  const { view, skills: wildSkillsById } = held ?? { view: viewNow, skills: skillsNow };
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
  // The server takes the choices away once a creature has been tried or left behind.
  const canTry = (creature: CaptureView["creatures"][number]) => !view.leftBehind && !creature.attempt && creature.choices !== null;
  const undecided = view.creatures.filter(canTry);
  const open = undecided.length > 0;
  const tryIt = (wildId: string, boosts: number, price: number) => {
    const wild = view.creatures.find(({ id }) => id === wildId)!;
    let answer: (caught: boolean | null) => void = () => {};
    const caught = new Promise<boolean | null>((resolve) => (answer = resolve));
    const creature = { classId: wild.classId, parts: wildPartsById?.[wildId] ?? resolveDefaultClassParts(wild.classId), name: nameOf(wildId) };
    if (celebrate({ kind: "catch", creature, caught, onAnswer: () => setHeld(null) })) setHeld({ view, skills: wildSkillsById });
    else playCapturePulse();
    send(async () => {
      try {
        answer((await attempt({ encounterId: view.encounterId, wildId, boosts, price })).caught);
      } finally {
        // A try the server refused has no answer. A promise that has one already keeps it.
        answer(null);
      }
    });
  };

  return (
    <div className="anc-cap">
      {open && (
        <div className="anc-cap__lead">
          <p>{captureLead(view.creatures.length)}</p>
          {energy !== null && (
            <span className="anc-cap__energy">
              <PixelIcon name="energy" scale={2} />
              <span className="anc-sr-only">{energyWords(energy)}</span>
              <b aria-hidden="true">{energy}</b>
            </span>
          )}
          <details>
            <summary>How it works</summary>
            <p>
              {TRY_OR_LEAVE} {GAMBLE_RULES} {HINT_RULE}
            </p>
          </details>
        </div>
      )}
      {sending && (
        <p className="anc-cap__rolling" role="status">
          {ROLLING}
        </p>
      )}
      <div className="anc-cap__grid">
        {view.creatures.map((creature) => {
          const name = nameOf(creature.id);
          const parts = wildPartsById?.[creature.id] ?? resolveDefaultClassParts(creature.classId);
          const { attempt: tried } = creature;
          const open = canTry(creature);
          const state = tried ? (tried.caught ? "caught" : "away") : open ? "open" : "left";
          const mark = { caught: CAUGHT, away: GOT_AWAY, left: view.leftByYou ? LEFT : LEFT_BEHIND, open: null }[state];
          return (
            <section key={creature.id} className="anc-field anc-cap__one" data-state={state} aria-label={name}>
              <div className="anc-fig">
                <CreatureSprite classId={creature.classId} parts={[...parts]} facing="left" scale={4} animate={state === "open" || state === "caught" ? "idle" : "none"} showShadow={false} label={name} />
              </div>
              <div className="anc-cap__who">
                <h3>{name}</h3> {mark && <b className="anc-cap__mark">{mark}</b>}{" "}
                <WildSkills skills={wildSkillsById?.[creature.id] ?? []} classId={creature.classId} />
              </div>
              {tried ? (
                <Tried attempt={tried} />
              ) : !open ? (
                <p>{view.leftByYou ? leftWords(name) : leftBehindWords(name)}</p>
              ) : (
                <div className="anc-cap__choices">
                  <p>
                    <span>{YOUR_CHANCE}</span> {creature.price && <Price price={creature.price} />}
                  </p>
                  {(creature.choices ?? []).map((choice) => {
                    const label = (
                      <>
                        <span className="anc-cap__boosts" aria-hidden="true">
                          {BOOSTS.map((boost) => (
                            <i key={boost} data-lit={choice.boosts >= boost || undefined} />
                          ))}
                        </span>
                        <span className="anc-cap__hint">{choice.hint}</span>
                        <span className="anc-cap__price">
                          <PixelIcon name="energy" scale={1} />
                          {choice.energy}
                        </span>
                      </>
                    );
                    return (
                      <div key={choice.boosts} className="anc-cap__choice" title={choice.canPay ? undefined : cannotPayWords(choice.energy, energy)}>
                        {/* The energy is spent whether or not it works, so it is asked about first. */}
                        <ConfirmButton
                          disabled={sending || !choice.canPay}
                          spokenName={choiceSpokenName(name, choice)}
                          variant={choice.boosts === 0 ? "primary" : undefined}
                          label={label}
                          question={trySureWords(choice.energy)}
                          yes={tryYesWords(choice.energy)}
                          onConfirm={() => tryIt(creature.id, choice.boosts, choice.energy)}
                        />
                        {!choice.canPay && <span className="anc-sr-only"> {cannotPayWords(choice.energy, energy)}</span>}
                      </div>
                    );
                  })}
                  {creature.choices?.[0]?.canPay === false && <p className="anc-cap__poor">{TOO_LITTLE_ENERGY}</p>}
                </div>
              )}
            </section>
          );
        })}
      </div>
      {open ? (
        <div className="anc-b-end__back">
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
        </div>
      ) : (
        <BackToTheMap sending={sending} onLeave={onLeave} />
      )}
    </div>
  );
}

/** What there is to know and to do about a creature that was tried. One that was caught can join the team at once, if there is room. */
function Tried({ attempt }: { attempt: CaptureResult }) {
  const creatures = useQuery(api.creatures.list, attempt.creatureId ? {} : "skip");
  const { full, message, sending, toggle } = useCreatureChoices(creatures ?? []);
  const caught = creatures?.find(({ id }) => id === attempt.creatureId);
  const inTeam = caught ? caught.teamPosition !== null : false;
  const words = inTeam ? "It is in your team now." : attemptWords(attempt);
  return (
    <div className="anc-cap__tried">
      {words && <p>{words}</p>}
      {caught && !inTeam && !full && caught.locked === null && (
        <Button disabled={sending} onClick={() => toggle(caught)}>
          Add to team
        </Button>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}

/** The way back to the map once a fight is over and there is nothing left to decide. */
export function BackToTheMap({ sending, onLeave }: { sending: boolean; onLeave: () => void }) {
  return (
    <div className="anc-b-end__back">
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
    </div>
  );
}
