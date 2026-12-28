import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, colors, Loading, PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { BreedingScreenStyles } from "./breedingScreenStyles";
import { ACROSS, fill } from "./collectionView";
import { CreatureFace, CreatureFigure, Dots, shortName, type OwnCreature } from "./CreatureLook";
import { CorePixelIcon } from "./coreScreenStyles";
import { creatureName } from "./creatureName";
import { durationWords, hasHatched, hatchWords, HOUR_MS, pausedWords, shortDuration } from "./hatchTime";
import { EggPreview } from "./EggPreview";
import { TreeButton, TreeIcon } from "./TreeButton";
import { useAction } from "./useAction";
import { useClock } from "./useSending";

type View = NonNullable<FunctionReturnType<typeof api.breeding.nests>>;
type Egg = NonNullable<View["nests"][number]["egg"]>;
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
const parentName = (parent: Egg["parents"][number]) => `${creatureName(parent)}${parent.released ? " (released)" : ""}`;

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

/** Everything a nest knows about its egg, in words. */
export const eggWords = (egg: Egg, now: number) =>
  `Egg from ${parentName(egg.parents[0])} and ${parentName(egg.parents[1])}. ${egg.pausedWithLeft === null ? hatchWords(egg.hatchesAt, now) : pausedWords(egg.pausedWithLeft)}.${egg.pausedReason ? ` ${egg.pausedReason}` : ""}`;

