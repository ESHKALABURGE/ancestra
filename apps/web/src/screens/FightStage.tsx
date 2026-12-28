// The stage both kinds of fight stand on: against wild creatures (BattleScreen) and against another player (PvpMatch).
// It shows what the server sent and says what was pressed. It decides nothing.
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { api } from "../../../../convex/_generated/api";
import type { BattleEvent, EffectKind } from "../../../../packages/game-rules/src/battle/state.ts";
import {
  CreatureSprite,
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
  type CreatureAnimation,
  type CreatureSpritePart,
  type ServerSkillMetadata,
  type SkillMetricKind,
  type VfxAnchorPoint,
} from "../ui-kit";
import { cx } from "../ui-kit/cx";
import type { CastBeat } from "./BattleScreen";
import { classColorKey } from "./battleScreenStyles";
import { BOSS_WORD, effectOnCreature, effectsOnCreature, skillCardWords, TARGET_WORDS, tidy } from "./battleWords";
import { FaceFrame, shortName } from "./CreatureLook";
import { PART_NAMES } from "./CreatureDetails";
import { descriptionPhrase, skillPhrase } from "./effectPhrase";
import { Over } from "./Over";
import { MiniCard, SkillBadge } from "./SkillBadge";
import { fullWords, shortWords, skillBadge } from "./skillFacts";

type Battle = Exclude<NonNullable<FunctionReturnType<typeof api.battles.view>>, { status: "notStarted" }>;
type BattleCreature = Battle["creatures"][number];
export type FightSkill = BattleCreature["skills"][number];
type KnownSkill = Extract<FightSkill, { hidden?: false }>;

/** One creature in a fight. Whoever watches is always `player`, on the left. */
export type Fighter = Omit<BattleCreature, "side"> & { side: "player" | "wild" };
type SkillToShow = Pick<KnownSkill, "skillId" | "name" | "part" | "ex" | "target" | "effects"> & { description?: string; exDescription?: string };

/* ---------- a skill, ready to show ---------- */

const PLAIN_ATTACK = "plain-attack";
const isHidden = (card: FightSkill): card is Exclude<FightSkill, KnownSkill> => Boolean(card.hidden) || isUndiscoveredSkillCard(card);

export function fightCardOf(skill: SkillToShow, creatureClass: string) {
  const look = resolveSkillCardVisual(skill as ServerSkillMetadata, creatureClass);
  const plain = skill.skillId === PLAIN_ATTACK;
  return {
    skill,
    look,
    name: look.name ?? skill.name,
    classId: plain ? "wanderyn" : look.classId,
    level: plain ? null : rarityLevel(look.rarity, look.rare),
    badge: skillBadge(skill),
    short: shortWords(skill),
    full: fullWords(skill),
    own: descriptionPhrase(skill),
  };
}
type FightCard = ReturnType<typeof fightCardOf>;

