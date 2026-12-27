import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { WORLD_SIZE, type Cell } from "../../../../packages/contracts/src/index.ts";
import { sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import { Badge, Button, Card, PixelIcon } from "../ui-kit";
import { useAction } from "./useAction";
import { BIOME_META, PLAYER_SPRITE_SRC, resolveBiomeId, tileImageSrc, type BiomeId } from "./worldScreenStyles";

export const OVERMAP_IMAGE_SRC = "/assets/world/island-overmap.png";

export type WorldMapData = NonNullable<FunctionReturnType<typeof api.walk.worldMap>>;
export type WorldRegionData = WorldMapData["regions"][number];

export interface OvermapPin {
  left: number;
  top: number;
  biome: BiomeId;
}

export interface UnexploredOvermapZone {
  id: string;
  name: string;
  left: number;
  top: number;
  size: "sm" | "md" | "lg";
  drift: "slow" | "med" | "alt";
}

export interface TravelSelection {
  region: Cell;
  regionLabel: string;
  map: Cell;
  cost: number;
}

/** Six outer painted island zones shrouded in drifting 16-bit pixel cloud banks until future regions arrive. */
export const UNEXPLORED_OVERMAP_ZONES: readonly UnexploredOvermapZone[] = [
  { id: "nw-misty-peaks", name: "Misty Peaks", left: 22, top: 21, size: "lg", drift: "slow" },
  { id: "ne-twin-waterfalls", name: "Twin Waterfalls", left: 74, top: 21, size: "lg", drift: "med" },
  { id: "west-shrouded-coast", name: "Shrouded Coast", left: 16, top: 41, size: "md", drift: "alt" },
  { id: "east-pine-highlands", name: "Pine Highlands", left: 81, top: 41, size: "md", drift: "slow" },
  { id: "se-ancient-woods", name: "Ancient Woods", left: 77, top: 66, size: "lg", drift: "med" },
  { id: "south-isle", name: "South Isle", left: 61, top: 84, size: "sm", drift: "alt" },
];

const FALLBACK_CELL_COORDS: Record<string, { left: number; top: number }> = {
  "0,0": { left: 23, top: 23 },
  "1,0": { left: 49, top: 24 },
  "2,0": { left: 74, top: 22 },
  "0,1": { left: 24, top: 62 },
  "1,1": { left: 55, top: 58 },
  "2,1": { left: 80, top: 42 },
  "0,2": { left: 22, top: 76 },
  "1,2": { left: 61, top: 82 },
  "2,2": { left: 76, top: 67 },
};

/**
 * Resolves a region's painted landmark coordinates on `island-overmap.png`.
 * Known launch regions always pin onto their painted landmarks regardless of cell order,
 * and future regions fall back cleanly onto the deterministic 3x3 island coordinate map.
 */
export function resolveRegionOvermapPin(region: { id: string; label: string; cell: Cell }): OvermapPin {
  const id = region.id.trim().toLowerCase();
  const label = region.label.toLowerCase();

  if (
    id === "region-1" ||
    id === "wakeshore" ||
    id === "awakening-coast" ||
    /wakeshore|region\s*1|coast|awakening|beach|shore|grove/.test(label)
  ) {
    return { left: 24, top: 62, biome: "region-1" };
  }
  if (
    id === "region-2" ||
    id === "cinderback" ||
    id === "volcano-slopes" ||
    /cinderback|region\s*2|slope|ash|volcano|basalt|cinder/.test(label)
  ) {
    return { left: 55, top: 58, biome: "region-2" };
  }
  if (
    id === "locked-region" ||
    id === "underglow" ||
    id === "inside-the-volcano" ||
    /underglow|locked|region\s*3|inside|caldera|core|obsidian|depths/.test(label)
  ) {
    return { left: 49, top: 24, biome: "locked-region" };
  }

  const biome = resolveBiomeId({
    regionId: region.id,
    regionLabel: region.label,
    regionCell: region.cell,
  });
  const key = `${region.cell.x},${region.cell.y}`;
  const coords = FALLBACK_CELL_COORDS[key] ?? {
    left: Math.min(84, Math.max(16, 24 + region.cell.x * 26)),
    top: Math.min(82, Math.max(20, 24 + region.cell.y * 28)),
  };
  return { ...coords, biome };
}

/** Concise player-facing unlock requirement for a locked region beacon tooltip and gate callout. */
export function formatLockedGateRequirement(gate: WorldRegionData["gate"]): string {
  if (!gate) return "Locked region";
  return gate.bossBeaten ? `Needs Total Level ${gate.level}` : `Needs Total Level ${gate.level} + Boss`;
}

/** Crisp 12x12 pixel-art padlock glyph matching Daylight Shrine PixelIcon geometry. */
function PixelLockIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M4 1h4v1H4zM3 2h2v2H3zM7 2h2v2H7zM2 4h8v1H2zM1 5h10v1H1zM1 6h4v2H1zM7 6h4v2H7zM1 8h10v2H1zM2 10h8v1H2z"
      />
    </svg>
  );
}

