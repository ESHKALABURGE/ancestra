// The stage both kinds of fight stand on: against wild creatures (BattleScreen) and against another player (PvpMatch).
// It shows what the server sent and says what was pressed. It decides nothing.
import type { FunctionReturnType } from "convex/server";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject, type SyntheticEvent } from "react";
import type { api } from "../../../../convex/_generated/api";
import { PLAIN_ATTACK_ID, type BattleEvent, type EffectKind } from "../../../../packages/game-rules/src/battle/state.ts";
import {
  Button,
  CREATURE_NATIVE_SIZE,
  CreatureSprite,
  creatureReach,
  isUndiscoveredSkillCard,
  MysteryBattleCard,
  PixelIcon,
  playUiClick,
  rarityLevel,
  rarityName,
  resolveSkillCardVisual,
  SkillCard,
  SkillMetricIcon,
  SkillVfx,
  warmVfxSprites,
  wholePicture,
  type CreatureAnimation,
  type CreatureSpritePart,
  type ServerSkillMetadata,
  type SkillMetricKind,
  type VfxAnchorPoint,
  type Way,
} from "../ui-kit";
import { picturesDone } from "../loading/page";
import { cx } from "../ui-kit/cx";
import type { CastBeat } from "./BattleScreen";
import { classColorKey } from "./battleScreenStyles";
import { BOSS_WORD, causeWords, effectOnCreature, effectsOnCreature, skillCardWords, TARGET_WORDS, tidy } from "./battleWords";
import { FaceFrame, shortName } from "./CreatureLook";
import { actOf, stanceOf } from "./fightMoves";
import type { ManaGain, RoundStarts, Ticks } from "./fightPlayback";
import { PART_NAMES } from "./CreatureDetails";
import { descriptionPhrase, skillPhrase } from "./effectPhrase";
import { Over } from "./Over";
import { Aim, ManaCost, MiniCard, SkillFacts } from "./MiniCard";
import { conditionIn, costWords, fullWords, shortWords, skillFacts } from "./skillFacts";
import { doesNothing, type WastedAim, type WastedSign } from "./wastedWords";

type Battle = Exclude<NonNullable<FunctionReturnType<typeof api.battles.view>>, { status: "notStarted" }>;
type BattleCreature = Battle["creatures"][number];
export type FightSkill = BattleCreature["skills"][number];
type KnownSkill = Extract<FightSkill, { hidden?: false }>;

/** One creature in a fight. Whoever watches is always `player`, on the left. */
export type Fighter = Omit<BattleCreature, "side"> & { side: "player" | "wild" };
type SkillToShow = Pick<KnownSkill, "skillId" | "name" | "part" | "ex" | "cost" | "target" | "effects" | "changed"> & { description?: string; exDescription?: string };

/* ---------- a skill, ready to show ---------- */

const PLAIN_ATTACK = "plain-attack";
export const isHidden = (card: FightSkill): card is Exclude<FightSkill, KnownSkill> => Boolean(card.hidden) || isUndiscoveredSkillCard(card);

export function fightCardOf(skill: SkillToShow, creatureClass: string) {
  const look = resolveSkillCardVisual(skill as ServerSkillMetadata, creatureClass);
  const plain = skill.skillId === PLAIN_ATTACK;
  return {
    skill,
    look,
    name: look.name ?? skill.name,
    classId: plain ? "wanderyn" : look.classId,
    level: plain ? null : rarityLevel(look.rarity, look.rare),
    facts: skillFacts(skill),
    /** What on the creature changes its numbers for now. */
    causes: (skill.changed?.causes ?? []).map((cause) => ({ words: causeWords(cause), less: cause.percent < 0 })),
    short: shortWords(skill),
    full: fullWords(skill),
    own: descriptionPhrase(skill),
  };
}
type FightCard = ReturnType<typeof fightCardOf>;

/** One line for each thing that changes the numbers of a card right now. */
const Causes = ({ causes }: { causes: FightCard["causes"] }) => (
  <>
    {causes.map(({ words, less }) => (
      <span key={words} className={cx("anc-cause", less && "anc-cause--less")}>
        <i aria-hidden="true">{less ? "▼" : "▲"}&nbsp;</i>
        {words}.
      </span>
    ))}
  </>
);