/** The big card, the small one a phone shows, and the words that open when it is pointed at. */
function CardFaces({ card, children }: { card: FightCard; children?: ReactNode }) {
  const { skill, look } = card;
  return (
    <>
      <span className="anc-slot__card">
        <SkillCard
          skillId={skill.skillId}
          name={card.name}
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
        <SkillBadge badge={card.badge} />
      </span>
      <span className="anc-slot__mini">
        <MiniCard art={look.artUrl ?? null} name={card.name} badge={card.badge} level={card.level} ex={skill.ex} />
      </span>
      {children}
      <span className="anc-tip" aria-hidden="true">
        <b>{card.name}</b>
        <span>{card.full}</span>
        {card.own && <span className="anc-quiet">{card.own}</span>}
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

/** Every skill of a creature in words, the ones nobody has seen yet as a "?". For screen readers. */
const skillsInWords = (creature: Fighter) =>
  creature.skills
    .map((card) => {
      if (!isHidden(card)) return `${skillCardWords(card, PART_NAMES)}${card.waitTurns ? ` Waiting, ${turnsLeft(card.waitTurns)} left.` : ""}`;
      return card.part === null ? "?" : skillCardWords({ hidden: true, part: card.part }, PART_NAMES);
    })
    .join(" ");

export function FighterFace({ classId, parts, className }: { classId: string; parts: readonly CreatureSpritePart[]; className?: string }) {
  return (
    <FaceFrame classId={classColorKey(classId)} className={className}>
      <span className="anc-fig anc-face__fig">
        <CreatureSprite classId={classId} parts={[...parts]} facing="right" scale={4} animate="none" showShadow={false} label="" />
      </span>
    </FaceFrame>
  );
}

/* ---------- who comes next ---------- */

export function TurnOrder({
  order,
  creatures,
  partsById,
  nameOf,
}: {
  order: readonly string[];
  creatures: readonly Fighter[];
  partsById: ReadonlyMap<string, readonly CreatureSpritePart[]>;
  nameOf: (id: string) => string;
}) {
  if (order.length === 0) return null;
  return (
    <div className="anc-b-order">
      <span className="anc-sr-only">Turn order</span>
      <ol>
        {order.map((id, place) => {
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

/* ---------- the two teams ---------- */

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
  inspectedId?: string | null;
  disabled?: boolean;
  onFighter: (id: string) => void;
  fx: CastBeat | null;
  anchors: { origin: VfxAnchorPoint | null; targets: VfxAnchorPoint[] };
  onFxDone: () => void;
  arenaRef: RefObject<HTMLDivElement | null>;
}

export function Arena({ creatures, partsById, nameOf, theirTitle, turnId, bossId, aiming, inspectedId, disabled, onFighter, fx, anchors, onFxDone, arenaRef }: ArenaProps) {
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
              const boss = creature.id === bossId;
              const targetable = Boolean(aiming?.targets.includes(creature.id));
              const struck = fx?.targetIds.includes(creature.id);
              const popups = fx?.popups[creature.id];
              let animation: CreatureAnimation = creature.defeated ? "none" : "idle";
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
                    struck && (popups?.some((pop) => pop.tone === "damage") ? "anc-b-figure--hit-impact" : "anc-b-figure--buff-impact"),
                  )}
                  data-slot={slot}
                  data-fighter-id={creature.id}
                  data-fighter-side={side}
                  data-fighter-class={classColorKey(creature.classId)}
                >
                  <div className="anc-b-plate">
                    <span className="anc-sr-only">
                      <strong>{name}</strong> {boss && <span>{BOSS_WORD}</span>} {creature.defeated && "Defeated"}
                    </span>
                    {boss && <PixelIcon name="crown" scale={2} className="anc-b-plate__crown" />}{" "}
                    <HealthBar name={name} health={creature.health} fullHealth={creature.fullHealth} /> <Effects effects={creature.effects} />{" "}
                    {(side === "wild" || creature.id !== turnId) && creature.skills.length > 0 && <span className="anc-sr-only">{skillsInWords(creature)}</span>}
                  </div>
                  <button
                    type="button"
                    className="anc-b-figure__hit"
                    disabled={disabled && targetable}
                    aria-label={targetable && aiming ? `Target ${name} with ${aiming.name}` : `Look at ${name}`}
                    aria-pressed={inspectedId === creature.id}
                    data-fighter-btn={creature.id}
                    data-targetable={targetable ? "true" : undefined}
                    onClick={() => onFighter(creature.id)}
                  >
                    <span className="anc-b-figure__ring" aria-hidden="true" />
                    {fx &&
                      popups?.slice(0, 2).map((pop, index) => (
                        <span key={`${fx.key}-${index}`} className={cx("anc-float-pop", `anc-float-pop--${pop.tone}`)} style={{ top: `${6 - index * 26}px` }}>
                          {pop.text}
                        </span>
                      ))}
                    <span className="anc-b-figure__sprite-wrap">
                      <CreatureSprite
                        classId={creature.classId}
                        parts={[...(partsById.get(creature.id) ?? [])]}
                        facing={side === "wild" ? "left" : "right"}
                        scale={1}
                        animate={animation}
                        showShadow={false}
                        label={name}
                        className="anc-b-figure__sprite"
                      />
                    </span>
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
}
export interface HandChoice {
  skill: SkillToShow;
  /** The move the server allows, or nothing while the skill is still waiting. */
  move?: MoveToShow;
  waitTurns: number;
}

/** The creature's own skills in their fixed order, ready or waiting, then any other move the server allows: the plain attack. */
export function handOf(actor: Pick<Fighter, "skills">, moves: readonly MoveToShow[]): HandChoice[] {
  const own = actor.skills.filter((card): card is KnownSkill => !card.hidden);
  return [
    ...own.map((skill) => ({ skill, move: moves.find(({ skillId }) => skillId === skill.skillId), waitTurns: skill.waitTurns ?? 0 })),
    ...moves.filter(({ skillId }) => !own.some((skill) => skill.skillId === skillId)).map((move) => ({ skill: move, move, waitTurns: 0 })),
  ];
}

const turnsLeft = (turns: number) => `${turns} ${turns === 1 ? "turn" : "turns"}`;
const waitingWords = ({ move, waitTurns }: HandChoice) =>
  move ? "" : waitTurns > 0 ? ` Waiting, ${turnsLeft(waitTurns)} left.` : " It cannot be used right now.";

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
  waitingFor,
}: {
  actor: Pick<Fighter, "id" | "classId" | "name" | "className">;
  actorName: string;
  choices: readonly HandChoice[];
  /** The move that was pressed and not sent yet. */
  picked: string | null;
  disabled: boolean;
  onPress: (move: MoveToShow) => void;
  /** Somebody else is choosing. The cards then belong to the creature that comes next, to plan with. */
  waitingFor?: string;
}) {
  const cards = choices.map((choice) => ({ choice, card: fightCardOf(choice.skill, actor.classId) }));
  const reading = cards.find(({ choice }) => choice.skill.skillId === picked);
  return (
    <section
      className={cx("anc-b-deck", waitingFor !== undefined && "anc-b-deck--waiting")}
      aria-label={waitingFor === undefined ? `${actorName}'s turn` : `Waiting for ${waitingFor}`}
      data-command-dock={actor.id}
    >
      {reading ? (
        <div className="anc-b-say anc-b-say--picked" role="status">
          <h2>{reading.card.name}</h2>{" "}
          <p>
            <span>
              {reading.card.full} {reading.card.own}
            </span>{" "}
            <strong>{NEXT[reading.choice.skill.target]}</strong>
          </p>
        </div>
      ) : (
        <div className="anc-b-say">
          <h2>{waitingFor === undefined ? `${shortName(actor)}'s turn` : `Waiting for ${waitingFor}`}</h2>{" "}
          <p>{waitingFor === undefined ? "Choose a move." : `${shortName(actor)} is your next one.`}</p>
        </div>
      )}
      <div className="anc-b-hand anc-b-card-hand" role="group" aria-label="Moves" data-picked={reading ? true : undefined}>
        {cards.map(({ choice, card }) => {
          const { skill, move, waitTurns } = choice;
          return (
            <button
              key={skill.skillId}
              type="button"
              className={cx("anc-slot anc-b-move", !move && "anc-b-move--waiting", skill.skillId === picked && "anc-slot--read")}
              disabled={disabled || !move}
              aria-pressed={skill.skillId === picked}
              aria-label={[
                `${skill.name}${rarityName(card.level) ? `, ${rarityName(card.level)}` : ""}${skill.ex ? ", EX" : ""}.`,
                `${skillPhrase(skill.effects)}. Target: ${TARGET_WORDS[skill.target]}.${waitingFor === undefined || waitTurns > 0 ? waitingWords(choice) : ""}`,
                card.own,
              ]
                .filter(Boolean)
                .join(" ")}
              data-dock-skill={skill.skillId}
              onClick={() => move && onPress(move)}
            >
              <CardFaces card={card}>
                {!move && (waitingFor === undefined || waitTurns > 0) && (
                  <span className="anc-b-wait" aria-hidden="true">
                    {waitTurns > 0 ? (
                      <>
                        <b>{waitTurns}</b> {waitTurns === 1 ? "turn" : "turns"}
                      </>
                    ) : (
                      "Not now"
                    )}
                  </span>
                )}
              </CardFaces>
            </button>
          );
        })}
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
            <HealthBar name={name} health={creature.health} fullHealth={creature.fullHealth} />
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
                    <MiniCard art={null} name={card.part ? PART_NAMES[card.part] : "?"} badge={null} level={null} />
                  </span>
                  <span className="anc-tip">
                    <b>{card.part ? `${PART_NAMES[card.part]}: ?` : "?"}</b>
                    <span>Nobody has shown you this one yet.</span>
                  </span>
                </li>
              ) : (
                <li key={card.skillId} className="anc-slot" data-inspect-skill={card.skillId}>
                  <CardFaces card={fightCardOf(card, creature.classId)}>
                    {(card.waitTurns ?? 0) > 0 && (
                      <span className="anc-b-wait">
                        <b>{card.waitTurns}</b> {card.waitTurns === 1 ? "turn" : "turns"}
                      </span>
                    )}
                  </CardFaces>
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </Over>
  );
}

/* ---------- what happened ---------- */

export function FightLog({
  lines,
  from,
  nothing = "Nothing yet.",
  open,
  onOpen,
}: {
  /** What happened, a sentence each. */
  lines: readonly string[];
  from: number;
  /** What it says when nothing did. */
  nothing?: string;
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  const list = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (open && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [open, lines.length]);
  return (
    <div className="anc-b-log" data-log-drawer="true" data-log-open={open}>
      <button
        type="button"
        className="anc-iconbtn"
        aria-expanded={open}
        aria-label="What happened"
        data-log-toggle="true"
        onClick={() => {
          playUiClick(open ? "back" : "tab");
          onOpen(!open);
        }}
      >
        <PixelIcon name={open ? "close" : "feed"} scale={2} />
      </button>
      <div className="anc-pn anc-b-log__sheet" hidden={!open}>
        <h3 className="anc-orn">What happened</h3>
        <div ref={list}>
          {lines.length === 0 ? (
            <p>{nothing}</p>
          ) : (
            <ol start={from + 1}>
              {lines.map((line, place) => (
                <li key={from + place}>{line}</li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- the moves being played, one after the other ---------- */

/**
 * Plays every newly arrived event as an attack with its hits. `beatsOf` turns the new events into them; it is asked
 * only when the count goes up, and a new fight starts without playing anything.
 */
export function useFightFx(fightId: string | null, eventCount: number, beatsOf: (fresh: number, nextKey: () => number) => CastBeat[], first: CastBeat | null) {
  const [queue, setQueue] = useState<CastBeat[]>([]);
  const [fx, setFx] = useState<CastBeat | null>(first);
  const [anchors, setAnchors] = useState<ArenaProps["anchors"]>({ origin: null, targets: [] });
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const seen = useRef({ fightId, eventCount });
  const key = useRef(0);
  const latest = useRef(beatsOf);
  latest.current = beatsOf;

  useEffect(() => {
    if (seen.current.fightId !== fightId) {
      seen.current = { fightId, eventCount };
      setQueue([]);
      setFx(null);
      return;
    }
    const fresh = eventCount - seen.current.eventCount;
    seen.current.eventCount = eventCount;
    if (fresh <= 0) return;
    const beats = latest.current(fresh, () => (key.current += 1));
    if (beats.length > 0) setQueue((waiting) => [...waiting, ...beats]);
  }, [fightId, eventCount]);

  useEffect(() => {
    if (fx !== null || queue.length === 0) return;
    setFx(queue[0]);
    setQueue(queue.slice(1));
  }, [fx, queue]);

  useEffect(() => {
    const arena = arenaRef.current;
    if (!fx || !arena) {
      setAnchors({ origin: null, targets: [] });
      return;
    }
    const box = arena.getBoundingClientRect();
    if (box.width < 10 || box.height < 10) return;
    const measure = (id: string): VfxAnchorPoint | null => {
      const figure = arena.querySelector(`[data-fighter-id="${id}"] .anc-b-figure__sprite-wrap`);
      if (!figure) return null;
      const place = figure.getBoundingClientRect();
      return { x: (place.left + place.width / 2 - box.left) / box.width, y: (place.top + place.height / 2 - box.top) / box.height, size: place.height / box.height };
    };
    setAnchors({ origin: measure(fx.attackerId), targets: fx.targetIds.map(measure).filter((point) => point !== null) });
  }, [fx]);

  const done = useCallback(() => setFx(null), []);
  return { fx, anchors, arenaRef, done };
}
