import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { BattleEvent, EffectKind } from "../../../../packages/game-rules/src/battle/state.ts";
import {
  Badge,
  Button,
  Card,
  ClassBadge,
  CreatureAvatar,
  CreatureSprite,
  extractCreaturePartLooks,
  isCreatureClassId,
  isUndiscoveredSkillCard,
  MysteryBattleCard,
  PixelIcon,
  playBattleOutcome,
  playCardSelect,
  playMysteryInspect,
  playTargetLock,
  playTurnStart,
  playUiClick,
  RegionModifierBanner,
  resolveAaaSkillVfx,
  resolveBattleEffectFromEvents,
  resolveBattleOutcomeAudio,
  resolvePrimaryBattleEffect,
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
  type CreatureSpritePart,
  type RootClassId,
  type ServerSkillMetadata,
  type VfxAnchorPoint,
  type VfxDirection,
} from "../ui-kit";
import {
  classColorKey,
  resolveBattleBackdrop,
  resolveBattleCreatureParts,
  resolveDefaultClassParts,
  resolveSkillVfxMeta,
  useBattleScreenStyles,
  type BattleBackdrop,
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
} from "./battleWords";
import { BackToTheMap, CaptureStep } from "./CaptureStep";
import { PART_NAMES } from "./CollectionScreen";
import { descriptionPhrase, skillEffectsToMetrics, skillPhrase, targetShortLabel } from "./effectPhrase";
import { useAction } from "./useAction";
import { watchedEndings } from "./keptIds";

// The Daylight Shrine 16-bit RPG 3v3 faceoff battle screen (cards #51, #111, #196, #207).
// Designs: docs/design/screens.md (screen 6) and docs/design/battle.md.
//
// Everything shown comes strictly from the server's answer, `api.battles.view`: creatures, active turn,
// legal moves and targets, upcoming turn order, battle events, and outcome. The browser calculates no
// game outcomes: it stages both teams face-to-face on the sunlit shrine arena, shows the active attacker's
// command dock below, lets players click any battlefield figure to inspect its skill cards or pick a target,
// and animates the server's events with layered 96x96 sprites and 6-element root-class VFX.

export type FightView = NonNullable<FunctionReturnType<typeof api.battles.view>>;
type Battle = Exclude<FightView, { status: "notStarted" }>;
type BattleCreature = Battle["creatures"][number];
type Turn = NonNullable<Battle["turn"]>;
type TurnMove = Turn["moves"][number];

export { resolveBattleBackdrop, skillEffectsToMetrics, targetShortLabel, type BattleBackdrop };

/** Optional region modifier context passed from the world screen when a region bonus applies (D-76). */
export interface BattleRegionModifier {
  regionName: string;
  classId: string;
  damagePercent: number;
}

/**
 * Reads the player's current world region from `api.walk.here` when available.
 * Guarded safely so standalone tests that only stub battle or capture queries fall back cleanly to Wakeshore.
 */
function useOptionalWalkHere() {
  try {
    return useQuery(api.walk.here);
  } catch {
    return undefined;
  }
}

/** Full-bleed painted 16-bit arena background with gentle top and bottom contrast gradients only. */
function arenaBackdropImage(src: string): string {
  return `linear-gradient(180deg, rgba(20, 15, 32, 0.34) 0%, rgba(20, 15, 32, 0.04) 22%, rgba(20, 15, 32, 0.02) 74%, rgba(20, 15, 32, 0.44) 100%), url("${src}")`;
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
    case "burn":
    case "poison":
    case "stun":
    case "speedDown":
    case "expose":
      return "debuff";
  }
}

/** One floating RPG combat number or status badge anchored above a struck or blessed fighter (#565). */
export interface FloatPopup {
  text: string;
  tone: "damage" | "heal" | "shield" | "status";
}