export interface WorldAtlasViewProps {
  world: WorldMapData;
  inContest: boolean;
  zoomedRegionId: string | null;
  inspectedLockedId: string | null;
  going: TravelSelection | null;
  message: string | null;
  onSelectRegion: (regionId: string) => void;
  onBackToOvermap: () => void;
  onInspectLocked: (regionId: string) => void;
  onChooseTravel: (selection: TravelSelection) => void;
  onConfirmTravel: () => void;
  onCancelTravel: () => void;
}

/**
 * Pure presentation view for the Island Cartographer's Atlas:
 * - Macro View (default): full-bleed painted fantasy island overmap with drifting 16-bit cloud fog-of-war
 *   and glowing Daylight Shrine region beacons.
 * - Region Zoom View: replaces the entire Atlas interior with the chosen region's biome-styled 3x3 map chart.
 */
export function WorldAtlasView({
  world,
  inContest,
  zoomedRegionId,
  inspectedLockedId,
  going,
  message,
  onSelectRegion,
  onBackToOvermap,
  onInspectLocked,
  onChooseTravel,
  onConfirmTravel,
  onCancelTravel,
}: WorldAtlasViewProps) {
  const current = world.regions.find((region) => sameCell(region.cell, world.at.region)) ?? world.regions[0]!;
  const zoomedRegion = zoomedRegionId
    ? (world.regions.find((region) => region.id === zoomedRegionId && region.open) ?? null)
    : null;

  if (zoomedRegion) {
    const zoomedBiome = resolveBiomeId({
      regionId: zoomedRegion.id,
      regionLabel: zoomedRegion.label,
      regionCell: zoomedRegion.cell,
    });
    const zoomedMeta = BIOME_META[zoomedBiome];
    const isZoomedCurrent = zoomedRegion === current;
    const zoomedVisitedCount = zoomedRegion.maps.filter((m) => m.visited).length;
    const zoomedHasBoss = zoomedRegion.maps.some((m) => m.boss);
    const zoomedTravelOptions = zoomedRegion.maps.filter((entry) => entry.travelCost !== null);
    const mapCells = Array.from({ length: WORLD_SIZE.maps ** 2 }, (_, i) => ({
      x: i % WORLD_SIZE.maps,
      y: Math.floor(i / WORLD_SIZE.maps),
    }));

    return (
      <div
        className={`anc-region-view anc-region-view--${zoomedBiome}`}
        data-atlas-view="region"
        data-zoomed-region={zoomedRegion.id}
      >
        <div className="anc-region-view__topbar">
          <Button
            size="small"
            className="anc-region-view__back"
            aria-label="Back to World Map"
            onClick={onBackToOvermap}
          >
            ← Back to World Map
          </Button>

          <div className="anc-region-view__identity">
            <h3 className="anc-region-view__title">{zoomedRegion.label}</h3>
            <span className="anc-region-view__biome">
              <img
                src={tileImageSrc(zoomedBiome, "open")}
                alt=""
                aria-hidden="true"
                className="anc-region-view__biome-swatch"
              />
              <span>{zoomedMeta.islandTitle}</span>
            </span>
            {isZoomedCurrent && <Badge tone="energy">You are here</Badge>}
          </div>

          <div className="anc-region-view__stats">
            <Badge tone="success">
              {zoomedVisitedCount}/{zoomedRegion.maps.length} maps
            </Badge>
            {zoomedHasBoss && (
              <span className="anc-overmap-pill anc-overmap-pill--boss">
                <PixelIcon name="crown" scale={1} />
                <span>Boss</span>
              </span>
            )}
          </div>
        </div>

        <div className={`anc-region-grid-stage anc-region-grid-stage--${zoomedBiome}`}>
          <div
            className="anc-region-grid"
            role="group"
            aria-label={`${zoomedRegion.label} has ${zoomedRegion.maps.length} maps. You have been to ${zoomedVisitedCount}.`}
          >
            {mapCells.map((at) => {
              const isHere = isZoomedCurrent && sameCell(at, world.at.map);
              const entry = zoomedRegion.maps.find((m) => sameCell(m.map, at))!;
              const coord = `${at.x + 1}, ${at.y + 1}`;
              const isSelectedTarget = Boolean(
                going && sameCell(going.region, zoomedRegion.cell) && sameCell(going.map, at),
              );

              if (isHere) {
                return (
                  <div
                    key={`${at.x},${at.y}`}
                    className="anc-region-tile anc-region-tile--current"
                    data-region-tile="current"
                  >
                    <img
                      src={tileImageSrc(zoomedBiome, entry.boss ? "landmark" : "open")}
                      alt=""
                      aria-hidden="true"
                      className="anc-region-tile__bg"
                    />
                    <span className="anc-region-tile__coord">Map {coord}</span>
                    <span className="anc-region-tile__center">
                      <span className="anc-region-tile__traveler-ring" aria-hidden="true" />
                      <img
                        src={PLAYER_SPRITE_SRC}
                        alt=""
                        aria-hidden="true"
                        className="anc-region-tile__sprite"
                      />
                    </span>
                    <span className="anc-region-tile__footer anc-region-tile__footer--current">
                      You are here
                    </span>
                  </div>
                );
              }

              if (entry.visited && !inContest && entry.travelCost !== null) {
                return (
                  <button
                    key={`${at.x},${at.y}`}
                    type="button"
                    className={[
                      "anc-region-tile",
                      "anc-region-tile--travel",
                      entry.boss ? "anc-region-tile--boss" : "",
                      isSelectedTarget ? "anc-region-tile--selected" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-label={`Go to map ${coord} (${entry.travelCost} energy)`}
                    aria-pressed={isSelectedTarget}
                    data-region-tile="travel"
                    onClick={() =>
                      onChooseTravel({
                        region: zoomedRegion.cell,
                        regionLabel: zoomedRegion.label,
                        map: at,
                        cost: entry.travelCost!,
                      })
                    }
                  >
                    <img
                      src={tileImageSrc(zoomedBiome, entry.boss ? "landmark" : "open")}
                      alt=""
                      aria-hidden="true"
                      className="anc-region-tile__bg"
                    />
                    <span className="anc-region-tile__coord">Map {coord}</span>
                    <span className="anc-region-tile__center">
                      {entry.boss ? (
                        <span className="anc-region-tile__boss-badge">
                          <PixelIcon name="crown" scale={1} />
                          <span>Boss</span>
                        </span>
                      ) : (
                        <span className="anc-region-tile__seen-badge">Visited</span>
                      )}
                    </span>
                    <span className="anc-region-tile__footer anc-region-tile__footer--travel">
                      Travel ({entry.travelCost} energy)
                    </span>
                  </button>
                );
              }

              if (entry.visited) {
                return (
                  <div
                    key={`${at.x},${at.y}`}
                    className={
                      entry.boss
                        ? "anc-region-tile anc-region-tile--visited anc-region-tile--boss"
                        : "anc-region-tile anc-region-tile--visited"
                    }
                    data-region-tile="visited"
                  >
                    <img
                      src={tileImageSrc(zoomedBiome, entry.boss ? "landmark" : "open")}
                      alt=""
                      aria-hidden="true"
                      className="anc-region-tile__bg"
                    />
                    <span className="anc-region-tile__coord">Map {coord}</span>
                    <span className="anc-region-tile__center">
                      {entry.boss ? (
                        <span className="anc-region-tile__boss-badge">
                          <PixelIcon name="crown" scale={1} />
                          <span>Boss</span>
                        </span>
                      ) : (
                        <span className="anc-region-tile__seen-badge">Visited</span>
                      )}
                    </span>
                    <span className="anc-region-tile__footer">Seen</span>
                  </div>
                );
              }

              return (
                <div
                  key={`${at.x},${at.y}`}
                  className="anc-region-tile anc-region-tile--mist"
                  data-region-tile="unvisited"
                >
                  <span className="anc-region-tile__mist-clouds" aria-hidden="true">
                    <span className="anc-mist-puff anc-mist-puff--a" />
                    <span className="anc-mist-puff anc-mist-puff--b" />
                  </span>
                  <span className="anc-region-tile__coord">Map {coord}</span>
                  <span className="anc-region-tile__center">
                    <span className="anc-region-tile__q">?</span>
                  </span>
                  <span className="anc-region-tile__footer anc-region-tile__footer--mist">Unexplored</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="anc-region-view__footer">
          {inContest ? (
            <p className="anc-atlas-tip">Fast travel is paused until your active PvP match or draft ends.</p>
          ) : going ? (
            <p className="anc-travel-confirm">
              <span>
                Travel to map {going.map.x + 1}, {going.map.y + 1} of {going.regionLabel} for {going.cost} energy?
              </span>{" "}
              <Button variant="primary" size="small" onClick={onConfirmTravel}>
                Travel
              </Button>{" "}
              <Button size="small" onClick={onCancelTravel}>
                Stay here
              </Button>
            </p>
          ) : (
            <p className="anc-atlas-legend">
              {zoomedTravelOptions.length > 0
                ? "Click any visited map tile to fast travel. ? marks unexplored mist."
                : "Walk into neighboring maps to clear the mist and unlock fast travel."}
            </p>
          )}

          {!isZoomedCurrent && zoomedRegion.open && (
            <p className="anc-atlas-tip">
              Walk there through the middle row of maps, or travel to a map you have seen.
            </p>
          )}

          <p role="status" className="anc-world-status">
            {message}
          </p>
        </div>
      </div>
    );
  }

  // Macro View: Illustrated Fantasy Island Overmap with animated 16-bit cloud fog-of-war.
  const pinnedRegions = world.regions.map((region) => ({
    region,
    pin: resolveRegionOvermapPin(region),
  }));
  const visibleUnexploredZones = UNEXPLORED_OVERMAP_ZONES.filter(
    (zone) => !pinnedRegions.some(({ pin }) => Math.hypot(pin.left - zone.left, pin.top - zone.top) < 12),
  );
  const inspectedLocked = inspectedLockedId
    ? (world.regions.find((region) => region.id === inspectedLockedId && !region.open) ?? null)
    : null;
  const currentTravelOptions = current.maps.filter((entry) => entry.travelCost !== null);

  return (
    <div className="anc-atlas-macro" data-atlas-view="overmap">
      <div className="anc-overmap-frame">
        <div className="anc-overmap-stage" role="region" aria-label="Island Cartographer's Atlas">
          <img
            src={OVERMAP_IMAGE_SRC}
            alt="Illustrated fantasy island overmap"
            className="anc-overmap-art"
          />
          <div className="anc-overmap-vignette" aria-hidden="true" />

          <div className="anc-overmap-hud" aria-hidden="true">
            <span className="anc-overmap-hud__caption">Island Cartographer&apos;s Atlas</span>
            <span className="anc-overmap-hud__compass">N ↑</span>
          </div>

          {/* Animated 16-bit cloud fog-of-war covering outer unexplored island zones */}
          {visibleUnexploredZones.map((zone) => (
            <div
              key={zone.id}
              className={`anc-overmap-cloud anc-overmap-cloud--unexplored anc-overmap-cloud--${zone.size} anc-overmap-cloud--drift-${zone.drift}`}
              style={{ left: `${zone.left}%`, top: `${zone.top}%` }}
              tabIndex={0}
              role="note"
              aria-label={`Unexplored: ${zone.name}`}
              data-cloud-zone={zone.id}
            >
              <span className="anc-cloud-cluster" aria-hidden="true">
                <span className="anc-cloud-puff anc-cloud-puff--back" />
                <span className="anc-cloud-puff anc-cloud-puff--main" />
                <span className="anc-cloud-puff anc-cloud-puff--front" />
              </span>
              <span className="anc-overmap-cloud__label">Unexplored</span>
            </div>
          ))}

          {/* Interactive region beacons pinned over painted island landmarks */}
          {pinnedRegions.map(({ region, pin }) => {
            const visitedCount = region.maps.filter((m) => m.visited).length;
            const hasBoss = region.maps.some((m) => m.boss);
            const isCurrent = region === current;
            const meta = BIOME_META[pin.biome];

            if (!region.open) {
              const gateSummary = formatLockedGateRequirement(region.gate);
              const isInspected = inspectedLocked?.id === region.id;
              return (
                <div
                  key={region.id}
                  className="anc-overmap-cloud anc-overmap-cloud--locked anc-overmap-cloud--drift-slow"
                  style={{ left: `${pin.left}%`, top: `${pin.top}%` }}
                  data-locked-region={region.id}
                >
                  <span className="anc-cloud-cluster anc-cloud-cluster--locked" aria-hidden="true">
                    <span className="anc-cloud-ember" />
                    <span className="anc-cloud-puff anc-cloud-puff--back" />
                    <span className="anc-cloud-puff anc-cloud-puff--main" />
                    <span className="anc-cloud-puff anc-cloud-puff--front" />
                  </span>
                  <button
                    type="button"
                    className={
                      isInspected
                        ? "anc-overmap-beacon anc-overmap-beacon--locked anc-overmap-beacon--inspected"
                        : "anc-overmap-beacon anc-overmap-beacon--locked"
                    }
                    aria-label={`${region.label} (Locked). ${gateSummary}`}
                    aria-expanded={isInspected}
                    data-region-beacon={region.id}
                    onClick={() => onInspectLocked(region.id)}
                  >
                    <span className="anc-overmap-beacon__head">
                      <span className="anc-overmap-beacon__lock-crest" aria-hidden="true">
                        <PixelLockIcon size={12} />
                      </span>
                      <span className="anc-overmap-beacon__name">{region.label}</span>
                    </span>
                    <span className="anc-overmap-beacon__pills">
                      <span className="anc-overmap-pill anc-overmap-pill--locked">Locked</span>
                    </span>
                    <span className="anc-overmap-beacon__tooltip" role="tooltip">
                      {gateSummary}
                    </span>
                  </button>
                </div>
              );
            }

            return (
              <button
                key={region.id}
                type="button"
                className={[
                  "anc-overmap-beacon",
                  `anc-overmap-beacon--${pin.biome}`,
                  isCurrent ? "anc-overmap-beacon--current" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{ left: `${pin.left}%`, top: `${pin.top}%` }}
                aria-label={`${region.label} (${meta.islandTitle}, ${visitedCount} of ${region.maps.length} maps visited${isCurrent ? ", You are here" : ""})`}
                data-region-beacon={region.id}
                onClick={() => onSelectRegion(region.id)}
              >
                {isCurrent && (
                  <span className="anc-overmap-beacon__here">
                    <span className="anc-overmap-beacon__here-dot" aria-hidden="true" />
                    <span>You are here</span>
                  </span>
                )}
                <span className="anc-overmap-beacon__head">
                  <span
                    className={`anc-overmap-beacon__gem anc-overmap-beacon__gem--${pin.biome}`}
                    aria-hidden="true"
                  />
                  <span className="anc-overmap-beacon__name">{region.label}</span>
                </span>
                <span className="anc-overmap-beacon__pills">
                  <span className="anc-overmap-pill">
                    {visitedCount}/{region.maps.length} maps
                  </span>
                  {hasBoss && (
                    <span className="anc-overmap-pill anc-overmap-pill--boss">
                      <PixelIcon name="crown" scale={1} />
                      <span>Boss</span>
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {inspectedLocked && (
        <div
          className="anc-overmap-gate-banner"
          role="region"
          aria-label={`${inspectedLocked.label} unlock requirement`}
        >
          <div className="anc-overmap-gate-banner__lead">
            <span className="anc-overmap-gate-banner__crest" aria-hidden="true">
              <PixelLockIcon size={16} />
            </span>
            <div className="anc-overmap-gate-banner__copy">
              <p className="anc-overmap-gate-banner__title">
                <strong>{inspectedLocked.label}</strong>{" "}
                <Badge tone="locked">{formatLockedGateRequirement(inspectedLocked.gate)}</Badge>
              </p>
              {inspectedLocked.gate && (
                <p className="anc-overmap-gate-banner__detail">
                  Opens at total level {inspectedLocked.gate.level}
                  {inspectedLocked.gate.bossBeaten ? "." : ", after you beat the boss that guards it."}
                </p>
              )}
            </div>
          </div>
          <Button size="small" onClick={() => onInspectLocked(inspectedLocked.id)}>
            Hide
          </Button>
        </div>
      )}

      <div className="anc-overmap-footer">
        <p className="anc-overmap-footer__hint">
          Select an open region beacon on the island to zoom into its 3x3 map chart.
        </p>

        <p role="status" className="anc-world-status">
          {message}
        </p>

        {inContest ? null : going ? (
          <p className="anc-travel-confirm">
            <span>
              Travel to map {going.map.x + 1}, {going.map.y + 1} of {going.regionLabel} for {going.cost} energy?
            </span>{" "}
            <Button variant="primary" size="small" onClick={onConfirmTravel}>
              Travel
            </Button>{" "}
            <Button size="small" onClick={onCancelTravel}>
              Stay here
            </Button>
          </p>
        ) : (
          currentTravelOptions.length > 0 && (
            <div className="anc-overmap-quicktravel">
              <span className="anc-overmap-quicktravel__label">Quick travel ({current.label}):</span>
              <div className="anc-travel-routes">
                {currentTravelOptions.map(({ map, travelCost }) => (
                  <span key={`${map.x},${map.y}`}>
                    <Button
                      size="small"
                      onClick={() =>
                        onChooseTravel({
                          region: current.cell,
                          regionLabel: current.label,
                          map,
                          cost: travelCost!,
                        })
                      }
                    >
                      Go to map {map.x + 1}, {map.y + 1} ({travelCost} energy)
                    </Button>
                  </span>
                ))}
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}

export interface WorldMapCardProps {
  /** Renders without the outer Card chrome when mounted inside the floating in-world Island Atlas overlay. */
  embedded?: boolean;
  /** Optional callback invoked after a fast-travel mutation completes cleanly. */
  onTraveled?: () => void;
  /** Optional controlled zoomed region id (null shows the painted Island Overmap macro view). */
  zoomedRegionId?: string | null;
  /** Optional callback invoked when the player zooms into a region or steps back to the Island Overmap. */
  onZoomRegionChange?: (regionId: string | null) => void;
  /** Optional initial zoomed region id when uncontrolled. */
  initialZoomedRegionId?: string | null;
}

/** Illustrated Island Overmap with animated cloud fog-of-war, full-card region zoom-in, and fast travel (#95, #294). */
export function WorldMapCard({
  embedded = false,
  onTraveled,
  zoomedRegionId,
  onZoomRegionChange,
  initialZoomedRegionId = null,
}: WorldMapCardProps = {}) {
  const world = useQuery(api.walk.worldMap);
  // In a draft or a match the map card says why nobody can walk, and no travel is offered here either.
  const inContest = Boolean(useQuery(api.walk.here)?.contest);
  const travel = useMutation(api.walk.travel);
  const { message, run } = useAction();

  const isControlled = zoomedRegionId !== undefined;
  const [internalZoomedId, setInternalZoomedId] = useState<string | null>(initialZoomedRegionId);
  const activeZoomedId = isControlled ? zoomedRegionId : internalZoomedId;

  const [inspectedLockedId, setInspectedLockedId] = useState<string | null>(null);
  const [going, setGoing] = useState<TravelSelection | null>(null);

  useEffect(() => {
    setGoing(null);
  }, [activeZoomedId]);

  const setZoomed = useCallback(
    (nextId: string | null) => {
      if (!isControlled) setInternalZoomedId(nextId);
      onZoomRegionChange?.(nextId);
    },
    [isControlled, onZoomRegionChange],
  );

  // When mounted standalone (uncontrolled), Backspace and Escape step back from Region View to the Overmap.
  useEffect(() => {
    if (isControlled || !activeZoomedId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as { tagName?: string; isContentEditable?: boolean } | null;
      const tag = (target?.tagName ?? "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      if (event.key === "Escape" || event.key === "Backspace") {
        event.preventDefault();
        setZoomed(null);
        setGoing(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isControlled, activeZoomedId, setZoomed]);

  if (!world) {
    const loading = (
      <p className="anc-world-loading">
        <PixelIcon name="world" scale={2} />
        <span>Loading…</span>
      </p>
    );
    return embedded ? loading : <Card title="The world">{loading}</Card>;
  }

  const content = (
    <WorldAtlasView
      world={world}
      inContest={inContest}
      zoomedRegionId={activeZoomedId}
      inspectedLockedId={inspectedLockedId}
      going={going}
      message={message}
      onSelectRegion={(regionId) => {
        setInspectedLockedId(null);
        setGoing(null);
        setZoomed(regionId);
      }}
      onBackToOvermap={() => {
        setGoing(null);
        setZoomed(null);
      }}
      onInspectLocked={(regionId) => {
        setGoing(null);
        setInspectedLockedId((prev) => (prev === regionId ? null : regionId));
      }}
      onChooseTravel={(selection) => {
        setGoing(selection);
      }}
      onConfirmTravel={() => {
        if (!going) return;
        const { region, map } = going;
        setGoing(null);
        void run(async () => {
          await travel({ region, map });
          onTraveled?.();
        });
      }}
      onCancelTravel={() => {
        setGoing(null);
      }}
    />
  );

  return embedded ? content : <Card title="The world">{content}</Card>;
}
