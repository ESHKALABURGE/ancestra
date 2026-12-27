import { useMutation, useQuery } from "convex/react";
import { useEffect } from "react";
import { api } from "../../../../convex/_generated/api";
import { TILE_TYPES, tileAt, WORLD_SIZE } from "../../../../packages/contracts/src/index.ts";
import { neighbour, type Direction } from "../../../../packages/game-rules/src/walking.ts";
import { mapKey, sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import { Badge, Button, Card } from "../ui-kit";
import { Grid } from "./Grid";
import { useAction } from "./useAction";
import { WorldMapCard } from "./WorldMapCard";

const KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};
const DIRECTIONS: [Direction, string][] = [
  ["left", "Left"],
  ["up", "Up"],
  ["down", "Down"],
  ["right", "Right"],
];

const RESULTS = {
  win: "You won. You stay where you are.",
  loss: "You lost, and woke up at the entrance of this map.",
};

/** The map the player is on, then the whole world. */
export function WorldScreen() {
  return (
    <>
      <MapCard />
      <WorldMapCard />
    </>
  );
}

/** Walking, with arrow buttons and arrow keys (D-69). Plain on purpose. */
function MapCard() {
  const here = useQuery(api.walk.here);
  // Shows a step inside the map at once and lets the server correct it. A step onto another map waits for the
  // server, because only the server knows what is there.
  const move = useMutation(api.walk.move).withOptimisticUpdate((store, { direction }) => {
    const shown = store.getQuery(api.walk.here, {});
    const position = shown?.canMove && neighbour(shown.position, direction);
    const sameMap = position && mapKey(position) === mapKey(shown.position);
    if (sameMap && tileAt(shown, position.tile).walk) store.setQuery(api.walk.here, {}, { ...shown, position });
  });
  const fight = useMutation(api.fights.fight);
  const runAway = useMutation(api.fights.runAway);
  const { message, run } = useAction(3);
  const inFight = Boolean(here?.fight);

  useEffect(() => {
    if (inFight) return;
    const onKey = (event: KeyboardEvent) => {
      const direction = KEYS[event.key];
      if (!direction) return;
      event.preventDefault();
      void run(async () => void (await move({ direction })));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inFight, move, run]);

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
      <p>
        {DIRECTIONS.map(([direction, label]) => (
          <span key={direction}>
            <Button disabled={inFight} onClick={() => void run(async () => void (await move({ direction })))}>
              {label}
            </Button>{" "}
          </span>
        ))}
      </p>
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
                : here.tiles[at.y][at.x]
        }
      />
      <p>● you, E entrance{here.boss ? ", B boss" : ""}. Arrow keys work too.</p>
      <p>
        {Object.entries(TILE_TYPES)
          .map(([symbol, { label, walk }]) => `${symbol} ${label.toLowerCase()}${walk ? "" : " (blocked)"}`)
          .join(", ")}
      </p>
    </Card>
  );
}
