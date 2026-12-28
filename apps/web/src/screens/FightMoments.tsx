// The moments around the moves of a fight: who stands there before it, how it opens, and what each turn is about to do.
import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties } from "react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";
import { FIGHT_OPENING_MS } from "../../../../packages/game-rules/src/battle/opening.ts";
import { CreatureSprite, creatureReach, type CreatureSpritePart } from "../ui-kit";
import { classColorKey, resolveBattleCreatureParts } from "./battleScreenStyles";
import { drawnTargets } from "./fightTurns";
import { FighterFace, type Fighter } from "./FightStage";
import { seenEnough } from "./moments/moments";
import { PlayedCard, playedCard } from "./PlayedCard";

/* ---------- who stands there before the fight ---------- */

type WildLook = NonNullable<Extract<NonNullable<FunctionReturnType<typeof api.battles.view>>, { status: "notStarted" }>["wild"]>[number];

/** The wild creatures the player walked into, as they stand there. Whoever they are, these are the ones that are fought. */
export function WildsMet({ wild }: { wild: readonly WildLook[] }) {
  return (
    <ul className="anc-b-wilds" data-count={wild.length}>
      {wild.map(({ id, classId, className, parts }) => {
        const drawn = resolveBattleCreatureParts(
          classId,
          parts.map((look) => ({ hidden: true as const, key: `${id}-${look.part}`, part: look.part, partVisual: look })),
        );
        return (
          <li key={id} className={`anc-b-figure--${classColorKey(classId)}`} data-wild-id={id}>
            <span className="anc-fig" style={{ "--anc-reach": creatureReach(classId, drawn) } as CSSProperties} aria-hidden="true">
              <CreatureSprite classId={classId} parts={drawn} facing="left" scale={4} animate="idle" showShadow={false} label="" />
            </span>
            {/* The title names one that stands alone. */}
            <b className={wild.length === 1 ? "anc-sr-only" : undefined}>{className}</b>
          </li>
        );
      })}
    </ul>
  );
}

/** The words above the choice: "A wild Zephyrn!" or "3 wild creatures!" */
export const metWords = (wild: readonly Pick<WildLook, "className">[] | undefined): string => {
  if (!wild || wild.length === 0) return "Wild creatures!";
  return wild.length === 1 ? `A wild ${wild[0].className}!` : `${wild.length} wild creatures!`;
};

/* ---------- how a fight opens ---------- */

/** How long a wild fight opens for somebody who has seen it a few times, in milliseconds: enough to read who goes first. */
export const SHORT_OPENING_MS = 1100;

/**
 * Whether the fight is still opening. `begins` is asked once, when a fight comes on the screen: true for one that has
 * just begun, and not for one the player comes back to. It is over by itself, or as soon as the player wants. A fight
 * that is `ordinary`, a wild one, opens in full only the first times. A match never does: its clock counts on the whole.
 */
