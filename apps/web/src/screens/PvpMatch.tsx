import { useMutation } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import {
  Badge,
  Button,
  Card,
  ClassBadge,
  CreatureAvatar,
  CreatureSprite,
  isCreatureClassId,
  lookupSkillVisual,
  MysteryBattleCard,
  PixelIcon,
  SkillCard,
  SkillVfx,
  StatBar,
  type CreatureAnimation,
  type RootClassId,
  type VfxDirection,
} from "../ui-kit";
import { ConfirmButton } from "./ConfirmButton";
import { PART_NAMES } from "./CollectionScreen";
import { descriptionPhrase, skillEffectsToMetrics, skillPhrase, targetShortLabel } from "./effectPhrase";
import { battleNames, effectsOnCreature, eventSentence, isHiddenCard, skillCardWords, TARGET_WORDS, tidy } from "./matchWords";
import { countdownPercent, partsForMatchCreature, resolveSkillElement, usePvpScreenStyles } from "./pvpScreenStyles";
import {
  AFTER_MATCH,
  forfeitWarning,
  hasPassed,
  heldWagerWords,
  matchResultWords,
  secondsLeft,
  sureWords,
  timedOutWords,
  turnTimeWords,
  turnWords,
  versus,
  type MatchBegun,
  type MatchView,
  type Side,
} from "./pvpWords";
import { useSending } from "./useSending";

// Live Sunlit 16-Bit Colosseum Battle Arena (cards #130, #131, docs/design/pvp.md sections 1 and 2.6, screen 6).
//
// Everything on it is the server's one answer, `api.matches.view`, which both players watch: the creatures,
// whose turn it is, when the turn ends, the upcoming turn order, what has happened and how it ended. The moves
// and targets are sent only to the player whose turn it is, so on the other player's turn there are none to
// show. The browser works nothing out. It sends only a skill and a target, or that the player gives up.
//
// The server keeps the turn's time and skips a turn that runs out by itself, so this screen never has to. The
// only things kept in the browser are which move is waiting for its target and transient cast VFX playback.

type Turn = NonNullable<MatchBegun["turn"]>;
type TurnMove = NonNullable<Turn["moves"]>[number];

export { skillEffectsToMetrics, targetShortLabel };

/** A move the player has picked that still needs its target, and the creature it was picked for. */
export interface WaitingMove {
  creatureId: string;
  skillId: string;
}

interface ActiveVfx {
  rootClassId: RootClassId;
  direction: VfxDirection;
  skillName?: string;
  rare: boolean;
  ex: boolean;
  attackerId?: string;
  targetId?: string;
  key: number;
}

/**
 * What pressing a move does. A move that takes no chosen target is sent at once. A move that needs one waits
 * for the player to choose it: the browser never chooses a target (D-16).
 */
export const afterMovePress = (
  creatureId: string,
  move: Pick<TurnMove, "skillId" | "targets">,
): { send: { skillId: string } } | { wait: WaitingMove } =>
  move.targets === null ? { send: { skillId: move.skillId } } : { wait: { creatureId, skillId: move.skillId } };

/**
 * The move that is waiting for its target, with the targets the server allows. Nothing when no move is waiting,
 * when it is not this player's turn, or when the waiting one is no longer a move of the creature whose turn it is.
 */
export function moveAwaitingTarget(turn: MatchBegun["turn"], waiting: WaitingMove | null): (TurnMove & { targets: string[] }) | null {
  if (!turn?.moves || !waiting || waiting.creatureId !== turn.creatureId) return null;
  const move = turn.moves.find((candidate) => candidate.skillId === waiting.skillId);
  return move && move.targets !== null ? { ...move, targets: move.targets } : null;
}

const otherSide = (side: Side): Side => (side === "A" ? "B" : "A");

/**
 * Live 16-bit Colosseum Battle Arena (#131). `view` is the server's answer, `now` is the browser's clock,
 * `onLeave` goes back to the lobby once the match is over, and `startWith` opens with a move awaiting target.
 */
