import { useMutation } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { EffectKind } from "../../../../packages/game-rules/src/battle/state.ts";
import {
  Badge,
  Button,
  Card,
  ClassBadge,
  CreatureAvatar,
  CreatureSprite,
  isCreatureClassId,
  isUndiscoveredSkillCard,
  MysteryBattleCard,
  PixelIcon,
  playBattleOutcome,
  playCardSelect,
  playCountdownTick,
  playMysteryInspect,
  playTargetLock,
  playTurnStart,
  playUiClick,
  resolveAaaSkillVfx,
  resolveBattleEffectFromEvents,
  resolvePrimaryBattleEffect,
  resolvePvpOutcomeAudio,
  resolveSkillCardVisual,
  SkillCard,
  SkillVfx,
  StatBar,
  useAmbientScene,
  useZoneMusic,
  VFX_PLAYBACK_PACE,
  type BattleEffectType,
  type CreatureAnimation,
  type CreaturePartSlot,
  type RootClassId,
  type ServerSkillMetadata,
  type VfxAnchorPoint,
  type VfxDirection,
} from "../ui-kit";
import { ConfirmButton } from "./ConfirmButton";
import { PART_NAMES } from "./CollectionScreen";
import { descriptionPhrase, skillEffectsToMetrics, skillPhrase, targetShortLabel } from "./effectPhrase";
import {
  battleNames,
  effectOnCreature,
  effectsOnCreature,
  eventSentence,
  isHiddenCard,
  skillCardWords,
  TARGET_WORDS,
  tidy,
} from "./matchWords";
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

// Live Sunlit 16-Bit Colosseum 3v3 Faceoff Arena (cards #130, #131, docs/design/pvp.md sections 1 and 2.6, screen 6).
//
// Everything on it is the server's one answer, `api.matches.view`, which both players watch: the creatures,
// whose turn it is, when the turn ends, the upcoming turn order, what has happened and how it ended. The moves
// and targets are sent only to the player whose turn it is, so on the other player's turn there are none to
// show. The browser works nothing out. It sends only a skill and a target, or that the player gives up.
//
// The server keeps the turn's time and skips a turn that runs out by itself, so this screen never has to. The
// only things kept in the browser are which move is waiting for its target, which fighter is being inspected,
// whether the floating battle log drawer is open, and transient cast VFX playback.

type Turn = NonNullable<MatchBegun["turn"]>;
type TurnMove = NonNullable<Turn["moves"]>[number];

export { skillEffectsToMetrics, targetShortLabel };

/** Sunlit stone courtyard backdrop shared with PvE Wakeshore, layered over a painted CSS colosseum fallback. */
export const PVP_ARENA_BACKDROP_SRC = "/assets/battle/bg-wakeshore.png";

/** A move the player has picked that still needs its target, and the creature it was picked for. */
export interface WaitingMove {
  creatureId: string;
  skillId: string;
}

/** One floating RPG combat number or status badge anchored above a PvP fighter (#565). */
export interface PvpFloatPopup {
  text: string;
  tone: "damage" | "heal" | "shield" | "status";
}

function formatPvpStatusPopup(effect: string): PvpFloatPopup | null {
  switch (effect) {
    case "shield":
      return { text: "SHIELD", tone: "shield" };
    case "burn":
      return { text: "BURN!", tone: "status" };
    case "poison":
      return { text: "POISON!", tone: "status" };
    case "stun":
      return { text: "STUN!", tone: "status" };
    case "speedUp":
      return { text: "HASTE", tone: "status" };
    case "speedDown":
      return { text: "SLOW", tone: "status" };
    case "empower":
      return { text: "EMPOWER", tone: "status" };
    case "expose":
      return { text: "EXPOSE", tone: "status" };
    case "invisible":
      return { text: "STEALTH", tone: "status" };
    case "provoke":
      return { text: "TAUNT", tone: "status" };
    case "recovery":
      return { text: "REGEN", tone: "heal" };
    case "damageOverTime":
      return { text: "DOT!", tone: "status" };
    default: {
      const label = effect.trim().toUpperCase();
      return label ? { text: label, tone: "status" } : null;
    }
  }
}

/** One queued AAA battle animation beat parsed from newly arrived PvP server events (#565, #537). */
export interface PvpCastBeat {
  key: number;
  skillId: string;
  artKey?: string | null;
  partSlot?: CreaturePartSlot | null;
  attackerId: string;
  targetIds: string[];
  rootClassId: RootClassId;
  direction: VfxDirection;
  effectType: BattleEffectType;
  effectKind?: string;
  skillName?: string;
  rare: boolean;
  ex: boolean;
  shake: "none" | "light" | "medium" | "heavy";
  impactMs: number;
  popups: Record<string, PvpFloatPopup[]>;
}