export function useFightOpening(fightId: string | null, begins: boolean, ordinary = false): { opening: boolean; short: boolean; skip: () => void } {
  const met = () => ({ fightId, opening: fightId !== null && begins });
  const [last, setLast] = useState(met);
  let now = last;
  if (last.fightId !== fightId) {
    now = met();
    setLast(now);
  }
  const { opening } = now;
  const [short, setShort] = useState(false);
  // Before it is painted, so that it does not begin as the long one.
  useLayoutEffect(() => {
    if (opening) setShort(ordinary && seenEnough("opening"));
  }, [opening, fightId, ordinary]);
  const skip = useCallback(() => setLast((was) => (was.opening ? { ...was, opening: false } : was)), []);
  useEffect(() => {
    if (!opening) return;
    const timer = setTimeout(skip, short ? SHORT_OPENING_MS : FIGHT_OPENING_MS);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      skip();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [opening, short, fightId, skip]);
  return { opening, short, skip };
}

/** As many turns as stand on the sign: the first one large, and these after it. */
const NEXT_ON_THE_SIGN = 5;

/** The sign that says who goes first, and who comes after. In a boss fight it is the entrance of the boss: its face and its name stand on top. A press anywhere takes it away. */
export function FightOpening({
  order,
  creatures,
  partsById,
  words,
  boss,
  onSkip,
}: {
  /** Whose turns come, from the first one on. */
  order: readonly string[];
  creatures: readonly Fighter[];
  partsById: ReadonlyMap<string, readonly CreatureSpritePart[]>;
  /** "Wild Zephyrn goes first". */
  words: string;
  boss?: Fighter & { name?: string };
  onSkip: () => void;
}) {
  const turns = order.slice(0, NEXT_ON_THE_SIGN + 1).map((id) => creatures.find((creature) => creature.id === id));
  if (!turns[0]) return null;
  const first = boss ?? turns[0];
  const next = boss ? turns.slice(0, NEXT_ON_THE_SIGN) : turns.slice(1);
  const face = (creature: Fighter) => <FighterFace classId={creature.classId} parts={partsById.get(creature.id) ?? []} />;
  return (
    <div className="anc-b-open">
      <div className="anc-b-open__sign" data-side={first.side} data-boss={boss ? "" : undefined}>
        <span className="anc-b-open__first" aria-hidden="true">
          {face(first)}
        </span>
        <h2 role={boss?.name ? undefined : "status"}>{boss?.name ?? words}</h2>
        {boss?.name && <p role="status">{words}</p>}
        <ol aria-hidden="true">
          {next.map((creature, place) => creature && <li key={place} data-side={creature.side} style={{ "--place": place } as CSSProperties}>{face(creature)}</li>)}
        </ol>
      </div>
      <button type="button" className="anc-b-open__skip" aria-label="Skip" onClick={onSkip} />
    </div>
  );
}

/* ---------- what this turn does ---------- */

/** A move on the stage: who makes it, with which skill and whom it reaches. No skill is Rest. */
export interface MoveOnStage {
  key: number;
  byId: string;
  beat: { skillId: string; ex: boolean; targetIds: readonly string[] } | null;
}

/** Who acts, with which card and on whom: up before the blow lands, and gone when the next turn begins. */
export function TurnCall({
  move,
  creatures,
  partsById,
  nameOf,
}: {
  move: MoveOnStage | null;
  creatures: readonly Fighter[];
  partsById: ReadonlyMap<string, readonly CreatureSpritePart[]>;
  nameOf: (id: string) => string;
}) {
  const by = move && creatures.find(({ id }) => id === move.byId);
  if (!move || !by) return null;
  const card = move.beat && playedCard(by, move.beat.skillId, move.beat.ex);
  const targets = drawnTargets(by.id, (move.beat?.targetIds ?? []).map((id) => ({ id })));
  const said = card ? `${nameOf(by.id)} uses ${card.name}${targets.length > 0 ? ` on ${targets.map(({ id }) => nameOf(id)).join(", ")}` : ""}.` : `${nameOf(by.id)} rests.`;
  const face = (creature: Fighter | undefined) => creature && <FighterFace classId={creature.classId} parts={partsById.get(creature.id) ?? []} />;
  return (
    <div key={move.key} className="anc-b-call" data-side={by.side} data-turn-call={by.id}>
      <span className="anc-sr-only" role="status">
        {said}
      </span>
      <span className="anc-b-call__row" aria-hidden="true">
        <span data-side={by.side}>{face(by)}</span>
        <PlayedCard card={card} />
        {targets.length > 0 && (
          <>
            <i className="anc-b-arrow" />
            <span className="anc-b-call__on" data-many={targets.length > 1 || undefined}>
              {targets.map(({ id }) => {
                const creature = creatures.find((one) => one.id === id);
                return (
                  <span key={id} data-side={creature?.side}>
                    {face(creature)}
                  </span>
                );
              })}
            </span>
          </>
        )}
      </span>
      <b aria-hidden="true">{card?.name ?? "Rest"}</b>
    </div>
  );
}
