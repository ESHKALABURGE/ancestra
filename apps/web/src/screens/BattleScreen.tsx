import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { api } from "../../../../convex/_generated/api";
import { REST_ID, type BattleEvent } from "../../../../packages/game-rules/src/battle/state.ts";
import {
  Button,
  extractCreaturePartLooks,
  isUndiscoveredSkillCard,
  PixelIcon,
  playBattleOutcome,
  drawnWhole,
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
import { resolveBattleBackdrop, resolveBattleCreatureParts, resolveSkillVfxMeta, type BattleBackdrop } from "./battleScreenStyles";
import { battleNames, entryCostWords, eventSentence, exAwardSentence, resultWords, runAwayWords, tidy } from "./battleWords";
import { BackToTheMap, CaptureStep } from "./CaptureStep";
import { PART_NAMES } from "./CreatureDetails";
import { skillEffectsToMetrics, targetShortLabel } from "./effectPhrase";
import { FightLog } from "./FightLog";
import { FightOpening, metWords, TurnCall, useFightOpening, WildsMet } from "./FightMoments";
import { Arena, TurnUpright, Hand, handOf, Inspector, manaLookedAt, moveLookedAt, RoundSign, SuddenDeath, TurnOrder, turnsToCome, useFightAnchors, useLastHand, type MoveToShow } from "./FightStage";
import { useFightPlayback } from "./fightPlayback";
import { useLastLook } from "./lastLook";
import { FightScreenStyles } from "./fightScreenStyles";
import { cannotPoint } from "./onPhone";
import { wastedPopup, wastedSigns } from "./wastedWords";
import { useAction } from "./useAction";
import { useFightMoments } from "./moments/useFightMoments";
import { useFightSounds } from "./useFightSounds";
import { useSettled } from "./useSettled";
import { watchedEndings } from "./keptIds";

// A fight against wild creatures (docs/design/battle.md, and screen 6 of docs/design/screens.md).
//
// Everything on it is the server's answer, `api.battles.view`: the creatures, whose turn it is, the legal moves and
// targets, who comes next, what happened and how it ended. The browser works out no result. It draws both teams on
// the painting of the place (FightStage.tsx), sends what was pressed, and plays the server's events as animations.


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

/** What every creature and skill in this fight is called. A skill nobody has seen yet has no name. */
const namesIn = (view: Battle) =>
  battleNames(
    view.creatures.map((creature) => ({
      ...creature,
      skills: creature.skills.map((card) => (isUndiscoveredSkillCard(card) ? { hidden: true as const } : card)),
    })),
  );

/** One floating RPG combat number or status badge anchored above a struck or blessed fighter (#565). */
export interface FloatPopup {
  text: string;
  tone: "damage" | "heal" | "shield" | "status" | "wasted";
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
        ...(matchedCard && !matchedCard.hidden && { effects: soundEffects(matchedCard.effects) }),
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
 * for the player to choose it: the browser never chooses a target (D-16). On a phone nothing can be read by pointing
 * at it, so there the first press reads the move and a second one sends it. Pressing a picked move again puts it back.
 */
export const afterMovePress = (
  creatureId: string,
  move: Pick<TurnMove, "skillId" | "targets">,
  { phone = false, picked = null }: { phone?: boolean; picked?: string | null } = {},
): { send: { skillId: string } } | { wait: WaitingMove | null } => {
  const again = picked === move.skillId;
  if (move.targets === null && (!phone || again)) return { send: { skillId: move.skillId } };
  return { wait: again ? null : { creatureId, skillId: move.skillId } };
};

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
export function useFightToShow(): {
  view: FightView | null;
  leave: () => void;
  show: (encounterId: FightView["encounterId"]) => void;
  /** The fight on the screen is one that was put there with `show`: it has only just begun. */
  justBegun: boolean;
} {
  const [encounterId, setEncounterId] = useState<FightView["encounterId"] | null>(null);
  const [begun, setBegun] = useState<FightView["encounterId"] | null>(null);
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
  const show = (id: FightView["encounterId"]) => {
    setBegun(id);
    setEncounterId(id);
  };
  return { view, leave: () => setEncounterId(null), show, justBegun: view !== null && view.encounterId === begun };
}

/** A boss with a picture of its own is that one picture. Every other creature is put together from its parts. */
const bossParts = (view: Battle) => (creature: Battle["creatures"][number]) =>
  creature.id === view.bossId && view.bossPicture ? drawnWhole(creature.classId, view.bossPicture) : battleParts(creature);

const battleParts = (creature: Battle["creatures"][number]) => resolveBattleCreatureParts(creature.classId, creature.skills, extractCreaturePartLooks(creature));

/** What a fight costs or gives in energy, as a button shows it. A screen reader hears the sentence next to it instead. */
const EnergyMark = ({ energy }: { energy: number }) => (
  <span className="anc-b-cost" aria-hidden="true">
    <PixelIcon name="energy" scale={2} />
    {energy}
  </span>
);

/** The pictures of the skills that earned EX points in this fight, each with how far it is. One that became EX glows. */
function ExAwards({ view, names }: { view: Battle; names: ReturnType<typeof battleNames> }) {
  const item = (award: Battle["exAwards"][number]) => {
    const owner = view.creatures.find(({ id }) => id === award.creatureId);
    const own = owner?.skills.find((card) => !card.hidden && card.skillId === award.skillId);
    const look = resolveSkillCardVisual({ ...(own as Partial<ServerSkillMetadata> | undefined), skillId: award.skillId }, owner?.classId);
    const words = exAwardSentence(award, PART_NAMES[award.part], names);
    return (
      <li key={`${award.creatureId}-${award.part}`} data-ex={award.becameEx || undefined} title={words}>
        <span className={cx("anc-square", award.becameEx && "anc-square--ex")}>
          <span className="anc-square__art">{look.artUrl && <img src={picture(look.artUrl)} alt="" draggable={false} />}</span>
        </span>
        {award.becameEx ? (
          <b aria-hidden="true">Now EX!</b>
        ) : (
          <span className="anc-meter" aria-hidden="true">
            <i style={{ width: `${Math.min(100, (award.exPoints / award.exPointsNeeded) * 100)}%` }} />
          </span>
        )}
        <span className="anc-sr-only">{words}</span>
      </li>
    );
  };
  // A skill that just became EX is the news, so it stands apart, large, before the ones that only came closer.
  const lists = [view.exAwards.filter((award) => award.becameEx), view.exAwards.filter((award) => !award.becameEx)];
  return lists.filter((list) => list.length > 0).map((list, index) => <ul key={index} className="anc-b-awards" data-closer={!list[0]?.becameEx || undefined}>{list.map(item)}</ul>);
}

const RESULT_WORD = { win: "Victory", loss: "Defeat", fled: "You got away" } as const;

/**
 * The fight, on the painting of the place it happens in. `view` is the server's answer, `onLeave` goes back to the
 * map once the fight is over. `startWith` opens with a move waiting for its target, `initialInspectedId` with one
 * creature open, `initialLogOpen` with the log open, and `regionModifier` shows the bonus the region gives. `justBegun` is for a fight that was started
 * before this screen came up, a boss: it opens like one that is started here.
 */
export function BattleScreen({
  view,
  onLeave,
  startWith = null,
  initialInspectedId = null,
  initialLogOpen = false,
  regionModifier = null,
  initialActiveFx = null,
  justBegun = false,
}: {
  view: FightView;
  onLeave: () => void;
  startWith?: WaitingMove | null;
  initialInspectedId?: string | null;
  initialLogOpen?: boolean;
  regionModifier?: BattleRegionModifier | null;
  initialActiveFx?: CastBeat | null;
  justBegun?: boolean;
}) {
  const startBattle = useMutation(api.battles.start);
  const playMove = useMutation(api.battles.move);
  const runAway = useMutation(api.fights.runAway);
  const here = useOptionalWalkHere();
  const backdrop = resolveBattleBackdrop(regionModifier?.regionName ?? here?.regionLabel, here?.position?.region);
  useAmbientScene(backdrop.id);
  useZoneMusic(view.kind === "boss" ? "pvp" : "battle");
  const { message, run } = useAction();
  const [sending, setSending] = useState(false);
  /** The move that was pressed and not sent: it waits for its target, or on a phone for a second press. */
  const [waiting, setWaiting] = useState(startWith);
  /** The move that is pointed at: its part of the mana lights up. */
  const [pointedAt, setPointedAt] = useState<string | null>(null);
  const [inspectedId, setInspectedId] = useState<string | null>(initialInspectedId);
  const [logOpen, setLogOpen] = useState(initialLogOpen);
  const endedId = view.status === "over" && view.endedBy === "reset" ? view.encounterId : null;
  // The player is looking at how it ended, so it is not told again (EndedFights.tsx).
  useLayoutEffect(() => {
    if (endedId) watchedEndings.add(endedId);
  }, [endedId]);

  const playedOutcomeRef = useRef<string | null>(null);
  const eventCount = view.status === "notStarted" ? 0 : view.eventCount;
  const activeTurnKey = view.status === "going" && view.turn ? `${view.encounterId}:${view.turn.creatureId}:${view.eventCount}` : null;
  // The next turn is this player's again, with other cards in the same places.
  const turnSettled = useSettled(activeTurnKey);
  const pickSettled = useSettled(waiting);
  // A fight opens when the player has just started it, and not when they come back to it.
  const startedHere = useRef(false);
  if (view.status === "notStarted") startedHere.current = true;
  const { opening, short: opensShort, skip: skipOpening } = useFightOpening(view.status === "notStarted" ? null : view.encounterId, startedHere.current || justBegun, view.kind !== "boss");
  const { fx, resting, move, ahead, shown, gains, ticks, roundStarts, playing, done, skip } = useFightPlayback({
    fightId: view.encounterId,
    eventCount,
    events: view.status === "notStarted" ? [] : view.events,
    creatures: view.status === "notStarted" ? [] : view.creatures,
    turnId: view.status === "going" ? (view.turn?.creatureId ?? null) : null,
    round: view.status === "notStarted" ? 1 : view.round,
    beatsOf: (fresh, nextKey) => (view.status === "notStarted" ? [] : parseEventCastBeats(fresh, view.creatures, namesIn(view), nextKey)),
    first: initialActiveFx,
    opening,
    announces: (id) => view.status !== "notStarted" && view.creatures.some((creature) => creature.id === id && creature.side === "wild"),
  });
  const { anchors, arenaRef } = useFightAnchors(fx);
  // The fight is over on the screen once its last move and the last look have been seen, and with it come the words, the sound and the catching.
  const { looked, endNow } = useLastLook(view.encounterId, view.status === "over" && !playing, shown);
  const isEnded = view.status === "over" && looked;
  const outcomeAudio = isEnded ? resolveBattleOutcomeAudio(view.result) : null;
  const outcomeKey = outcomeAudio ? `${view.encounterId}:${outcomeAudio}` : null;
  const lastHand = useLastHand(view.encounterId);
  useEffect(() => noteFight("Fight", view.encounterId), [view.encounterId]);

  useEffect(() => {
    // Their turn is there once they have seen what came before it.
    if (activeTurnKey && !playing) playTurnStart(true);
  }, [activeTurnKey, playing]);
  useEffect(() => {
    if (outcomeAudio && outcomeKey && playedOutcomeRef.current !== outcomeKey) {
      playedOutcomeRef.current = outcomeKey;
      playBattleOutcome(outcomeAudio);
    }
  }, [outcomeAudio, outcomeKey]);
  useFightSounds({ fightId: view.encounterId, fx, shown, gains, ticks, events: view.status === "notStarted" ? [] : view.events, left: "player" });
  useFightMoments({
    fightId: view.encounterId,
    // The win, and what the last blow discovered, are told with the result: after the last look at the stage.
    live: view.status !== "notStarted" && !isEnded,
    playing: view.status === "over" ? !isEnded : playing,
    won: view.status === "over" && view.result === "win",
    creatures: view.status === "notStarted" ? [] : view.creatures,
    mine: "player",
    partsOf: view.status === "notStarted" ? battleParts : bossParts(view),
    bossId: view.status === "notStarted" ? null : view.bossId,
    exAwards: view.status === "over" ? view.exAwards : undefined,
  });
  const encounterRef = useRef(view.encounterId);
  useEffect(() => {
    if (encounterRef.current === view.encounterId) return;
    encounterRef.current = view.encounterId;
    setInspectedId(null);
    setWaiting(null);
    setLogOpen(false);
  }, [view.encounterId]);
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

  const shell = {
    style: { "--anc-b-painting": `url("${picture(backdrop.src)}")` } as CSSProperties,
    "data-battle-viewport": "true",
    "data-backdrop-id": backdrop.id,
    "data-backdrop-src": backdrop.src,
  };
  const modifier = regionModifier && (
    <div className="anc-b-modifier">
      <RegionModifierBanner {...regionModifier} compact />
    </div>
  );
  /** The Run away button with its cost, or the reason there is none. Nothing once the fight is over. */
  const runAwayChoice = view.runAway && (
    <div className="anc-b-run">
      {view.runAway.offered && (
        <Button
          disabled={sending}
          onClick={() => {
            if (view.status === "notStarted") playBattleOutcome("escaped");
            else playUiClick("back");
            send(() => runAway());
          }}
        >
          <span>
            Run<span className="anc-b-run__away"> away</span>
          </span>
          <EnergyMark energy={tidy(view.runAway.energy)} />
        </Button>
      )}{" "}
      <p className={view.runAway.offered ? "anc-sr-only" : undefined}>{runAwayWords(view.runAway)}</p>
    </div>
  );

  if (view.status === "notStarted") {
    const boss = view.kind === "boss";
    const closed = view.entryCost?.canPay === false || view.entryCost?.opensAgainAt !== undefined;
    return (
      <div {...shell} className="anc-b-shell anc-b-shell--met">
        <FightScreenStyles />
        <p role="status">{message}</p>
        {modifier}
        <div className={cx("anc-b-met", boss && "anc-b-met--boss")}>
          {boss && (
            <span className="anc-b-met__crown" aria-hidden="true">
              <PixelIcon name="crown" scale={3} />
            </span>
          )}
          {!boss && view.wild && <WildsMet wild={view.wild} />}
          <h1>{boss ? "A boss!" : metWords(view.wild)}</h1>
          {view.entryCost && <p className="anc-b-met__cost">{entryCostWords(view.entryCost)}</p>}
          <div className="anc-b-met__choices">
            <Button
              variant="primary"
              disabled={sending || closed}
              onClick={() => {
                playUiClick("confirm");
                send(() => startBattle());
              }}
            >
              <span>Fight</span>
              {view.entryCost && <EnergyMark energy={tidy(view.entryCost.energy)} />}
            </Button>{" "}
            {runAwayChoice}
          </div>
        </div>
      </div>
    );
  }

  const isMine = (id: string) => view.creatures.some((creature) => creature.id === id && creature.side === "player");
  const names = namesIn(view);
  const partsById = new Map(view.creatures.map((creature) => [creature.id, bossParts(view)(creature)]));
  const { turn } = view;
  const actor = turn && view.creatures.find(({ id }) => id === turn.creatureId);
  const awaiting = moveAwaitingTarget(turn, waiting);
  const picked = turn && waiting?.creatureId === turn.creatureId && turn.moves.some(({ skillId }) => skillId === waiting.skillId) ? waiting.skillId : null;
  const inspected = inspectedId ? view.creatures.find(({ id }) => id === inspectedId) : undefined;
  if (turn && actor) lastHand.current = { actor, moves: turn.moves };
  const hand = turn && actor ? { actor, moves: turn.moves } : view.status === "over" ? lastHand.current : null;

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
    const next = afterMovePress(turn.creatureId, move, { phone: cannotPoint(), picked });
    if ("send" in next ? !turnSettled() : next.wait === null && !pickSettled()) return;
    playUiClick("soft");
    if ("send" in next) play(next.send.skillId);
    else setWaiting(next.wait);
  };
  const rest = () => {
    if (!turnSettled()) return;
    playUiClick("confirm");
    play(REST_ID);
  };
  const pressFighter = (creatureId: string) => {
    if (view.status === "over" && !isEnded) return playing ? skip() : endNow();
    if (!turnSettled()) return;
    const next = afterFighterPress(creatureId, awaiting, inspectedId);
    if ("play" in next) {
      if (!sending) play(next.play.skillId, next.play.targetId);
      return;
    }
    const looked = view.creatures.find(({ id }) => id === next.inspect);
    if (looked?.side === "wild") playMysteryInspect();
    else playUiClick(looked ? "soft" : "back");
    setInspectedId(next.inspect);
  };

  const toCome = [...ahead, ...turnsToCome(view)];
  const order = view.status === "over" ? [] : toCome;
  const first = opening ? view.creatures.find(({ id }) => id === toCome[0]?.id) : undefined;

  return (
    <div {...shell} className={cx("anc-b-shell", opening && "anc-b-shell--opening", opening && opensShort && "anc-b-shell--quick", isEnded && "anc-b-shell--ended", (!isEnded || hand) && "anc-b-shell--going")} data-kind={view.kind} data-awakened={view.bossAwakened} data-sudden={(view.status === "going" && view.suddenDeath.share > 0) || undefined}>
      <FightScreenStyles />
      <p role="status">{message}</p>
      {isEnded && (
        <div className="anc-b-end" data-result={view.result}>
          <section className="anc-pn anc-b-end__box" aria-label="The fight is over">
            <h2>
              {view.result === "win" && <PixelIcon name="crown" scale={3} />}
              {view.result ? RESULT_WORD[view.result] : "The fight is over"}
            </h2>
            {view.result !== "win" && <p className="anc-b-end__words">{resultWords(view.result, view.endedBy)}</p>}
            {view.echoWon && <p className="anc-b-end__words anc-b-end__echo">You won an echo. Breed with it on the Team page.</p>}
            {view.exAwards.length > 0 && <ExAwards view={view} names={names} />}
            {/* After a win, the creatures that were beaten can be caught (CaptureStep.tsx). */}
            {view.result === "win" ? (
              <CaptureStep
                encounterId={view.encounterId}
                nameOf={names.creature}
                sending={sending}
                send={send}
                onLeave={onLeave}
                wildPartsById={Object.fromEntries(partsById)}
                wildSkillsById={Object.fromEntries(view.creatures.map((creature) => [creature.id, creature.skills]))}
              />
            ) : (
              <BackToTheMap sending={sending} onLeave={onLeave} />
            )}
          </section>
        </div>
      )}
      {!isEnded && modifier}
      {first && (
        <FightOpening
          order={toCome.map(({ id }) => id)}
          creatures={view.creatures}
          partsById={partsById}
          words={`${first.id === view.bossId ? "The boss" : first.side === "wild" ? `Wild ${first.className}` : (first.name ?? `Your ${first.className}`)} goes first`}
          boss={view.creatures.find(({ id }) => id === view.bossId)}
          onSkip={skipOpening}
        />
      )}
      <TurnOrder order={order} creatures={view.creatures} partsById={partsById} nameOf={names.creature} />
      {order.length > 0 && !opening && <SuddenDeath {...view.suddenDeath} round={view.round} />}
      {!isEnded && <RoundSign starts={roundStarts} startsAfterRound={view.suddenDeath.startsAfterRound} />}
      <Arena
        creatures={shown}
        partsById={partsById}
        nameOf={names.creature}
        theirTitle="Wild creatures"
        turnId={isEnded ? null : (move?.byId ?? turn?.creatureId)}
        bossId={view.bossId}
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
      {!opening && <TurnCall move={move} creatures={view.creatures} partsById={partsById} nameOf={names.creature} />}
      {/* When the fight is over the cards of the last turn stay where they are, so the stage does not move. */}
      {hand && (
        <Hand
          actor={hand.actor}
          actorName={names.creature(hand.actor.id)}
          choices={handOf(hand.actor, hand.moves)}
          picked={picked}
          disabled={sending || !turn}
          over={!turn}
          soon={playing || move !== null}
          onPress={press}
          onLook={setPointedAt}
          rest={turn?.rest}
          onRest={rest}
        />
      )}
      {runAwayChoice}
      <FightLog
        events={view.events}
        creatures={view.creatures}
        partsById={partsById}
        nameOf={names.creature}
        sentence={(event) => eventSentence(event, names)}
        open={logOpen}
        onOpen={setLogOpen}
      />
      {!isEnded && <TurnUpright />}
      {inspected && (
        <Inspector
          creature={inspected}
          name={names.creature(inspected.id)}
          parts={partsById.get(inspected.id) ?? []}
          boss={inspected.id === view.bossId}
          onClose={() => {
            playUiClick("back");
            setInspectedId(null);
          }}
        />
      )}
    </div>
  );
}