/** Parses newly arrived PvP battle events into sequential attack + hit + AAA per-skill VFX beats. */
export function parsePvpCastBeats(
  events: readonly MatchBegun["events"][number][],
  creatures: readonly MatchBegun["creatures"][number][],
  youAre: Side,
  nextKey: () => number,
): PvpCastBeat[] {
  const byId = new Map(creatures.map((creature) => [creature.id, creature]));
  const beats: PvpCastBeat[] = [];
  let current: PvpCastBeat | null = null;

  for (let idx = 0; idx < events.length; idx += 1) {
    const event = events[idx];
    if (event.type === "skillUsed") {
      const caster = byId.get(event.byId);
      const cardMatch = caster?.skills.find(
        (s) => !isHiddenCard(s) && !isUndiscoveredSkillCard(s) && s.skillId === event.skillId,
      );
      const hiddenMatch = caster?.skills.find((s) => isHiddenCard(s) && s.key === event.skillId);
      const serverSkill: ServerSkillMetadata =
        cardMatch && !isHiddenCard(cardMatch)
          ? { ...(cardMatch as Partial<ServerSkillMetadata>), skillId: event.skillId, name: cardMatch.name }
          : { skillId: event.skillId };
      const visual = resolveSkillCardVisual(serverSkill, caster?.classId);
      const rootClassId = visual.rootClassId ?? resolveSkillElement(event.skillId, caster?.classId, serverSkill);
      const direction: VfxDirection = caster?.side === youAre ? "to-right" : "to-left";
      const resolvedEffect =
        event.skillId === "plain-attack"
          ? { effectType: "strike" as const }
          : cardMatch && !isHiddenCard(cardMatch) && cardMatch.effects.length > 0
            ? resolvePrimaryBattleEffect(cardMatch.effects)
            : resolveBattleEffectFromEvents(events.slice(idx + 1), event.skillId);
      const skillName =
        event.skillId === "plain-attack"
          ? "Plain attack"
          : (cardMatch && !isHiddenCard(cardMatch) && cardMatch.name?.trim() ? cardMatch.name : undefined) ??
            visual.name;
      const partSlot =
        event.skillId === "plain-attack"
          ? null
          : cardMatch && !isHiddenCard(cardMatch)
            ? cardMatch.part
            : hiddenMatch
              ? hiddenMatch.part
              : (visual.part ?? null);
      const rare = visual.rare;
      const artKey = event.skillId === "plain-attack" ? null : (visual.artAssetKey ?? null);
      const recipe = resolveAaaSkillVfx({
        skillId: event.skillId,
        artKey,
        rootClassId,
        partSlot,
        rare,
        effectType: resolvedEffect.effectType,
        effectKind: resolvedEffect.effectKind,
      });
      current = {
        key: nextKey(),
        skillId: event.skillId,
        artKey,
        partSlot,
        attackerId: event.byId,
        targetIds: event.targetId ? [event.targetId] : [],
        rootClassId,
        direction,
        effectType: resolvedEffect.effectType,
        effectKind: resolvedEffect.effectKind,
        skillName,
        rare,
        ex: event.ex,
        shake: recipe.shake,
        impactMs: Math.round(recipe.impactMs * VFX_PLAYBACK_PACE),
        popups: {},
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
      const list = (current.popups[event.targetId] ??= []);
      if (event.type === "damage") {
        list.push({ text: `-${Math.round(event.amount)}`, tone: "damage" });
      } else if (event.type === "heal") {
        list.push({ text: `+${Math.round(event.amount)}`, tone: "heal" });
      } else {
        const badge = formatPvpStatusPopup(String(event.effect ?? ""));
        if (badge && !list.some((p) => p.text === badge.text)) {
          list.push(badge);
        }
      }
    } else if (current && event.type === "effectRemoved" && event.reason === "cleansed") {
      if (!current.targetIds.includes(event.targetId)) {
        current.targetIds.push(event.targetId);
      }
      const list = (current.popups[event.targetId] ??= []);
      if (!list.some((p) => p.text === "CLEANSED")) {
        list.push({ text: "CLEANSED", tone: "status" });
      }
    }
  }
  return beats;
}

/** Resolves the smooth cel-shaded battle effect for the newest cast in a PvP event batch (#537). */
export function resolvePvpCastEffect(
  freshEvents: readonly MatchBegun["events"][number][],
  creatures: readonly MatchBegun["creatures"][number][],
): { effectType: BattleEffectType; effectKind?: string } | null {
  let newestIdx = -1;
  for (let idx = freshEvents.length - 1; idx >= 0; idx -= 1) {
    if (freshEvents[idx]?.type === "skillUsed") {
      newestIdx = idx;
      break;
    }
  }
  if (newestIdx === -1) return null;
  const newest = freshEvents[newestIdx];
  if (!newest || newest.type !== "skillUsed") return null;
  if (newest.skillId === "plain-attack") return { effectType: "strike" };
  const caster = creatures.find((creature) => creature.id === newest.byId);
  const cardMatch = caster?.skills.find(
    (s) => !isHiddenCard(s) && !isUndiscoveredSkillCard(s) && s.skillId === newest.skillId,
  );
  if (cardMatch && !isHiddenCard(cardMatch) && cardMatch.effects.length > 0) {
    return resolvePrimaryBattleEffect(cardMatch.effects);
  }
  return resolveBattleEffectFromEvents(freshEvents.slice(newestIdx + 1), newest.skillId);
}

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

/** Full-bleed painted Colosseum backdrop with subtle top rim, bottom vignette for floating cards, and CSS courtyard fallback. */
function pvpArenaBackdropImage(src: string): string {
  return [
    "linear-gradient(180deg, rgba(16, 11, 24, 0.34) 0%, rgba(16, 11, 24, 0.04) 18%, rgba(16, 11, 24, 0.03) 60%, rgba(12, 8, 20, 0.66) 100%)",
    `url("${src}")`,
    "radial-gradient(ellipse at 50% 24%, rgba(255, 225, 125, 0.45) 0%, transparent 54%)",
    "linear-gradient(180deg, #8BC3DC 0%, #D9EBF2 28%, #E7DCC0 45%, #C9B387 64%, #829058 80%, #4E5E39 100%)",
  ].join(", ");
}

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
    case "burn":
    case "poison":
    case "stun":
    case "speedDown":
    case "expose":
      return "debuff";
  }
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

/**
 * What pressing a fighter on the 3v3 arena does: if a move is waiting for a target and this fighter is a legal
 * target the server allowed, attack or support it immediately; otherwise toggle its floating skill inspector.
 */
export function afterFighterPress(
  creatureId: string,
  awaiting: (TurnMove & { targets: string[] }) | null,
  inspectedId: string | null,
): { play: { skillId: string; targetId: string } } | { inspect: string | null } {
  if (awaiting && awaiting.targets.includes(creatureId)) {
    return { play: { skillId: awaiting.skillId, targetId: creatureId } };
  }
  return { inspect: inspectedId === creatureId ? null : creatureId };
}

const otherSide = (side: Side): Side => (side === "A" ? "B" : "A");

/**
 * Live 16-bit Colosseum 3v3 Faceoff Arena (#131). `view` is the server's answer, `now` is the browser's clock,
 * `onLeave` goes back to the lobby once the match is over, `startWith` opens with a move awaiting target, and
 * `initialInspectedId` opens the floating fighter skill inspector for a specific creature.
 */
