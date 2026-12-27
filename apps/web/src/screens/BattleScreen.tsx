import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useLayoutEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card, StatBar } from "../ui-kit";
import {
  battleNames,
  BOSS_WORD,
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
import { descriptionPhrase, skillPhrase } from "./effectPhrase";
import { useAction } from "./useAction";
import { watchedEndings } from "./keptIds";

// The plain battle screen (card #51). The designs are docs/design/screens.md (screen 6) and docs/design/battle.md.
//
// Everything on it comes from the server's one answer, `api.battles.view`: the creatures, whose turn it is, the
// moves and targets that are allowed, the upcoming turn order, what has happened and how it ended. The browser
// works nothing out. It sends only a skill and a target, and the answer that comes back is the new screen. That
// is also why the turn order is always the live one (D-61, D-82), and why opening the app in the middle of a
// fight shows the fight where it was.
//
// Running away (card #199, battle.md 4.1): the server says whether the player can pay to run away now and what
// it costs. The button is shown only when it is offered, with its cost beside it. When it is not offered the
// screen says why. The server refuses it either way if the player cannot pay.
//
// Undiscovered skills (card #197, battle.md 5): each wild creature lists its five body parts. A skill the player
// has not discovered arrives from the server as a "?" card with no name and nothing about what it does, and is
// shown as its body part and a "?". The browser is never sent what it hides. A player's own creatures never
// have a "?" card, and their skills are listed where they always were: as the moves on their turn.
//
// A boss fight (card #115, battle.md 3) is the same screen. Before it starts the server says what entering costs
// and whether the player can pay, and the screen says so beside the Fight button, which cannot be pressed by a
// player who cannot pay. In the fight the server says which wild creature is the boss, and it is marked.
//
// The only things kept in the browser are which move is waiting for its target, and which fight is on the
// screen, so its result can still be shown after it has ended.

export type FightView = NonNullable<FunctionReturnType<typeof api.battles.view>>;
type Battle = Exclude<FightView, { status: "notStarted" }>;
type Turn = NonNullable<Battle["turn"]>;
type TurnMove = Turn["moves"][number];

/** The two sides, in the order they are shown, with what each is called. */
const SIDES = [
  ["player", "Your team"],
  ["wild", "Wild creatures"],
] as const;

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
 * A plain battle screen. `view` is the server's answer, `onLeave` goes back to the map once the fight is over,
 * and `startWith` is a move to open with as already picked and waiting for its target.
 * Plain on purpose: the real battle screen is Jasper's to style (#111).
 */
export function BattleScreen({
  view,
  onLeave,
  startWith = null,
}: {
  view: FightView;
  onLeave: () => void;
  startWith?: WaitingMove | null;
}) {
  const startBattle = useMutation(api.battles.start);
  const playMove = useMutation(api.battles.move);
  const runAway = useMutation(api.fights.runAway);
  const { message, run } = useAction();
  const [sending, setSending] = useState(false);
  const [waiting, setWaiting] = useState(startWith);
  const endedId = view.status === "over" && view.endedBy === "reset" ? view.encounterId : null;
  // The player is looking at how it ended, so it is not told again (EndedFights.tsx).
  useLayoutEffect(() => {
    if (endedId) watchedEndings.add(endedId);
  }, [endedId]);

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
    <p>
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
    const closed = view.entryCost?.canPay === false || view.entryCost?.opensAgainAt !== undefined;
    return (
      <>
        <p role="status">{message}</p>
        <Card title={boss ? "A boss fight" : "A wild fight"}>
          <p>
            <strong>{boss ? "A boss and its escorts are here!" : "Wild creatures appear!"}</strong>{" "}
            {view.runAway.offered ? "Fight them, or run away." : "Fight them."}
          </p>
          {view.entryCost && <p>{entryCostWords(view.entryCost)}</p>}
          <p>
            <Button variant="primary" disabled={sending || closed} onClick={() => send(() => startBattle())}>
              Fight
            </Button>
          </p>
          {runAwayChoice}
        </Card>
      </>
    );
  }

  const names = battleNames(view.creatures);
  const { turn } = view;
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
  // The creature's own skills in their fixed order, ready or waiting, then any other move the server allows:
  // the plain attack, which is not one of its five skills. A player's own creature never has a "?" card. If one
  // ever arrived, it would be left out here, and its move would still be offered with the other moves.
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
    <>
      <p role="status">{message}</p>
      {view.status === "over" && (
        <Card title="The fight is over">
          <p>
            <strong>{resultWords(view.result, view.endedBy)}</strong>
          </p>
          {view.exAwards.map((award) => (
            <p key={`${award.creatureId}-${award.part}`}>{exAwardSentence(award, PART_NAMES[award.part], names)}</p>
          ))}
          {/* After a win, the capture step (#107). It shows nothing when the fight offers nothing to capture. */}
          {view.result === "win" ? (
            <CaptureStep encounterId={view.encounterId} nameOf={names.creature} sending={sending} send={send} onLeave={onLeave} />
          ) : (
            <BackToTheMap sending={sending} onLeave={onLeave} />
          )}
        </Card>
      )}
      {turn && actor && (
        <Card title={`${names.creature(actor.id)}'s turn`}>
          {awaiting ? (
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
          )}
          {runAwayChoice}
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
      {SIDES.map(([side, title]) => (
        <Card key={side} title={title}>
          {view.creatures
            .filter((creature) => creature.side === side)
            .map((creature) => (
              <div key={creature.id}>
                <p>
                  <strong>{names.creature(creature.id)}</strong> {creature.id === view.bossId && <Badge tone="info">{BOSS_WORD}</Badge>}{" "}
                  {creature.defeated && <Badge tone="danger">Defeated</Badge>}
                </p>
                <StatBar
                  label="Health"
                  ariaLabel={`${names.creature(creature.id)} Health`}
                  value={tidy(creature.health)}
                  max={tidy(creature.fullHealth)}
                  tone="health"
                />
                <p>{effectsOnCreature(creature.effects)}</p>
                {side !== "player" && creature.skills.length > 0 && (
                  <ul>
                    {creature.skills.map((card) => (
                      <li key={card.hidden ? card.key : card.skillId}>{skillCardWords(card, PART_NAMES)}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
        </Card>
      ))}
      <Card title="What happened">
        {view.events.length === 0 ? (
          <p>Nothing yet.</p>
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
