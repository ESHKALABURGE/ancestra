import { useMutation } from "convex/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { api } from "../../../../convex/_generated/api";
import { REST_ID } from "../../../../packages/game-rules/src/battle/state.ts";
import {
  Button,
  isUndiscoveredSkillCard,
  PixelIcon,
  playBattleOutcome,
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
  soundEffects,
  useAmbientScene,
  useZoneMusic,
  VFX_PLAYBACK_PACE,
  type BattleEffectType,
  type BodyPartSlot,
  type RootClassId,
  type ServerSkillMetadata,
  type SoundEffect,
  type VfxDirection,
  picture,
} from "../ui-kit";
import { noteFight } from "../errors/steps";
import { cx } from "../ui-kit/cx";
import { afterFighterPress, afterMovePress } from "./BattleScreen";
import { ConfirmButton } from "./ConfirmButton";
import { skillEffectsToMetrics, targetShortLabel } from "./effectPhrase";
import { FightScreenStyles } from "./fightScreenStyles";
import { FightLog } from "./FightLog";
import { FightOpening, TurnCall, useFightOpening } from "./FightMoments";
import { Arena, TurnUpright, Hand, handOf, Inspector, manaLookedAt, moveLookedAt, RoundSign, SuddenDeath, TurnOrder, turnsToCome, useFightAnchors, useLastHand, type Fighter, type MoveToShow } from "./FightStage";
import { useFightPlayback } from "./fightPlayback";
import { useLastLook } from "./lastLook";
import { battleNames, eventSentence, isHiddenCard } from "./matchWords";
import { cannotPoint } from "./onPhone";
import { wastedPopup, wastedSigns } from "./wastedWords";
import { countdownPercent, partsForMatchCreature, resolveSkillElement } from "./pvpLooks";
import {
  forfeitWarning,
  hasPassed,
  heldWagerWords,
  matchResultWords,
  secondsLeft,
  timedOutWords,
  turnTimeWords,
  turnWords,
  versus,
  type MatchBegun,
  type MatchView,
  type Side,
} from "./pvpWords";
import { useFightMoments } from "./moments/useFightMoments";
import { useFightSounds } from "./useFightSounds";
import { useSending } from "./useSending";
import { useSettled } from "./useSettled";

// A live match against another player (cards #130 and #131, docs/design/pvp.md sections 1 and 2.6, screen 6).
//
// Everything on it is the server's one answer, `api.matches.view`, which both players watch: the creatures, whose turn
// it is, when the turn ends, who comes next, what has happened and how it ended. The moves and targets are sent only
// to the player whose turn it is. The browser works nothing out. It sends a skill and a target, or that the player
// gives up. The server keeps the turn's time and skips a turn that runs out by itself, so this screen never has to.
//
// It stands on the same stage as a fight against wild creatures (FightStage.tsx), with a clock and the other player.

type Turn = NonNullable<MatchBegun["turn"]>;
type TurnMove = NonNullable<Turn["moves"]>[number];