export function PvpMatch({
  view,
  now,
  onLeave,
  startWith = null,
  initialInspectedId = null,
  initialActiveFx = null,
}: {
  view: MatchView;
  now: number;
  onLeave?: () => void;
  startWith?: WaitingMove | null;
  initialInspectedId?: string | null;
  initialActiveFx?: PvpCastBeat | null;
}) {
  usePvpScreenStyles();
  useAmbientScene(view.status === "over" ? "none" : "pvp_colosseum");
  useZoneMusic("pvp");
  const startMatch = useMutation(api.matches.start);
  const playMove = useMutation(api.matches.move);
  const giveUp = useMutation(api.matches.forfeit);
  const { message, sending, send } = useSending();
  const [waiting, setWaiting] = useState(startWith);
  const [inspectedId, setInspectedId] = useState<string | null>(initialInspectedId);
  const [logOpen, setLogOpen] = useState(false);
  const [fxQueue, setFxQueue] = useState<PvpCastBeat[]>([]);
  const [vfx, setVfx] = useState<PvpCastBeat | null>(initialActiveFx);
  const clearVfx = useCallback(() => setVfx(null), []);

  const eventCount = view.status === "notStarted" ? 0 : view.eventCount;
  const currentMatchId = view.status === "notStarted" ? null : view.matchId;
  const matchIdRef = useRef(currentMatchId);
  const prevEventCountRef = useRef(eventCount);
  const vfxSeqRef = useRef(0);
  const lastFxAudioKeyRef = useRef(0);
  const prevTurnKeyRef = useRef<string | null>(null);
  const lastCountdownKeyRef = useRef<string | null>(null);
  const playedOutcomeRef = useRef<string | null>(null);
  const logScrollRef = useRef<HTMLDivElement | null>(null);
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const [fxAnchors, setFxAnchors] = useState<{ origin: VfxAnchorPoint | null; targets: VfxAnchorPoint[] }>({
    origin: null,
    targets: [],
  });

  const activeTurn = view.status === "going" ? view.turn : null;
  const pvpTurnKey =
    view.status === "going" && activeTurn
      ? `${view.matchId}:${activeTurn.creatureId}:${activeTurn.endsAt}`
      : null;
  const countdownRemaining =
    activeTurn && activeTurn.yours && !hasPassed(activeTurn.endsAt, now)
      ? secondsLeft(activeTurn.endsAt, now)
      : 0;
  const countdownKey =
    pvpTurnKey && countdownRemaining >= 1 && countdownRemaining <= 5
      ? `${pvpTurnKey}:${countdownRemaining}`
      : null;
  const pvpOutcomeAudio = view.status === "over" ? resolvePvpOutcomeAudio(view.result?.youWon) : null;
  const pvpOutcomeKey = view.status === "over" && pvpOutcomeAudio ? `${view.matchId}:${pvpOutcomeAudio}` : null;

  useEffect(() => {
    if (pvpTurnKey && activeTurn && prevTurnKeyRef.current !== pvpTurnKey) {
      prevTurnKeyRef.current = pvpTurnKey;
      playTurnStart(activeTurn.yours);
    } else if (!pvpTurnKey) {
      prevTurnKeyRef.current = null;
    }
  }, [pvpTurnKey, activeTurn]);

  useEffect(() => {
    if (countdownKey && lastCountdownKeyRef.current !== countdownKey) {
      lastCountdownKeyRef.current = countdownKey;
      playCountdownTick(countdownRemaining);
    }
  }, [countdownKey, countdownRemaining]);

  useEffect(() => {
    if (pvpOutcomeAudio && pvpOutcomeKey && playedOutcomeRef.current !== pvpOutcomeKey) {
      playedOutcomeRef.current = pvpOutcomeKey;
      playBattleOutcome(pvpOutcomeAudio);
    }
  }, [pvpOutcomeAudio, pvpOutcomeKey]);

  useEffect(() => {
    if (!vfx || vfx.key === lastFxAudioKeyRef.current) return;
    lastFxAudioKeyRef.current = vfx.key;
    if (vfx.direction === "to-left") {
      playCardSelect(vfx.rootClassId, vfx.ex);
    }
  }, [vfx]);

  useEffect(() => {
    if (matchIdRef.current !== currentMatchId) {
      matchIdRef.current = currentMatchId;
      prevEventCountRef.current = eventCount;
      setFxQueue([]);
      setVfx(null);
      setInspectedId(null);
      setWaiting(null);
      setLogOpen(false);
      return;
    }
    if (view.status === "notStarted") {
      prevEventCountRef.current = 0;
      return;
    }
    const prev = prevEventCountRef.current;
    prevEventCountRef.current = view.eventCount;
    const delta = view.eventCount - prev;
    if (delta <= 0) return;
    const freshEvents = view.events.slice(-Math.min(delta, view.events.length));
    const beats = parsePvpCastBeats(freshEvents, view.creatures, view.youAre, () => {
      vfxSeqRef.current += 1;
      return vfxSeqRef.current;
    });
    if (beats.length > 0) {
      setFxQueue((queue) => [...queue, ...beats]);
    }
  }, [view, eventCount, currentMatchId]);

  useEffect(() => {
    if (vfx !== null || fxQueue.length === 0) return;
    const [next, ...rest] = fxQueue;
    setVfx(next);
    setFxQueue(rest);
  }, [vfx, fxQueue]);

  useEffect(() => {
    if (!vfx || !arenaRef.current) {
      setFxAnchors({ origin: null, targets: [] });
      return;
    }
    const arenaRect = arenaRef.current.getBoundingClientRect();
    if (arenaRect.width < 10 || arenaRect.height < 10) return;
    const measure = (id: string): VfxAnchorPoint | null => {
      const el = arenaRef.current?.querySelector(`[data-fighter-id="${id}"] .anc-pm-figure__sprite-wrap`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: (r.left + r.width / 2 - arenaRect.left) / arenaRect.width,
        y: (r.top + r.height / 2 - arenaRect.top) / arenaRect.height,
        size: r.height / arenaRect.height,
      };
    };
    const origin = measure(vfx.attackerId);
    const targets = vfx.targetIds.map(measure).filter((p): p is VfxAnchorPoint => p !== null);
    setFxAnchors({ origin, targets });
  }, [vfx]);

  useEffect(() => {
    if (!logOpen) return;
    const node = logScrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [logOpen, eventCount]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!inspectedId && !logOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        playUiClick("back");
        setInspectedId(null);
        setLogOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectedId, logOpen]);

  const name = view.opponent.displayName;
  const forfeitNote = forfeitWarning("Giving up", view.wager, name);
  const giveUpButton = (
    <ConfirmButton
      variant="danger"
      label="Give up"
      question={sureWords("Giving up")}
      yes="Yes, give up"
      disabled={sending}
      onConfirm={() => send(() => giveUp())}
    />
  );

  if (view.status === "notStarted") {
    return (
      <div
        className="anc-pm-shell anc-pm-shell--viewport anc-pm-shell--not-started"
        style={{ backgroundImage: pvpArenaBackdropImage(PVP_ARENA_BACKDROP_SRC) }}
        data-pvp-viewport="true"
        data-pvp-backdrop={PVP_ARENA_BACKDROP_SRC}
      >
        <p role="status" className="anc-pvp-status-toast">
          {message}
        </p>
        <Card tone="highlight" className="anc-pm-ready-card" title={`Your match against ${name}`}>
          <div className="anc-pm-ready-card__stage">
            <span className="anc-pm-ready-card__crest" aria-hidden="true">
              <PixelIcon name="pvp" scale={3} />
            </span>
            <div>
              <p className="anc-pm-ready-card__terms">
                <strong>
                  {versus(view.size)}. {heldWagerWords(view.wager)}
                </strong>
              </p>
              <p className="anc-pm-ready-card__lead">
                The draft is finished and both teams are fixed. Either of you can start the match.
              </p>
            </div>
          </div>
          <p className="anc-pvp-actions">
            <Button
              variant="primary"
              disabled={sending}
              onClick={() => {
                playUiClick("confirm");
                send(() => startMatch());
              }}
            >
              Start the match
            </Button>
          </p>
          <p className="anc-pvp-forfeit-row">
            {giveUpButton} <span>{forfeitNote}</span>
          </p>
        </Card>
      </div>
    );
  }

  const them = otherSide(view.youAre);
  const names = battleNames(
    view.creatures.map((creature) => ({
      ...creature,
      skills: creature.skills.map((card, idx) =>
        isHiddenCard(card)
          ? card
          : isUndiscoveredSkillCard(card)
            ? { hidden: true as const, key: `hidden:${creature.id}:${card.part ?? idx}`, part: card.part ?? "crown" }
            : card,
      ),
    })),
    { [view.youAre]: "Your", [them]: `${name}'s` },
  );
  const creatureById = new Map(view.creatures.map((creature) => [creature.id, creature]));
  const partsById = new Map(view.creatures.map((creature) => [creature.id, partsForMatchCreature(creature)]));
  const { turn, result } = view;
  const actor = turn ? (creatureById.get(turn.creatureId) ?? null) : null;
  const awaiting = moveAwaitingTarget(turn, waiting);
  const inspectedCreature = inspectedId ? (creatureById.get(inspectedId) ?? null) : null;

  const play = (skillId: string, targetId?: string) => {
    if (targetId !== undefined) {
      playTargetLock();
    }
    setWaiting(null);
    setInspectedId(null);
    send(() => playMove(targetId === undefined ? { skillId } : { skillId, targetId }));
  };
  const press = (move: TurnMove) => {
    if (!turn) return;
    const next = afterMovePress(turn.creatureId, move);
    if ("send" in next) play(next.send.skillId);
    else setWaiting(next.wait);
  };
  const handleFighterPress = (creatureId: string) => {
    const next = afterFighterPress(creatureId, awaiting, inspectedId);
    if ("play" in next) {
      if (sending) return;
      play(next.play.skillId, next.play.targetId);
    } else {
      if (next.inspect !== null) {
        const target = creatureById.get(next.inspect);
        if (target && (target.side !== view.youAre || target.skills.some((card) => isHiddenCard(card)))) {
          playMysteryInspect();
        } else {
          playUiClick("soft");
        }
      } else {
        playUiClick("back");
      }
      setInspectedId(next.inspect);
    }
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
            isHiddenCard(skill)
              ? []
              : [{ skill, move: moves.find((candidate) => candidate.skillId === skill.skillId), waitTurns: skill.waitTurns ?? 0 }],
          ),
          ...moves
            .filter((move) => !actor.skills.some((skill) => !isHiddenCard(skill) && skill.skillId === move.skillId))
            .map((move) => ({ skill: move, move, waitTurns: 0 })),
        ];

  const isEnded = view.status === "over";
  const turnPassed = turn !== null && hasPassed(turn.endsAt, now);
  const turnRemaining = turn ? secondsLeft(turn.endsAt, now) : 0;
  const turnUrgent = turn !== null && !turnPassed && turnRemaining <= 10;
  const turnPct = turn ? countdownPercent(turn.endsAt, view.turnSeconds, now) : 0;
  const yourTimeouts = view.timedOutTurnsInARow ? view.timedOutTurnsInARow[view.youAre] : 0;
  const theirTimeouts = view.timedOutTurnsInARow ? view.timedOutTurnsInARow[them] : 0;

  const inspectorOverlay = inspectedCreature && (
    <div
      className="anc-pm-inspector-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          playUiClick("back");
          setInspectedId(null);
        }
      }}
    >
      <section
        className={cx(
          "anc-pm-inspector",
          inspectedCreature.side === view.youAre ? "anc-pm-inspector--yours" : "anc-pm-inspector--theirs",
        )}
        aria-label={`${names.creature(inspectedCreature.id)} skill inspector`}
        data-pvp-inspector={inspectedCreature.side === view.youAre ? "ally" : "opponent"}
        data-inspected-id={inspectedCreature.id}
      >
        <div className="anc-pm-inspector__header">
          <div className="anc-pm-inspector__identity">
            <CreatureAvatar
              classId={inspectedCreature.classId}
              parts={partsById.get(inspectedCreature.id)}
              facing={inspectedCreature.side === view.youAre ? "right" : "left"}
              size="sm"
              active={view.status === "going" && turn?.creatureId === inspectedCreature.id}
              defeated={inspectedCreature.defeated}
              label={names.creature(inspectedCreature.id)}
            />
            <div className="anc-pm-inspector__meta">
              <div className="anc-pm-inspector__title-row">
                <h3 className="anc-pm-inspector__name">{names.creature(inspectedCreature.id)}</h3>
                {inspectedCreature.side !== view.youAre ? (
                  <Badge tone="info">Opponent skills</Badge>
                ) : view.status === "going" && turn?.creatureId === inspectedCreature.id ? (
                  <Badge tone="energy">Active turn</Badge>
                ) : (
                  <Badge tone="info">Inspecting</Badge>
                )}
                {isCreatureClassId(inspectedCreature.classId) && (
                  <ClassBadge classId={inspectedCreature.classId} size="sm" />
                )}
                {inspectedCreature.defeated && <Badge tone="danger">Defeated</Badge>}
              </div>
              <div className="anc-pm-inspector__stats">
                <span className="anc-pm-inspector__hp-pill">
                  HP {tidy(inspectedCreature.health)} / {tidy(inspectedCreature.fullHealth)}
                </span>
                {inspectedCreature.effects.length > 0 && (
                  <span className="anc-pm-inspector__effects">
                    {inspectedCreature.effects.map((effect, index) => (
                      <span
                        key={`${effect.kind}-${index}`}
                        className={cx("anc-pm-effect-chip", `anc-pm-effect-chip--${effectChipTone(effect.kind)}`)}
                      >
                        {effectOnCreature(effect)}
                      </span>
                    ))}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="anc-pm-inspector__actions">
            <Button
              size="small"
              variant="secondary"
              aria-label="Close skill inspector"
              onClick={() => {
                playUiClick("back");
                setInspectedId(null);
              }}
              className="anc-pm-inspector__close"
            >
              <PixelIcon name="close" scale={1} />
              <span>Close</span>
            </Button>
          </div>
        </div>

        {inspectedCreature.skills.length === 0 ? (
          <p className="anc-pm-inspector__empty">No skill cards are listed for this fighter yet.</p>
        ) : (
          <div className="anc-pm-inspector__grid">
            {inspectedCreature.skills.map((card, idx) => {
              if (isHiddenCard(card) || isUndiscoveredSkillCard(card)) {
                const hiddenKey = isHiddenCard(card) ? card.key : `hidden:${inspectedCreature.id}:${card.part ?? idx}`;
                return (
                  <div key={hiddenKey} className="anc-pm-inspector__slot" data-inspect-hidden={card.part ?? undefined}>
                    <MysteryBattleCard
                      partSlot={card.part ?? undefined}
                      size="inspector"
                      badgeText="Hidden"
                      className="anc-pm-inspector__card"
                    />
                  </div>
                );
              }
              const visual = resolveSkillCardVisual(card as ServerSkillMetadata, inspectedCreature.classId);
              const cardRootClassId = card.skillId === "plain-attack" ? "wanderyn" : visual.classId;
              const effectLine = `${skillPhrase(card.effects)}. Target: ${TARGET_WORDS[card.target]}.`;
              const extraWords = descriptionPhrase(card);
              const cardDesc = extraWords ? `${effectLine} ${extraWords}` : effectLine;
              const cardMetrics = skillEffectsToMetrics(card.effects, cardRootClassId);
              const cardTargetLabel = targetShortLabel(card.target);
              const waitBadge =
                typeof card.waitTurns === "number" && card.waitTurns > 0 ? `Wait ${card.waitTurns}t` : undefined;
              return (
                <div key={card.skillId} className="anc-pm-inspector__slot" data-inspect-skill={card.skillId}>
                  <SkillCard
                    skillId={card.skillId}
                    name={visual.name ?? card.name}
                    description={cardDesc}
                    mode="battle"
                    metrics={cardMetrics}
                    targetLabel={cardTargetLabel}
                    rootClassId={cardRootClassId}
                    partSlot={card.part ?? undefined}
                    rarity={visual.rarity}
                    rare={visual.rare}
                    artAssetKey={visual.artAssetKey}
                    artUrl={visual.artUrl}
                    ex={card.ex}
                    badgeText={waitBadge}
                    interactive={false}
                    size="inspector"
                    className="anc-pm-inspector__card"
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  const battlefieldContent = view.creatures.length > 0 && (
    <div
      ref={arenaRef}
      className={cx(
        "anc-pm-arena",
        awaiting && "anc-pm-arena--targeting",
        vfx && vfx.shake !== "none" && `anc-pm-arena--shake-${vfx.shake}`,
      )}
      style={vfx ? ({ "--anc-hit-delay": `${vfx.impactMs}ms` } as React.CSSProperties) : undefined}
      data-pvp-arena="3v3-faceoff"
      data-pvp-backdrop={PVP_ARENA_BACKDROP_SRC}
    >
      <div className="anc-pm-arena__field">
        {[view.youAre, them].map((side) => {
          const isYours = side === view.youAre;
          const team = view.creatures.filter((creature) => creature.side === side);
          const teamTitle = isYours ? "Your team" : `${name}'s team`;
          return (
            <div
              key={side}
              className={cx("anc-pm-formation", isYours ? "anc-pm-formation--yours" : "anc-pm-formation--theirs")}
              data-formation-side={isYours ? "yours" : "theirs"}
              data-team-size={team.length}
            >
              <h3 className="anc-pm-formation__label">{teamTitle}</h3>
              <div className={cx("anc-pm-formation__slots", `anc-pm-formation__slots--n${Math.min(3, Math.max(1, team.length))}`)}>
                {team.map((creature, slotIndex) => {
                  const fighterName = names.creature(creature.id);
                  const isActing = view.status === "going" && turn?.creatureId === creature.id;
                  const isTargetable = Boolean(awaiting?.targets.includes(creature.id));
                  const isInspected = inspectedCreature?.id === creature.id;
                  const hpRatio = creature.fullHealth > 0 ? creature.health / creature.fullHealth : 0;
                  const lowHp = !creature.defeated && hpRatio <= 0.25;
                  let anim: CreatureAnimation = "none";
                  if (!creature.defeated) {
                    if (vfx?.attackerId === creature.id) anim = "attack";
                    else if (vfx?.targetIds.includes(creature.id)) anim = "hit";
                    else if (view.status === "going") anim = "idle";
                  }
                  const hitLabel =
                    isTargetable && awaiting
                      ? `Target ${fighterName} with ${awaiting.name}`
                      : isYours
                        ? `Inspect ${fighterName} loadout`
                        : `Inspect ${fighterName} skills`;

                  return (
                    <div
                      key={creature.id}
                      className={cx(
                        "anc-pm-figure",
                        isYours ? "anc-pm-figure--yours" : "anc-pm-figure--theirs",
                        `anc-pm-figure--slot-${slotIndex}`,
                        isActing && "anc-pm-figure--acting",
                        isTargetable && "anc-pm-figure--targetable",
                        isTargetable && isYours && "anc-pm-figure--target-ally",
                        isInspected && "anc-pm-figure--inspected",
                        creature.defeated && "anc-pm-figure--defeated",
                        vfx?.attackerId === creature.id && "anc-pm-figure--casting",
                        vfx &&
                          vfx.targetIds.includes(creature.id) &&
                          (vfx.popups[creature.id]?.some((p) => p.tone === "damage")
                            ? "anc-pm-figure--hit-impact"
                            : "anc-pm-figure--buff-impact"),
                      )}
                      data-fighter-id={creature.id}
                      data-fighter-side={isYours ? "yours" : "theirs"}
                      data-targetable={isTargetable ? "true" : undefined}
                      data-inspected={isInspected ? "true" : undefined}
                    >
                      {/* Slim overhead RPG nameplate directly above the Ancestral sprite */}
                      <div className="anc-pm-figure__plate" onClick={() => handleFighterPress(creature.id)}>
                        <p className="anc-pm-figure__head">
                          <strong>{fighterName}</strong> {creature.defeated && <Badge tone="danger">Defeated</Badge>}
                        </p>
                        <StatBar
                          label="Health"
                          ariaLabel={`${fighterName} Health`}
                          value={tidy(creature.health)}
                          max={tidy(creature.fullHealth)}
                          tone={lowHp ? "danger" : "health"}
                          className="anc-pm-figure__hp"
                        />
                        {creature.effects.length === 0 ? (
                          <p className="anc-sr-only">{effectsOnCreature(creature.effects)}</p>
                        ) : (
                          <div className="anc-pm-effects">
                            <span className="anc-sr-only">On it:</span>{" "}
                            {creature.effects.map((effect, index) => {
                              const phrase = effectOnCreature(effect);
                              return (
                                <span
                                  key={`${effect.kind}-${index}`}
                                  title={phrase}
                                  className={cx("anc-pm-effect-chip", `anc-pm-effect-chip--${effectChipTone(effect.kind)}`)}
                                >
                                  {phrase}
                                  {index < creature.effects.length - 1 ? ";" : "."}
                                </span>
                              );
                            })}
                          </div>
                        )}
                        {/* Accessible skill summary preserves exact creature skill & "?" wording without cluttering the 3v3 stage */}
                        {creature.skills.length > 0 && (
                          <ul className="anc-sr-only">
                            {creature.skills.map((card, idx) => {
                              if (isHiddenCard(card)) {
                                return <li key={card.key}>{skillCardWords(card, PART_NAMES)}</li>;
                              }
                              if (isUndiscoveredSkillCard(card)) {
                                const hiddenKey = `hidden:${creature.id}:${card.part ?? idx}`;
                                return (
                                  <li key={hiddenKey}>
                                    {card.part !== null
                                      ? skillCardWords({ hidden: true, key: hiddenKey, part: card.part }, PART_NAMES)
                                      : "?"}
                                  </li>
                                );
                              }
                              return (
                                <li key={card.skillId}>
                                  {skillCardWords(card, PART_NAMES)}
                                  {card.waitTurns !== null && card.waitTurns > 0
                                    ? ` Waiting, ${card.waitTurns} ${card.waitTurns === 1 ? "turn" : "turns"} left.`
                                    : ""}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                        {isCreatureClassId(creature.classId) && (
                          <div className="anc-pm-figure__class">
                            <ClassBadge classId={creature.classId} size="sm" />
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        className="anc-pm-figure__hit"
                        aria-label={hitLabel}
                        aria-pressed={isInspected || undefined}
                        onClick={() => handleFighterPress(creature.id)}
                      >
                        {isActing && <span className="anc-pm-figure__turn-caret" aria-hidden="true" />}
                        {isTargetable && (
                          <span className="anc-pm-figure__reticle" aria-hidden="true">
                            <span className="anc-pm-figure__reticle-tag">{isYours ? "ALLY" : "TARGET"}</span>
                          </span>
                        )}
                        {vfx &&
                          vfx.popups[creature.id]?.slice(0, 2).map((pop, pi) => (
                            <span
                              key={`${vfx.key}-${pi}`}
                              className={cx("anc-float-pop", `anc-float-pop--${pop.tone}`)}
                              style={{ top: `${6 - pi * 26}px` }}
                            >
                              {pop.text}
                            </span>
                          ))}
                        <span className="anc-pm-figure__sprite-wrap">
                          <CreatureSprite
                            classId={creature.classId}
                            parts={partsById.get(creature.id) ?? []}
                            facing={isYours ? "right" : "left"}
                            scale={1}
                            animate={anim}
                            label={fighterName}
                            className="anc-pm-figure__sprite"
                          />
                        </span>
                        <span className="anc-pm-figure__ring" aria-hidden="true" />
                        {!isYours && creature.skills.length > 0 && (
                          <span className="anc-pm-figure__pips" aria-hidden="true">
                            {creature.skills.map((card, idx) => {
                              if (isHiddenCard(card) || isUndiscoveredSkillCard(card)) {
                                const hiddenKey = isHiddenCard(card) ? card.key : `hidden:${creature.id}:${card.part ?? idx}`;
                                return (
                                  <span
                                    key={hiddenKey}
                                    className="anc-pm-figure__pip anc-pm-figure__pip--mystery"
                                    title="Hidden skill"
                                  />
                                );
                              }
                              const visual = resolveSkillCardVisual(card as ServerSkillMetadata);
                              return (
                                <span
                                  key={card.skillId}
                                  className={cx(
                                    "anc-pm-figure__pip",
                                    visual.rootClassId ? `anc-pm-figure__pip--${visual.rootClassId}` : "anc-pm-figure__pip--known",
                                    card.ex && "anc-pm-figure__pip--ex",
                                  )}
                                  title={card.name}
                                />
                              );
                            })}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {!isEnded && (
        <div className="anc-pm-arena__cue">
          {awaiting ? (
            <span className="anc-pm-arena__cue-pill anc-pm-arena__cue-pill--target">
              <PixelIcon name="pvp" scale={1} />
              <span>Pick a glowing target above or below for {awaiting.name}</span>
            </span>
          ) : (
            <span className="anc-pm-arena__cue-pill">
              <PixelIcon name="eyes" scale={1} />
              <span>Click any fighter on the arena to inspect its skill cards</span>
            </span>
          )}
        </div>
      )}

      <div className="anc-pm-arena__vfx">
        <SkillVfx
          key={vfx?.key ?? 0}
          rootClassId={vfx?.rootClassId ?? "emberoth"}
          active={vfx !== null}
          direction={vfx?.direction ?? "to-right"}
          effectType={vfx?.effectType}
          effectKind={vfx?.effectKind}
          skillName={vfx?.skillName}
          skillId={vfx?.skillId}
          artKey={vfx?.artKey}
          partSlot={vfx?.partSlot}
          origin={fxAnchors.origin}
          targets={fxAnchors.targets}
          rare={vfx?.rare ?? false}
          ex={vfx?.ex ?? false}
          onComplete={clearVfx}
        />
      </div>
    </div>
  );

  if (isEnded) {
    return (
      <div className="anc-pm-shell anc-pm-shell--ended" data-pvp-ended="true">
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
                <Button
                  variant="primary"
                  onClick={() => {
                    playUiClick("back");
                    onLeave();
                  }}
                >
                  Back to the lobby
                </Button>
              </p>
            )}
          </Card>
        )}
        {battlefieldContent && (
          <div
            className="anc-pm-ended-stage"
            style={{ backgroundImage: pvpArenaBackdropImage(PVP_ARENA_BACKDROP_SRC) }}
          >
            {battlefieldContent}
            {inspectorOverlay}
          </div>
        )}
        <Card className="anc-pvp-chronicle" title="What happened">
          {view.events.length === 0 ? (
            <p className="anc-pvp-muted">No turn was played.</p>
          ) : (
            <ol start={view.eventsFrom + 1}>
              {view.events.map((event, place) => (
                <li key={view.eventsFrom + place}>{eventSentence(event, names)}</li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="anc-pm-shell anc-pm-shell--viewport" data-pvp-viewport="true">
      <p role="status" className="anc-pvp-status-toast">
        {message}
      </p>

      {/* One Cohesive Full-Bleed Painted Colosseum Stage behind BOTH the 3v3 fighters AND the floating card dock */}
      <div
        className="anc-pm-stage"
        style={{ backgroundImage: pvpArenaBackdropImage(PVP_ARENA_BACKDROP_SRC) }}
        data-pvp-stage="true"
      >
        {/* Row 1 Left: Sleek Timber Turn-Order Ribbon & Match Status Pills */}
        <div className="anc-pm-area-topbar anc-pm-topbar">
          {view.upcomingTurns.length > 0 && (
            <div className="anc-pm-timeline" aria-label="Turn order">
              <span className="anc-pm-timeline__label">Turn order</span>
              <ol>
                {view.upcomingTurns.map((creatureId, place) => {
                  const fighter = creatureById.get(creatureId);
                  return (
                    // The same creature can be in the list more than once, so its place is its key.
                    <li key={place}>
                      {fighter && (
                        <CreatureAvatar
                          classId={fighter.classId}
                          parts={partsById.get(creatureId)}
                          facing={fighter.side === view.youAre ? "right" : "left"}
                          size="sm"
                          active={place === 0}
                          defeated={fighter.defeated}
                          label={names.creature(creatureId)}
                          className="anc-pm-timeline__avatar"
                        />
                      )}
                      <span>{names.creature(creatureId)}</span> {place === 0 && <Badge tone="info">Moving now</Badge>}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          <div className="anc-pm-topbar__meta" aria-hidden="true">
            <span className="anc-pm-topbar__pill">{versus(view.size)}</span>
            <span className="anc-pm-topbar__pill">{view.wager > 0 ? `${view.wager}E wager` : "Friendly"}</span>
            {turn && (
              <span className={cx("anc-pm-topbar__pill", "anc-pm-topbar__pill--timer", turnUrgent && "anc-pm-topbar__pill--urgent")}>
                {turnPassed ? "Time up" : `${turnRemaining}s`}
              </span>
            )}
          </div>
        </div>

        {/* Row 1 Right: Dedicated Non-Overlapping Log (N) Slot & Floating Battle Chronicle Popover */}
        <div
          className={cx("anc-pm-log-anchor", logOpen && "anc-pm-log-anchor--open")}
          data-pvp-log-drawer="true"
          data-log-open={logOpen ? "true" : "false"}
        >
          <button
            type="button"
            className="anc-pm-log-trigger"
            aria-expanded={logOpen}
            aria-controls="anc-pvp-log-popover"
            data-pvp-log-toggle="true"
            onClick={() => {
              playUiClick(logOpen ? "back" : "tab");
              setLogOpen((open) => !open);
            }}
          >
            <PixelIcon name="feed" scale={1} />
            <span>Log ({view.events.length})</span>
          </button>
          <div
            id="anc-pvp-log-popover"
            className={cx("anc-pm-log-popover", logOpen && "anc-pm-log-popover--open")}
            aria-hidden={!logOpen}
          >
            <div className="anc-pm-log-popover__head">
              <h3 className="anc-pm-log-popover__title">What happened</h3>
              <button
                type="button"
                className="anc-pm-log-popover__close"
                aria-label="Close battle log"
                onClick={() => {
                  playUiClick("back");
                  setLogOpen(false);
                }}
              >
                <PixelIcon name="close" scale={1} />
              </button>
            </div>
            <div className="anc-pm-log-scroll" ref={logScrollRef}>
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
          </div>
        </div>

        {/* Row 2: Grounded 3v3 Colosseum Faceoff Formations */}
        <div className="anc-pm-area-arena">{battlefieldContent}</div>

        {/* Floating Fighter Skill Inspector Modal (Centered over stage, zero scroll) */}
        {inspectorOverlay}

        {/* Row 3: Floating Translucent Dark-Timber HUD & Collectible SkillCard Hand Directly Over Arena Terrain */}
        {turn && actor && (
          <section
            className={cx("anc-pm-area-dock", "anc-pm-dock-wrap", awaiting && "anc-pm-dock-wrap--targeting")}
            aria-label={`Your match against ${name}`}
            data-pvp-floating-dock="true"
          >
            <div className="anc-pm-dock">
              {/* Translucent Dark-Timber Glass HUD Strip */}
              <div className={cx("anc-pm-hud", !turn.yours && "anc-pm-hud--theirs")}>
                <CreatureAvatar
                  classId={actor.classId}
                  parts={partsById.get(actor.id)}
                  facing={actor.side === view.youAre ? "right" : "left"}
                  size="sm"
                  active
                  label={names.creature(actor.id)}
                  className="anc-pm-hud__avatar"
                />
                <div className="anc-pm-hud__info">
                  <div className="anc-pm-hud__headline-row">
                    <span className="anc-pm-hud__headline">
                      <strong>{turnWords(turn.yours, names.creature(actor.id), name)}</strong>
                    </span>
                    {view.timedOutTurnsInARow && (yourTimeouts > 0 || theirTimeouts > 0) && (
                      <span
                        className="anc-pm-hud__timeout-pill"
                        title={timedOutWords(view.timedOutTurnsInARow, view.youAre, view.timedOutTurnsToForfeit, name)}
                      >
                        Timeouts: You {yourTimeouts}/{view.timedOutTurnsToForfeit}, {name} {theirTimeouts}/{view.timedOutTurnsToForfeit}
                      </span>
                    )}
                  </div>
                  <div className="anc-pm-hud__clock-row">
                    <span className={cx("anc-pm-hud__timer-text", turnUrgent && "anc-pm-hud__timer-text--urgent")}>
                      {turnPassed ? "Time up" : `${turnRemaining}s left`}
                    </span>
                    <div className="anc-pm-clock-track" aria-hidden="true">
                      <div
                        className={cx("anc-pm-clock-fill", turnUrgent && "anc-pm-clock-fill--urgent")}
                        style={{ width: `${turnPct}%` }}
                      />
                    </div>
                  </div>
                </div>
                {/* Full server wording preserved cleanly for screen readers and automated verification */}
                <div className="anc-sr-only">
                  <p>
                    {versus(view.size)}. {heldWagerWords(view.wager)}
                  </p>
                  <p>{turnTimeWords(turn.endsAt, view.turnSeconds, now)}</p>
                  {view.timedOutTurnsInARow && (
                    <p>{timedOutWords(view.timedOutTurnsInARow, view.youAre, view.timedOutTurnsToForfeit, name)}</p>
                  )}
                </div>
              </div>

              {/* Floating Card Hand / Target Picker / Waiting Banner Directly Over Arena Floor */}
              <div className="anc-pm-dock__body">
                {moves ? (
                  awaiting ? (
                    <div className="anc-pm-target-panel" data-pvp-target-panel="true">
                      <p className="anc-pm-target-panel__lead">
                        <strong>Choose a target for {awaiting.name}.</strong>
                      </p>
                      <p className="anc-pm-target-grid">
                        {awaiting.targets.map((targetId) => {
                          const targetCreature = creatureById.get(targetId);
                          return (
                            <span key={targetId} className="anc-pm-target-chip">
                              {targetCreature && (
                                <CreatureAvatar
                                  classId={targetCreature.classId}
                                  parts={partsById.get(targetId)}
                                  facing={targetCreature.side === view.youAre ? "right" : "left"}
                                  size="sm"
                                  label={names.creature(targetId)}
                                  className="anc-pm-hud__avatar"
                                />
                              )}
                              <Button size="small" variant="primary" disabled={sending} onClick={() => play(awaiting.skillId, targetId)}>
                                {names.creature(targetId)}
                              </Button>{" "}
                            </span>
                          );
                        })}
                        <Button
                          size="small"
                          disabled={sending}
                          onClick={() => {
                            playUiClick("back");
                            setWaiting(null);
                          }}
                        >
                          Choose another move
                        </Button>
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="anc-sr-only">Choose a move.</p>
                      <div className="anc-pm-card-hand" role="group" aria-label={`${names.creature(actor.id)} skill cards`}>
                        {choices.map(({ skill, move, waitTurns }, idx) => {
                          const visual = resolveSkillCardVisual(skill as ServerSkillMetadata, actor.classId);
                          const cardRootClassId = skill.skillId === "plain-attack" ? "wanderyn" : visual.classId;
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
                              className={cx("anc-pm-card-slot", !move && "anc-pm-card-slot--waiting")}
                              data-pvp-move-skill={skill.skillId}
                            >
                              <SkillCard
                                skillId={skill.skillId}
                                name={visual.name ?? skill.name}
                                description={cardDesc}
                                mode="battle"
                                metrics={cardMetrics}
                                targetLabel={cardTargetLabel}
                                rootClassId={cardRootClassId}
                                partSlot={skill.part ?? undefined}
                                rarity={visual.rarity}
                                rare={visual.rare}
                                artAssetKey={visual.artAssetKey}
                                artUrl={visual.artUrl}
                                ex={skill.ex}
                                badgeText={badgeText}
                                disabled={sending || !move}
                                interactive
                                hoverIndex={idx}
                                size="dock"
                                onClick={() => move && press(move)}
                                ariaLabel={`${skill.name}${skill.ex ? " EX" : ""}: ${cardDesc}`}
                                className="anc-pm-dock-skill-card"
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
                  )
                ) : (
                  <div className="anc-pm-waiting-banner" data-pvp-waiting-banner="true">
                    <PixelIcon name="pvp" scale={1} className="anc-pm-waiting-banner__icon" />
                    <span>Waiting for {name} to choose a move. Click any fighter above to inspect its skill cards.</span>
                  </div>
                )}
              </div>

              {/* Compact Forfeit Action seated on right of dark-timber glass HUD strip (after moves in DOM order) */}
              <div className="anc-pm-forfeit" title={forfeitNote}>
                {giveUpButton}
                <span className="anc-sr-only">{forfeitNote}</span>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
