import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card, colors, CreatureAvatar, CreatureSprite, PixelIcon } from "../ui-kit";
import { resolveBreedingCreatureParts, useBreedingScreenStyles } from "./breedingScreenStyles";
import { ORIGIN_NAMES } from "./CollectionScreen";
import { creatureName } from "./creatureName";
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

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

/** A share from 0 to 1 as a whole percent: 0.8 is "80%". */
const percent = (share: number) => `${Math.round(share * 100)}%`;
const parentName = (parent: Egg["parents"][number]) => `${creatureName(parent)}${parent.released ? " (released)" : ""}`;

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

/** Crisp 16-bit pixel illustration for an incubator nest slot (empty, incubating egg, or hatched golden egg). */
function PixelNestEggSvg({ state }: { state: "empty" | "incubating" | "hatched" }) {
  const ink = colors.ink;
  return (
    <svg
      className="anc-brd-nest__egg"
      width="64"
      height="64"
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {/* Woven sunlit straw nest bowl */}
      <rect x="4" y="22" width="24" height="6" fill={ink} />
      <rect x="6" y="20" width="20" height="8" fill={ink} />
      <rect x="5" y="23" width="22" height="4" fill={colors.timber} />
      <rect x="7" y="21" width="18" height="4" fill={colors.timberLight} />
      <rect x="9" y="22" width="14" height="2" fill={colors.parchmentDeep} />
      <rect x="7" y="25" width="6" height="1" fill={colors.timberDark} />
      <rect x="17" y="24" width="7" height="1" fill={colors.timberDark} />

      {state === "incubating" && (
        <>
          {/* Warm speckled pixel egg */}
          <rect x="11" y="7" width="10" height="15" fill={ink} />
          <rect x="10" y="9" width="12" height="12" fill={ink} />
          <rect x="13" y="6" width="6" height="2" fill={ink} />
          <rect x="12" y="8" width="8" height="13" fill={colors.parchmentLight} />
          <rect x="11" y="10" width="10" height="10" fill={colors.parchment} />
          <rect x="13" y="8" width="4" height="4" fill={colors.white} />
          {/* Golden egg runes */}
          <rect x="16" y="11" width="3" height="3" fill={colors.sunlight} />
          <rect x="12" y="15" width="3" height="2" fill={colors.sunlightDeep} />
          <rect x="17" y="16" width="2" height="2" fill={colors.moss} />
        </>
      )}

      {state === "hatched" && (
        <>
          {/* Radiant golden sparkles above cracked egg */}
          <rect x="15" y="2" width="2" height="4" fill={colors.exGleam} />
          <rect x="14" y="3" width="4" height="2" fill={colors.goldBright} />
          <rect x="7" y="6" width="2" height="2" fill={colors.exGleam} />
          <rect x="23" y="6" width="2" height="2" fill={colors.exGleam} />
          {/* Glowing cracked golden shell */}
          <rect x="11" y="8" width="10" height="14" fill={ink} />
          <rect x="10" y="10" width="12" height="11" fill={ink} />
          <rect x="12" y="9" width="8" height="12" fill={colors.goldBright} />
          <rect x="11" y="11" width="10" height="9" fill={colors.sunlight} />
          <rect x="13" y="9" width="4" height="3" fill={colors.white} />
          {/* Zigzag hatch crack */}
          <rect x="11" y="14" width="2" height="1" fill={ink} />
          <rect x="13" y="13" width="2" height="1" fill={ink} />
          <rect x="15" y="15" width="2" height="1" fill={ink} />
          <rect x="17" y="13" width="2" height="1" fill={ink} />
          <rect x="19" y="14" width="2" height="1" fill={ink} />
          <rect x="13" y="14" width="2" height="1" fill={colors.white} />
          <rect x="17" y="14" width="2" height="1" fill={colors.white} />
        </>
      )}
    </svg>
  );
}

/**
 * Daylight Shrine Sunlit Nest Incubator & Genetic Pairing Shrine (#117).
 * Every cost, hatch time, mutation chance, and eligibility reason comes from the server.
 */