export function PvpMatch({
  view,
  now,
  onLeave,
  startWith = null,
}: {
  view: MatchView;
  now: number;
  onLeave?: () => void;
  startWith?: WaitingMove | null;
}) {
  usePvpScreenStyles();
  const startMatch = useMutation(api.matches.start);
  const playMove = useMutation(api.matches.move);
  const giveUp = useMutation(api.matches.forfeit);
  const { message, sending, send } = useSending();
  const [waiting, setWaiting] = useState(startWith);
  const [vfx, setVfx] = useState<ActiveVfx | null>(null);
  const clearVfx = useCallback(() => setVfx(null), []);

  const eventCount = view.status === "notStarted" ? 0 : view.eventCount;
  const prevEventCountRef = useRef(eventCount);
  const vfxSeqRef = useRef(0);

  useEffect(() => {
    if (view.status === "notStarted") {
      prevEventCountRef.current = 0;
      return;
    }
    const prev = prevEventCountRef.current;
    prevEventCountRef.current = view.eventCount;
    const delta = view.eventCount - prev;
    if (delta <= 0) return;
    const freshEvents = view.events.slice(-Math.min(delta, view.events.length));
    const newest = [...freshEvents].reverse().find((event) => event.type === "skillUsed");
    if (!newest || newest.type !== "skillUsed") return;
    const caster = view.creatures.find((creature) => creature.id === newest.byId);
    const visual = lookupSkillVisual(newest.skillId);
    const rootClassId = resolveSkillElement(newest.skillId, caster?.classId);
    const direction: VfxDirection = caster?.side === view.youAre ? "to-right" : "to-left";
    const cardMatch = caster?.skills.find((s) => !isHiddenCard(s) && s.skillId === newest.skillId);
    const skillName = visual?.name ?? (cardMatch && !isHiddenCard(cardMatch) ? cardMatch.name : undefined);
    vfxSeqRef.current += 1;
    setVfx({
      rootClassId,
      direction,
      skillName,
      rare: visual?.rare ?? false,
      ex: newest.ex,
      attackerId: newest.byId,
      targetId: newest.targetId ?? undefined,
      key: vfxSeqRef.current,
    });
  }, [view]);

  const name = view.opponent.displayName;
  const giveUpChoice = (
    <p className="anc-pvp-forfeit-row">
      <ConfirmButton
        variant="danger"
        label="Give up"
        question={sureWords("Giving up")}
        yes="Yes, give up"
        disabled={sending}
        onConfirm={() => send(() => giveUp())}
      />{" "}
      <span>{forfeitWarning("Giving up", view.wager, name)}</span>
    </p>
  );

  if (view.status === "notStarted") {
    return (
      <>
        <p role="status" className="anc-pvp-status-toast">
          {message}
        </p>
        <Card tone="highlight" title={`Your match against ${name}`}>
          <p>
            {versus(view.size)}. {heldWagerWords(view.wager)}
          </p>
          <p>The draft is finished and both teams are fixed. Either of you can start the match.</p>
          <p className="anc-pvp-actions">
            <Button variant="primary" disabled={sending} onClick={() => send(() => startMatch())}>
              Start the match
            </Button>
          </p>
          {giveUpChoice}
        </Card>
      </>
    );
  }

  const them = otherSide(view.youAre);
  const names = battleNames(view.creatures, { [view.youAre]: "Your", [them]: `${name}'s` });
  const { turn, result } = view;
  const actor = turn && view.creatures.find((creature) => creature.id === turn.creatureId);
  const awaiting = moveAwaitingTarget(turn, waiting);
  const play = (skillId: string, targetId?: string) => {
    setWaiting(null);
    send(() => playMove(targetId === undefined ? { skillId } : { skillId, targetId }));
  };
  const press = (move: TurnMove) => {
    if (!turn) return;
    const next = afterMovePress(turn.creatureId, move);
    if ("send" in next) play(next.send.skillId);
    else setWaiting(next.wait);
  };
  // On the player's own turn: the creature's skills in their fixed order, ready or waiting, then any other move
  // the server allows (the plain attack, which is not one of its five skills). On the other player's turn the
  // server sends no moves, so there are no choices.
  const moves = turn?.moves ?? null;
  const choices =
    !moves || !actor
      ? []
      : [
          ...actor.skills.flatMap((skill) =>
            isHiddenCard(skill) ? [] : [{ skill, move: moves.find((candidate) => candidate.skillId === skill.skillId), waitTurns: skill.waitTurns ?? 0 }],
          ),
          ...moves
            .filter((move) => !actor.skills.some((skill) => !isHiddenCard(skill) && skill.skillId === move.skillId))
            .map((move) => ({ skill: move, move, waitTurns: 0 })),
        ];

  const turnRemaining = turn ? secondsLeft(turn.endsAt, now) : 0;
  const turnUrgent = turn !== null && !hasPassed(turn.endsAt, now) && turnRemaining <= 10;
  const turnPct = turn ? countdownPercent(turn.endsAt, view.turnSeconds, now) : 0;

  return (
    <>
      <p role="status" className="anc-pvp-status-toast">
        {message}
      </p>
      {result && (
        <Card
          tone={result.youWon === true ? "highlight" : "stone"}
          className={result.youWon === true ? "anc-pvp-result-card--win" : result.youWon === false ? "anc-pvp-result-card--loss" : undefined}
          title={`Your match against ${name} is over`}
        >
          {matchResultWords(view, result).map((line, place) => (
            <p key={line}>{place === 0 ? <strong>{line}</strong> : line}</p>
          ))}
          <p className="anc-pvp-note">{AFTER_MATCH}</p>
          {onLeave && (
            <p className="anc-pvp-actions">
              <Button variant="primary" onClick={onLeave}>
                Back to the lobby
              </Button>
            </p>
          )}
        </Card>
      )}
      {view.upcomingTurns.length > 0 && (
        <Card title="Turn order">
          <ol className="anc-pvp-order-list">
            {view.upcomingTurns.map((creatureId, place) => {
              const fighter = view.creatures.find((creature) => creature.id === creatureId);
              return (
                // The same creature can be in the list more than once, so its place is its key.
                <li key={place} className={`anc-pvp-order-chip ${place === 0 ? "anc-pvp-order-chip--now" : ""}`}>
                  {fighter && (
                    <CreatureAvatar
                      classId={fighter.classId}
                      parts={partsForMatchCreature(fighter)}
                      facing={fighter.side === view.youAre ? "right" : "left"}
                      size="sm"
                      active={place === 0}
                      defeated={fighter.defeated}
                    />
                  )}
                  <span>
                    {names.creature(creatureId)} {place === 0 && <Badge tone="info">Moving now</Badge>}
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>
      )}
      {view.creatures.length > 0 && (
        <div className="anc-pvp-arena-stage">
          <div className="anc-pvp-arena-vfx-layer">
            <SkillVfx
              key={vfx?.key ?? 0}
              rootClassId={vfx?.rootClassId ?? "emberoth"}
              active={vfx !== null}
              direction={vfx?.direction ?? "to-right"}
              skillName={vfx?.skillName}
              rare={vfx?.rare ?? false}
              ex={vfx?.ex ?? false}
              onComplete={clearVfx}
              className="anc-pvp-arena-vfx"
            />
          </div>
          {[view.youAre, them].map((side) => {
            const isYours = side === view.youAre;
            return (
              <Card
                key={side}
                className={`anc-pvp-team-card ${isYours ? "anc-pvp-team-card--yours" : "anc-pvp-team-card--theirs"}`}
                title={isYours ? "Your team" : `${name}'s team`}
              >
                <div className="anc-pvp-fighters">
                  {view.creatures
                    .filter((creature) => creature.side === side)
                    .map((creature) => {
                      const isActing = turn?.creatureId === creature.id;
                      const isTargetable = awaiting?.targets.includes(creature.id) ?? false;
                      const spriteParts = partsForMatchCreature(creature);
                      const hiddenCards = creature.skills.flatMap((card) => (isHiddenCard(card) ? [card] : []));
                      const hpRatio = creature.fullHealth > 0 ? creature.health / creature.fullHealth : 0;
                      let anim: CreatureAnimation = "none";
                      if (!creature.defeated) {
                        if (vfx?.attackerId === creature.id) anim = "attack";
                        else if (vfx?.targetId === creature.id) anim = "hit";
                        else if (view.status === "going") anim = "idle";
                      }
                      return (
                        <div
                          key={creature.id}
                          className={`anc-pvp-fighter ${isActing ? "anc-pvp-fighter--acting" : ""} ${isTargetable ? "anc-pvp-fighter--targetable" : ""} ${creature.defeated ? "anc-pvp-fighter--defeated" : ""}`}
                        >
                          <div className="anc-pvp-fighter__sprite">
                            <CreatureSprite
                              classId={creature.classId}
                              parts={spriteParts}
                              facing={isYours ? "right" : "left"}
                              scale={1}
                              animate={anim}
                              label={names.creature(creature.id)}
                            />
                          </div>
                          <p className="anc-pvp-fighter__head">
                            <strong>{names.creature(creature.id)}</strong> {creature.defeated && <Badge tone="danger">Defeated</Badge>}
                          </p>
                          <div className="anc-pvp-fighter__hp">
                            <StatBar
                              label="Health"
                              ariaLabel={`${names.creature(creature.id)} Health`}
                              value={tidy(creature.health)}
                              max={tidy(creature.fullHealth)}
                              tone={hpRatio <= 0.25 ? "danger" : "health"}
                            />
                          </div>
                          <p className="anc-pvp-fighter__effects">{effectsOnCreature(creature.effects)}</p>
                          <ul className="anc-pvp-fighter__skills">
                            {creature.skills.map((card) =>
                              isHiddenCard(card) ? (
                                // A "?" card has no skill to name it by, so the server gives it a key; MysteryBattleCard renders the visual plaque below.
                                <li key={card.key} className="anc-sr-only">
                                  {skillCardWords(card, PART_NAMES)}
                                </li>
                              ) : (
                                <li key={card.skillId} className={`anc-pvp-part-row ${card.ex ? "anc-pvp-part-row--ex" : ""}`}>
                                  <PixelIcon name={card.part ?? "pvp"} scale={1} className="anc-pvp-part-row__icon" />
                                  <span>
                                    {skillCardWords(card, PART_NAMES)}
                                    {card.waitTurns !== null && card.waitTurns > 0
                                      ? ` Waiting, ${card.waitTurns} ${card.waitTurns === 1 ? "turn" : "turns"} left.`
                                      : ""}
                                  </span>
                                </li>
                              ),
                            )}
                          </ul>
                          {hiddenCards.length > 0 && (
                            <div className="anc-pvp-mystery-tray">
                              {hiddenCards.map((card) => (
                                <MysteryBattleCard key={card.key} partSlot={card.part} size="compact" />
                              ))}
                            </div>
                          )}
                          {isCreatureClassId(creature.classId) && (
                            <div className="anc-pvp-fighter__class">
                              <ClassBadge classId={creature.classId} size="sm" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {turn && actor && (
        <Card tone={turn.yours ? "highlight" : "parchment"} title={`Your match against ${name}`}>
          <div className="anc-pvp-turn-banner">
            <p className="anc-pvp-note">
              {versus(view.size)}. {heldWagerWords(view.wager)}
            </p>
            <div className={`anc-pvp-turn-crest ${turn.yours ? "" : "anc-pvp-turn-crest--theirs"}`}>
              <CreatureAvatar
                classId={actor.classId}
                parts={partsForMatchCreature(actor)}
                facing={actor.side === view.youAre ? "right" : "left"}
                size="sm"
                active
              />
              <div className="anc-pvp-turn-crest__body">
                <p>
                  <strong>{turnWords(turn.yours, names.creature(actor.id), name)}</strong>
                </p>
                <p>{turnTimeWords(turn.endsAt, view.turnSeconds, now)}</p>
                <div className="anc-pvp-clock-track" aria-hidden="true">
                  <div
                    className={`anc-pvp-clock-fill ${turnUrgent ? "anc-pvp-clock-fill--urgent" : ""}`}
                    style={{ width: `${turnPct}%` }}
                  />
                </div>
              </div>
            </div>
            {view.timedOutTurnsInARow && (
              <p className="anc-pvp-timeout-strip">
                {timedOutWords(view.timedOutTurnsInARow, view.youAre, view.timedOutTurnsToForfeit, name)}
              </p>
            )}
            {moves &&
              (awaiting ? (
                <div className="anc-pvp-target-box">
                  <p>
                    <strong>Choose a target for {awaiting.name}.</strong>
                  </p>
                  <p className="anc-pvp-actions">
                    {awaiting.targets.map((targetId) => (
                      <span key={targetId}>
                        <Button variant="primary" disabled={sending} onClick={() => play(awaiting.skillId, targetId)}>
                          {names.creature(targetId)}
                        </Button>{" "}
                      </span>
                    ))}
                    <Button disabled={sending} onClick={() => setWaiting(null)}>
                      Choose another move
                    </Button>
                  </p>
                </div>
              ) : (
                <>
                  <p>
                    <strong>Choose a move.</strong>
                  </p>
                  <div className="anc-pvp-card-hand" role="group" aria-label={`${names.creature(actor.id)} skill cards`}>
                    {choices.map(({ skill, move, waitTurns }) => {
                      const visual = lookupSkillVisual(skill.skillId);
                      const cardRootClassId =
                        visual?.classId ?? (isCreatureClassId(actor.classId) ? actor.classId : undefined);
                      const effectLine = `${skillPhrase(skill.effects)}. Target: ${TARGET_WORDS[skill.target]}.`;
                      const extraWords = descriptionPhrase(skill);
                      const statusLine = !move
                        ? waitTurns > 0
                          ? `Waiting, ${waitTurns} ${waitTurns === 1 ? "turn" : "turns"} left.`
                          : "It cannot be used right now."
                        : "";
                      const cardDesc = [effectLine, statusLine, extraWords].filter(Boolean).join(" ");
                      const cardMetrics = skillEffectsToMetrics(skill.effects, cardRootClassId);
                      const cardTargetLabel = targetShortLabel(skill.target);
                      const badgeText = !move
                        ? waitTurns > 0
                          ? `Wait ${waitTurns}t`
                          : "Locked"
                        : skill.skillId === "plain-attack"
                          ? "Plain"
                          : undefined;
                      return (
                        <div
                          key={skill.skillId}
                          className={`anc-pvp-card-slot ${!move ? "anc-pvp-card-slot--waiting" : ""}`}
                          data-pvp-move-skill={skill.skillId}
                        >
                          <SkillCard
                            skillId={skill.skillId}
                            name={skill.name}
                            description={cardDesc}
                            metrics={cardMetrics}
                            targetLabel={cardTargetLabel}
                            rootClassId={cardRootClassId}
                            partSlot={skill.part ?? undefined}
                            rare={visual?.rare}
                            ex={skill.ex}
                            badgeText={badgeText}
                            disabled={sending || !move}
                            interactive
                            size="dock"
                            onClick={() => move && press(move)}
                            ariaLabel={`${skill.name}${skill.ex ? " EX" : ""}: ${cardDesc}`}
                            className="anc-pvp-dock-skill-card"
                          />
                        </div>
                      );
                    })}
                  </div>
                  {/* Accessible flat move list preserving exact plain-language move summary and EX badge semantics */}
                  <div className="anc-sr-only" data-pvp-accessible-moves="true">
                    {choices.map(({ skill, move, waitTurns }) => {
                      const extraWords = descriptionPhrase(skill);
                      return (
                        <p key={skill.skillId}>
                          <button
                            type="button"
                            tabIndex={-1}
                            disabled={sending || !move}
                            onClick={() => move && press(move)}
                          >
                            {skill.name}
                          </button>{" "}
                          {skill.ex && <Badge tone="ex">EX</Badge>} {skillPhrase(skill.effects)}. Target: {TARGET_WORDS[skill.target]}.
                          {!move &&
                            (waitTurns > 0
                              ? ` Waiting, ${waitTurns} ${waitTurns === 1 ? "turn" : "turns"} left.`
                              : " It cannot be used right now.")}
                          {extraWords ? ` ${extraWords}` : ""}
                        </p>
                      );
                    })}
                  </div>
                </>
              ))}
          </div>
          {giveUpChoice}
        </Card>
      )}
      <Card className="anc-pvp-chronicle" title="What happened">
        {view.events.length === 0 ? (
          <p className="anc-pvp-muted">{result ? "No turn was played." : "Nothing yet."}</p>
        ) : (
          <ol start={view.eventsFrom + 1}>
            {view.events.map((event, place) => (
              <li key={view.eventsFrom + place}>{eventSentence(event, names)}</li>
            ))}
          </ol>
        )}
      </Card>
    </>
  );
}
