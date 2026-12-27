import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card, StatBar } from "../ui-kit";
import { ConfirmButton } from "./ConfirmButton";
import { PART_NAMES } from "./CollectionScreen";
import { descriptionPhrase, skillPhrase } from "./effectPhrase";
import { battleNames, effectsOnCreature, eventSentence, isHiddenCard, skillCardWords, TARGET_WORDS, tidy } from "./matchWords";
import {
  AFTER_MATCH,
  forfeitWarning,
  sureWords,
  heldWagerWords,
  matchResultWords,
  timedOutWords,
  turnTimeWords,
  turnWords,
  versus,
  type MatchBegun,
  type MatchView,
  type Side,
} from "./pvpWords";
import { useSending } from "./useSending";

// The plain match screen (card #130, docs/design/pvp.md sections 1 and 2.6, screen 6 in docs/design/screens.md).
//
// Everything on it is the server's one answer, `api.matches.view`, which both players watch: the creatures,
// whose turn it is, when the turn ends, the upcoming turn order, what has happened and how it ended. The moves
// and targets are sent only to the player whose turn it is, so on the other player's turn there are none to
// show. The browser works nothing out. It sends only a skill and a target, or that the player gives up.
//
// The server keeps the turn's time and skips a turn that runs out by itself, so this screen never has to. The
// only thing kept in the browser is which move is waiting for its target.

type Turn = NonNullable<MatchBegun["turn"]>;
type TurnMove = NonNullable<Turn["moves"]>[number];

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
 * when it is not this player's turn, or when the waiting one is no longer a move of the creature whose turn it is.
 */
export function moveAwaitingTarget(turn: MatchBegun["turn"], waiting: WaitingMove | null): (TurnMove & { targets: string[] }) | null {
  if (!turn?.moves || !waiting || waiting.creatureId !== turn.creatureId) return null;
  const move = turn.moves.find((candidate) => candidate.skillId === waiting.skillId);
  return move && move.targets !== null ? { ...move, targets: move.targets } : null;
}

const otherSide = (side: Side): Side => (side === "A" ? "B" : "A");

/**
 * A plain match screen. `view` is the server's answer, `now` is the browser's clock, `onLeave` goes back to the
 * lobby once the match is over, and `startWith` is a move to open with as already picked and waiting for its
 * target. Plain on purpose: the real match screen is Jasper's to style (#131).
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
  const startMatch = useMutation(api.matches.start);
  const playMove = useMutation(api.matches.move);
  const giveUp = useMutation(api.matches.forfeit);
  const { message, sending, send } = useSending();
  const [waiting, setWaiting] = useState(startWith);

  const name = view.opponent.displayName;
  const giveUpChoice = (
    <p>
      <ConfirmButton
        variant="danger"
        label="Give up"
        question={sureWords("Giving up")}
        yes="Yes, give up"
        disabled={sending}
        onConfirm={() => send(() => giveUp())}
      />{" "}
      {forfeitWarning("Giving up", view.wager, name)}
    </p>
  );

  if (view.status === "notStarted") {
    return (
      <>
        <p role="status">{message}</p>
        <Card title={`Your match against ${name}`}>
          <p>
            {versus(view.size)}. {heldWagerWords(view.wager)}
          </p>
          <p>The draft is finished and both teams are fixed. Either of you can start the match.</p>
          <p>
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

  return (
    <>
      <p role="status">{message}</p>
      {result && (
        <Card title={`Your match against ${name} is over`}>
          {matchResultWords(view, result).map((line, place) => (
            <p key={line}>{place === 0 ? <strong>{line}</strong> : line}</p>
          ))}
          <p>{AFTER_MATCH}</p>
          {onLeave && (
            <p>
              <Button variant="primary" onClick={onLeave}>
                Back to the lobby
              </Button>
            </p>
          )}
        </Card>
      )}
      {turn && actor && (
        <Card title={`Your match against ${name}`}>
          <p>
            {versus(view.size)}. {heldWagerWords(view.wager)}
          </p>
          <p>
            <strong>{turnWords(turn.yours, names.creature(actor.id), name)}</strong>
          </p>
          <p>{turnTimeWords(turn.endsAt, view.turnSeconds, now)}</p>
          {view.timedOutTurnsInARow && (
            <p>{timedOutWords(view.timedOutTurnsInARow, view.youAre, view.timedOutTurnsToForfeit, name)}</p>
          )}
          {moves &&
            (awaiting ? (
              <>
                <p>Choose a target for {awaiting.name}.</p>
                <p>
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
              </>
            ) : (
              <>
                <p>Choose a move.</p>
                {choices.map(({ skill, move, waitTurns }) => (
                  <p key={skill.skillId}>
                    <Button variant="primary" disabled={sending || !move} onClick={() => move && press(move)}>
                      {skill.name}
                    </Button>{" "}
                    {skill.ex && <Badge tone="ex">EX</Badge>} {skillPhrase(skill.effects)}. Target: {TARGET_WORDS[skill.target]}.
                    {!move &&
                      (waitTurns > 0
                        ? ` Waiting, ${waitTurns} ${waitTurns === 1 ? "turn" : "turns"} left.`
                        : " It cannot be used right now.")}
                    {descriptionPhrase(skill) && <br />}
                    {descriptionPhrase(skill)}
                  </p>
                ))}
              </>
            ))}
          {giveUpChoice}
        </Card>
      )}
      {view.upcomingTurns.length > 0 && (
        <Card title="Turn order">
          <ol>
            {view.upcomingTurns.map((creatureId, place) => (
              // The same creature can be in the list more than once, so its place is its key.
              <li key={place}>
                {names.creature(creatureId)} {place === 0 && <Badge tone="info">Moving now</Badge>}
              </li>
            ))}
          </ol>
        </Card>
      )}
      {view.creatures.length > 0 &&
        [view.youAre, them].map((side) => (
          <Card key={side} title={side === view.youAre ? "Your team" : `${name}'s team`}>
            {view.creatures
              .filter((creature) => creature.side === side)
              .map((creature) => (
                <div key={creature.id}>
                  <p>
                    <strong>{names.creature(creature.id)}</strong> {creature.defeated && <Badge tone="danger">Defeated</Badge>}
                  </p>
                  <StatBar
                    label="Health"
                    ariaLabel={`${names.creature(creature.id)} Health`}
                    value={tidy(creature.health)}
                    max={tidy(creature.fullHealth)}
                    tone="health"
                  />
                  <p>{effectsOnCreature(creature.effects)}</p>
                  <ul>
                    {creature.skills.map((card) => (
                      // A "?" card has no skill to name it by, so the server gives it a key.
                      <li key={isHiddenCard(card) ? card.key : card.skillId}>
                        {skillCardWords(card, PART_NAMES)}
                        {!isHiddenCard(card) && card.waitTurns !== null && card.waitTurns > 0
                          ? ` Waiting, ${card.waitTurns} ${card.waitTurns === 1 ? "turn" : "turns"} left.`
                          : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </Card>
        ))}
      <Card title="What happened">
        {view.events.length === 0 ? (
          <p>{result ? "No turn was played." : "Nothing yet."}</p>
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