export { afterFighterPress, afterMovePress };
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
  tone: "damage" | "heal" | "shield" | "status" | "wasted";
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
  partSlot?: BodyPartSlot | null;
  attackerId: string;
  targetIds: string[];
  rootClassId: RootClassId;
  direction: VfxDirection;
  effectType: BattleEffectType;
  effectKind?: string;
  /** Everything the skill does, for its sound. Left out when its card cannot be read. */
  effects?: readonly SoundEffect[];
  skillName: string;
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
            visual.name ??
            "Skill";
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
        ...(cardMatch && !isHiddenCard(cardMatch) && { effects: soundEffects(cardMatch.effects) }),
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
    } else if (current && event.type === "manaGained") {
      // The "+" rises off the bar of whoever gained it (ManaBar in FightStage.tsx). Here it only is who the skill reaches.
      if (!current.targetIds.includes(event.targetId)) current.targetIds.push(event.targetId);
    } else if (current && event.type === "effectDidNothing" && event.skillId !== null && event.targetId !== null) {
      const text = wastedPopup(event, byId.get(event.targetId)?.side === byId.get(event.byId)?.side);
      if (text === null) continue;
      // Only the word rises: the move is shown as it always was.
      const list = (current.popups[event.targetId] ??= []);
      if (!list.some((p) => p.text === text)) list.push({ text, tone: "wasted" });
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

/**
 * The move that is waiting for its target, with the targets the server allows. Nothing when no move is waiting,
 * when it is not this player's turn, or when the waiting one is no longer a move of the creature whose turn it is.
 */
export function moveAwaitingTarget(turn: MatchBegun["turn"], waiting: WaitingMove | null): (TurnMove & { targets: string[] }) | null {
  if (!turn?.moves || !waiting || waiting.creatureId !== turn.creatureId) return null;
  const move = turn.moves.find((candidate) => candidate.skillId === waiting.skillId);
  return move && move.targets !== null ? { ...move, targets: move.targets } : null;
}

/** How late a player may come to a match, in milliseconds after its first turn began, and still see it open. */
const STILL_OPENING = 1500;

/**
 * Whether a match has only just begun. The server lets the clock of the first turn start when the opening is over, so
 * a player who comes later goes straight to the fight, and nobody's time is spent on a sign.
 */
const hasJustBegun = (view: MatchView, now: number): boolean =>
  view.status === "going" && view.turn !== null && now < view.turn.beganAt + STILL_OPENING && !view.events.some(({ type }) => type === "skillUsed" || type === "rested" || type === "turnLost");

const otherSide = (side: Side): Side => (side === "A" ? "B" : "A");

/** How long the turn still lasts: a ring that empties, red for the last ten seconds. */
function TurnClock({ turn, turnSeconds, now }: { turn: Turn; turnSeconds: number; now: number }) {
  // The first turn is shown before its clock starts. It then stands at the full time.
  const left = Math.min(turnSeconds, secondsLeft(turn.endsAt, now));
  return (
    <div
      className="anc-b-clock"
      data-urgent={left <= 10 || undefined}
      style={{ "--anc-left": `${countdownPercent(turn.endsAt, turnSeconds, now)}%` } as CSSProperties}
      aria-hidden="true"
    >
      <b>{left}</b>
    </div>
  );
}

/**
 * The match. `view` is the server's answer, `now` is the browser's clock, `onLeave` goes back to the lobby once the
 * match is over, `startWith` opens with a move waiting for its target, `initialInspectedId` with one creature open,
 * and `initialLogOpen` with the log open.
 */
export function PvpMatch({
  view,
  now,
  onLeave,
  backTo = "Back to the lobby",
  startWith = null,
  initialInspectedId = null,
  initialLogOpen = false,
  initialActiveFx = null,
}: {
  view: MatchView;
  now: number;
  onLeave?: () => void;
  /** What the button for `onLeave` says. */
  backTo?: string;
  startWith?: WaitingMove | null;
  initialInspectedId?: string | null;
  initialLogOpen?: boolean;
  initialActiveFx?: PvpCastBeat | null;
}) {
  useAmbientScene(view.status === "over" ? "none" : "pvp_colosseum");
  useZoneMusic("pvp");
  const startMatch = useMutation(api.matches.start);
  const playMove = useMutation(api.matches.move);
  const giveUp = useMutation(api.matches.forfeit);
  const { message, sending, send } = useSending();
  const [waiting, setWaiting] = useState(startWith);
  /** The move that is pointed at: its part of the mana lights up. */
  const [pointedAt, setPointedAt] = useState<string | null>(null);
  const [inspectedId, setInspectedId] = useState<string | null>(initialInspectedId);
  const [logOpen, setLogOpen] = useState(initialLogOpen);

  const eventCount = view.status === "notStarted" ? 0 : view.eventCount;
  const matchId = view.status === "notStarted" ? null : view.matchId;
  const { opening, skip: skipOpening } = useFightOpening(matchId, hasJustBegun(view, now));
  const { fx, resting, move, ahead, shown, gains, ticks, roundStarts, playing, done, skip } = useFightPlayback({
    fightId: matchId,
    eventCount,
    events: view.status === "notStarted" ? [] : view.events,
    creatures: view.status === "notStarted" ? [] : view.creatures,
    turnId: view.status === "going" ? (view.turn?.creatureId ?? null) : null,
    round: view.status === "notStarted" ? 1 : view.round,
    beatsOf: (fresh, nextKey) => (view.status === "notStarted" ? [] : parsePvpCastBeats(fresh, view.creatures, view.youAre, nextKey)),
    first: initialActiveFx,
    opening,
    announces: (id) => view.status !== "notStarted" && view.creatures.some((creature) => creature.id === id && creature.side !== view.youAre),
  });
  const { anchors, arenaRef } = useFightAnchors(fx);
  // The match is over on the screen once its last move and the last look have been seen.
  const { looked, endNow } = useLastLook(matchId, view.status === "over" && !playing, shown);
  const isEnded = view.status === "over" && looked;
  const lastHand = useLastHand(matchId);
  useEffect(() => (matchId === null ? undefined : noteFight("Match", matchId)), [matchId]);

  const activeTurn = view.status === "going" ? view.turn : null;
  const turnKey = activeTurn ? `${matchId}:${activeTurn.creatureId}:${activeTurn.endsAt}` : null;
  const yourSeconds = activeTurn?.yours && !hasPassed(activeTurn.endsAt, now) ? secondsLeft(activeTurn.endsAt, now) : 0;
  const tickKey = turnKey && yourSeconds >= 1 && yourSeconds <= 5 ? `${turnKey}:${yourSeconds}` : null;
  const outcomeAudio = isEnded && view.status === "over" ? resolvePvpOutcomeAudio(view.result?.youWon) : null;
  const outcomeKey = outcomeAudio ? `${matchId}:${outcomeAudio}` : null;
  const played = useRef<{ turn: string | null; tick: string | null; outcome: string | null }>({ turn: null, tick: null, outcome: null });

  useEffect(() => {
    if (turnKey && activeTurn && played.current.turn !== turnKey) playTurnStart(activeTurn.yours);
    played.current.turn = turnKey;
  }, [turnKey, activeTurn]);
  useEffect(() => {
    if (!tickKey || played.current.tick === tickKey) return;
    played.current.tick = tickKey;
    playCountdownTick(yourSeconds);
  }, [tickKey, yourSeconds]);
  useEffect(() => {
    if (!outcomeAudio || !outcomeKey || played.current.outcome === outcomeKey) return;
    played.current.outcome = outcomeKey;
    playBattleOutcome(outcomeAudio);
  }, [outcomeAudio, outcomeKey]);
  useFightSounds({ fightId: matchId, fx, shown, gains, ticks, events: view.status === "notStarted" ? [] : view.events, left: view.status === "notStarted" ? "A" : view.youAre });
  useFightMoments({
    fightId: matchId,
    // The win, and what the last blow discovered, are told with the result: after the last look at the stage.
    live: view.status !== "notStarted" && !isEnded,
    playing: view.status === "over" ? !isEnded : playing,
    won: view.status === "over" && view.result?.youWon === true,
    creatures: view.status === "notStarted" ? [] : view.creatures,
    mine: view.status === "notStarted" ? "A" : view.youAre,
    partsOf: partsForMatchCreature,
    against: view.opponent.displayName,
  });
  const matchRef = useRef(matchId);
  useEffect(() => {
    if (matchRef.current === matchId) return;
    matchRef.current = matchId;
    setInspectedId(null);
    setWaiting(null);
    setLogOpen(false);
  }, [matchId]);
  // Escape closes what is open, one thing at a time. A creature that is open closes itself (Over.tsx).
  useEffect(() => {
    if (inspectedId !== null || (!logOpen && waiting === null)) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      playUiClick("back");
      if (logOpen) setLogOpen(false);
      else setWaiting(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [logOpen, inspectedId, waiting]);

  // The next turn can be this player's again, with other cards in the same places.
  const turnSettled = useSettled(turnKey);
  const pickSettled = useSettled(waiting);

  const name = view.opponent.displayName;
  const shell = {
    style: { "--anc-b-painting": `url("${picture(PVP_ARENA_BACKDROP_SRC)}")` } as CSSProperties,
    "data-battle-viewport": "true",
    "data-pvp-backdrop": PVP_ARENA_BACKDROP_SRC,
  };
  const giveUpChoice = (
    <div className="anc-b-run anc-b-run--giveup">
      <ConfirmButton
        variant="danger"
        label="Give up"
        question={`Are you sure? ${forfeitWarning("Giving up", view.wager, name)}`}
        yes="Yes, give up"
        disabled={sending}
        onConfirm={() => send(() => giveUp())}
      />{" "}
      <p className="anc-sr-only">{forfeitWarning("Giving up", view.wager, name)}</p>
    </div>
  );

  if (view.status === "notStarted") {
    return (
      <div {...shell} className="anc-b-shell anc-b-shell--met">
        <FightScreenStyles />
        <p role="status">{message}</p>
        <div className="anc-b-met">
          <span className="anc-b-met__crown anc-b-met__crown--pvp" aria-hidden="true">
            <PixelIcon name="pvp" scale={3} />
          </span>
          <h1>You against {name}</h1>
          <p className="anc-b-met__cost">
            {versus(view.size)}. {heldWagerWords(view.wager)}
          </p>
          <div className="anc-b-met__choices">
            <Button
              variant="primary"
              disabled={sending}
              onClick={() => {
                playUiClick("confirm");
                send(() => startMatch());
              }}
            >
              Start the match
            </Button>{" "}
            {giveUpChoice}
          </div>
        </div>
      </div>
    );
  }

  const them = otherSide(view.youAre);
  const names = battleNames(
    view.creatures.map((creature) => ({
      ...creature,
      skills: creature.skills.map((card, index) =>
        !isHiddenCard(card) && isUndiscoveredSkillCard(card)
          ? { hidden: true as const, key: `hidden:${creature.id}:${card.part ?? index}`, part: card.part ?? ("crown" as const) }
          : card,
      ),
    })),
    { [view.youAre]: "Your", [them]: `${name}'s` },
  );
  // Whoever watches stands on the left.
  const isMine = (id: string) => view.creatures.some((creature) => creature.id === id && creature.side === view.youAre);
  const creatures = shown.map((creature) => ({ ...creature, side: creature.side === view.youAre ? "player" : "wild" }) as Fighter);
  const partsById = new Map(view.creatures.map((creature) => [creature.id, partsForMatchCreature(creature)]));
  const { turn, result } = view;
  const actor = turn && creatures.find(({ id }) => id === turn.creatureId);
  const next = creatures.find(({ id }) => id === view.upcomingTurns.find((each) => creatures.some((creature) => creature.id === each && creature.side === "player")));
  const awaiting = moveAwaitingTarget(turn, waiting);
  const picked = turn?.moves?.some(({ skillId }) => skillId === waiting?.skillId) && waiting?.creatureId === turn.creatureId ? waiting.skillId : null;
  // While the other player chooses nothing can be sent, so the cards of the player's own next creature are there to plan
  // with. When the match is over the last cards stay where they are, so the stage does not move.
  const going = view.status === "going";
  const yourMoves = going ? turn?.moves : undefined;
  if (going) lastHand.current = yourMoves && actor ? { actor, moves: yourMoves } : next ? { actor: next, moves: [] } : null;
  const hand = lastHand.current;
  const inspected = inspectedId ? creatures.find(({ id }) => id === inspectedId) : undefined;

  const play = (skillId: string, targetId?: string) => {
    if (targetId !== undefined) playTargetLock();
    skip();
    setWaiting(null);
    setPointedAt(null);
    setInspectedId(null);
    send(() => playMove({ skillId, seen: eventCount, ...(targetId === undefined ? {} : { targetId }) }));
  };
  const press = (move: MoveToShow) => {
    if (!turn) return;
    const does = afterMovePress(turn.creatureId, move, { phone: cannotPoint(), picked });
    if ("send" in does ? !turnSettled() : does.wait === null && !pickSettled()) return;
    playUiClick("soft");
    if ("send" in does) play(does.send.skillId);
    else setWaiting(does.wait);
  };
  const rest = () => {
    if (!turnSettled()) return;
    playUiClick("confirm");
    play(REST_ID);
  };
  const pressFighter = (creatureId: string) => {
    if (view.status === "over" && !isEnded) return playing ? skip() : endNow();
    if (!turnSettled()) return;
    const does = afterFighterPress(creatureId, awaiting, inspectedId);
    if ("play" in does) {
      if (!sending) play(does.play.skillId, does.play.targetId);
      return;
    }
    const looked = creatures.find(({ id }) => id === does.inspect);
    if (looked?.side === "wild") playMysteryInspect();
    else playUiClick(looked ? "soft" : "back");
    setInspectedId(does.inspect);
  };
  const inARow = view.timedOutTurnsInARow;
  const missed = inARow && timedOutWords(inARow, view.youAre, view.timedOutTurnsToForfeit, name);

  const order = [...ahead, ...turnsToCome(view)];
  const first = opening ? creatures.find(({ id }) => id === order[0]?.id) : undefined;

  return (
    <div {...shell} className={cx("anc-b-shell", opening && "anc-b-shell--opening", isEnded && "anc-b-shell--ended", (!isEnded || hand) && "anc-b-shell--going")} data-kind="pvp" data-sudden={(going && view.suddenDeath.share > 0) || undefined}>
      <FightScreenStyles />
      {/* How it ended says more than why the last press came too late. */}
      <p role="status">{isEnded ? null : message}</p>
      {isEnded && result && (
        <div className="anc-b-end" data-result={result.youWon ? "win" : "loss"}>
          <section className="anc-pn anc-b-end__box" aria-label={`Your match against ${name} is over`}>
            <h2>
              {result.youWon && <PixelIcon name="crown" scale={3} />}
              {result.youWon === true ? "Victory" : result.youWon === false ? "Defeat" : "It is over"}
            </h2>
            {matchResultWords(view, result).map((line, place) => (
              <p key={line}>
                {place === 0 ? <strong>{line}</strong> : line}{" "}
              </p>
            ))}
            {onLeave && (
              <div className="anc-b-end__back">
                <Button
                  variant="primary"
                  onClick={() => {
                    playUiClick("back");
                    onLeave();
                  }}
                >
                  {backTo}
                </Button>
              </div>
            )}
          </section>
        </div>
      )}
      {first && (
        <FightOpening
          order={order.map(({ id }) => id)}
          creatures={creatures}
          partsById={partsById}
          words={`${first.side === "wild" ? `${name}'s ${first.name ?? first.className}` : (first.name ?? `Your ${first.className}`)} goes first`}
          onSkip={skipOpening}
        />
      )}
      <TurnOrder order={going ? order : []} creatures={creatures} partsById={partsById} nameOf={names.creature} />
      {going && !opening && <SuddenDeath {...view.suddenDeath} round={view.round} />}
      {!isEnded && <RoundSign starts={roundStarts} startsAfterRound={view.suddenDeath.startsAfterRound} />}
      {turn && (
        <>
          <TurnClock turn={turn} turnSeconds={view.turnSeconds} now={now} />
          <div className="anc-sr-only">
            <p>{turnWords(turn.yours, names.creature(turn.creatureId), name)}</p>{" "}
            <p>{turnTimeWords(turn.endsAt, view.turnSeconds, now)}</p>{" "}
            <p>
              {versus(view.size)}. {heldWagerWords(view.wager)}
            </p>
          </div>
        </>
      )}
      {!isEnded && inARow && (
        <>
          <p className="anc-sr-only">{missed}</p>
          {/* Whoever waits for somebody who has gone away sees that it does not go on for ever. */}
          {(inARow[view.youAre] > 0 || inARow[them] > 0) && (
            <p className="anc-b-missed" aria-hidden="true">
              {inARow[view.youAre] > 0 ? `Missed ${inARow[view.youAre]}` : `${name} missed ${inARow[them]}`} of {view.timedOutTurnsToForfeit}
            </p>
          )}
        </>
      )}
      <Arena
        creatures={creatures}
        partsById={partsById}
        nameOf={names.creature}
        theirTitle={`${name}'s team`}
        turnId={isEnded ? null : (move?.byId ?? turn?.creatureId)}
        aiming={awaiting}
        spends={move ? 0 : manaLookedAt(turn?.moves, picked, pointedAt)}
        wasted={move ? undefined : wastedSigns(moveLookedAt(turn?.moves, picked, pointedAt)?.wasted, isMine)}
        gains={gains}
        ticks={ticks}
        resting={resting}
        inspectedId={inspectedId}
        disabled={sending}
        onFighter={pressFighter}
        fx={fx}
        anchors={anchors}
        onFxDone={done}
        arenaRef={arenaRef}
      />
      {!opening && <TurnCall move={move} creatures={creatures} partsById={partsById} nameOf={names.creature} />}
      {hand && (
        <Hand
          actor={hand.actor}
          actorName={names.creature(hand.actor.id)}
          choices={handOf(hand.actor, hand.moves)}
          picked={picked}
          disabled={sending || !yourMoves}
          waitingFor={yourMoves || !going ? undefined : name}
          over={!going}
          soon={playing || move !== null}
          onPress={press}
          onLook={setPointedAt}
          rest={going ? turn?.rest : null}
          onRest={rest}
        />
      )}
      {!isEnded && giveUpChoice}
      <FightLog
        events={view.events}
        creatures={creatures}
        partsById={partsById}
        nameOf={names.creature}
        sentence={(event) => eventSentence(event, names)}
        nothing={isEnded ? "No turn was played." : undefined}
        open={logOpen}
        onOpen={setLogOpen}
      />
      {!isEnded && <TurnUpright />}
      {inspected && (
        <Inspector
          creature={inspected}
          name={names.creature(inspected.id)}
          parts={partsById.get(inspected.id) ?? []}
          onClose={() => {
            playUiClick("back");
            setInspectedId(null);
          }}
        />
      )}
    </div>
  );
}
