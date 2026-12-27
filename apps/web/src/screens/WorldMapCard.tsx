import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { WORLD_SIZE, type Cell } from "../../../../packages/contracts/src/index.ts";
import { sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import { Badge, Button, Card, PixelIcon } from "../ui-kit";
import { Grid } from "./Grid";
import { useAction } from "./useAction";
import { BIOME_META, PLAYER_SPRITE_SRC, resolveBiomeId, tileImageSrc } from "./worldScreenStyles";

export interface WorldMapCardProps {
  /** Renders without the outer Card chrome when mounted inside the floating in-world Island Atlas overlay. */
  embedded?: boolean;
  /** Optional callback invoked after a fast-travel mutation completes cleanly. */
  onTraveled?: () => void;
}

/** One-island Cartographer's Atlas: 3x3 region chart, 3x3 visited-map mini-grid, and fast-travel routes (#95, #294). */
export function WorldMapCard({ embedded = false, onTraveled }: WorldMapCardProps = {}) {
  const world = useQuery(api.walk.worldMap);
  const [chosen, setChosen] = useState<string | null>(null);
  const travel = useMutation(api.walk.travel);
  const [going, setGoing] = useState<{ region: Cell; map: Cell; cost: number } | null>(null);
  const { message, run } = useAction();

  if (!world) {
    const loading = (
      <p className="anc-world-loading">
        <PixelIcon name="world" scale={2} />
        <span>Loading…</span>
      </p>
    );
    return embedded ? loading : <Card title="The world">{loading}</Card>;
  }

  const current = world.regions.find((region) => sameCell(region.cell, world.at.region))!;
  const shown = world.regions.find((region) => region.id === chosen) ?? current;
  const shownBiome = resolveBiomeId({
    regionId: shown.id,
    regionLabel: shown.label,
    regionCell: shown.cell,
  });
  const shownMeta = BIOME_META[shownBiome];
  const visitedCount = shown.maps.filter((m) => m.visited).length;
  const travelOptions = shown.maps.filter((entry) => entry.travelCost !== null);

  const cells = Array.from({ length: WORLD_SIZE.regions ** 2 }, (_, i) => ({
    x: i % WORLD_SIZE.regions,
    y: Math.floor(i / WORLD_SIZE.regions),
  }));

  const content = (
    <div className="anc-atlas-layout">
        <div className="anc-atlas-chart">
          <div className="anc-atlas-chart__head">
            <span className="anc-atlas-chart__caption">Island Cartographer&apos;s Atlas</span>
            <span className="anc-atlas-chart__compass" aria-hidden="true">
              N ↑
            </span>
          </div>
          <div className="anc-atlas-grid">
            {cells.map((cell) => {
              const region = world.regions.find((r) => sameCell(r.cell, cell));
              if (!region) {
                return (
                  <Button key={`${cell.x},${cell.y}`} disabled className="anc-atlas-cell anc-atlas-cell--uncharted">
                    Later
                  </Button>
                );
              }
              const biome = resolveBiomeId({
                regionId: region.id,
                regionLabel: region.label,
                regionCell: region.cell,
              });
              const meta = BIOME_META[biome];
              const isCurrent = region === current;
              return (
                <Button
                  key={region.id}
                  aria-pressed={region === shown}
                  className={`anc-atlas-cell anc-atlas-cell--${biome}`}
                  onClick={() => {
                    setChosen(region.id);
                    setGoing(null);
                  }}
                >
                  <span className="anc-atlas-cell__top">
                    <img
                      src={tileImageSrc(biome, region.open ? "open" : "landmark")}
                      alt=""
                      aria-hidden="true"
                      className="anc-atlas-cell__thumb"
                    />
                    <span
                      className={
                        region.open
                          ? "anc-atlas-cell__seal anc-atlas-cell__seal--open"
                          : "anc-atlas-cell__seal anc-atlas-cell__seal--locked"
                      }
                    >
                      ({region.open ? "open" : "locked"})
                    </span>
                  </span>
                  <span className="anc-atlas-cell__name">
                    {region.label}
                    {isCurrent && <span className="anc-atlas-cell__you"> ●</span>}
                  </span>
                  {region.label.trim().toLowerCase() !== meta.islandTitle.trim().toLowerCase() && (
                    <span className="anc-atlas-cell__sub">{meta.islandTitle}</span>
                  )}
                </Button>
              );
            })}
          </div>
        </div>

        <div className="anc-atlas-dossier">
          <div className="anc-atlas-dossier__header">
            <h3 className="anc-atlas-dossier__title">
              <span>{shown.label}</span>{" "}
              <Badge tone={shown.open ? "success" : "locked"}>{shown.open ? "Open" : "Locked"}</Badge>
            </h3>
            <span className="anc-atlas-dossier__biome">
              {shownMeta.islandTitle} · {visitedCount}/{shown.maps.length} charted
            </span>
          </div>

          {!shown.open && shown.gate && (
            <p className="anc-atlas-gate">
              <PixelIcon name="mystery" scale={2} />
              <span>
                Opens at total level {shown.gate.level}
                {shown.gate.bossBeaten ? "." : ", after you beat the boss that guards it."}
              </span>
            </p>
          )}

          <div className="anc-minimap-frame">
            <Grid
              size={WORLD_SIZE.maps}
              tile="minmax(0, 1fr)"
              className="anc-minimap-grid"
              label={`${shown.label} has ${shown.maps.length} maps. You have been to ${visitedCount}.`}
              renderCell={(at) => {
                const isHere = shown === current && sameCell(at, world.at.map);
                const map = shown.maps.find((m) => sameCell(m.map, at))!;
                const coord = `${at.x + 1},${at.y + 1}`;

                if (isHere) {
                  return (
                    <span className="anc-minimap-cell anc-minimap-cell--current">
                      <img
                        src={tileImageSrc(shownBiome, map.boss ? "landmark" : "open")}
                        alt=""
                        aria-hidden="true"
                        className="anc-minimap-cell__bg"
                      />
                      <span className="anc-minimap-cell__coord" aria-hidden="true">
                        {coord}
                      </span>
                      <span className="anc-minimap-cell__scrim">
                        <img
                          src={PLAYER_SPRITE_SRC}
                          alt=""
                          aria-hidden="true"
                          className="anc-minimap-cell__sprite"
                        />
                        <span>●</span>
                      </span>
                    </span>
                  );
                }

                if (map.visited && map.boss) {
                  return (
                    <span className="anc-minimap-cell anc-minimap-cell--boss">
                      <img
                        src={tileImageSrc(shownBiome, "landmark")}
                        alt=""
                        aria-hidden="true"
                        className="anc-minimap-cell__bg"
                      />
                      <span className="anc-minimap-cell__coord" aria-hidden="true">
                        {coord}
                      </span>
                      <span className="anc-minimap-cell__scrim">
                        <PixelIcon name="crown" scale={1} />
                        <span>Boss</span>
                      </span>
                    </span>
                  );
                }

                if (map.visited) {
                  return (
                    <span className="anc-minimap-cell">
                      <img
                        src={tileImageSrc(shownBiome, "open")}
                        alt=""
                        aria-hidden="true"
                        className="anc-minimap-cell__bg"
                      />
                      <span className="anc-minimap-cell__coord" aria-hidden="true">
                        {coord}
                      </span>
                      <span className="anc-minimap-cell__scrim">Seen</span>
                    </span>
                  );
                }

                return (
                  <span className="anc-minimap-cell anc-minimap-cell--unseen">
                    <span className="anc-minimap-cell__coord" aria-hidden="true">
                      {coord}
                    </span>
                    <span className="anc-minimap-cell__q">?</span>
                  </span>
                );
              }}
            />
          </div>

          <p className="anc-atlas-legend">● you, ? not visited yet.</p>

          {shown !== current && shown.open && (
            <p className="anc-atlas-tip">Walk there through the middle row of maps, or travel to a map you have seen.</p>
          )}

          <p role="status" className="anc-world-status">
            {message}
          </p>

          {going ? (
            <p className="anc-travel-confirm">
              <span>
                Travel to map {going.map.x + 1}, {going.map.y + 1} of {shown.label} for {going.cost} energy?
              </span>{" "}
              <Button
                variant="primary"
                size="small"
                onClick={() => {
                  const { region, map } = going;
                  setGoing(null);
                  void run(async () => {
                    await travel({ region, map });
                    onTraveled?.();
                  });
                }}
              >
                Travel
              </Button>{" "}
              <Button size="small" onClick={() => setGoing(null)}>
                Stay here
              </Button>
            </p>
          ) : (
            travelOptions.length > 0 && (
              <div className="anc-travel-routes">
                {travelOptions.map(({ map, travelCost }) => (
                  <span key={`${map.x},${map.y}`}>
                    <Button size="small" onClick={() => setGoing({ region: shown.cell, map, cost: travelCost! })}>
                      Go to map {map.x + 1}, {map.y + 1} ({travelCost} energy)
                    </Button>
                  </span>
                ))}
              </div>
            )
          )}
        </div>
      </div>
  );

  return embedded ? content : <Card title="The world">{content}</Card>;
}
