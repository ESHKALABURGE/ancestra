import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { BattleEvent, EffectKind } from "../../../../packages/game-rules/src/battle/state.ts";
import {
  Badge,
  Button,
  Card,
  ClassBadge,
  CreatureAvatar,
  CreatureSprite,
  isCreatureClassId,
  lookupSkillVisual,
  PART_SLOT_META,
  PixelIcon,
  RegionModifierBanner,
  SkillVfx,
  StatBar,
  type CreatureAnimation,
  type RootClassId,
  type VfxDirection,
} from "../ui-kit";
import {
  classColorKey,
  resolveBattleCreatureParts,
  resolveSkillVfxMeta,
  useBattleScreenStyles,
} from "./battleScreenStyles";
import {
  battleNames,
  BOSS_WORD,
  effectOnCreature,
  effectsOnCreature,
  entryCostWords,
  eventSentence,
  exAwardSentence,
  resultWords,
  runAwayWords,
  skillCardWords,
  TARGET_WORDS,
  tidy,
  UNDISCOVERED,
} from "./battleWords";
import { BackToTheMap, CaptureStep } from "./CaptureStep";
import { PART_NAMES } from "./CollectionScreen";
import { skillPhrase } from "./effectPhrase";
import { useAction } from "./useAction";

// The Daylight Shrine 16-bit RPG battle screen (cards #51, #111, #196, #207).
// Designs: docs/design/screens.md (screen 6) and docs/design/battle.md.
//
// Everything shown comes strictly from the server's answer, `api.battles.view`: creatures, active turn,
// legal moves and targets, upcoming turn order, battle events, and outcome. The browser calculates no
// game outcomes — it only animates the server's events with layered 96x96 sprites and 6-element root-class VFX.

export type FightView = NonNullable<FunctionReturnType<typeof api.battles.view>>;
type Battle = Exclude<FightView, { status: "notStarted" }>;
type BattleCreature = Battle["creatures"][number];
type Turn = NonNullable<Battle["turn"]>;
type TurnMove = Turn["moves"][number];

/** Optional region modifier context passed from the world screen when a region bonus applies (D-76). */
export interface BattleRegionModifier {
  regionName: string;
  classId: string;
  damagePercent: number;
}

/** The two sides, in the order they are shown, with what each is called. */
const SIDES = [
  ["player", "Your team"],
  ["wild", "Wild creatures"],
] as const;

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

/** Visual colour tone for an active status effect chip. */
function effectChipTone(kind: EffectKind): "buff" | "debuff" | "trick" {
  switch (kind) {
    case "shield":
    case "recovery":
    case "speedUp":
    case "empower":
      return "buff";
    case "invisible":
    case "provoke":
      return "trick";
    case "damageOverTime":
    case "stun":
    case "speedDown":
    case "expose":
      return "debuff";
  }
}

/** One queued 16-bit skill cast animation parsed from newly arrived server battle events (#207). */
interface CastBeat {
  key: number;
  attackerId: string;
  targetIds: string[];
  rootClassId: RootClassId;
  direction: VfxDirection;
  skillName: string;
  rare: boolean;
  ex: boolean;
}

/** Parses newly arrived battle events into sequential attack + hit + root-class VFX beats. */
function parseEventCastBeats(
  events: readonly BattleEvent[],
  creatures: readonly BattleCreature[],
  names: ReturnType<typeof battleNames>,
  nextKey: () => number,
): CastBeat[] {
  const byId = new Map(creatures.map((creature) => [creature.id, creature]));
  const beats: CastBeat[] = [];
  let current: CastBeat | null = null;

  for (const event of events) {
    if (event.type === "skillUsed") {
      const attacker = byId.get(event.byId);
      const { rootClassId, rare } = resolveSkillVfxMeta(event.skillId, attacker?.classId ?? "gravorn");
      const direction: VfxDirection = attacker?.side === "wild" ? "to-left" : "to-right";
      const skillName =
        event.skillId === "plain-attack"
          ? "Plain attack"
          : (names.skill(event.skillId) ?? lookupSkillVisual(event.skillId)?.name ?? "Skill");
      current = {
        key: nextKey(),
        attackerId: event.byId,
        targetIds: event.targetId ? [event.targetId] : [],
        rootClassId,
        direction,
        skillName,
        rare,
        ex: event.ex,
      };
      beats.push(current);
      continue;
    }
    if (
      current &&
      (event.type === "damage" || event.type === "heal" || event.type === "effectApplied" || event.type === "effectRefreshed")
    ) {
      if (!current.targetIds.includes(event.targetId)) {
        current.targetIds.push(event.targetId);
      }
    }
  }
  return beats;
}