/** The big card, the small one a phone shows, and the words that open when it is pointed at. */
function CardFaces({ card, fresh }: { card: FightCard; fresh?: ReadonlySet<number> }) {
  const { skill, look } = card;
  return (
    <>
      <span className="anc-slot__card">
        <SkillCard
          skillId={skill.skillId}
          name={card.name}
          facts={<SkillFacts facts={card.facts} fresh={fresh} />}
          description={card.short}
          rootClassId={card.classId}
          partSlot={skill.part ?? undefined}
          rarity={look.rarity}
          rare={look.rare}
          artAssetKey={look.artAssetKey}
          artUrl={look.artUrl}
          ex={skill.ex}
          interactive={false}
          size="inspector"
        />
        <Aim target={skill.target} />
        <ManaCost cost={skill.cost} />
      </span>
      <span className="anc-slot__mini">
        <MiniCard art={look.artUrl ?? null} name={card.name} facts={card.facts} fresh={fresh} cost={skill.cost} level={card.level} ex={skill.ex} target={skill.target} />
      </span>
      <span className="anc-tip" aria-hidden="true">
        <b>{card.name}</b>
        <span>{card.full}</span>
        <Causes causes={card.causes} />
        {conditionIn(card.own) && <span className="anc-if">{card.own}</span>}
      </span>
    </>
  );
}

/* ---------- a creature ---------- */

/** What a creature carries, as a small picture. */
const EFFECT_ICONS: Record<EffectKind, SkillMetricKind> = {
  shield: "shield",
  recovery: "recovery",
  damageOverTime: "dot",
  burn: "burn",
  poison: "poison",
  stun: "stun",
  provoke: "provoke",
  speedUp: "speedUp",
  speedDown: "speedDown",
  invisible: "invisible",
  empower: "empower",
  expose: "expose",
};
const GOOD_EFFECTS: ReadonlySet<EffectKind> = new Set(["shield", "recovery", "speedUp", "empower", "invisible"]);

function Effects({ effects }: { effects: Fighter["effects"] }) {
  if (effects.length === 0) return <span className="anc-sr-only">{effectsOnCreature(effects)}</span>;
  return (
    <span className="anc-b-effects">
      <span className="anc-sr-only">On it:</span>{" "}
      {effects.map((effect, index) => (
        <span key={`${effect.kind}-${index}`} className="anc-b-effect" data-good={GOOD_EFFECTS.has(effect.kind) || undefined} title={effectOnCreature(effect)}>
          <SkillMetricIcon kind={EFFECT_ICONS[effect.kind]} size={20} />
          {effect.turnsLeft !== null && <i aria-hidden="true">{effect.turnsLeft}</i>}
          <span className="anc-sr-only">
            {effectOnCreature(effect)}
            {index < effects.length - 1 ? ";" : "."}
          </span>
        </span>
      ))}
    </span>
  );
}

function HealthBar({ name, health, fullHealth }: { name: string; health: number; fullHealth: number }) {
  const share = fullHealth > 0 ? Math.max(0, Math.min(1, health / fullHealth)) : 0;
  return (
    <div
      className="anc-b-hp"
      data-low={share <= 0.25 || undefined}
      role="progressbar"
      aria-label={`${name} Health`}
      aria-valuemin={0}
      aria-valuemax={tidy(fullHealth)}
      aria-valuenow={tidy(health)}
    >
      <i style={{ width: `${share * 100}%` }} />
      <span className="anc-sr-only">Health</span>{" "}
      <b>
        {tidy(health)} / {tidy(fullHealth)}
      </b>
    </div>
  );
}

const tooMuchWords = (cost: number) => `Not enough mana. It costs ${cost}.`;

/** Its mana, a notch for each. `spends` is what the skill being looked at would take, and `gain` rises off the bar once. */
function ManaBar({ name, mana, fullMana, spends = 0, gain }: { name: string; mana: number; fullMana: number; spends?: number; gain?: ManaGain }) {
  return (
    <div
      className="anc-b-mana"
      style={{ "--mana": mana, "--full": fullMana } as CSSProperties}
      role="progressbar"
      aria-label={`${name} mana`}
      aria-valuemin={0}
      aria-valuemax={fullMana}
      aria-valuenow={mana}
    >
      {Array.from({ length: fullMana }, (_, notch) => (
        <i key={notch} style={{ "--notch": notch } as CSSProperties} data-spends={(notch < mana && notch >= mana - spends) || undefined} />
      ))}
      {gain && (
        <b key={gain.key} aria-hidden="true">
          +{gain.amount}
        </b>
      )}
    </div>
  );
}

/** Every skill of a creature in words, the ones nobody has seen yet as a "?". For screen readers. */
const skillsInWords = (creature: Fighter) =>
  creature.skills
    .map((card) => {
      if (!isHidden(card)) return `${skillCardWords(card, PART_NAMES)} ${costWords(card.cost)}`;
      return card.part === null ? "?" : skillCardWords({ hidden: true, part: card.part }, PART_NAMES);
    })
    .join(" ");

export function FighterFace({ classId, parts, className }: { classId: string; parts: readonly CreatureSpritePart[]; className?: string }) {
  return (
    <FaceFrame classId={wholePicture(parts) ? "boss" : classColorKey(classId)} className={className}>
      <span className="anc-fig anc-face__fig">
        <CreatureSprite classId={classId} parts={[...parts]} facing="right" scale={4} animate="none" showShadow={false} label="" />
      </span>
    </FaceFrame>
  );
}

