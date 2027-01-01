import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { BodyPart } from "../../../../packages/contracts/src/index.ts";
import { Button, Loading, PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { BreedingScreenStyles } from "./breedingScreenStyles";
import { ACROSS, fill } from "./collectionView";
import { CreatureFace, CreatureFigure, Dots, shortName, type OwnCreature } from "./CreatureLook";
import { CorePixelIcon } from "./coreScreenStyles";
import { creatureName } from "./creatureName";
import { HatchedCreature, WhoHatched } from "./HatchedCreature";
import { durationWords, hasHatched, hatchWords, HOUR_MS, pausedWords, shortDuration } from "./hatchTime";
import { EggPreview, mustChooseGold } from "./EggPreview";
import { EchoFace, EchoParent, type EchoPick } from "./EchoLook";
import { eggAsked, FeedEgg, foodThatCan, LoseThem, NO_FOOD, type PairAsked } from "./FeedEgg";
import { FeedEggStyles } from "./feedEggStyles";
import { Egg } from "./moments/MomentShapes";
import { TreeButton } from "./TreeButton";
import { useAction } from "./useAction";
import { useClock } from "./useSending";

type View = NonNullable<FunctionReturnType<typeof api.breeding.nests>>;
type NestEgg = NonNullable<View["nests"][number]["egg"]>;
type CreatureId = OwnCreature["id"];
type Hatched = FunctionReturnType<typeof api.breeding.collect>;

/** How many parents an egg has. */
export const PARENTS = 2;
/** How often the time left on each egg is worked out again, in milliseconds. */
const CLOCK_STEP = 30 * 1000;
/** Rows of creatures that are always there, so the page does not move as a player gets more of them. */
const ROWS = 3;

export const TWO_PICKED = "You have picked two. Unpick one to pick another.";
export const NEEDS_TWO = "You need two creatures to breed.";

/** A share from 0 to 1 as a whole percent: 0.8 is "80%". */
const percent = (share: number) => `${Math.round(share * 100)}%`;
const parentName = (parent: NestEgg["parents"][number]) => (parent === null ? "an echo" : `${creatureName(parent)}${parent.released ? " (released)" : ""}`);

/**
 * The picks after a creature is pressed: without it if it was picked, with it last if there was room.
 * With two already picked, pressing a third changes nothing: one has to be unpicked first.
 */
export const picksAfterPress = (picked: CreatureId[], pressed: CreatureId) =>
  picked.includes(pressed) ? picked.filter((id) => id !== pressed) : picked.length < PARENTS ? [...picked, pressed] : picked;

/** Why a creature cannot be picked right now, or null when it can. The server has the last word when the egg is started. */
export function whyNot(creature: OwnCreature, breedsLeft: number | undefined, picked: readonly CreatureId[], view: Pick<View, "locked" | "breedsPerCreature">): string | null {
  if (view.locked) return view.locked;
  if (picked.includes(creature.id)) return null;
  if (creature.locked) return creature.locked;
  if (breedsLeft === 0) return `${shortName(creature)} has bred ${view.breedsPerCreature} times, so it cannot be a parent again.`;
  return picked.length >= PARENTS ? TWO_PICKED : null;
}

/** What the player is told after collecting an egg, from what the server says hatched. */
export const hatchedWords = (hatched: Hatched) =>
  hatched.readable
    ? `Your egg hatched: ${hatched.className}, purity ${percent(hatched.purity)}. It is with your creatures now.`
    : "Your egg hatched. The creature is safe with your creatures, but its class cannot be shown until its missing skill is back.";

/** What fits in a nest: from an hour on only whole hours, rounded up. The minutes are in the words below it. */
export const nestTime = (left: number) => shortDuration(left > HOUR_MS ? Math.ceil(left / HOUR_MS) * HOUR_MS : left);

/** Everything a nest knows about its egg, in words. */
export const eggWords = (egg: NestEgg, now: number) =>
  `Egg from ${parentName(egg.parents[0])} and ${parentName(egg.parents[1])}. ${egg.pausedWithLeft === null ? hatchWords(egg.hatchesAt, now) : pausedWords(egg.pausedWithLeft)}.${egg.pausedReason ? ` ${egg.pausedReason}` : ""}`;

/** One of the two parents, or the empty place for it. Pressing a parent takes it out of the pair. */
function Parent({ creature, bred, most, left, onPress, onFamily }: { creature?: OwnCreature; bred?: number; most: number; left?: boolean; onPress: () => void; onFamily: () => void }) {
  if (!creature) {
    return (
      <span className="anc-parent" aria-hidden="true">
        <span className="anc-parent__hole">+</span>
      </span>
    );
  }
  return (
    <div className={cx("anc-parentbox", left && "anc-parentbox--right")}>
      <button type="button" className="anc-parent" aria-label={`Take ${creatureName(creature)} out of the pair`} onClick={onPress}>
        <CreatureFigure creature={creature} facing={left ? "left" : "right"} />
        <b>{shortName(creature)}</b>
        {bred !== undefined && (
          <span className="anc-parent__bred">
            <Dots lit={bred} label={`Bred ${bred} of ${most} times`} /> <span aria-hidden="true">{bred} / {most}</span>
          </span>
        )}
      </button>
      <TreeButton of={creatureName(creature)} onPress={onFamily} />
    </div>
  );
}

/** Breeding (#117). Every cost, hatch time, mutation chance and reason comes from the server. */
export function BreedingScreen({
  startWith = [],
  startOpen = null,
  onFamily = () => {},
}: {
  startWith?: CreatureId[];
  startOpen?: number | null;
  /** Opens the family tree of a creature. */
  onFamily?: (id: CreatureId) => void;
}) {
  const view = useQuery(api.breeding.nests);
  const creatures = useQuery(api.creatures.list);
  const [picks, setPicks] = useState(startWith);
  /** The echo that takes the place of the second parent. */
  const [echoPick, setEchoPick] = useState<EchoPick | null>(null);
  /** Why the last press on a creature did nothing. */
  const [refused, setRefused] = useState<string | null>(null);
  /** The nest whose egg is being read. */
  const [open, setOpen] = useState(startOpen);
  const [chances, setChances] = useState(false);
  /** Who is fed to the egg. Nothing is taken before the egg is made. */
  const [chosenFood, setFood] = useState(NO_FOOD);
  /** The parts that may hatch rare, when the player has to choose them. */
  const [gold, setGold] = useState<BodyPart[]>([]);
  const [feeding, setFeeding] = useState(false);
  const [losing, setLosing] = useState(false);
  // A creature that has left the collection since it was picked is no longer a pick. While breeding is locked there are none.
  const echo = view?.locked ? undefined : view?.echoes.find(({ id }) => id === echoPick?.id);
  const picked = view?.locked ? [] : picks.filter((id) => creatures?.some((creature) => creature.id === id)).slice(0, echo ? PARENTS - 1 : PARENTS);
  const [firstId, secondId] = picked;
  const eggPair: PairAsked | null = !firstId ? null : echo ? (echoPick?.part ? { firstId, echo: { id: echo.id, part: echoPick.part } } : null) : secondId ? { firstId, secondId } : null;
  const food = foodThatCan(chosenFood, creatures ?? [], picked);
  const pair = useQuery(api.breeding.pair, eggPair ?? "skip");
  const preview = useQuery(api.breeding.preview, eggPair && pair?.mayBreed ? eggAsked(eggPair, food, gold) : "skip");
  const choosing = Boolean(preview && mustChooseGold(preview));
  const startBreeding = useMutation(api.breeding.start);
  const collectEgg = useMutation(api.breeding.collect);
  const rushEgg = useMutation(api.breeding.rushHatch);
  const { message, run } = useAction();
  const [sending, setSending] = useState(false);
  /** Who just came out of an egg. */
  const [hatchedId, setHatchedId] = useState<CreatureId | null>(null);
  /** The creature whose rare skill is being decided on. */
  const [askedId, setAsked] = useState<CreatureId | null>(null);
  const now = useClock(CLOCK_STEP);
  if (!view || !creatures) return <Loading />;

  const send = (action: () => Promise<string>) => {
    setSending(true);
    setRefused(null);
    void run(async () => {
      try {
        return await action();
      } finally {
        setSending(false);
      }
    });
  };
  const start = () => {
    if (!eggPair) return;
    setLosing(false);
    send(async () => {
      const egg = await startBreeding(eggAsked(eggPair, food, gold));
      setPicks([]);
      setEchoPick(null);
      setGold([]);
      setFood(NO_FOOD);
      setOpen(egg.nest);
      return `Breeding has started. The egg is in nest ${egg.nest}.`;
    });
  };
  const collect = (egg: NestEgg) =>
    send(async () => {
      const born = await collectEgg({ eggId: egg.id });
      setHatchedId(born.creatureId);
      return hatchedWords(born);
    });

  const rush = (egg: NestEgg) =>
    send(async () => {
      await rushEgg({ eggId: egg.id });
      return "The egg is ready. Collect it from its nest.";
    });

  const breedsLeft = (id: CreatureId) => view.creatures.find((counted) => counted.id === id)?.breedsLeft;
  const bred = (id: CreatureId) => {
    const left = breedsLeft(id);
    return left === undefined ? undefined : view.breedsPerCreature - left;
  };
  /** An echo has the second place of the pair, so next to it there is room for one. */
  const whyNotHere = (creature: OwnCreature) => whyNot(creature, breedsLeft(creature.id), picked, view) ?? (echo && picked.length > 0 && !picked.includes(creature.id) ? TWO_PICKED : null);
  const pressEcho = (id: EchoPick["id"]) => {
    const room = echoPick?.id === id || picked.length < PARENTS;
    setRefused(room ? null : TWO_PICKED);
    if (!room) return;
    setEchoPick(echoPick?.id === id ? null : { id });
    setGold([]);
  };
  const press = (creature: OwnCreature) => {
    const reason = whyNotHere(creature);
    setRefused(reason);
    if (reason !== null) return;
    setPicks(picksAfterPress(picked, creature.id));
    setGold([]);
  };
  const [first, second] = picked.map((id) => creatures.find((creature) => creature.id === id));
  const full = eggPair !== null;
  const ultra = echo?.ultras.find(({ part }) => part === echoPick?.part);
  const next =
    creatures.length === 0
      ? "You do not own any creatures yet."
      : creatures.length < PARENTS
        ? NEEDS_TWO
        : full
          ? pair
            ? pair.reason
            : "Checking this pair…"
          : echo
            ? picked.length === 0
              ? "Pick a creature for the echo."
              : "Choose an ultra skill."
          : picked.length === 0
            ? "Pick two creatures."
            : "Pick one more.";
  // While eggs can be rushed, the first that waits is open from the start: the button for it stands there.
  const waiting = view.rushHatch ? view.nests.find(({ egg }) => egg && egg.pausedWithLeft === null && !hasHatched(egg.hatchesAt, now))?.nest : undefined;
  const reading = open ?? waiting;
  const openEgg = view.nests.find(({ nest }) => nest === reading)?.egg;
  const hatched = creatures.find(({ id }) => id === hatchedId);
  const asked = creatures.find(({ id }) => id === askedId);
  // A rare skill waits on its creature until the player says what to do with it.
  const undecided = creatures.find(({ rareOffer }) => rareOffer);

  return (
    <>
      <div className="anc-sheet anc-breed">
        <BreedingScreenStyles />
        <FeedEggStyles />
        <section className="anc-breed__pair" aria-label="Your pair">
          <Parent creature={first} bred={first && bred(first.id)} most={view.breedsPerCreature} onPress={() => first && press(first)} onFamily={() => first && onFamily(first.id)} />
          <div className={cx("anc-breed__middle", !(full && pair?.mayBreed) && "anc-breed__middle--waiting")}>
            <Egg />
            {full && pair && pair.hatchHours !== null && <b title={durationWords(pair.hatchHours * HOUR_MS)}>{shortDuration(pair.hatchHours * HOUR_MS)}</b>}
            {full && pair && pair.mutationChance !== null && <span className="anc-quiet">Mutation: {pair.mutationChance.toLowerCase()}</span>}
            {full && pair && pair.mutationChance !== null && (
              <Button size="small" aria-label="What could hatch" aria-haspopup="dialog" onClick={() => setChances(true)}>
                Chances
              </Button>
            )}
            {full && pair?.mayBreed && creatures.length > PARENTS && (
              <Button size="small" aria-label="Feed the egg" aria-haspopup="dialog" onClick={() => setFeeding(true)}>
                {food.fed.length > 0 ? `Fed ${food.fed.length}` : "Feed"}
              </Button>
            )}
          </div>
          {echo ? (
            <EchoParent
              echo={echo}
              part={echoPick?.part}
              onPress={() => pressEcho(echo.id)}
              onPart={(part) => {
                setEchoPick({ id: echo.id, part });
                setGold([]);
                setFood(NO_FOOD);
                setRefused(null);
              }}
            />
          ) : (
            <Parent creature={second} bred={second && bred(second.id)} most={view.breedsPerCreature} left onPress={() => second && press(second)} onFamily={() => second && onFamily(second.id)} />
          )}
          <p className="anc-breed__say" role="status">
            {view.locked ? message : (refused ?? message ?? (next || (ultra ? `${ultra.skill.name}: ${ultra.skill.description ?? ""}` : next)))}
          </p>
          <Button variant="primary" className="anc-breed__go" disabled={!full || !pair?.mayBreed || sending} onClick={() => (choosing ? setChances(true) : food.fed.length > 0 ? setLosing(true) : start())}>
            {view.locked ? (
              <>
                <CorePixelIcon name="lock" scale={1} /> {view.locked.replace(/\.$/, "")}
              </>
            ) : choosing ? (
              "Choose gold parts"
            ) : (
              <>
                Breed <PixelIcon name="energy" scale={1} /> <span className="anc-breed__cost">{pair?.energyCost ?? view.energyCost}</span>
              </>
            )}
          </Button>
        </section>

        <section className="anc-breed__side">
          <h2 className="anc-orn">Your creatures</h2>
          <div className="anc-five anc-breed__creatures">
            {view.echoes.map((one) => (
              <button key={one.id} type="button" className="anc-facebtn" aria-label={`Echo, ${one.eggsLeft} of ${one.mostEggs} eggs left`} aria-pressed={one.id === echo?.id} disabled={sending || view.locked !== null} onClick={() => pressEcho(one.id)}>
                <EchoFace echo={one} mark={`${one.eggsLeft}/${one.mostEggs}`} />
              </button>
            ))}
            {fill(creatures, ACROSS * ROWS - view.echoes.length).map((creature, place) => {
              if (!creature) return <CreatureFace key={place} />;
              const times = bred(creature.id);
              const reason = whyNotHere(creature);
              return (
                <button
                  key={creature.id}
                  type="button"
                  className="anc-facebtn"
                  aria-label={`${creatureName(creature)}${times === undefined ? "" : `, bred ${times} of ${view.breedsPerCreature} times`}`}
                  aria-pressed={picked.includes(creature.id)}
                  aria-disabled={reason !== null}
                  data-gray={(reason !== null && reason !== TWO_PICKED) || undefined}
                  disabled={sending}
                  onClick={() => press(creature)}
                >
                  <CreatureFace creature={creature} mark={times === undefined ? null : `${times}/${view.breedsPerCreature}`} />
                </button>
              );
            })}
          </div>
          {undecided && !hatched && (
            <Button size="small" aria-haspopup="dialog" onClick={() => setAsked(undecided.id)}>
              A rare skill is waiting
            </Button>
          )}
          <h2 className="anc-orn">Nests</h2>
          <div className="anc-five anc-breed__nests">
            {view.nests.map(({ nest, egg }) => {
              if (!egg) return <span key={nest} className="anc-nest" role="img" aria-label={`Nest ${nest}: empty`} />;
              const paused = egg.pausedWithLeft !== null;
              const ready = !paused && hasHatched(egg.hatchesAt, now);
              return (
                <button
                  key={nest}
                  type="button"
                  className={cx("anc-nest anc-nest--egg", ready && "anc-nest--ready", paused && "anc-nest--paused")}
                  aria-label={ready ? `Collect the egg in nest ${nest}` : `Nest ${nest}: ${eggWords(egg, now)}`}
                  aria-pressed={ready ? undefined : reading === nest}
                  disabled={ready && sending}
                  onClick={() => (ready ? collect(egg) : setOpen(open === nest ? null : nest))}
                >
                  <Egg cracked={ready} />
                  <span>{ready ? "Collect" : nestTime(egg.pausedWithLeft ?? egg.hatchesAt - now)}</span>
                </button>
              );
            })}
          </div>
          <div className="anc-breed__egg">
            <p className="anc-quiet">{openEgg && eggWords(openEgg, now)}</p>
            {view.rushHatch && openEgg && openEgg.pausedWithLeft === null && !hasHatched(openEgg.hatchesAt, now) && (
              <Button size="small" className="anc-breed__rush" disabled={sending} onClick={() => rush(openEgg)}>
                Rush hatch <small>Test</small>
              </Button>
            )}
          </div>
        </section>
      </div>
      {hatched && <HatchedCreature key={hatched.id} creature={hatched} onFamily={() => onFamily(hatched.id)} onClose={() => setHatchedId(null)} />}
      {chances && eggPair && first && (second || echo) && <EggPreview pair={eggPair} first={first} second={second} echo={echo} food={food} gold={gold} onGold={setGold} mutation={pair?.mutationChance} onClose={() => setChances(false)} />}
      {feeding && eggPair && <FeedEgg pair={eggPair} creatures={creatures} food={food} gold={gold} onFood={setFood} onClose={() => setFeeding(false)} />}
      {losing && eggPair && <LoseThem food={food} creatures={creatures} sending={sending} onYes={start} onClose={() => setLosing(false)} />}
      {asked && !hatched && <WhoHatched key={asked.id} creature={asked} onFamily={() => onFamily(asked.id)} onClose={() => setAsked(null)} />}
    </>
  );
}