function formatStatusPopupLabel(effect: string): FloatPopup | null {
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

/** One queued AAA battle animation beat parsed from newly arrived server battle events (#565, #537, #207). */
export interface CastBeat {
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
  skillName: string;
  rare: boolean;
  ex: boolean;
  shake: "none" | "light" | "medium" | "heavy";
  impactMs: number;
  popups: Record<string, FloatPopup[]>;
}

/** Parses newly arrived battle events into sequential attack + hit + AAA per-skill VFX beats. */
export function parseEventCastBeats(
  events: readonly BattleEvent[],
  creatures: readonly BattleCreature[],
  names: ReturnType<typeof battleNames>,
  nextKey: () => number,
): CastBeat[] {
  const byId = new Map(creatures.map((creature) => [creature.id, creature]));
  const beats: CastBeat[] = [];
  let current: CastBeat | null = null;

  for (let idx = 0; idx < events.length; idx += 1) {
    const event = events[idx];
    if (event.type === "skillUsed") {
      const attacker = byId.get(event.byId);
      const matchedCard = attacker?.skills.find(
        (card) => !isUndiscoveredSkillCard(card) && !card.hidden && card.skillId === event.skillId,
      );
      const hiddenCard = attacker?.skills.find((card) => card.hidden && card.key === event.skillId);
      const serverSkill: ServerSkillMetadata =
        matchedCard && !matchedCard.hidden
          ? { ...(matchedCard as Partial<ServerSkillMetadata>), skillId: event.skillId, name: matchedCard.name }
          : { skillId: event.skillId };
      const { rootClassId, rare } = resolveSkillVfxMeta(event.skillId, attacker?.classId ?? "gravorn", serverSkill);
      const visual = resolveSkillCardVisual(serverSkill, attacker?.classId);
      const direction: VfxDirection = attacker?.side === "wild" ? "to-left" : "to-right";
      const resolvedEffect =
        event.skillId === "plain-attack"
          ? { effectType: "strike" as const }
          : matchedCard && !matchedCard.hidden && matchedCard.effects.length > 0
            ? resolvePrimaryBattleEffect(matchedCard.effects)
            : resolveBattleEffectFromEvents(events.slice(idx + 1), event.skillId);
      const skillName =
        event.skillId === "plain-attack"
          ? "Plain attack"
          : (names.skill(event.skillId) ?? visual.name ?? "Skill");
      const partSlot =
        event.skillId === "plain-attack"
          ? null
          : matchedCard && !matchedCard.hidden
            ? matchedCard.part
            : hiddenCard
              ? hiddenCard.part
              : (visual.part ?? null);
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
        const badge = formatStatusPopupLabel(String(event.effect ?? ""));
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

/** What clicking a combatant figure directly on the 3v3 faceoff arena does. */
export type FighterPressResult =
  | { play: { skillId: string; targetId: string } }
  | { inspect: string | null };

/**
 * Resolves clicking an individual creature figure on the 3v3 faceoff stage:
 * - While a targeted move is waiting for its target, clicking any legal target figure sends the move at once (D-16).
 * - Otherwise (or when clicking a non-targetable figure), opens or toggles that creature's Skill Inspector drawer.
 */
export function afterFighterPress(
  creatureId: string,
  awaiting: (TurnMove & { targets: string[] }) | null,
  currentInspectedId: string | null,
): FighterPressResult {
  if (awaiting && awaiting.targets.includes(creatureId)) {
    return { play: { skillId: awaiting.skillId, targetId: creatureId } };
  }
  return { inspect: currentInspectedId === creatureId ? null : creatureId };
}

/**
 * The fight the world screen shows in place of the map, and how to leave it once it is over.
 *
 * The server's answer for "my open fight" stops the moment a fight ends. So once a fight is on the screen it is
 * asked for by its own id, which the server still answers after it has ended, and the result stays up until the
 * player goes back to the map. `show` puts a fight on the screen by its id: a boss fight can be over in the same
 * step that starts it, and would otherwise never be shown.
 */
export function useFightToShow(): { view: FightView | null; leave: () => void; show: (encounterId: FightView["encounterId"]) => void } {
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
  return { view: fightToShow(shown ?? open), leave: () => setEncounterId(null), show: setEncounterId };
}

/**
 * Daylight Shrine 16-bit RPG 3v3 faceoff battle screen (#111, #196, #207).
 * `view` is the server's answer, `onLeave` goes back to the map once the fight is over,
 * `startWith` opens with a move awaiting its target, `initialInspectedId` optionally opens the Skill Inspector
 * on a specific creature, and `regionModifier` optionally displays the active region bonus.
 */
export function BattleScreen({
  view,
  onLeave,
  startWith = null,
  initialInspectedId = null,
  regionModifier = null,
  initialActiveFx = null,
}: {
  view: FightView;
  onLeave: () => void;
  startWith?: WaitingMove | null;
  initialInspectedId?: string | null;
  regionModifier?: BattleRegionModifier | null;
  initialActiveFx?: CastBeat | null;
}) {
  useBattleScreenStyles();

  const startBattle = useMutation(api.battles.start);
  const playMove = useMutation(api.battles.move);
  const runAway = useMutation(api.fights.runAway);
  const here = useOptionalWalkHere();
  const backdrop = resolveBattleBackdrop(regionModifier?.regionName ?? here?.regionLabel, here?.position?.region);
  useAmbientScene(backdrop.id);
  useZoneMusic(view.kind === "boss" ? "pvp" : "battle");
  const { message, run } = useAction();
  const [sending, setSending] = useState(false);
  const [waiting, setWaiting] = useState(startWith);
  const [inspectedId, setInspectedId] = useState<string | null>(initialInspectedId);
  const [logOpen, setLogOpen] = useState(false);
  const endedId = view.status === "over" && view.endedBy === "reset" ? view.encounterId : null;
  // The player is looking at how it ended, so it is not told again (EndedFights.tsx).
  useLayoutEffect(() => {
    if (endedId) watchedEndings.add(endedId);
  }, [endedId]);

  const initialCount = view.status === "notStarted" ? 0 : view.eventCount;
  const encounterRef = useRef(view.encounterId);
  const prevEventCountRef = useRef(initialCount);
  const fxKeyRef = useRef(0);
  const [fxQueue, setFxQueue] = useState<CastBeat[]>([]);
  const [activeFx, setActiveFx] = useState<CastBeat | null>(initialActiveFx);
  const lastFxAudioKeyRef = useRef(0);
  const prevTurnKeyRef = useRef<string | null>(null);
  const playedOutcomeRef = useRef<string | null>(null);
  const logScrollRef = useRef<HTMLDivElement | null>(null);
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const [fxAnchors, setFxAnchors] = useState<{ origin: VfxAnchorPoint | null; targets: VfxAnchorPoint[] }>({
    origin: null,
    targets: [],
  });

  const liveEventCount = view.status === "notStarted" ? 0 : view.eventCount;
  const activeTurnKey =
    view.status === "going" && view.turn
      ? `${view.encounterId}:${view.turn.creatureId}:${view.eventCount}`
      : null;
  const battleOutcomeAudio = view.status === "over" ? resolveBattleOutcomeAudio(view.result) : null;
  const battleOutcomeKey = battleOutcomeAudio ? `${view.encounterId}:${battleOutcomeAudio}` : null;

  useEffect(() => {
    if (activeTurnKey && prevTurnKeyRef.current !== activeTurnKey) {
      prevTurnKeyRef.current = activeTurnKey;
      playTurnStart(true);
    } else if (!activeTurnKey) {
      prevTurnKeyRef.current = null;
    }
  }, [activeTurnKey]);

  useEffect(() => {
    if (battleOutcomeAudio && battleOutcomeKey && playedOutcomeRef.current !== battleOutcomeKey) {
      playedOutcomeRef.current = battleOutcomeKey;
      playBattleOutcome(battleOutcomeAudio);
    }
  }, [battleOutcomeAudio, battleOutcomeKey]);

  useEffect(() => {
    if (!activeFx || activeFx.key === lastFxAudioKeyRef.current) return;
    lastFxAudioKeyRef.current = activeFx.key;
    if (activeFx.direction === "to-left") {
      playCardSelect(activeFx.rootClassId, activeFx.ex);
    }
  }, [activeFx]);

  useEffect(() => {
    if (encounterRef.current !== view.encounterId) {
      encounterRef.current = view.encounterId;
      prevEventCountRef.current = liveEventCount;
      setFxQueue([]);
      setActiveFx(null);
      setInspectedId(null);
      setWaiting(null);
      setLogOpen(false);
      return;
    }
    if (view.status === "notStarted") return;
    if (view.eventCount > prevEventCountRef.current) {
      const delta = view.eventCount - prevEventCountRef.current;
      prevEventCountRef.current = view.eventCount;
      const fresh = view.events.slice(-delta);
      const localNames = battleNames(
        view.creatures.map((creature) => ({
          ...creature,
          skills: creature.skills.map((card) => (isUndiscoveredSkillCard(card) ? { hidden: true as const } : card)),
        })),
      );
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
  }, [liveEventCount, logOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (logOpen) {
        playUiClick("back");
        setLogOpen(false);
      } else if (inspectedId !== null) {
        playUiClick("back");
        setInspectedId(null);
      } else if (waiting !== null) {
        playUiClick("back");
        setWaiting(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [logOpen, inspectedId, waiting]);

  useEffect(() => {
    if (!activeFx || !arenaRef.current) {
      setFxAnchors({ origin: null, targets: [] });
      return;
    }
    const arenaRect = arenaRef.current.getBoundingClientRect();
    if (arenaRect.width < 10 || arenaRect.height < 10) return;
    const measure = (id: string): VfxAnchorPoint | null => {
      const el = arenaRef.current?.querySelector(`[data-fighter-id="${id}"] .anc-b-figure__sprite-wrap`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: (r.left + r.width / 2 - arenaRect.left) / arenaRect.width,
        y: (r.top + r.height / 2 - arenaRect.top) / arenaRect.height,
        size: r.height / arenaRect.height,
      };
    };
    const origin = measure(activeFx.attackerId);
    const targets = activeFx.targetIds.map(measure).filter((p): p is VfxAnchorPoint => p !== null);
    setFxAnchors({ origin, targets });
  }, [activeFx]);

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
          <Button
            size="small"
            disabled={sending}
            onClick={() => {
              if (view.status === "notStarted") {
                playBattleOutcome("escaped");
              } else {
                playUiClick("back");
              }
              send(() => runAway());
            }}
          >
            Run away
          </Button>{" "}
        </>
      )}
      {runAwayWords(view.runAway)}
    </p>
  );

  if (view.status === "notStarted") {
    const boss = view.kind === "boss";
    const closed = view.entryCost?.canPay === false || view.entryCost?.opensAgainAt !== undefined;
    return (
      <div
        className={cx(
          "anc-b-shell anc-b-shell--viewport anc-b-shell--not-started",
          `anc-b-shell--backdrop-${backdrop.id}`,
        )}
        style={{ backgroundImage: arenaBackdropImage(backdrop.src) }}
        data-battle-viewport="true"
        data-battle-backdrop={backdrop.id}
        data-backdrop-src={backdrop.src}
      >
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
              <Button
                variant="primary"
                disabled={sending || closed}
                onClick={() => {
                  playUiClick("confirm");
                  send(() => startBattle());
                }}
              >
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

  const names = battleNames(
    view.creatures.map((creature) => ({
      ...creature,
      skills: creature.skills.map((card) => (isUndiscoveredSkillCard(card) ? { hidden: true as const } : card)),
    })),
  );
  const creatureById = new Map(view.creatures.map((creature) => [creature.id, creature]));
  const partsById = new Map(
    view.creatures.map((creature) => [
      creature.id,
      resolveBattleCreatureParts(creature.classId, creature.skills, extractCreaturePartLooks(creature)),
    ]),
  );
  const wildPartsById: Record<string, readonly CreatureSpritePart[]> = Object.fromEntries(
    view.creatures
      .filter((creature) => creature.side === "wild")
      .map((creature) => [creature.id, partsById.get(creature.id) ?? resolveDefaultClassParts(creature.classId)]),
  );

  const { turn } = view;
  const actor = turn && creatureById.get(turn.creatureId);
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
        if (target && (target.side === "wild" || target.skills.some((card) => card.hidden))) {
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

  // The active attacker's own skills in their fixed order, ready or waiting, then any other move the server allows:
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

  const isEnded = view.status === "over";

  return (
    <div
      className={cx(
        "anc-b-shell",
        isEnded ? "anc-b-shell--ended" : "anc-b-shell--viewport",
        `anc-b-shell--backdrop-${backdrop.id}`,
      )}
      data-battle-viewport={isEnded ? undefined : "true"}
      data-battle-backdrop={backdrop.id}
    >
      <p role="status">{message}</p>
      {isEnded && (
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
          {/* After a win, the capture step (#107) receives the exact wild battle parts so sprites match the fight. */}
          {view.result === "win" ? (
            <CaptureStep
              encounterId={view.encounterId}
              nameOf={names.creature}
              sending={sending}
              send={send}
              onLeave={onLeave}
              wildPartsById={wildPartsById}
            />
          ) : (
            <BackToTheMap sending={sending} onLeave={onLeave} />
          )}
        </Card>
      )}

      <div className={cx("anc-b-layout", isEnded ? "anc-b-layout--ended" : "anc-b-layout--viewport")}>
        {/* Row 1: Compact Top Turn-Order Ribbon & Optional Region Modifier (dedicated non-overlapping track beside Log slot) */}
        {(!isEnded || regionModifier || view.upcomingTurns.length > 0) && (
          <div className="anc-b-area-topbar anc-b-topbar">
            {regionModifier && (
              <div className="anc-b-topbar__modifier">
                <RegionModifierBanner
                  regionName={regionModifier.regionName}
                  classId={regionModifier.classId}
                  damagePercent={regionModifier.damagePercent}
                  compact
                />
              </div>
            )}
            {view.upcomingTurns.length > 0 && (
              <div className="anc-b-timeline" aria-label="Turn order">
                <span className="anc-b-timeline__label">Turn order</span>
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
              </div>
            )}
          </div>
        )}

        {/* Row 2: Unified Full-Bleed Painted Biome Stage (fighters in upper-to-mid ground + translucent floating card deck at bottom) */}
        <div
          className={cx(
            "anc-b-area-stage anc-b-stage",
            `anc-b-stage--${backdrop.id}`,
            view.kind === "boss" && "anc-b-stage--boss",
            isEnded && "anc-b-stage--ended",
          )}
          style={{ backgroundImage: arenaBackdropImage(backdrop.src) }}
          data-seamless-stage="true"
          data-backdrop-id={backdrop.id}
          data-backdrop-src={backdrop.src}
        >
          {/* Upper-to-Mid 3v3 Faceoff Arena Ground */}
          <div
            ref={arenaRef}
            className={cx(
              "anc-b-arena",
              `anc-b-arena--${backdrop.id}`,
              view.kind === "boss" && "anc-b-arena--boss",
              awaiting && "anc-b-arena--targeting",
              activeFx && activeFx.shake !== "none" && `anc-b-arena--shake-${activeFx.shake}`,
            )}
            style={activeFx ? ({ "--anc-hit-delay": `${activeFx.impactMs}ms` } as React.CSSProperties) : undefined}
            data-arena="3v3-faceoff"
          >
            <div className="anc-b-arena__field">
              {SIDES.map(([side, title]) => {
                const team = view.creatures.filter((creature) => creature.side === side);
                return (
                  <div
                    key={side}
                    className={cx("anc-b-formation", `anc-b-formation--${side}`)}
                    data-formation-side={side}
                    data-team-size={team.length}
                  >
                    <h3 className="anc-b-formation__label">{title}</h3>
                    <div className={cx("anc-b-formation__slots", `anc-b-formation__slots--n${Math.min(3, Math.max(1, team.length))}`)}>
                      {team.map((creature, slotIndex) => {
                        const facing = side === "wild" ? "left" : "right";
                        const spriteParts = partsById.get(creature.id) ?? [];
                        const isBoss = creature.id === view.bossId;
                        const isActing = view.status === "going" && turn?.creatureId === creature.id;
                        const isTargetable = Boolean(awaiting?.targets.includes(creature.id));
                        const isInspected = inspectedCreature?.id === creature.id;
                        const lowHp = !creature.defeated && creature.fullHealth > 0 && creature.health / creature.fullHealth <= 0.25;
                        const fighterName = names.creature(creature.id);

                        let animation: CreatureAnimation = creature.defeated ? "none" : "idle";
                        if (activeFx?.attackerId === creature.id) animation = "attack";
                        else if (activeFx?.targetIds.includes(creature.id)) animation = "hit";

                        const hitLabel =
                          isTargetable && awaiting
                            ? `Target ${fighterName} with ${awaiting.name}`
                            : side === "wild"
                              ? `Inspect ${fighterName} skills`
                              : `Inspect ${fighterName} loadout`;

                        return (
                          <div
                            key={creature.id}
                            className={cx(
                              "anc-b-figure",
                              `anc-b-figure--${side}`,
                              `anc-b-figure--${classColorKey(creature.classId)}`,
                              `anc-b-figure--slot-${slotIndex}`,
                              isActing && "anc-b-figure--acting",
                              isBoss && "anc-b-figure--boss",
                              isTargetable && "anc-b-figure--targetable",
                              isTargetable && side === "player" && "anc-b-figure--target-ally",
                              isInspected && "anc-b-figure--inspected",
                              creature.defeated && "anc-b-figure--defeated",
                              activeFx?.attackerId === creature.id && "anc-b-figure--casting",
                              activeFx &&
                                activeFx.targetIds.includes(creature.id) &&
                                (activeFx.popups[creature.id]?.some((p) => p.tone === "damage")
                                  ? "anc-b-figure--hit-impact"
                                  : "anc-b-figure--buff-impact"),
                            )}
                            data-fighter-id={creature.id}
                            data-fighter-side={side}
                            data-fighter-class={classColorKey(creature.classId)}
                            data-targetable={isTargetable ? "true" : undefined}
                            data-inspected={isInspected ? "true" : undefined}
                          >
                            {/* Ultra-compact overhead RPG nameplate directly above the Ancestral figure */}
                            <div className="anc-b-figure__plate" onClick={() => handleFighterPress(creature.id)}>
                              <p className="anc-b-figure__head">
                                {isBoss && <PixelIcon name="crown" scale={1} className="anc-b-boss-icon" />}
                                <strong>{fighterName}</strong> {isBoss && <Badge tone="info">{BOSS_WORD}</Badge>}{" "}
                                {creature.defeated && <Badge tone="danger">Defeated</Badge>}{" "}
                                {isCreatureClassId(creature.classId) && <ClassBadge classId={creature.classId} size="sm" />}
                              </p>
                              <StatBar
                                label="Health"
                                ariaLabel={`${fighterName} Health`}
                                value={tidy(creature.health)}
                                max={tidy(creature.fullHealth)}
                                tone={lowHp ? "danger" : "health"}
                                className="anc-b-figure__hp"
                              />
                              {creature.effects.length === 0 ? (
                                <p className="anc-sr-only">{effectsOnCreature(creature.effects)}</p>
                              ) : (
                                <div className="anc-b-effects anc-b-effects--active">
                                  <span className="anc-sr-only">On it:</span>{" "}
                                  {creature.effects.map((effect, index) => {
                                    const phrase = effectOnCreature(effect);
                                    return (
                                      <span
                                        key={`${effect.kind}-${index}`}
                                        title={phrase}
                                        className={cx("anc-b-effect-chip", `anc-b-effect-chip--${effectChipTone(effect.kind)}`)}
                                      >
                                        {phrase}
                                        {index < creature.effects.length - 1 ? ";" : "."}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                              {/* Accessible wild skill summary so screen readers see discovered & "?" slots without cluttering the stage */}
                              {side !== "player" && creature.skills.length > 0 && (
                                <div className="anc-sr-only" data-wild-skills-summary={creature.id}>
                                  {creature.skills.map((card, idx) => {
                                    const hidden = isUndiscoveredSkillCard(card);
                                    const cardKey = card.hidden
                                      ? card.key
                                      : hidden
                                        ? `hidden:${creature.id}:${card.part ?? idx}`
                                        : card.skillId;
                                    const words =
                                      hidden && card.part !== null
                                        ? skillCardWords({ hidden: true, part: card.part }, PART_NAMES)
                                        : hidden
                                          ? "?"
                                          : skillCardWords(card, PART_NAMES);
                                    return (
                                      <span key={cardKey}>
                                        {words}
                                        {idx < creature.skills.length - 1 ? " " : ""}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Direct-click interactive bigger 16-bit figure standing on the painted arena floor */}
                            <button
                              type="button"
                              className={cx("anc-b-figure__hit", `anc-b-figure__hit--${classColorKey(creature.classId)}`)}
                              disabled={sending && isTargetable}
                              aria-label={hitLabel}
                              aria-pressed={isInspected}
                              data-fighter-btn={creature.id}
                              data-targetable={isTargetable ? "true" : undefined}
                              onClick={() => handleFighterPress(creature.id)}
                            >
                              {isActing && <span className="anc-b-figure__turn-caret" aria-hidden="true" />}
                              {isTargetable && (
                                <span className="anc-b-figure__reticle" aria-hidden="true">
                                  <span className="anc-b-figure__reticle-tag">TARGET</span>
                                </span>
                              )}
                              {activeFx &&
                                activeFx.popups[creature.id]?.slice(0, 2).map((pop, pi) => (
                                  <span
                                    key={`${activeFx.key}-${pi}`}
                                    className={cx("anc-float-pop", `anc-float-pop--${pop.tone}`)}
                                    style={{ top: `${6 - pi * 26}px` }}
                                  >
                                    {pop.text}
                                  </span>
                                ))}
                              <span className="anc-b-figure__sprite-wrap">
                                <CreatureSprite
                                  classId={creature.classId}
                                  parts={spriteParts}
                                  facing={facing}
                                  scale={1}
                                  animate={animation}
                                  showShadow={false}
                                  label={fighterName}
                                  className="anc-b-figure__sprite"
                                />
                              </span>
                              <span className="anc-b-figure__ring" aria-hidden="true" />
                              {side !== "player" && creature.skills.length > 0 && (
                                <span className="anc-b-figure__pips" aria-hidden="true">
                                  {creature.skills.map((card, idx) => {
                                    if (card.hidden || isUndiscoveredSkillCard(card)) {
                                      const hiddenKey = card.hidden ? card.key : `hidden:${creature.id}:${card.part ?? idx}`;
                                      return <span key={hiddenKey} className="anc-b-figure__pip anc-b-figure__pip--mystery" />;
                                    }
                                    const visual = resolveSkillCardVisual(card as ServerSkillMetadata);
                                    return (
                                      <span
                                        key={card.skillId}
                                        className={cx(
                                          "anc-b-figure__pip anc-b-figure__pip--known",
                                          visual.rootClassId && `anc-b-figure__pip--${visual.rootClassId}`,
                                          card.ex && "anc-b-figure__pip--ex",
                                        )}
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

            <div className="anc-b-arena__cue">
              {awaiting ? (
                <span className="anc-b-arena__cue-pill anc-b-arena__cue-pill--target">
                  <PixelIcon name="pvp" scale={1} />
                  <span>Pick a glowing target above or below for {awaiting.name}</span>
                </span>
              ) : (
                <span className="anc-b-arena__cue-pill">
                  <PixelIcon name="eyes" scale={1} />
                  <span>Click any fighter on the arena to inspect its skill cards</span>
                </span>
              )}
            </div>

            <div className="anc-b-arena__vfx">
              <SkillVfx
                key={activeFx?.key ?? 0}
                rootClassId={activeFx?.rootClassId ?? "emberoth"}
                active={activeFx !== null}
                direction={activeFx?.direction ?? "to-right"}
                effectType={activeFx?.effectType}
                effectKind={activeFx?.effectKind}
                skillName={activeFx?.skillName}
                skillId={activeFx?.skillId}
                artKey={activeFx?.artKey}
                partSlot={activeFx?.partSlot}
                origin={fxAnchors.origin}
                targets={fxAnchors.targets}
                rare={activeFx?.rare ?? false}
                ex={activeFx?.ex ?? false}
                onComplete={handleFxComplete}
              />
            </div>
          </div>

          {/* Floating Enemy / Ally Collectible Skill Card Inspector Overlay (Centered over arena, zero page scroll) */}
          {inspectedCreature && (
            <div
              className="anc-b-inspector-backdrop"
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  playUiClick("back");
                  setInspectedId(null);
                }
              }}
            >
              <section
                className={cx(
                  "anc-b-inspector",
                  `anc-b-inspector--${inspectedCreature.side}`,
                  inspectedCreature.id === view.bossId && "anc-b-inspector--boss",
                )}
                aria-label={`${names.creature(inspectedCreature.id)} skill inspector`}
                data-inspector={inspectedCreature.side === "wild" ? "enemy" : "ally"}
                data-inspected-id={inspectedCreature.id}
              >
                <div className="anc-b-inspector__header">
                  <div className="anc-b-inspector__identity">
                    <CreatureAvatar
                      classId={inspectedCreature.classId}
                      parts={partsById.get(inspectedCreature.id)}
                      facing={inspectedCreature.side === "wild" ? "left" : "right"}
                      size="sm"
                      active={view.status === "going" && turn?.creatureId === inspectedCreature.id}
                      defeated={inspectedCreature.defeated}
                      label={names.creature(inspectedCreature.id)}
                    />
                    <div className="anc-b-inspector__meta">
                      <div className="anc-b-inspector__title-row">
                        <h3 className="anc-b-inspector__name">{names.creature(inspectedCreature.id)}</h3>
                        {inspectedCreature.side === "wild" ? (
                          <Badge tone={inspectedCreature.id === view.bossId ? "danger" : "info"}>
                            {inspectedCreature.id === view.bossId ? "Boss intel" : "Enemy skills"}
                          </Badge>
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
                      <div className="anc-b-inspector__stats">
                        <span className="anc-b-inspector__hp-pill">
                          HP {tidy(inspectedCreature.health)} / {tidy(inspectedCreature.fullHealth)}
                        </span>
                        {inspectedCreature.effects.length > 0 && (
                          <span className="anc-b-inspector__effects">
                            {inspectedCreature.effects.map((effect, index) => (
                              <span
                                key={`${effect.kind}-${index}`}
                                className={cx("anc-b-effect-chip", `anc-b-effect-chip--${effectChipTone(effect.kind)}`)}
                              >
                                {effectOnCreature(effect)}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="anc-b-inspector__actions">
                    {turn && actor && inspectedCreature.side === "player" && inspectedCreature.id !== actor.id && (
                      <Button
                        size="small"
                        variant="primary"
                        onClick={() => {
                          playUiClick("back");
                          setInspectedId(null);
                        }}
                        className="anc-b-inspector__back"
                      >
                        <PixelIcon name="pvp" scale={1} />
                        <span>Back to active attacker</span>
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="secondary"
                      aria-label="Close skill inspector"
                      onClick={() => {
                        playUiClick("back");
                        setInspectedId(null);
                      }}
                      className="anc-b-inspector__close"
                    >
                      <PixelIcon name="close" scale={1} />
                      <span>Close</span>
                    </Button>
                  </div>
                </div>

                {inspectedCreature.skills.length === 0 ? (
                  <p className="anc-b-inspector__empty">No skill cards are listed for this fighter yet.</p>
                ) : (
                  <div className="anc-b-inspector__grid">
                    {inspectedCreature.skills.map((card, idx) => {
                      if (card.hidden || isUndiscoveredSkillCard(card)) {
                        const hiddenKey = card.hidden ? card.key : `hidden:${inspectedCreature.id}:${card.part ?? idx}`;
                        return (
                          <div key={hiddenKey} className="anc-b-inspector__slot">
                            <MysteryBattleCard
                              partSlot={card.part ?? undefined}
                              size="inspector"
                              className="anc-b-inspector__card"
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
                        typeof card.waitTurns === "number" && card.waitTurns > 0
                          ? `Wait ${card.waitTurns}t`
                          : undefined;
                      return (
                        <div key={card.skillId} className="anc-b-inspector__slot" data-inspect-skill={card.skillId}>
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
                            className="anc-b-inspector__card"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* Translucent Grounded Overlay Command Dock: Active Attacker's Collectible Cards Floating Over Terrain */}
          {turn && actor && (
            <section
              className={cx("anc-b-deck anc-b-deck--overlay", awaiting && "anc-b-deck--targeting")}
              aria-label={`${names.creature(actor.id)}'s turn`}
              data-command-dock={actor.id}
              data-overlay-dock="true"
            >
              {awaiting ? (
                <div className="anc-b-target-panel">
                  <div className="anc-b-dock__head">
                    <CreatureAvatar
                      classId={actor.classId}
                      parts={partsById.get(actor.id)}
                      facing="right"
                      size="sm"
                      active
                      label={names.creature(actor.id)}
                      className="anc-b-dock__avatar"
                    />
                    <div className="anc-b-dock__heading">
                      <h2 className="anc-b-dock__title">{names.creature(actor.id)}&apos;s turn</h2>
                      <p className="anc-b-dock__subtitle">Choose a target for {awaiting.name}.</p>
                    </div>
                  </div>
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
                              className="anc-b-dock__avatar"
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
                  {runAwayChoice}
                </div>
              ) : (
                <div className="anc-b-dock">
                  {/* Unified semi-transparent dark-timber glass turn-header pill backing Row 1 */}
                  <div className="anc-b-dock__bar-bg" aria-hidden="true" />
                  <div className="anc-b-dock__actor">
                    <CreatureAvatar
                      classId={actor.classId}
                      parts={partsById.get(actor.id)}
                      facing="right"
                      size="sm"
                      active
                      label={names.creature(actor.id)}
                      className="anc-b-dock__avatar"
                    />
                    <div className="anc-b-dock__heading">
                      <h2 className="anc-b-dock__title">{names.creature(actor.id)}&apos;s turn</h2>
                      <p className="anc-b-dock__subtitle">Choose a move.</p>
                    </div>
                    <div className="anc-b-dock__pills">
                      <Badge tone="energy">YOUR TURN</Badge>
                      {isCreatureClassId(actor.classId) && <ClassBadge classId={actor.classId} size="sm" />}
                      <span className="anc-b-dock__hp-pill">
                        HP {tidy(actor.health)} / {tidy(actor.fullHealth)}
                      </span>
                    </div>
                  </div>

                  {/* Horizontal Axie-Style Collectible 16-Bit Skill Card Hand Floating Directly Over Painted Terrain */}
                  <div className="anc-b-card-hand" role="group" aria-label={`${names.creature(actor.id)} skill cards`}>
                    {choices.map(({ skill, move, waitTurns }, idx) => {
                      const visual = resolveSkillCardVisual(skill as ServerSkillMetadata, actor.classId);
                      const cardRootClassId = skill.skillId === "plain-attack" ? "wanderyn" : visual.classId;
                      const effectLine = `${skillPhrase(skill.effects)}. Target: ${TARGET_WORDS[skill.target]}.`;
                      const extraWords = descriptionPhrase(skill);
                      const cardDesc = extraWords ? `${effectLine} ${extraWords}` : effectLine;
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
                          className={cx("anc-b-card-slot", !move && "anc-b-card-slot--waiting")}
                          data-dock-skill={skill.skillId}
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
                            className="anc-b-dock-skill-card"
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Accessible flat move list preserving exact plain-language move summary and EX badge semantics */}
                  <div className="anc-sr-only" data-dock-accessible-moves="true">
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

                  {runAwayChoice}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Floating Top-Right Log (N) Toggle Button & Popover Drawer (Out of vertical flow -> zero scroll) */}
        <div
          className={cx("anc-b-log-anchor", logOpen && "anc-b-log-anchor--open")}
          data-log-drawer="true"
          data-log-open={logOpen ? "true" : "false"}
        >
          <button
            type="button"
            className="anc-b-log-trigger"
            aria-expanded={logOpen}
            aria-controls="anc-b-log-popover"
            data-log-toggle="true"
            onClick={() => {
              playUiClick(logOpen ? "back" : "tab");
              setLogOpen((open) => !open);
            }}
          >
            <PixelIcon name="feed" scale={1} />
            <span>Log ({view.events.length})</span>
          </button>
          <div
            id="anc-b-log-popover"
            className={cx("anc-b-log-popover", logOpen && "anc-b-log-popover--open")}
            aria-hidden={!logOpen}
          >
            <div className="anc-b-log-popover__head">
              <h3 className="anc-b-log-popover__title">What happened</h3>
              <button
                type="button"
                className="anc-b-log-popover__close"
                aria-label="Close battle log"
                onClick={() => {
                  playUiClick("back");
                  setLogOpen(false);
                }}
              >
                <PixelIcon name="close" scale={1} />
              </button>
            </div>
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
          </div>
        </div>
      </div>
    </div>
  );
}