/* ---------- who comes next ---------- */

/** A turn in the strip: whose it is, and the round it is in. */
export interface OrderedTurn {
  id: string;
  round: number;
}

/** What the server says comes next, each turn with its round. */
export const turnsToCome = (view: { upcomingTurns: readonly string[]; upcomingRounds: readonly number[] }): OrderedTurn[] =>
  view.upcomingTurns.map((id, place) => ({ id, round: view.upcomingRounds[place] }));

export function TurnOrder({
  order,
  creatures,
  partsById,
  nameOf,
}: {
  order: readonly OrderedTurn[];
  creatures: readonly Fighter[];
  partsById: ReadonlyMap<string, readonly CreatureSpritePart[]>;
  nameOf: (id: string) => string;
}) {
  if (order.length === 0) return null;
  return (
    <div className="anc-b-order">
      <b className="anc-b-order__round">
        <span>Round </span>
        {order[0].round}
      </b>
      <span className="anc-sr-only">Turn order</span>
      <ol>
        {order.map(({ id }, place) => {
          const creature = creatures.find((each) => each.id === id);
          return (
            // The same creature can be in the list more than once, so its place is its key.
            <li key={place} data-side={creature?.side} data-now={place === 0 || undefined} title={nameOf(id)}>
              {creature && <FighterFace classId={creature.classId} parts={partsById.get(id) ?? []} />}
              <span className="anc-sr-only">
                {nameOf(id)} {place === 0 && <span>Moving now</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** How near sudden death is, once it is, and what it does when it is there. */
export function SuddenDeath({ round, startsAfterRound, share }: { round: number; startsAfterRound: number; share: number }) {
  const left = startsAfterRound - round;
  const now = left < 0;
  if (left > 2) return null;
  return (
    <p className="anc-b-sudden" data-now={now || undefined}>
      {!now && (
        <span aria-hidden="true">
          {Array.from({ length: startsAfterRound }, (_, place) => (
            <i key={place} data-on={place < round || undefined} />
          ))}
        </span>
      )}
      {now ? `Sudden death: everyone loses ${Math.round(share * 100)}%` : left === 0 ? "Sudden death next round" : `Sudden death after round ${startsAfterRound}`}
    </p>
  );
}

/** Says once that a round starts. */
export function RoundSign({ starts, startsAfterRound }: { starts: RoundStarts | null; startsAfterRound: number }) {
  if (!starts) return null;
  return (
    <p key={starts.key} className="anc-b-roundsign" aria-hidden="true">
      {starts.round === startsAfterRound + 1 ? "Sudden death" : `Round ${starts.round}`}
    </p>
  );
}

/* ---------- the two teams ---------- */

/** What stands on the number that a burn or a poison does, so it is never taken for a part of a hit. */
const TICK_NAMES = { burn: "Burn", poison: "Poison", damageOverTime: "Hurt" };

/** Where everybody in the move that is being played stands. */
export interface FightAnchors {
  /** The move this was measured for. Nobody moves before it is. */
  of: number | null;
  origin: VfxAnchorPoint | null;
  targets: VfxAnchorPoint[];
  /** The teams stand in rows, one above the other, as on a phone. */
  rows: boolean;
  /** In rows: where each one's opponent stands, as seen by a creature that looks to the right. */
  ways: Readonly<Record<string, Way>>;
}
const NOBODY: FightAnchors = { of: null, origin: null, targets: [], rows: false, ways: {} };

/** Two words at most rise off a creature. That something was wasted is always one of them. */
export function popupsToShow<P extends { tone: string }>(popups: readonly P[] = []): readonly P[] {
  const wasted = popups.findIndex(({ tone }) => tone === "wasted");
  return wasted > 1 ? [popups[0], popups[wasted]] : popups.slice(0, 2);
}

export interface ArenaProps {
  creatures: readonly Fighter[];
  partsById: ReadonlyMap<string, readonly CreatureSpritePart[]>;
  nameOf: (id: string) => string;
  /** What the other side is called. */
  theirTitle: string;
  /** Whose turn it is, if the fight is still going. */
  turnId?: string | null;
  bossId?: string | null;
  /** The move that waits for its target, and who may be its target. */
  aiming?: { name: string; targets: readonly string[] } | null;
  /** The mana that the skill being looked at would take from the creature whose turn it is. */
  spends?: number;
  /** For each creature, what of the skill being looked at would do nothing on it. */
  wasted?: Readonly<Record<string, WastedSign>>;
  /** The last mana each creature gained, by its id. */
  gains?: Readonly<Record<string, ManaGain>>;
  /** The last damage of a burn on each creature: its own number rises once. */
  ticks?: Ticks;
  /** The creature that rests right now. */
  resting?: { key: number; id: string } | null;
  inspectedId?: string | null;
  disabled?: boolean;
  onFighter: (id: string) => void;
  fx: CastBeat | null;
  anchors: FightAnchors;
  onFxDone: () => void;
  arenaRef: RefObject<HTMLDivElement | null>;
}

/**
 * The box of a creature on the stage, which says how much bigger than its picture it is (`--fit`).
 *
 * It is measured, and not worked out in CSS. The only sum for it there is `tan(atan2(…))`, and Safari does that one
 * wrong for a size that follows the stage: on every iPhone creatures stood upside down, or were tiny or huge.
 */
export function FittedFigure({ children }: { children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const figure = box.current;
    if (!figure) return;
    const fit = () => {
      if (figure.offsetWidth > 0) figure.style.setProperty("--fit", String(figure.offsetWidth / CREATURE_NATIVE_SIZE));
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(fit);
    watch.observe(figure);
    return () => watch.disconnect();
  }, []);
  return (
    <span ref={box} className="anc-b-figure__sprite-wrap">
      {children}
    </span>
  );
}

/** Lies over a fight on a phone that is held sideways (fightScreenStyles.ts). */
export const TurnUpright = () => (
  <p className="anc-b-upright" role="note">
    <i aria-hidden="true" /> Turn your phone upright to fight.
  </p>
);

export function Arena({ creatures, partsById, nameOf, theirTitle, turnId, bossId, aiming, spends, wasted, gains, ticks, resting, inspectedId, disabled, onFighter, fx, anchors, onFxDone, arenaRef }: ArenaProps) {
  const classes = [...new Set(creatures.map((creature) => creature.classId))].sort().join(" ");
  useEffect(() => warmVfxSprites(classes.split(" "), picturesDone), [classes]);
  return (
    <div
      ref={arenaRef}
      className={cx("anc-b-arena", aiming && "anc-b-arena--targeting", fx && fx.shake !== "none" && `anc-b-arena--shake-${fx.shake}`)}
      style={fx ? ({ "--anc-hit-delay": `${fx.impactMs}ms` } as CSSProperties) : undefined}
      data-arena="3v3-faceoff"
    >
      {(["player", "wild"] as const).map((side) => {
        const team = creatures.filter((creature) => creature.side === side);
        return (
          <div key={side} className={`anc-b-team anc-b-team--${side}`} data-formation-side={side} data-team-size={team.length}>
            <h3 className="anc-sr-only">{side === "player" ? "Your team" : theirTitle}</h3>
            {team.map((creature, slot) => {
              const name = nameOf(creature.id);
              const parts = [...(partsById.get(creature.id) ?? [])];
              const reach = creatureReach(creature.classId, parts);
              const boss = creature.id === bossId;
              const targetable = Boolean(aiming?.targets.includes(creature.id));
              const struck = fx?.targetIds.includes(creature.id);
              const popups = popupsToShow(fx?.popups[creature.id]);
              const waste = wasted?.[creature.id];
              let animation: CreatureAnimation = "idle";
              if (fx?.attackerId === creature.id) animation = "attack";
              else if (struck) animation = "hit";
              return (
                <div
                  key={creature.id}
                  className={cx(
                    "anc-b-figure",
                    `anc-b-figure--${side}`,
                    `anc-b-figure--${classColorKey(creature.classId)}`,
                    creature.id === turnId && "anc-b-figure--acting",
                    boss && "anc-b-figure--boss",
                    targetable && "anc-b-figure--targetable",
                    aiming && !targetable && "anc-b-figure--safe",
                    creature.defeated && "anc-b-figure--defeated",
                    fx?.attackerId === creature.id && "anc-b-figure--casting",
                    struck && (popups.some((pop) => pop.tone === "damage") ? "anc-b-figure--hit-impact" : "anc-b-figure--buff-impact"),
                  )}
                  style={{ "--anc-reach": reach } as CSSProperties}
                  data-tall={reach > 1 || undefined}
                  data-slot={slot}
                  data-fighter-id={creature.id}
                  data-fighter-side={side}
                  data-fighter-class={classColorKey(creature.classId)}
                >
                  <div className="anc-b-plate">
                    <span className="anc-sr-only">
                      <strong>{name}</strong> {boss && <span>{BOSS_WORD}</span>} {creature.defeated && "Defeated"}
                    </span>
                    {boss && (
                      <span className="anc-b-plate__boss" aria-hidden="true">
                        <PixelIcon name="crown" scale={2} />
                        <b>{name}</b>
                      </span>
                    )}{" "}
                    <HealthBar name={name} health={creature.health} fullHealth={creature.fullHealth} />
                    <ManaBar name={name} mana={creature.mana} fullMana={creature.fullMana} spends={creature.id === turnId ? spends : 0} gain={gains?.[creature.id]} />{" "}
                    <Effects effects={creature.effects} />{" "}
                    {(side === "wild" || creature.id !== turnId) && creature.skills.length > 0 && <span className="anc-sr-only">{skillsInWords(creature)}</span>}
                  </div>
                  <button
                    type="button"
                    className="anc-b-figure__hit"
                    disabled={disabled && targetable}
                    aria-label={targetable && aiming ? `Target ${name} with ${aiming.name}${waste ? `. ${waste.what}: ${waste.why}` : ""}` : `Look at ${name}`}
                    aria-pressed={inspectedId === creature.id}
                    data-fighter-btn={creature.id}
                    data-targetable={targetable ? "true" : undefined}
                    onClick={() => onFighter(creature.id)}
                  >
                    <span className="anc-b-figure__ring" aria-hidden="true" />
                    {(ticks?.[creature.id]?.list ?? []).map((tick, index) => (
                      <span key={`${ticks![creature.id].key}-${index}`} className="anc-float-pop anc-float-pop--damage anc-b-tick" style={{ top: `${6 - index * 26}px` }}>
                        {/* The red line over the stage says that it is sudden death. */}
                        {tick.kind === "suddenDeath" ? `−${Math.round(tick.amount)}` : `${TICK_NAMES[tick.kind ?? "damageOverTime"]} ${Math.round(tick.amount)}`}
                      </span>
                    ))}
                    {fx &&
                      popups.map((pop, index) => (
                        <span key={`${fx.key}-${index}`} className={cx("anc-float-pop", `anc-float-pop--${pop.tone}`)} style={{ top: `${6 - index * 26}px` }}>
                          {pop.text}
                        </span>
                      ))}
                    {waste && (
                      <span className="anc-b-wasted" aria-hidden="true">
                        <b>{waste.what}</b>
                        <span>{waste.why}</span>
                      </span>
                    )}
                    <FittedFigure>
                      <CreatureSprite
                        classId={creature.classId}
                        parts={parts}
                        facing={side === "wild" ? "left" : "right"}
                        scale={1}
                        animate={animation}
                        stance={stanceOf(creature)}
                        act={fx && anchors.of !== fx.key ? null : actOf(creature, { fx, creatures, resting, ticks, slot, ways: anchors.ways })}
                        showShadow={false}
                        label={name}
                        className="anc-b-figure__sprite"
                      />
                    </FittedFigure>
                  </button>
                </div>
              );
            })}
          </div>
        );
      })}
      <div className="anc-b-arena__vfx">
        <SkillVfx
          key={fx?.key ?? 0}
          rootClassId={fx?.rootClassId ?? "emberoth"}
          active={fx !== null}
          direction={fx?.direction ?? "to-right"}
          effectType={fx?.effectType}
          effectKind={fx?.effectKind}
          skillName={fx?.skillName}
          skillId={fx?.skillId}
          artKey={fx?.artKey}
          partSlot={fx?.partSlot}
          origin={anchors.origin}
          targets={anchors.targets}
          rows={anchors.rows}
          rare={fx?.rare ?? false}
          ex={fx?.ex ?? false}
          onComplete={onFxDone}
        />
      </div>
    </div>
  );
}

/* ---------- the hand: what the creature whose turn it is can do ---------- */

export interface MoveToShow extends SkillToShow {
  targets: string[] | null;
  /** What of it would do nothing right now, for each aim. Left out when all of it works. */
  wasted?: WastedAim[];
}
export interface HandChoice {
  skill: SkillToShow;
  /** The move the server allows, or nothing while the creature cannot pay for the skill. */
  move?: MoveToShow;
}

/**
 * The creature's own skills in their fixed order, payable now or not, then any other move the server allows: the plain
 * attack. While nothing can be played yet it stands there all the same, so the row is as long as it will be.
 */
export function handOf(actor: Pick<Fighter, "skills"> & { plainAttack?: SkillToShow }, moves: readonly MoveToShow[]): HandChoice[] {
  const own = actor.skills.filter((card): card is KnownSkill => !card.hidden);
  return [
    ...own.map((skill) => ({ skill, move: moves.find(({ skillId }) => skillId === skill.skillId) })),
    ...moves.filter(({ skillId }) => !own.some((skill) => skill.skillId === skillId)).map((move) => ({ skill: move, move })),
    ...(moves.length === 0 && actor.plainAttack ? [{ skill: actor.plainAttack }] : []),
  ];
}

type FreshNumbers = ReadonlyMap<string, ReadonlySet<number>>;
const NOTHING_NEW: FreshNumbers = new Map();
/** The numbers, by skill and place, that are not what they were when this creature's cards were last seen. They pulse once. */
function useFreshNumbers(creatureId: string, cards: readonly { card: FightCard }[]): FreshNumbers {
  const seen = useRef(new Map<string, string>());
  const last = useRef("");
  const [fresh, setFresh] = useState<FreshNumbers>(NOTHING_NEW);
  const said = JSON.stringify([creatureId, cards.map(({ card }) => [card.skill.skillId, card.facts.map(({ number, trend }) => `${number}${trend}`)])]);
  useEffect(() => {
    if (last.current === said) return;
    last.current = said;
    const [id, skills] = JSON.parse(said) as [string, [string, string[]][]];
    const changed = new Map<string, Set<number>>();
    for (const [skillId, numbers] of skills) {
      numbers.forEach((number, place) => {
        const key = `${id} ${skillId} ${place}`;
        if ((seen.current.get(key) ?? number) !== number) changed.set(skillId, (changed.get(skillId) ?? new Set()).add(place));
        seen.current.set(key, number);
      });
    }
    setFresh(changed.size > 0 ? changed : NOTHING_NEW);
  }, [said]);
  return fresh;
}

const restWords = (gives: number) => (gives > 0 ? `Rest. Gives ${gives} more mana.` : "Rest. Its mana is full already.");

/** What to do next with the move that was picked. */
const NEXT: Record<KnownSkill["target"], string> = {
  oneEnemy: "Choose an enemy.",
  oneAlly: "Choose one of yours.",
  allEnemies: "Press it again to use it.",
  allAllies: "Press it again to use it.",
  self: "Press it again to use it.",
};

export function Hand({
  actor,
  actorName,
  choices,
  picked,
  disabled,
  onPress,
  onLook,
  rest,
  onRest,
  waitingFor,
  soon = false,
  over = false,
}: {
  actor: Pick<Fighter, "id" | "classId" | "name" | "className">;
  actorName: string;
  choices: readonly HandChoice[];
  /** The move that was pressed and not sent yet. */
  picked: string | null;
  disabled: boolean;
  onPress: (move: MoveToShow) => void;
  /** The move that is pointed at, or nothing. */
  onLook?: (skillId: string | null) => void;
  /** What resting would give now, from the server. Nothing while somebody else chooses. */
  rest?: { gives: number } | null;
  onRest?: () => void;
  /** Somebody else is choosing. The cards then belong to the creature that comes next, to plan with. */
  waitingFor?: string;
  /** The moves before this turn are still being shown. The cards can be used all the same. */
  soon?: boolean;
  /** The fight is over. The cards only keep their place. */
  over?: boolean;
}) {
  const cards = choices.map((choice) => ({ choice, card: fightCardOf(choice.skill, actor.classId) }));
  const fresh = useFreshNumbers(actor.id, cards);
  const reading = cards.find(({ choice }) => choice.skill.skillId === picked);
  // Only its four skills are cards. What every creature can do is a small button: the plain attack, and resting.
  const skills = cards.filter(({ choice }) => choice.skill.skillId !== PLAIN_ATTACK_ID);
  const plain = cards.find(({ choice }) => choice.skill.skillId === PLAIN_ATTACK_ID);
  const lookAt = (event: SyntheticEvent) => onLook?.((event.target as Element).closest<HTMLElement>("[data-dock-skill]")?.dataset.dockSkill ?? null);
  return (
    <section
      className={cx("anc-b-deck", waitingFor !== undefined && "anc-b-deck--waiting")}
      aria-label={over ? undefined : waitingFor === undefined ? `${actorName}'s turn` : `Waiting for ${waitingFor}`}
      aria-hidden={over || undefined}
      data-command-dock={actor.id}
    >
      {/* On a phone: whose turn it is, on one line with the two small buttons. The words below say it to those who listen. */}
      <span className="anc-b-whose" aria-hidden="true">
        {over ? "" : waitingFor !== undefined ? `Waiting for ${waitingFor}` : soon ? `${shortName(actor)} is next` : `${shortName(actor)}'s turn`}
      </span>
      {reading ? (
        <div className="anc-b-say anc-b-say--picked" role="status">
          <h2>{reading.card.name}</h2>{" "}
          <p>
            <span>
              {reading.card.full} <Causes causes={reading.card.causes} /> <span className="anc-b-say__own">{conditionIn(reading.card.own)}</span>
            </span>{" "}
            <strong>{NEXT[reading.choice.skill.target]}</strong>
          </p>
        </div>
      ) : over ? (
        <div className="anc-b-say" />
      ) : (
        <div className="anc-b-say">
          <h2>{waitingFor !== undefined ? `Waiting for ${waitingFor}` : soon ? `${shortName(actor)} is next` : `${shortName(actor)}'s turn`}</h2>{" "}
          <p>{waitingFor === undefined ? soon ? "" : "Choose a move." : `${shortName(actor)} is your next one.`}</p>
        </div>
      )}
      <div
        className="anc-b-hand anc-b-card-hand"
        role="group"
        aria-label="Moves"
        data-picked={reading ? true : undefined}
        onPointerOver={lookAt}
        onPointerLeave={() => onLook?.(null)}
        onFocus={lookAt}
        onBlur={() => onLook?.(null)}
      >
        {skills.map(({ choice, card }, index) => {
          const { skill, move } = choice;
          const tooMuch = !move && waitingFor === undefined;
          const useless = !over && move !== undefined && doesNothing(move);
          return (
            <button
              key={skill.skillId}
              type="button"
              className={cx("anc-slot anc-b-move", tooMuch && "anc-b-move--costly", skill.skillId === picked && "anc-slot--read")}
              disabled={disabled || !move}
              aria-pressed={skill.skillId === picked}
              aria-label={[
                `${skill.name}${rarityName(card.level) ? `, ${rarityName(card.level)}` : ""}${skill.ex ? ", EX" : ""}.`,
                `${skillPhrase(skill.effects)}. Target: ${TARGET_WORDS[skill.target]}. ${tooMuch ? tooMuchWords(skill.cost) : costWords(skill.cost)}`,
                ...card.causes.map(({ words }) => `${words}.`),
                card.own,
                useless && "No effect right now.",
              ]
                .filter(Boolean)
                .join(" ")}
              data-dock-skill={skill.skillId}
              style={{ "--anc-at": index - (skills.length - 1) / 2 } as CSSProperties}
              onClick={() => move && onPress(move)}
            >
              <CardFaces card={card} fresh={fresh.get(skill.skillId)} />
              {useless && (
                <span className="anc-b-useless" aria-hidden="true">
                  No effect
                </span>
              )}
            </button>
          );
        })}
        <div className="anc-b-acts">
          {plain && rest && !over && (
            <Button
              className={cx("anc-b-act", plain.choice.skill.skillId === picked && "anc-b-act--on")}
              disabled={disabled || !plain.choice.move}
              aria-pressed={plain.choice.skill.skillId === picked}
              aria-label={[`${plain.choice.skill.name}.`, `${skillPhrase(plain.choice.skill.effects)}. Target: ${TARGET_WORDS[plain.choice.skill.target]}. ${costWords(plain.choice.skill.cost)}`, ...plain.card.causes.map(({ words }) => `${words}.`)].join(" ")}
              data-dock-skill={plain.choice.skill.skillId}
              onClick={() => plain.choice.move && onPress(plain.choice.move)}
            >
              <span>Attack</span>
              <SkillFacts facts={plain.card.facts} fresh={fresh.get(plain.choice.skill.skillId)} />
            </Button>
          )}
          {rest && !over && (
            // With a full bar it gives nothing, so it is only there for a creature that can do nothing else.
            <Button className="anc-b-act anc-b-rest" disabled={disabled || (rest.gives === 0 && choices.some(({ move }) => move))} aria-label={restWords(rest.gives)} onClick={onRest}>
              <span>Rest</span>
              {rest.gives > 0 ? (
                <span className="anc-b-rest__gives" aria-hidden="true">
                  +{rest.gives}
                </span>
              ) : (
                <small aria-hidden="true">Mana is full</small>
              )}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------- a closer look at one creature ---------- */

export function Inspector({
  creature,
  name,
  parts,
  boss,
  onClose,
}: {
  creature: Fighter;
  name: string;
  parts: readonly CreatureSpritePart[];
  boss?: boolean;
  onClose: () => void;
}) {
  return (
    <Over label={name} className="anc-b-look" onClose={onClose}>
      <div data-inspector={creature.side === "wild" ? "enemy" : "ally"} data-inspected-id={creature.id}>
        <header>
          <FighterFace classId={creature.classId} parts={parts} />
          <div>
            <h2>
              {boss && <PixelIcon name="crown" scale={2} />} {shortName(creature)}
            </h2>
            <div>
              <HealthBar name={name} health={creature.health} fullHealth={creature.fullHealth} />
              <ManaBar name={name} mana={creature.mana} fullMana={creature.fullMana} />
            </div>
          </div>
        </header>
        {creature.effects.length > 0 && (
          <ul className="anc-b-look__effects">
            {creature.effects.map((effect, index) => (
              <li key={`${effect.kind}-${index}`}>
                <SkillMetricIcon kind={EFFECT_ICONS[effect.kind]} size={24} /> {effectOnCreature(effect)}
              </li>
            ))}
          </ul>
        )}
        {creature.skills.length > 0 && (
          <ul className="anc-b-look__cards">
            {creature.skills.map((card, index) =>
              isHidden(card) ? (
                <li key={card.part ?? index} className="anc-slot">
                  <span className="anc-slot__card">
                    <MysteryBattleCard partSlot={card.part ?? undefined} badgeText="Hidden" size="inspector" />
                  </span>
                  <span className="anc-slot__mini">
                    <MiniCard art={null} name={card.part ? PART_NAMES[card.part] : "?"} cost={null} level={null} />
                  </span>
                  <span className="anc-tip">
                    <b>{card.part ? `${PART_NAMES[card.part]}: ?` : "?"}</b>
                    <span>Not seen yet</span>
                  </span>
                </li>
              ) : (
                <li key={card.skillId} className="anc-slot" data-inspect-skill={card.skillId}>
                  <CardFaces card={fightCardOf(card, creature.classId)} />
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </Over>
  );
}

/** The move that is pointed at, or else the one that is picked. Nothing for one the server does not allow now. */
export const moveLookedAt = <M extends Pick<MoveToShow, "skillId">>(moves: readonly M[] | null | undefined, picked: string | null, pointedAt: string | null): M | undefined =>
  moves?.find(({ skillId }) => skillId === pointedAt) ?? moves?.find(({ skillId }) => skillId === picked);
/** The mana that move would take. */
export const manaLookedAt = (moves: readonly Pick<MoveToShow, "skillId" | "cost">[] | null | undefined, picked: string | null, pointedAt: string | null) =>
  moveLookedAt(moves, picked, pointedAt)?.cost ?? 0;

/* ---------- the moves being played, one after the other ---------- */

/** The cards of the last turn of a fight: they stay on the screen when it ends. A new fight starts without any. */
export function useLastHand(fightId: string | null) {
  const last = useRef<{ actor: Fighter; moves: readonly MoveToShow[] } | null>(null);
  const of = useRef(fightId);
  if (of.current !== fightId) {
    of.current = fightId;
    last.current = null;
  }
  return last;
}

/** The middle of a figure on the stage, in pixels. */
interface Spot {
  x: number;
  y: number;
}
const middleOf = (spots: readonly Spot[]): Spot => ({ x: spots.reduce((sum, { x }) => sum + x, 0) / spots.length, y: spots.reduce((sum, { y }) => sum + y, 0) / spots.length });

/** Whether two teams stand one above the other, and not left and right: then the middles of both are about as far from the left. */
export const standInRows = (ours: readonly Spot[], theirs: readonly Spot[], width: number): boolean =>
  ours.length > 0 && theirs.length > 0 && Math.abs(middleOf(ours).x - middleOf(theirs).x) < width * 0.2;

/** The way from one to the other, one step long. A creature that looks to the left is drawn mirrored, so its way is too. */
export function wayTo(from: Spot, to: Spot, mirrored: boolean): Way {
  const far = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: ((to.x - from.x) / far) * (mirrored ? -1 : 1), y: (to.y - from.y) / far };
}

/**
 * Where the move that is being played starts and lands, measured on the stage, for the effects that are drawn over it and
 * for how the bodies move. It is measured before the browser draws, or the first frame would show it in the wrong place.
 */
export function useFightAnchors(fx: CastBeat | null) {
  const [anchors, setAnchors] = useState<FightAnchors>(NOBODY);
  const arenaRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const arena = arenaRef.current;
    if (!fx || !arena) {
      setAnchors(NOBODY);
      return;
    }
    const box = arena.getBoundingClientRect();
    if (box.width < 10 || box.height < 10) {
      setAnchors({ ...NOBODY, of: fx.key });
      return;
    }
    const all = [...arena.querySelectorAll<HTMLElement>("[data-fighter-id]")].flatMap((figure) => {
      const place = figure.querySelector(".anc-b-figure__sprite-wrap")?.getBoundingClientRect();
      if (!place) return [];
      return [{ id: figure.dataset.fighterId!, side: figure.dataset.fighterSide!, x: place.left + place.width / 2 - box.left, y: place.top + place.height / 2 - box.top, tall: place.height }];
    });
    const attacker = all.find(({ id }) => id === fx.attackerId);
    const targets = fx.targetIds.flatMap((target) => all.find(({ id }) => id === target) ?? []);
    const point = ({ x, y, tall, side }: (typeof all)[number]): VfxAnchorPoint => ({ x: x / box.width, y: y / box.height, size: tall / box.height, ...(attacker && { foe: side !== attacker.side }) });
    const rows = standInRows(all.filter(({ side }) => side === "player"), all.filter(({ side }) => side === "wild"), box.width);
    const foes = targets.filter(({ side }) => side !== attacker?.side);
    const ways: Record<string, Way> = {};
    if (rows && attacker && foes.length > 0) {
      ways[attacker.id] = wayTo(attacker, middleOf(foes), attacker.side === "wild");
      for (const foe of foes) ways[foe.id] = wayTo(foe, attacker, foe.side === "wild");
    }
    setAnchors({ of: fx.key, origin: attacker ? point(attacker) : null, targets: targets.map(point), rows, ways });
  }, [fx]);

  return { anchors, arenaRef };
}
