import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card } from "../ui-kit";
import { ORIGIN_NAMES } from "./CollectionScreen";
import { durationWords, hasHatched, hatchWords, HOUR_MS, pausedWords } from "./hatchTime";
import { useAction } from "./useAction";

type View = NonNullable<FunctionReturnType<typeof api.breeding.nests>>;
type Egg = NonNullable<View["nests"][number]["egg"]>;
type Creature = NonNullable<FunctionReturnType<typeof api.creatures.list>>[number];
type CreatureId = Creature["id"];
type Hatched = FunctionReturnType<typeof api.breeding.collect>;

/** How many parents an egg has. */
export const PARENTS = 2;
/** How often the time left on each egg is worked out again, in milliseconds. */
const CLOCK_STEP = 30 * 1000;

export const TWO_PICKED = "You have picked two. Unpick one to pick another.";
export const NEEDS_TWO = "You need two creatures to breed.";

/** A share from 0 to 1 as a whole percent: 0.8 is "80%". */
const percent = (share: number) => `${Math.round(share * 100)}%`;
/** What a creature is called on this page: its class, or "Creature" while its class cannot be worked out. */
const UNNAMED = "Creature";
const nameOf = (creature: Creature) => (creature.readable ? creature.className : UNNAMED);
const parentName = (parent: Egg["parents"][number]) => `${parent.className ?? UNNAMED}${parent.released ? " (released)" : ""}`;

/**
 * The picks after a creature's button is pressed: without it if it was picked, with it last if there was room.
 * With two already picked, pressing a third changes nothing: one has to be unpicked first.
 */
export const picksAfterPress = (picked: CreatureId[], pressed: CreatureId) =>
  picked.includes(pressed) ? picked.filter((id) => id !== pressed) : picked.length < PARENTS ? [...picked, pressed] : picked;

/** What the player is told after collecting an egg, from what the server says hatched. */
export const hatchedWords = (hatched: Hatched) =>
  hatched.readable
    ? `Your egg hatched: ${hatched.className}, purity ${percent(hatched.purity)}. It is with your creatures now.`
    : "Your egg hatched. The creature is safe with your creatures, but its class cannot be shown until its missing skill is back.";

/**
 * The browser's clock right now. The page is drawn again every so often so the time left keeps up, and the
 * clock is read on every draw, so an egg that has just been put in a nest shows its full time.
 */
function useClock() {
  const [, drawAgain] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => drawAgain((draws) => draws + 1), CLOCK_STEP);
    return () => clearInterval(timer);
  }, []);
  return Date.now();
}

/**
 * A plain breeding page: the nests, the pair the player has picked with what the server says about it, and
 * the creatures to pick from. Every number is the server's. The only thing worked out here is the time left
 * on an egg, for display. The real breeding screen is Jasper's to style (#117).
 * `startWith` is the pair to open with.
 */