export function BreedingScreen({ startWith = [] }: { startWith?: CreatureId[] }) {
  useBreedingScreenStyles();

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
  const mutationTone = pair?.mutationChance?.toLowerCase() ?? "";
  const firstHasEx = parents[0]?.parts.some((part) => part.ex) ?? false;
  const secondHasEx = parents[1]?.parts.some((part) => part.ex) ?? false;

  return (
    <div className="anc-brd-shell">
      <p role="status">{message}</p>
      <Card title="Your nests" className="anc-brd-nests">
        <p className="anc-brd-nests-head">
          <PixelIcon name="sparkle" scale={1} />
          <span>Free nests: {view.freeNests}</span>
        </p>
        <div className="anc-brd-nest-grid">
          {view.nests.map(({ nest, egg }) => {
            const paused = egg !== null && egg.pausedWithLeft !== null;
            const ready = egg !== null && !paused && hasHatched(egg.hatchesAt, now);
            const nestState = !egg ? "empty" : paused ? "paused" : ready ? "hatched" : "incubating";
            const eggVisual = !egg ? "empty" : ready ? "hatched" : "incubating";
            return (
              <div key={nest} className={cx("anc-brd-nest", `anc-brd-nest--${nestState}`)}>
                <PixelNestEggSvg state={eggVisual} />
                <p className="anc-brd-nest__text">
                  <span>
                    <strong>Nest {nest}:</strong>{" "}
                    {egg ? (
                      <>
                        Egg from {parentName(egg.parents[0])} and {parentName(egg.parents[1])}.{" "}
                        {egg.pausedWithLeft === null ? hatchWords(egg.hatchesAt, now) : pausedWords(egg.pausedWithLeft)}. {egg.pausedReason}{" "}
                      </>
                    ) : (
                      "Empty."
                    )}
                  </span>
                  {egg && ready && (
                    <Button
                      variant="primary"
                      size="small"
                      disabled={sending}
                      aria-label={`Collect the egg in nest ${nest}`}
                      onClick={() => collect(egg)}
                    >
                      Collect
                    </Button>
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Your pair" tone="highlight" className="anc-brd-pair">
        <div className="anc-brd-pedestal">
          <div
            className={cx(
              "anc-brd-pedestal__slot",
              !parents[0] && "anc-brd-pedestal__slot--empty",
              firstHasEx && "anc-brd-pedestal__slot--ex",
            )}
            data-has-ex={firstHasEx ? "true" : undefined}
          >
            {firstHasEx && (
              <span className="anc-brd-pedestal__ex-gem" title="Has EX gene" aria-hidden="true">
                <PixelIcon name="sparkle" scale={1} />
              </span>
            )}
            {parents[0] ? (
              <CreatureSprite
                classId={parents[0].readable ? parents[0].classId : "wanderyn"}
                parts={resolveBreedingCreatureParts(parents[0].readable ? parents[0].classId : "wanderyn", parents[0].parts)}
                facing="right"
                scale={2}
                animate="idle"
                showShadow={false}
                label={creatureName(parents[0])}
                className="anc-brd-pedestal__sprite"
              />
            ) : (
              <span className="anc-brd-pedestal__rune" aria-hidden="true" />
            )}
          </div>
          <span
            className={cx("anc-brd-pedestal__crest", full && pair?.mayBreed && "anc-brd-pedestal__crest--ready")}
            aria-hidden="true"
          >
            <PixelIcon name="sparkle" scale={2} />
          </span>
          <div
            className={cx(
              "anc-brd-pedestal__slot",
              !parents[1] && "anc-brd-pedestal__slot--empty",
              secondHasEx && "anc-brd-pedestal__slot--ex",
            )}
            data-has-ex={secondHasEx ? "true" : undefined}
          >
            {secondHasEx && (
              <span className="anc-brd-pedestal__ex-gem" title="Has EX gene" aria-hidden="true">
                <PixelIcon name="sparkle" scale={1} />
              </span>
            )}
            {parents[1] ? (
              <CreatureSprite
                classId={parents[1].readable ? parents[1].classId : "wanderyn"}
                parts={resolveBreedingCreatureParts(parents[1].readable ? parents[1].classId : "wanderyn", parents[1].parts)}
                facing="left"
                scale={2}
                animate="idle"
                showShadow={false}
                label={creatureName(parents[1])}
                className="anc-brd-pedestal__sprite"
              />
            ) : (
              <span className="anc-brd-pedestal__rune" aria-hidden="true" />
            )}
          </div>
        </div>

        {view.locked && (
          <p className="anc-brd-pair__reason anc-brd-pair__locked">
            {view.locked} Your total level is {me.totalLevel}.
          </p>
        )}
        {!view.locked && parents.length === 0 && <p className="anc-brd-pair__summary">Pick two creatures below to breed them.</p>}
        {parents.length === 1 && <p className="anc-brd-pair__summary">First parent: {creatureName(parents[0])}. Pick one more below.</p>}
        {parents.length === PARENTS && (
          <p className="anc-brd-pair__summary">
            Parents: {creatureName(parents[0])} and {creatureName(parents[1])}.
          </p>
        )}

        <p className="anc-brd-pair__cost">
          An egg costs {pair?.energyCost ?? view.energyCost} energy, paid when you start and not given back. You have {me.energy}{" "}
          energy.
        </p>

        {full && !pair && <p className="anc-brd-picker-note">Checking this pair…</p>}

        {full && pair && (
          <>
            {(pair.hatchHours !== null || pair.mutationChance !== null) && (
              <div className="anc-brd-pair__runes">
                {pair.hatchHours !== null && (
                  <p className="anc-brd-rune">
                    <PixelIcon name="region" scale={1} />
                    <span>Hatch time: {durationWords(pair.hatchHours * HOUR_MS)}.</span>
                  </p>
                )}
                {pair.mutationChance !== null && (
                  <p className={cx("anc-brd-rune", mutationTone && `anc-brd-rune--${mutationTone}`)}>
                    <PixelIcon name="sparkle" scale={1} />
                    <span>Mutation chance: {pair.mutationChance}.</span>
                  </p>
                )}
              </div>
            )}
            {pair.reason !== null && <p className="anc-brd-pair__reason">{pair.reason}</p>}
            <p className="anc-brd-pair__action">
              <Button variant="primary" disabled={!pair.mayBreed || sending} onClick={start}>
                Start breeding
              </Button>
            </p>
          </>
        )}
      </Card>
      <Card title="Choose two parents" className="anc-brd-roster">
        {creatures.length === 0 && <p className="anc-brd-picker-note">You do not own any creatures yet.</p>}
        {creatures.length === 1 && <p className="anc-brd-picker-note">{NEEDS_TWO}</p>}
        {full && <p className="anc-brd-picker-note">{TWO_PICKED}</p>}
        <div className="anc-brd-picker-grid">
          {creatures.map((creature) => {
            const place = picked.indexOf(creature.id) + 1;
            const breeds = view.creatures.find((counted) => counted.id === creature.id)?.breedsLeft;
            const creatureClassId = creature.readable ? creature.classId : "wanderyn";
            const spriteParts = resolveBreedingCreatureParts(creatureClassId, creature.parts);
            const hasEx = creature.parts.some((part) => part.ex);

            return (
              <div
                key={creature.id}
                className={cx(
                  "anc-brd-picker-card",
                  place > 0 && "anc-brd-picker-card--picked",
                  hasEx && "anc-brd-picker-card--ex",
                  (breeds === 0 || view.locked !== null) && "anc-brd-picker-card--spent",
                )}
                data-has-ex={hasEx ? "true" : undefined}
              >
                <CreatureAvatar
                  classId={creatureClassId}
                  parts={spriteParts}
                  facing="right"
                  size="md"
                  active={place > 0}
                  defeated={breeds === 0}
                  hasEx={hasEx}
                  label={creatureName(creature)}
                />
                <p className="anc-brd-picker-card__body">
                  <strong>{creatureName(creature)}</strong> <Badge>{ORIGIN_NAMES[creature.origin]}</Badge>{" "}
                  {creature.locked && <Badge tone="locked">Locked</Badge>}{" "}
                  {creature.teamPosition !== null && <Badge>In your team, place {creature.teamPosition}</Badge>}{" "}
                  {creature.readable
                    ? `Purity ${percent(creature.purity)} (${creature.matchingParts} of ${creature.parts.length} parts).`
                    : "Its class cannot be shown until its missing skill is back."}{" "}
                  {breeds !== undefined && (
                    <>
                      <span className="anc-brd-pips" aria-hidden="true">
                        {Array.from({ length: view.breedsPerCreature }, (_, index) => (
                          <span key={index} className={cx("anc-brd-pip", index < breeds && "anc-brd-pip--lit")} />
                        ))}
                      </span>{" "}
                      {breeds > 0
                        ? `${breeds} of ${view.breedsPerCreature} breeds left.`
                        : `0 of ${view.breedsPerCreature} breeds left, so it cannot be a parent again.`}
                    </>
                  )}{" "}
                  {creature.locked}{" "}
                  {place > 0 && <Badge tone="info">Parent {place}</Badge>}{" "}
                  <Button
                    variant={place > 0 ? "secondary" : "primary"}
                    size="small"
                    disabled={sending || view.locked !== null || (place === 0 && (full || breeds === 0 || creature.locked !== null))}
                    onClick={() => setPicks(picksAfterPress(picked, creature.id))}
                  >
                    {place > 0 ? "Unpick" : "Pick as parent"}
                  </Button>
                </p>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
