import { useMutation, useQuery } from "convex/react";
import { useEffect } from "react";
import { api } from "../../../../convex/_generated/api";
import { TILE_TYPES, tileAt, WORLD_SIZE } from "../../../../packages/contracts/src/index.ts";
import { neighbour, tilesBeside, type Direction } from "../../../../packages/game-rules/src/walking.ts";
import { mapKey, sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import { Badge, Button, Card } from "../ui-kit";
import { ArrowPad } from "./ArrowPad";
import { BattleScreen, useFightToShow, type FightView } from "./BattleScreen";
import { entryCostWords } from "./battleWords";
import { Grid } from "./Grid";
import { hasPassed } from "./pvpWords";
import { useAction } from "./useAction";
import { useDraftCheck } from "./useDraftCheck";
import { useClock } from "./useSending";
import { WorldMapCard } from "./WorldMapCard";

const KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const RESULTS = {
  win: "You won. You stay where you are.",
  loss: "You lost, and woke up at an entrance of this map.",
};

/** The map the player is on, then the whole world. A fight that can really be fought is shown in their place. */
export function WorldScreen() {
  const { view, leave, show } = useFightToShow();
  if (view) return <BattleScreen view={view} onLeave={leave} />;
  return (
    <>
      <MapCard onBossFight={show} />
      <WorldMapCard />
    </>
  );
}

/**
 * Why the player cannot walk while they are in a draft or a match. A draft ends when a pick's time runs out, but
 * nothing tells the screen, so it asks the server to look then. The arrows come back by themselves when it is over.
 */
function InContest({ reason, pickBy }: { reason: string; pickBy: number | null }) {
  const now = useClock();
  useDraftCheck(pickBy !== null && hasPassed(pickBy, now), now);
  return (
    <p>
      <strong>{reason}</strong>
    </p>
  );
}

/** Walking, with arrow buttons and arrow keys (D-69). Plain on purpose. */
function MapCard({ onBossFight }: { onBossFight: (encounterId: FightView["encounterId"]) => void }) {
  const here = useQuery(api.walk.here);
  // Shows a step inside the map at once and lets the server correct it. A step onto another map waits for the
  // server, because only the server knows what is there.
  const move = useMutation(api.walk.move).withOptimisticUpdate((store, { direction }) => {
    const shown = store.getQuery(api.walk.here, {});
    const position = shown?.canMove && neighbour(shown.position, direction);
    if (!position || mapKey(position) !== mapKey(shown.position)) return;
    const canStand = ({ tile }: typeof position) => tileAt(shown, tile).walk;
    const beside = tilesBeside(shown.position, direction);
    if (canStand(position) && (beside.length === 0 || beside.some(canStand))) store.setQuery(api.walk.here, {}, { ...shown, position, bossOffer: null });
  });
  const fight = useMutation(api.fights.fight);
  const runAway = useMutation(api.fights.runAway);
  const fightBoss = useMutation(api.bossTile.fight);
  const { message, run } = useAction(3);
  const inFight = Boolean(here?.fight);
  const inContest = Boolean(here?.contest);
  const needsTeam = Boolean(here?.needsTeam);

  useEffect(() => {
    if (inFight || inContest || needsTeam) return;
    const onKey = (event: KeyboardEvent) => {
      const direction = KEYS[event.key];
      if (!direction) return;
      event.preventDefault();
      void run(async () => void (await move({ direction })));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inFight, inContest, needsTeam, move, run]);

  if (!here) return <Card>Loading…</Card>;
  const { map, tile } = here.position;
  return (
    <Card title={here.regionLabel}>
      <p>
        <Badge>
          Map {map.x + 1}, {map.y + 1}
        </Badge>{" "}
        <Badge>
          Tile {tile.x + 1}, {tile.y + 1}
        </Badge>{" "}
        <Badge tone="energy">{here.movesLeft} paid moves left</Badge>
      </p>
      <p role="status">{message}</p>
      {here.fight && (
        <>
          <p>
            <strong>A wild creature appears!</strong> Battles are not built yet, so for now fighting always wins.
          </p>
          <p>
            <Button variant="primary" onClick={() => void run(async () => RESULTS[await fight()])}>
              Fight
            </Button>{" "}
            <Button onClick={() => void run(async () => (await runAway(), "You ran away."))}>Run away</Button>
          </p>
        </>
      )}
      {here.bossOffer && (
        <>
          <p>
            <strong>A boss and its escorts are here!</strong> Fight them, or walk on.
          </p>
          <p>{entryCostWords(here.bossOffer)}</p>
          <p>
            <Button
              variant="primary"
              disabled={!here.bossOffer.canPay || here.bossOffer.opensAgainAt !== undefined}
              onClick={() => void run(async () => onBossFight((await fightBoss()).encounterId))}
            >
              Fight
            </Button>
          </p>
        </>
      )}
      {here.contest ? (
        <InContest reason={here.contest.reason} pickBy={here.contest.pickBy} />
      ) : (
        <>
          {here.needsTeam && (
            <p>
              <strong>{here.needsTeam}</strong> You can do that on the Team page.
            </p>
          )}
          <ArrowPad disabled={inFight || needsTeam} onMove={(direction) => void run(async () => void (await move({ direction })))} />
        </>
      )}
      <Grid
        size={WORLD_SIZE.tiles}
        tile="minmax(0, 28px)"
        label={`Map of ${WORLD_SIZE.tiles} by ${WORLD_SIZE.tiles} tiles. You are on tile ${tile.x + 1}, ${tile.y + 1}.`}
        cell={(at) =>
          sameCell(at, tile)
            ? "●"
            : sameCell(at, here.entrance)
              ? "E"
              : here.boss && sameCell(at, here.boss)
                ? "B"
                : here.sideEntrances.some((side) => sameCell(at, side))
                  ? "e"
                  : here.tiles[at.y][at.x]
        }
      />
      <p>● you, E entrance{here.boss ? ", B boss" : ""}.{!here.contest && " Arrow keys work too, except for the corners."}</p>
      <p>
        {Object.entries(TILE_TYPES)
          .map(([symbol, { label, walk }]) => `${symbol} ${label.toLowerCase()}${walk ? "" : " (blocked)"}`)
          .join(", ")}
      </p>
      <p>e is where you can also walk in from the next map. If you lose a fight, you wake up at one of these or at E.</p>
    </Card>
  );
}
