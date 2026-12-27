import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { WORLD_SIZE, type Cell } from "../../../../packages/contracts/src/index.ts";
import { sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import { Badge, Button, Card } from "../ui-kit";
import { Grid } from "./Grid";
import { useAction } from "./useAction";
import { when } from "./when";

/** The world of regions. Pressing one shows its maps. Plain on purpose; Jasper styles it later. */
export function WorldMapCard() {
  const world = useQuery(api.walk.worldMap);
  // In a draft or a match the map card says why nobody can walk, and no travel is offered here either.
  const inContest = Boolean(useQuery(api.walk.here)?.contest);
  const [chosen, setChosen] = useState<string | null>(null);
  const travel = useMutation(api.walk.travel);
  const [going, setGoing] = useState<{ region: Cell; map: Cell; cost: number } | null>(null);
  const { message, run } = useAction();
  if (!world) return <Card title="The world">Loading…</Card>;

  const current = world.regions.find((region) => sameCell(region.cell, world.at.region))!;
  const shown = world.regions.find((region) => region.id === chosen) ?? current;
  const cells = Array.from({ length: WORLD_SIZE.regions ** 2 }, (_, i) => ({
    x: i % WORLD_SIZE.regions,
    y: Math.floor(i / WORLD_SIZE.regions),
  }));
  return (
    <Card title="The world">
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${WORLD_SIZE.regions}, minmax(0, 1fr))`, gap: 4 }}>
        {cells.map((cell) => {
          const region = world.regions.find((r) => sameCell(r.cell, cell));
          if (!region) {
            return (
              <Button key={`${cell.x},${cell.y}`} disabled>
                Later
              </Button>
            );
          }
          return (
            <Button key={region.id} aria-pressed={region === shown} onClick={() => {
                setChosen(region.id);
                setGoing(null);
              }}>
              {region.label}
              {region === current ? " ●" : ""} ({region.open ? "open" : "locked"})
            </Button>
          );
        })}
      </div>
      <h3>
        {shown.label} <Badge tone={shown.open ? "neutral" : "locked"}>{shown.open ? "Open" : "Locked"}</Badge>
      </h3>
      {shown.closedUntil !== null && (
        <p>
          Closed to you until {when.format(shown.closedUntil)}, because you removed a task while you were here.
        </p>
      )}
      {!shown.open && shown.gate && (
        <p>
          {shown.closedUntil === null ? "Opens" : "After that it opens"} at total level {shown.gate.level}
          {shown.gate.bossBeaten ? "." : ", after you beat the boss that guards it."}
        </p>
      )}
      <Grid
        size={WORLD_SIZE.maps}
        tile="minmax(0, 80px)"
        label={`${shown.label} has ${shown.maps.length} maps. You have been to ${shown.maps.filter((m) => m.visited).length}.`}
        cell={(at) => {
          if (shown === current && sameCell(at, world.at.map)) return "●";
          const map = shown.maps.find((m) => sameCell(m.map, at))!;
          return map.visited ? (map.boss ? "Boss" : "Seen") : "?";
        }}
      />
      <p>● you, ? not visited yet.</p>
      {shown !== current && shown.open && <p>Walk there through the middle row of maps, or travel to a map you have seen.</p>}
      <p role="status">{message}</p>
      {inContest ? null : going ? (
        <p>
          Travel to map {going.map.x + 1}, {going.map.y + 1} of {shown.label} for {going.cost} energy?{" "}
          <Button
            variant="primary"
            onClick={() => {
              const { region, map } = going;
              setGoing(null);
              void run(async () => void (await travel({ region, map })));
            }}
          >
            Travel
          </Button>{" "}
          <Button onClick={() => setGoing(null)}>Stay here</Button>
        </p>
      ) : (
        shown.maps.map(
          ({ map, travelCost }) =>
            travelCost !== null && (
              <span key={`${map.x},${map.y}`}>
                <Button size="small" onClick={() => setGoing({ region: shown.cell, map, cost: travelCost })}>
                  Go to map {map.x + 1}, {map.y + 1} ({travelCost} energy)
                </Button>{" "}
              </span>
            ),
        )
      )}
    </Card>
  );
}