/** The pixel egg: speckled while it waits, golden and cracked once it has hatched. */
export function PixelEgg({ hatched = false }: { hatched?: boolean }) {
  return (
    <svg className="anc-egg" viewBox={hatched ? "5 1 22 22" : "9 5 14 18"} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {!hatched && (
        <>
          {/* Warm speckled pixel egg */}
          <rect x="11" y="7" width="10" height="15" fill={colors.ink} />
          <rect x="10" y="9" width="12" height="12" fill={colors.ink} />
          <rect x="13" y="6" width="6" height="2" fill={colors.ink} />
          <rect x="12" y="8" width="8" height="13" fill={colors.parchmentLight} />
          <rect x="11" y="10" width="10" height="10" fill={colors.parchment} />
          <rect x="13" y="8" width="4" height="4" fill={colors.white} />
          {/* Golden egg runes */}
          <rect x="16" y="11" width="3" height="3" fill={colors.sunlight} />
          <rect x="12" y="15" width="3" height="2" fill={colors.sunlightDeep} />
          <rect x="17" y="16" width="2" height="2" fill={colors.moss} />
        </>
      )}

      {hatched && (
        <>
          {/* Radiant golden sparkles above cracked egg */}
          <rect x="15" y="2" width="2" height="4" fill={colors.exGleam} />
          <rect x="14" y="3" width="4" height="2" fill={colors.goldBright} />
          <rect x="7" y="6" width="2" height="2" fill={colors.exGleam} />
          <rect x="23" y="6" width="2" height="2" fill={colors.exGleam} />
          {/* Glowing cracked golden shell */}
          <rect x="11" y="8" width="10" height="14" fill={colors.ink} />
          <rect x="10" y="10" width="12" height="11" fill={colors.ink} />
          <rect x="12" y="9" width="8" height="12" fill={colors.goldBright} />
          <rect x="11" y="11" width="10" height="9" fill={colors.sunlight} />
          <rect x="13" y="9" width="4" height="3" fill={colors.white} />
          {/* Zigzag hatch crack */}
          <rect x="11" y="14" width="2" height="1" fill={colors.ink} />
          <rect x="13" y="13" width="2" height="1" fill={colors.ink} />
          <rect x="15" y="15" width="2" height="1" fill={colors.ink} />
          <rect x="17" y="13" width="2" height="1" fill={colors.ink} />
          <rect x="19" y="14" width="2" height="1" fill={colors.ink} />
          <rect x="13" y="14" width="2" height="1" fill={colors.white} />
          <rect x="17" y="14" width="2" height="1" fill={colors.white} />
        </>
      )}
    </svg>
  );
}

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
  /** Why the last press on a creature did nothing. */
  const [refused, setRefused] = useState<string | null>(null);
  /** The nest whose egg is being read. */
  const [open, setOpen] = useState(startOpen);
  /** The creature that has just hatched, until something else is pressed. */
  const [hatched, setHatched] = useState<CreatureId | null>(null);
  const [chances, setChances] = useState(false);
  // A creature that has left the collection since it was picked is no longer a pick. While breeding is locked there are none.
  const picked = view?.locked ? [] : picks.filter((id) => creatures?.some((creature) => creature.id === id)).slice(0, PARENTS);
  const [firstId, secondId] = picked;
  const pair = useQuery(api.breeding.pair, firstId && secondId ? { firstId, secondId } : "skip");
  const startBreeding = useMutation(api.breeding.start);
  const collectEgg = useMutation(api.breeding.collect);
  const rushEgg = useMutation(api.breeding.rushHatch);
  const { message, run } = useAction();
  const [sending, setSending] = useState(false);
  const now = useClock(CLOCK_STEP);
  if (!view || !creatures) return <Loading />;

  const send = (action: () => Promise<string>) => {
    setSending(true);
    setRefused(null);
    setHatched(null);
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
      setOpen(egg.nest);
      return `Breeding has started. The egg is in nest ${egg.nest}.`;
    });
  };
  const collect = (egg: Egg) =>
    send(async () => {
      const born = await collectEgg({ eggId: egg.id });
      setHatched(born.creatureId);
      return hatchedWords(born);
    });

  const rush = (egg: Egg) =>
    send(async () => {
      await rushEgg({ eggId: egg.id });
      return "The egg is ready. Collect it from its nest.";
    });

  const breedsLeft = (id: CreatureId) => view.creatures.find((counted) => counted.id === id)?.breedsLeft;
  const bred = (id: CreatureId) => {
    const left = breedsLeft(id);
    return left === undefined ? undefined : view.breedsPerCreature - left;
  };
  const press = (creature: OwnCreature) => {
    const reason = whyNot(creature, breedsLeft(creature.id), picked, view);
    setRefused(reason);
    setHatched(null);
    if (reason === null) setPicks(picksAfterPress(picked, creature.id));
  };
  const [first, second] = picked.map((id) => creatures.find((creature) => creature.id === id));
  const full = picked.length >= PARENTS;
  const next =
    creatures.length === 0
      ? "You do not own any creatures yet."
      : creatures.length < PARENTS
        ? NEEDS_TWO
        : full
          ? pair
            ? pair.reason
            : "Checking this pair…"
          : picked.length === 0
            ? "Pick two creatures."
            : "Pick one more.";
  // While eggs can be rushed, the first that waits is open from the start: the button for it stands there.
  const waiting = view.rushHatch ? view.nests.find(({ egg }) => egg && egg.pausedWithLeft === null && !hasHatched(egg.hatchesAt, now))?.nest : undefined;
  const reading = open ?? waiting;
  const openEgg = view.nests.find(({ nest }) => nest === reading)?.egg;

  return (
    <>
      <div className="anc-sheet anc-breed">
        <BreedingScreenStyles />
        <section className="anc-breed__pair" aria-label="Your pair">
          <Parent creature={first} bred={first && bred(first.id)} most={view.breedsPerCreature} onPress={() => first && press(first)} onFamily={() => first && onFamily(first.id)} />
          <div className={cx("anc-breed__middle", !(full && pair?.mayBreed) && "anc-breed__middle--waiting")}>
            <PixelEgg />
            {full && pair && pair.hatchHours !== null && <b title={durationWords(pair.hatchHours * HOUR_MS)}>{shortDuration(pair.hatchHours * HOUR_MS)}</b>}
            {full && pair && pair.mutationChance !== null && <span className="anc-quiet">Mutation: {pair.mutationChance.toLowerCase()}</span>}
            {full && pair && pair.mutationChance !== null && (
              <Button size="small" aria-label="What could hatch" aria-haspopup="dialog" onClick={() => setChances(true)}>
                Chances
              </Button>
            )}
          </div>
          <Parent creature={second} bred={second && bred(second.id)} most={view.breedsPerCreature} left onPress={() => second && press(second)} onFamily={() => second && onFamily(second.id)} />
          <p className="anc-breed__say" role="status">
            {view.locked ? message : (refused ?? message ?? next)}
          </p>
          {hatched !== null && message !== null && (
            <Button size="small" className="anc-breed__born" onClick={() => onFamily(hatched)}>
              <TreeIcon /> Family tree
            </Button>
          )}
          <Button variant="primary" className="anc-breed__go" disabled={!full || !pair?.mayBreed || sending} onClick={start}>
            {view.locked ? (
              <>
                <CorePixelIcon name="lock" scale={1} /> {view.locked.replace(/\.$/, "")}
              </>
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
            {fill(creatures, ACROSS * ROWS).map((creature, place) => {
              if (!creature) return <CreatureFace key={place} />;
              const times = bred(creature.id);
              const reason = whyNot(creature, breedsLeft(creature.id), picked, view);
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
                  <PixelEgg hatched={ready} />
                  <span>{ready ? "Collect" : shortDuration(egg.pausedWithLeft ?? egg.hatchesAt - now)}</span>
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
      {chances && first && second && <EggPreview first={first} second={second} onClose={() => setChances(false)} />}
    </>
  );
}