export function BreedingScreen({ startWith = [] }: { startWith?: CreatureId[] }) {
  const view = useQuery(api.breeding.nests);
  const creatures = useQuery(api.creatures.list);
  const me = useQuery(api.players.me);
  const [picks, setPicks] = useState(startWith);
  // A creature that has left the collection since it was picked is no longer a pick. While breeding is locked there are none.
  const picked = view?.locked ? [] : picks.filter((id) => creatures?.some((creature) => creature.id === id)).slice(0, PARENTS);
  const [firstId, secondId] = picked;
  const pair = useQuery(api.breeding.pair, firstId && secondId ? { firstId, secondId } : "skip");
  const startBreeding = useMutation(api.breeding.start);
  const collectEgg = useMutation(api.breeding.collect);
  const { message, run } = useAction();
  const [sending, setSending] = useState(false);
  const now = useClock();
  if (!view || !creatures || !me) return <Card>Loading…</Card>;

  const send = (action: () => Promise<string>) => {
    setSending(true);
    void run(async () => {
      try {
        return await action();
      } finally {
        setSending(false);
      }
    });
  };
  const start = () => {
    if (!firstId || !secondId) return;
    send(async () => {
      const egg = await startBreeding({ firstId, secondId });
      setPicks([]);
      return `Breeding has started. The egg is in nest ${egg.nest}.`;
    });
  };
  const collect = (egg: Egg) => send(async () => hatchedWords(await collectEgg({ eggId: egg.id })));

  const parents = picked.map((id) => creatures.find((creature) => creature.id === id)).filter((found) => found !== undefined);
  const full = picked.length >= PARENTS;
  return (
    <>
      <p role="status">{message}</p>
      <Card title="Your nests">
        <p>Free nests: {view.freeNests}</p>
        {view.nests.map(({ nest, egg }) => (
          <p key={nest}>
            <strong>Nest {nest}:</strong>{" "}
            {egg ? (
              <>
                Egg from {parentName(egg.parents[0])} and {parentName(egg.parents[1])}.{" "}
                {egg.pausedWithLeft === null ? hatchWords(egg.hatchesAt, now) : pausedWords(egg.pausedWithLeft)}.{" "}
                {egg.pausedWithLeft === null && hasHatched(egg.hatchesAt, now) && (
                  <Button variant="primary" size="small" disabled={sending} aria-label={`Collect the egg in nest ${nest}`} onClick={() => collect(egg)}>
                    Collect
                  </Button>
                )}
              </>
            ) : (
              "Empty."
            )}
          </p>
        ))}
      </Card>
      <Card title="Your pair">
        {view.locked && (
          <p>
            {view.locked} Your total level is {me.totalLevel}.
          </p>
        )}
        {!view.locked && parents.length === 0 && <p>Pick two creatures below to breed them.</p>}
        {parents.length === 1 && <p>First parent: {nameOf(parents[0])}. Pick one more below.</p>}
        {parents.length === PARENTS && (
          <p>
            Parents: {nameOf(parents[0])} and {nameOf(parents[1])}.
          </p>
        )}
        <p>
          An egg costs {pair?.energyCost ?? view.energyCost} energy, paid when you start and not given back. You have {me.energy}{" "}
          energy.
        </p>
        {full && !pair && <p>Checking this pair…</p>}
        {full && pair && (
          <>
            {pair.hatchHours !== null && <p>Hatch time: {durationWords(pair.hatchHours * HOUR_MS)}.</p>}
            {pair.mutationChance !== null && <p>Mutation chance: {pair.mutationChance}.</p>}
            {pair.reason !== null && <p>{pair.reason}</p>}
            <p>
              <Button variant="primary" disabled={!pair.mayBreed || sending} onClick={start}>
                Start breeding
              </Button>
            </p>
          </>
        )}
      </Card>
      <Card title="Choose two parents">
        {creatures.length === 0 && <p>You do not own any creatures yet.</p>}
        {creatures.length === 1 && <p>{NEEDS_TWO}</p>}
        {full && <p>{TWO_PICKED}</p>}
        {creatures.map((creature) => {
          const place = picked.indexOf(creature.id) + 1;
          const breeds = view.creatures.find((counted) => counted.id === creature.id)?.breedsLeft;
          return (
            <p key={creature.id}>
              <strong>{nameOf(creature)}</strong> <Badge>{ORIGIN_NAMES[creature.origin]}</Badge>{" "}
              {creature.teamPosition !== null && <Badge>In your team, place {creature.teamPosition}</Badge>}{" "}
              {creature.readable
                ? `Purity ${percent(creature.purity)} (${creature.matchingParts} of ${creature.parts.length} parts).`
                : "Its class cannot be shown until its missing skill is back."}{" "}
              {breeds !== undefined &&
                (breeds > 0
                  ? `${breeds} of ${view.breedsPerCreature} breeds left.`
                  : `0 of ${view.breedsPerCreature} breeds left, so it cannot be a parent again.`)}{" "}
              {place > 0 && <Badge tone="info">Parent {place}</Badge>}{" "}
              <Button
                variant={place > 0 ? "secondary" : "primary"}
                size="small"
                disabled={sending || view.locked !== null || (place === 0 && (full || breeds === 0))}
                onClick={() => setPicks(picksAfterPress(picked, creature.id))}
              >
                {place > 0 ? "Unpick" : "Pick as parent"}
              </Button>
            </p>
          );
        })}
      </Card>
    </>
  );
}
