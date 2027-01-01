// What happened in a fight, told in pictures: a row for every turn, with the face of who acted, the card it used and the
// faces of whom it reached. Yours stand on the left and theirs on the right, as on the stage. The newest is on top.
// Someone who listens to the page hears a sentence for each row instead.
import { useMemo, useState } from "react";
import type { BattleEvent } from "../../../../packages/game-rules/src/battle/state.ts";
import { PixelIcon, playUiClick, type CreatureSpritePart } from "../ui-kit";
import { drawnTargets, turnsIn, type LogTurn } from "./fightTurns";
import { FighterFace, type Fighter } from "./FightStage";
import { PlayedCard, playedCard } from "./PlayedCard";
import { ReportButton } from "./ReportButton";

export interface FightLogProps {
  events: readonly BattleEvent[];
  creatures: readonly Fighter[];
  partsById: ReadonlyMap<string, readonly CreatureSpritePart[]>;
  nameOf: (id: string) => string;
  /** An event as a sentence, for those who listen. */
  sentence: (event: BattleEvent) => string;
  /** What it says when nothing happened. */
  nothing?: string;
  open: boolean;
  onOpen: (open: boolean) => void;
}

export function FightLog({ open, onOpen, ...log }: FightLogProps) {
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
      {/* The rows are full of small pictures, so they are only there while somebody looks. */}
      <div className="anc-pn anc-b-log__sheet" hidden={!open}>
        <h3 className="anc-orn">What happened</h3>
        {open && <Turns {...log} />}
        <footer>
          <ReportButton />
        </footer>
      </div>
    </div>
  );
}

const amountWords = (amount: number) => `${amount > 0 ? "+" : ""}${Math.round(amount)}`;

function Turns({ events, creatures, partsById, nameOf, sentence, nothing = "Nothing yet." }: Omit<FightLogProps, "open" | "onOpen">) {
  const [read, setRead] = useState<number | null>(null);
  const turns = useMemo(() => turnsIn(events), [events]);
  if (turns.length === 0) {
    return (
      <div>
        <p>{nothing}</p>
      </div>
    );
  }
  const face = (id: string, amount: number | null, defeated: boolean) => {
    const creature = creatures.find((one) => one.id === id);
    if (!creature) return null;
    return (
      <span key={id} className="anc-b-turn__face" data-side={creature.side} data-out={defeated || undefined} title={nameOf(id)}>
        <FighterFace classId={creature.classId} parts={partsById.get(id) ?? []} />
        {amount !== null && amount !== 0 && <b data-good={amount > 0 || undefined}>{amountWords(amount)}</b>}
      </span>
    );
  };
  const row = (turn: LogTurn) => {
    const by = creatures.find(({ id }) => id === turn.byId);
    const said = <span className="anc-sr-only">{turn.events.map(sentence).join(" ")}</span>;
    if (turn.ends) {
      return (
        <li key={turn.key} className="anc-b-round" data-round={turn.round}>
          {said}
          <b aria-hidden="true">Round {turn.round} ends</b>
          {turn.reached.some(({ amount }) => amount) && <span aria-hidden="true">{turn.reached.map(({ id, amount, defeated }) => face(id, amount, defeated))}</span>}
        </li>
      );
    }
    // What the classes do by themselves before the first turn is no card anybody used.
    if (!by) return <li key={turn.key} className="anc-sr-only">{said}</li>;
    const card = turn.skillId === null ? null : playedCard(by, turn.skillId, turn.ex);
    const reading = read === turn.key;
    const targets = drawnTargets(by.id, turn.reached);
    return (
      <li key={turn.key} className="anc-b-turn" data-side={by.side}>
        {said}
        <div className="anc-b-turn__row">
          <span aria-hidden="true">{face(by.id, null, false)}</span>
          {card ? (
            <button type="button" aria-expanded={reading} aria-label={card.name === "?" ? "A skill you have not discovered" : card.name} title={card.name} onClick={() => setRead(reading ? null : turn.key)}>
              <PlayedCard card={card} />
            </button>
          ) : (
            turn.kind !== null && (
              <span className="anc-b-turn__none" aria-hidden="true">
                <PlayedCard card={null} kind={turn.kind} />
                {turn.kind === "rest" && turn.mana !== null && turn.mana > 0 && <b>+{turn.mana}</b>}
              </span>
            )
          )}
          {targets.length > 0 && (
            <>
              <i className="anc-b-arrow" aria-hidden="true" />
              <span className="anc-b-turn__on" aria-hidden="true">
                {targets.map(({ id, amount, defeated }) => face(id, amount, defeated))}
              </span>
            </>
          )}
        </div>
        {reading && card && (
          <p className="anc-b-turn__card">
            <b>{card.name}</b> {card.words}
          </p>
        )}
      </li>
    );
  };
  return (
    <div>
      <ol reversed>{turns.map(row).reverse()}</ol>
    </div>
  );
}