/**
 * The fight to show in place of the map, if the server's answer is one: a fight that can really be fought, one
 * that is being fought, or one that has ended. A fight that only the stand-in can end stays with the map.
 */
export const fightToShow = (view: FightView | null | undefined): FightView | null =>
  view && (view.status !== "notStarted" || view.canStart) ? view : null;

/** A move the player has picked that still needs its target, and the creature it was picked for. */
export interface WaitingMove {
  creatureId: string;
  skillId: string;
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
 * or when the waiting one is no longer a move of the creature whose turn it is.
 */
export function moveAwaitingTarget(turn: Battle["turn"], waiting: WaitingMove | null): (TurnMove & { targets: string[] }) | null {
  if (!turn || !waiting || waiting.creatureId !== turn.creatureId) return null;
  const move = turn.moves.find((candidate) => candidate.skillId === waiting.skillId);
  return move && move.targets !== null ? { ...move, targets: move.targets } : null;
}

/**
 * The fight the world screen shows in place of the map, and how to leave it once it is over.
 *
 * The server's answer for "my open fight" stops the moment a fight ends. So once a fight is on the screen it is
 * asked for by its own id, which the server still answers after it has ended, and the result stays up until the
 * player goes back to the map.
 */
export function useFightToShow(): { view: FightView; leave: () => void } | null {
  const [encounterId, setEncounterId] = useState<FightView["encounterId"] | null>(null);
  const shown = useQuery(api.battles.view, encounterId ? { encounterId } : "skip");
  const open = useQuery(api.battles.view, shown ? "skip" : {});
  // A won fight whose creatures have not been tried or left yet. The player cannot walk on until they decide, so
  // reopening the app brings them back to it.
  const deciding = useQuery(api.capture.waiting, shown ? "skip" : {});
  const openId = fightToShow(open)?.encounterId ?? deciding;
  useEffect(() => {
    if (openId) setEncounterId(openId);
  }, [openId]);
  const view = fightToShow(shown ?? open);
  return view ? { view, leave: () => setEncounterId(null) } : null;
}

/**
 * Daylight Shrine 16-bit RPG battle screen (#111, #196, #207).
 * `view` is the server's answer, `onLeave` goes back to the map once the fight is over,
 * `startWith` opens with a move awaiting its target, and `regionModifier` optionally displays the active region bonus.
 */
export function BattleScreen({
  view,
  onLeave,
  startWith = null,
  regionModifier = null,
}: {
  view: FightView;
  onLeave: () => void;
  startWith?: WaitingMove | null;
  regionModifier?: BattleRegionModifier | null;
}) {
  useBattleScreenStyles();

  const startBattle = useMutation(api.battles.start);
  const playMove = useMutation(api.battles.move);
  const runAway = useMutation(api.fights.runAway);
  const { message, run } = useAction();
  const [sending, setSending] = useState(false);
  const [waiting, setWaiting] = useState(startWith);

  const initialCount = view.status === "notStarted" ? 0 : view.eventCount;
  const encounterRef = useRef(view.encounterId);
  const prevEventCountRef = useRef(initialCount);
  const fxKeyRef = useRef(0);
  const [fxQueue, setFxQueue] = useState<CastBeat[]>([]);
  const [activeFx, setActiveFx] = useState<CastBeat | null>(null);
  const logScrollRef = useRef<HTMLDivElement | null>(null);

  const liveEventCount = view.status === "notStarted" ? 0 : view.eventCount;

  useEffect(() => {
    if (encounterRef.current !== view.encounterId) {
      encounterRef.current = view.encounterId;
      prevEventCountRef.current = liveEventCount;
      setFxQueue([]);
      setActiveFx(null);
      return;
    }
    if (view.status === "notStarted") return;
    if (view.eventCount > prevEventCountRef.current) {
      const delta = view.eventCount - prevEventCountRef.current;
      prevEventCountRef.current = view.eventCount;
      const fresh = view.events.slice(-delta);
      const localNames = battleNames(view.creatures);
      const beats = parseEventCastBeats(fresh, view.creatures, localNames, () => {
        fxKeyRef.current += 1;
        return fxKeyRef.current;
      });
      if (beats.length > 0) {
        setFxQueue((queue) => [...queue, ...beats]);
      }
    }
  }, [view, liveEventCount]);

  useEffect(() => {
    if (activeFx !== null || fxQueue.length === 0) return;
    const [next, ...rest] = fxQueue;
    setActiveFx(next);
    setFxQueue(rest);
  }, [activeFx, fxQueue]);

  useEffect(() => {
    const el = logScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [liveEventCount]);

  const handleFxComplete = useCallback(() => {
    setActiveFx(null);
  }, []);

  /** Sends one choice to the server. Nothing else can be pressed until it has answered. */
  const send = (choice: () => Promise<unknown>) => {
    setSending(true);
    void run(async () => {
      try {
        await choice();
      } finally {
        setSending(false);
      }
    });
  };

  /** The Run away button with its cost, or the reason there is none. Nothing once the fight is over. */
  const runAwayChoice = view.runAway && (
    <p className="anc-b-runaway">
      {view.runAway.offered && (
        <>
          <Button disabled={sending} onClick={() => send(() => runAway())}>
            Run away
          </Button>{" "}
        </>
      )}
      {runAwayWords(view.runAway)}
    </p>
  );

  if (view.status === "notStarted") {
    const boss = view.kind === "boss";
    return (
      <div className="anc-b-shell">
        <p role="status">{message}</p>
        <Card
          title={boss ? "A boss fight" : "A wild fight"}
          tone={boss ? "highlight" : "parchment"}
          className={cx("anc-b-encounter", boss && "anc-b-encounter--boss")}
        >
          <div className="anc-b-encounter__stage">
            <span className="anc-b-encounter__crest" aria-hidden="true">
              <PixelIcon name={boss ? "crown" : "pvp"} scale={3} />
            </span>
            <p className="anc-b-encounter__lead">
              <strong>{boss ? "A boss and its escorts are here!" : "Wild creatures appear!"}</strong>{" "}
              {view.runAway.offered ? "Fight them, or run away." : "Fight them."}
            </p>
          </div>
          {view.entryCost && (
            <p className="anc-b-entry-seal">
              <PixelIcon name="sparkle" scale={1} className="anc-b-entry-seal__icon" />
              <span>{entryCostWords(view.entryCost)}</span>
            </p>
          )}
          <div className="anc-b-encounter__actions">
            <p className="anc-b-encounter__fight">
              <Button variant="primary" disabled={sending || view.entryCost?.canPay === false} onClick={() => send(() => startBattle())}>
                Fight
              </Button>
            </p>
            {runAwayChoice}
          </div>
          {regionModifier && (
            <div className="anc-b-encounter__modifier">
              <RegionModifierBanner
                regionName={regionModifier.regionName}
                classId={regionModifier.classId}
                damagePercent={regionModifier.damagePercent}
              />
            </div>
          )}
        </Card>
      </div>
    );
  }

  const names = battleNames(view.creatures);
  const creatureById = new Map(view.creatures.map((creature) => [creature.id, creature]));
  const partsById = new Map(
    view.creatures.map((creature) => [creature.id, resolveBattleCreatureParts(creature.classId, creature.skills)]),
  );

  const { turn } = view;
  const actor = turn && creatureById.get(turn.creatureId);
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

  // The creature's own skills in their fixed order, ready or waiting, then any other move the server allows:
  // the plain attack, which is not one of its five skills.
  const choices = !turn || !actor
    ? []
    : [
        ...actor.skills.flatMap((skill) =>
          skill.hidden
            ? []
            : [{ skill, move: turn.moves.find((candidate) => candidate.skillId === skill.skillId), waitTurns: skill.waitTurns ?? 0 }],
        ),
        ...turn.moves
          .filter((move) => !actor.skills.some((skill) => !skill.hidden && skill.skillId === move.skillId))
          .map((move) => ({ skill: move, move, waitTurns: 0 })),
      ];

  return (
    <div className="anc-b-shell">
      <p role="status">{message}</p>
      {view.status === "over" && (
        <Card
          title="The fight is over"
          tone={view.result === "win" ? "highlight" : "stone"}
          className={cx("anc-b-result", view.result && `anc-b-result--${view.result}`)}
        >
          <p className="anc-b-result__headline">
            {view.result === "win" && <PixelIcon name="crown" scale={2} className="anc-b-result__icon" />}
            <strong>{resultWords(view.result, view.endedBy)}</strong>
          </p>
          {view.exAwards.length > 0 && (
            <div className="anc-b-ex-awards">
              {view.exAwards.map((award) => (
                <p key={`${award.creatureId}-${award.part}`} className="anc-b-ex-award">
                  <PixelIcon name="sparkle" scale={1} className="anc-b-ex-award__icon" />
                  <span>{exAwardSentence(award, PART_NAMES[award.part], names)}</span>
                </p>
              ))}
            </div>
          )}
          {/* After a win, the capture step (#107). It shows nothing when the fight offers nothing to capture. */}
          {view.result === "win" ? (
            <CaptureStep encounterId={view.encounterId} nameOf={names.creature} sending={sending} send={send} onLeave={onLeave} />
          ) : (
            <BackToTheMap sending={sending} onLeave={onLeave} />
          )}
        </Card>
      )}
      {regionModifier && (
        <RegionModifierBanner
          regionName={regionModifier.regionName}
          classId={regionModifier.classId}
          damagePercent={regionModifier.damagePercent}
          compact
        />
      )}
      <div className="anc-b-layout">
        {turn && actor && (
          <Card title={`${names.creature(actor.id)}'s turn`} tone="highlight" className="anc-b-area-deck anc-b-deck">
            {awaiting ? (
              <div className="anc-b-target-panel">
                <p className="anc-b-deck__intro">
                  <CreatureAvatar
                    classId={actor.classId}
                    parts={partsById.get(actor.id)}
                    facing="right"
                    size="sm"
                    active
                    label={names.creature(actor.id)}
                  />
                  <span>Choose a target for {awaiting.name}.</span>
                </p>
                <p className="anc-b-target-grid">
                  {awaiting.targets.map((targetId) => {
                    const targetCreature = creatureById.get(targetId);
                    return (
                      <span key={targetId} className="anc-b-target-chip">
                        {targetCreature && (
                          <CreatureAvatar
                            classId={targetCreature.classId}
                            parts={partsById.get(targetId)}
                            facing={targetCreature.side === "wild" ? "left" : "right"}
                            size="sm"
                            label={names.creature(targetId)}
                          />
                        )}
                        <Button variant="primary" disabled={sending} onClick={() => play(awaiting.skillId, targetId)}>
                          {names.creature(targetId)}
                        </Button>{" "}
                      </span>
                    );
                  })}
                  <Button disabled={sending} onClick={() => setWaiting(null)}>
                    Choose another move
                  </Button>
                </p>
              </div>
            ) : (
              <>
                <p className="anc-b-deck__intro">
                  <CreatureAvatar
                    classId={actor.classId}
                    parts={partsById.get(actor.id)}
                    facing="right"
                    size="sm"
                    active
                    label={names.creature(actor.id)}
                  />
                  <span>Choose a move.</span>
                </p>
                <div className="anc-b-move-grid">
                  {choices.map(({ skill, move, waitTurns }) => {
                    const visual = lookupSkillVisual(skill.skillId);
                    const isPlain = skill.part === null;
                    const partIcon = skill.part ? PART_SLOT_META[skill.part].icon : "pvp";
                    return (
                      <div
                        key={skill.skillId}
                        className={cx(
                          "anc-b-move-card",
                          visual && `anc-b-move-card--${visual.classId}`,
                          isPlain && "anc-b-move-card--plain",
                          skill.ex && "anc-b-move-card--ex",
                          !move && "anc-b-move-card--waiting",
                        )}
                      >
                        <div className="anc-b-move-card__top">
                          <span
                            className={cx("anc-b-move-card__icons", visual && `anc-b-move-card__icons--${visual.classId}`)}
                            aria-hidden="true"
                          >
                            <PixelIcon name={partIcon} scale={1} />
                            {visual && <PixelIcon name={visual.classId} scale={1} />}
                          </span>
                          <Button
                            variant={isPlain ? "secondary" : "primary"}
                            disabled={sending || !move}
                            onClick={() => move && press(move)}
                            className="anc-b-move-card__btn"
                          >
                            {skill.name}
                          </Button>{" "}
                          {skill.ex && <Badge tone="ex">EX</Badge>}
                        </div>
                        <p className="anc-b-move-card__desc">
                          {skillPhrase(skill.effects)}. Target: {TARGET_WORDS[skill.target]}.
                          {!move && (
                            <span className="anc-b-move-card__wait">
                              {waitTurns > 0
                                ? ` Waiting, ${waitTurns} ${waitTurns === 1 ? "turn" : "turns"} left.`
                                : " It cannot be used right now."}
                            </span>
                          )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {runAwayChoice}
          </Card>
        )}
        {view.upcomingTurns.length > 0 && (
          <Card title="Turn order" className="anc-b-area-timeline anc-b-timeline">
            <ol>
              {view.upcomingTurns.map((creatureId, place) => {
                const queued = creatureById.get(creatureId);
                return (
                  // The same creature can be in the list more than once, so its place is its key.
                  <li key={place}>
                    {queued && (
                      <CreatureAvatar
                        classId={queued.classId}
                        parts={partsById.get(creatureId)}
                        facing={queued.side === "wild" ? "left" : "right"}
                        size="sm"
                        active={place === 0}
                        defeated={queued.defeated}
                        label={names.creature(creatureId)}
                        className="anc-b-timeline__avatar"
                      />
                    )}
                    <span>{names.creature(creatureId)}</span> {place === 0 && <Badge tone="info">Moving now</Badge>}
                  </li>
                );
              })}
            </ol>
          </Card>
        )}
        <div className={cx("anc-b-area-arena anc-b-arena", view.kind === "boss" && "anc-b-arena--boss")}>
          <div className="anc-b-arena__vfx">
            <SkillVfx
              key={activeFx?.key ?? 0}
              rootClassId={activeFx?.rootClassId ?? "emberoth"}
              active={activeFx !== null}
              direction={activeFx?.direction ?? "to-right"}
              skillName={activeFx?.skillName}
              rare={activeFx?.rare ?? false}
              ex={activeFx?.ex ?? false}
              onComplete={handleFxComplete}
            />
          </div>
          <div className="anc-b-arena__sides">
            {SIDES.map(([side, title]) => (
              <Card key={side} title={title} className={cx("anc-b-side", `anc-b-side--${side}`)}>
                <div className="anc-b-side__list">
                  {view.creatures
                    .filter((creature) => creature.side === side)
                    .map((creature) => {
                      const facing = side === "wild" ? "left" : "right";
                      const spriteParts = partsById.get(creature.id) ?? [];
                      const isBoss = creature.id === view.bossId;
                      const isActing = view.status === "going" && turn?.creatureId === creature.id;
                      const isTargetable = Boolean(awaiting?.targets.includes(creature.id));
                      const lowHp = !creature.defeated && creature.fullHealth > 0 && creature.health / creature.fullHealth <= 0.25;

                      let animation: CreatureAnimation = creature.defeated ? "none" : "idle";
                      if (activeFx?.attackerId === creature.id) animation = "attack";
                      else if (activeFx?.targetIds.includes(creature.id)) animation = "hit";

                      return (
                        <div
                          key={creature.id}
                          className={cx(
                            "anc-b-fighter",
                            `anc-b-fighter--${side}`,
                            isActing && "anc-b-fighter--acting",
                            isBoss && "anc-b-fighter--boss",
                            isTargetable && "anc-b-fighter--targetable",
                            creature.defeated && "anc-b-fighter--defeated",
                          )}
                        >
                          <div className={cx("anc-b-fighter__stage", `anc-b-fighter__stage--${classColorKey(creature.classId)}`)}>
                            <div className="anc-b-fighter__sprite-wrap">
                              <CreatureSprite
                                classId={creature.classId}
                                parts={spriteParts}
                                facing={facing}
                                scale={1}
                                animate={animation}
                                showShadow={false}
                                label={names.creature(creature.id)}
                                className="anc-b-fighter__sprite"
                              />
                            </div>
                            <div className="anc-b-fighter__ground" aria-hidden="true" />
                          </div>
                          <div className="anc-b-fighter__hud">
                            <p className="anc-b-fighter__head">
                              {isBoss && <PixelIcon name="crown" scale={1} className="anc-b-boss-icon" />}
                              <strong>{names.creature(creature.id)}</strong> {isBoss && <Badge tone="info">{BOSS_WORD}</Badge>}{" "}
                              {creature.defeated && <Badge tone="danger">Defeated</Badge>}{" "}
                              {isCreatureClassId(creature.classId) && <ClassBadge classId={creature.classId} size="sm" />}
                            </p>
                            <StatBar
                              label="Health"
                              ariaLabel={`${names.creature(creature.id)} Health`}
                              value={tidy(creature.health)}
                              max={tidy(creature.fullHealth)}
                              tone={lowHp ? "danger" : "health"}
                            />
                            {creature.effects.length === 0 ? (
                              <p className="anc-b-effects anc-b-effects--none">{effectsOnCreature(creature.effects)}</p>
                            ) : (
                              <div className="anc-b-effects anc-b-effects--active">
                                <span className="anc-b-effects__lead">On it:</span>{" "}
                                {creature.effects.map((effect, index) => (
                                  <span
                                    key={`${effect.kind}-${index}`}
                                    className={cx("anc-b-effect-chip", `anc-b-effect-chip--${effectChipTone(effect.kind)}`)}
                                  >
                                    {effectOnCreature(effect)}
                                    {index < creature.effects.length - 1 ? ";" : "."}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          {side !== "player" && creature.skills.length > 0 && (
                            <div className="anc-b-wild-skills">
                              {creature.skills.map((card) => {
                                if (card.hidden) {
                                  const slot = PART_SLOT_META[card.part];
                                  return (
                                    <div
                                      key={card.key}
                                      className="anc-mystery-card anc-mystery-card--compact"
                                      role="group"
                                      aria-label={`Undiscovered ${slot.label} skill`}
                                      data-part={card.part}
                                      data-mystery="true"
                                    >
                                      <span className="anc-mystery-card__shimmer" aria-hidden="true" />
                                      <div className="anc-mystery-card__slot">
                                        <PixelIcon name={slot.icon} scale={1} className="anc-mystery-card__slot-icon" />
                                        <span className="anc-mystery-card__slot-name">{PART_NAMES[card.part]}:</span>
                                      </div>
                                      <div className="anc-mystery-card__seal">
                                        <span className="anc-mystery-card__q">{UNDISCOVERED}</span>
                                      </div>
                                    </div>
                                  );
                                }
                                const visual = lookupSkillVisual(card.skillId);
                                return (
                                  <div
                                    key={card.skillId}
                                    className={cx(
                                      "anc-b-wild-skill",
                                      visual && `anc-b-wild-skill--${visual.classId}`,
                                      card.ex && "anc-b-wild-skill--ex",
                                    )}
                                  >
                                    {card.part && <PixelIcon name={PART_SLOT_META[card.part].icon} scale={1} />}
                                    <span>{skillCardWords(card, PART_NAMES)}</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </Card>
            ))}
          </div>
        </div>
        <Card title="What happened" tone="stone" className="anc-b-area-log anc-b-log">
          <div className="anc-b-log-scroll" ref={logScrollRef}>
            {view.events.length === 0 ? (
              <p>Nothing yet.</p>
            ) : (
              <ol start={view.eventsFrom + 1}>
                {view.events.map((event, place) => (
                  <li key={view.eventsFrom + place}>{eventSentence(event, names)}</li>
                ))}
              </ol>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
