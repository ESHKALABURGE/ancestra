import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { api } from "../../../../convex/_generated/api";
import { TILE_TYPES, tileAt, WORLD_SIZE } from "../../../../packages/contracts/src/index.ts";
import { neighbour, tilesBeside, type Direction } from "../../../../packages/game-rules/src/walking.ts";
import { mapKey, sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import {
  Badge,
  Button,
  PixelIcon,
  playBattleOutcome,
  playCardDisabled,
  playUiClick,
  resolveMusicZoneForRegion,
  resolveWorldAmbientScene,
  useAmbientScene,
  useZoneMusic,
} from "../ui-kit";
import { ArrowPad } from "./ArrowPad";
import { BattleScreen, useFightToShow, type FightView } from "./BattleScreen";
import { entryCostWords } from "./battleWords";
import { AutotileTerrainCanvas, Grid, TerrainTileSwatch, TravelerFallbackSvg } from "./Grid";
import { hasPassed } from "./pvpWords";
import { useAction } from "./useAction";
import { useDraftCheck } from "./useDraftCheck";
import { useClock } from "./useSending";
import {
  computeAutotileGrid,
  getBiomeTerrainPalette,
  resolveAdjacentStep,
  type AutotileCell,
} from "./worldAutotile";
import {
  extractServerMapAtmosphere,
  MapSectorTag,
  resolveMapAtmosphere,
  WorldLandmarkOverlay,
  type MapLandmarkPlacement,
  type ServerMapAtmosphere,
} from "./worldLandmarks";
import { WorldMapCard } from "./WorldMapCard";
import {
  BIOME_META,
  PLAYER_SPRITE_SRC,
  resolveBiomeId,
  tileAssetForSymbol,
  WorldScreenStyles,
  type BiomeId,
  type BiomeVisualMeta,
} from "./worldScreenStyles";

const MOVE_KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  W: "up",
  s: "down",
  S: "down",
  a: "left",
  A: "left",
  d: "right",
  D: "right",
};

const RESULTS = {
  win: "You won. You stay where you are.",
  loss: "You lost, and woke up at an entrance of this map.",
};

export type WorldOverlay = "none" | "atlas" | "key";
export type WorldOverlayKind = Exclude<WorldOverlay, "none">;

export type WorldKeyIntent =
  | { type: "move"; direction: Direction }
  | { type: "toggleOverlay"; overlay: WorldOverlayKind }
  | { type: "closeOverlay" }
  | { type: "atlasBack" }
  | null;

export interface WorldScreenProps {
  /** Optional initial floating overlay panel ("none", "atlas", or "key"). Defaults to "none". */
  initialOverlay?: WorldOverlay;
  /** Optional initial zoomed region id inside the Island Atlas overlay. Defaults to null (World Overmap). */
  initialAtlasRegionId?: string | null;
  /** Whether the floating in-world Compass Rose D-pad starts visible. Defaults to true. */
  initialShowControls?: boolean;
  /**
   * Optional Season 1 Seed server-supplied landmark placements for the current map (docs/design/season-seed.md §5).
   * When provided (or when `api.walk.here` attaches server placements via `landmarks` / `map.landmarks`),
   * these placements strictly override the practice-world fallback registry (`getMapLandmarks`).
   */
  serverLandmarks?: readonly MapLandmarkPlacement[];
  /** Optional Season 1 Seed server-supplied atmosphere metadata override for the current map. */
  serverAtmosphere?: ServerMapAtmosphere;
}

/** Toggles an in-world overlay panel: pressing an open panel closes it, pressing another switches cleanly. */
export function toggleWorldOverlay(current: WorldOverlay, target: WorldOverlayKind): WorldOverlay {
  return current === target ? "none" : target;
}

/** True when a keyboard event originated inside a text field or editable control. */
export function isTypingTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as { tagName?: string; isContentEditable?: boolean };
  const tag = (element.tagName ?? "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(element.isContentEditable);
}

/** Maps a keyboard event on the overworld to walking, toggling Map (M) / Terrain Key (K), stepping back, or closing via Escape. */
export function resolveWorldKeyIntent(
  event: { key: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean; target?: EventTarget | null },
  state: { inFight: boolean; inContest?: boolean; needsTeam?: boolean; overlay: WorldOverlay; atlasZoomed?: boolean },
): WorldKeyIntent {
  if (event.metaKey || event.ctrlKey || event.altKey) return null;
  if (isTypingTarget(event.target)) return null;

  if (event.key === "Escape") {
    if (state.overlay === "atlas" && state.atlasZoomed) {
      return { type: "atlasBack" };
    }
    return state.overlay === "none" ? null : { type: "closeOverlay" };
  }
  if (event.key === "Backspace" && state.overlay === "atlas" && state.atlasZoomed) {
    return { type: "atlasBack" };
  }
  if (event.key === "m" || event.key === "M") {
    return { type: "toggleOverlay", overlay: "atlas" };
  }
  if (event.key === "k" || event.key === "K") {
    return { type: "toggleOverlay", overlay: "key" };
  }

  const direction = MOVE_KEYS[event.key];
  if (!direction) return null;
  if (state.inFight || state.inContest || state.needsTeam || state.overlay === "atlas") return null;
  return { type: "move", direction };
}

/** Full-screen 16-bit RPG overworld with floating HUD, D-pad, Terrain Key, and Island Atlas overlay. */
export function WorldScreen({
  initialOverlay = "none",
  initialAtlasRegionId = null,
  initialShowControls = true,
  serverLandmarks,
  serverAtmosphere,
}: WorldScreenProps = {}) {
  const { view, leave, show } = useFightToShow();
  if (view) return <BattleScreen view={view} onLeave={leave} />;
  return (
    <MapCard
      onBossFight={show}
      initialOverlay={initialOverlay}
      initialAtlasRegionId={initialAtlasRegionId}
      initialShowControls={initialShowControls}
      serverLandmarks={serverLandmarks}
      serverAtmosphere={serverAtmosphere}
    />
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
    <div className="anc-world-encounter-dock">
      <div className="anc-encounter-banner anc-encounter-banner--contest" role="status">
        <div className="anc-encounter-banner__lead">
          <span className="anc-encounter-banner__crest anc-encounter-banner__crest--contest" aria-hidden="true">
            <PixelIcon name="pvp" scale={2} />
          </span>
          <p className="anc-encounter-banner__copy">
            <strong>{reason}</strong>
          </p>
        </div>
      </div>
    </div>
  );
}

/** Renders the traveler pixel sprite with a seamless 16-bit SVG fallback if the sprite PNG is absent. */
function PlayerToken({ className }: { className: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <TravelerFallbackSvg className={className} />;
  return (
    <img
      src={PLAYER_SPRITE_SRC}
      alt=""
      aria-hidden="true"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}

type HereData = NonNullable<FunctionReturnType<typeof api.walk.here>>;

export interface OverworldViewportProps {
  here: HereData;
  biome: BiomeId;
  biomeMeta: BiomeVisualMeta;
  inFight: boolean;
  inContest: boolean;
  message: string | null;
  overlay: WorldOverlay;
  atlasRegionId?: string | null;
  showControls: boolean;
  /** Optional memoized autotile cells for 60fps movement inside the same map. */
  autotileCells?: readonly AutotileCell[];
  /**
   * Optional Season 1 Seed server-supplied landmark placements (docs/design/season-seed.md §5).
   * Always takes priority over practice-world fallback coordinates (`getMapLandmarks`).
   */
  serverLandmarks?: readonly MapLandmarkPlacement[];
  /** Optional Season 1 Seed server-supplied map atmosphere metadata. */
  serverAtmosphere?: ServerMapAtmosphere;
  onMove: (direction: Direction) => void;
  onFight: () => void;
  onRunAway: () => void;
  onBossFight: () => void;
  onToggleOverlay: (target: WorldOverlayKind) => void;
  onCloseOverlay: () => void;
  onAtlasRegionChange?: (regionId: string | null) => void;
  onToggleControls: () => void;
}

/** Sunlit 16-bit full-viewport overworld canvas with connected autotiled terrain, floating HUD, D-pad, and overlays (D-69, #95, #294). */
export function OverworldViewport({
  here,
  biome,
  biomeMeta,
  inFight,
  inContest,
  message,
  overlay,
  atlasRegionId = null,
  showControls,
  autotileCells,
  serverLandmarks,
  serverAtmosphere,
  onMove,
  onFight,
  onRunAway,
  onBossFight,
  onToggleOverlay,
  onCloseOverlay,
  onAtlasRegionChange,
  onToggleControls,
}: OverworldViewportProps) {
  const { map, tile } = here.position;
  const atlasOpen = overlay === "atlas";
  const keyOpen = overlay === "key";
  const needsTeam = Boolean(here.needsTeam);
  const showPad = showControls && !inContest;
  const canStepTiles = !inFight && !inContest && !needsTeam && here.canMove && !atlasOpen;
  const palette = getBiomeTerrainPalette(biome);
  const terrainSeed = `${biome}:${here.position.region.x},${here.position.region.y}:${map.x},${map.y}`;
  const cells =
    autotileCells ??
    computeAutotileGrid(here.tiles, terrainSeed, {
      pathConnectors: [here.entrance, ...here.sideEntrances],
    });
  const hereServerAtmosphere = extractServerMapAtmosphere(here);
  const mergedServerAtmosphere: ServerMapAtmosphere | undefined =
    hereServerAtmosphere || serverAtmosphere
      ? { ...hereServerAtmosphere, ...serverAtmosphere }
      : undefined;
  const resolvedMapAtmosphere = resolveMapAtmosphere({
    regionId: biome,
    mapX: map.x,
    mapY: map.y,
    serverLandmarks: serverLandmarks ?? mergedServerAtmosphere?.landmarks,
    serverAtmosphere: mergedServerAtmosphere,
  });
  const boardInnerStyle = { "--anc-board-backdrop": palette.boardBackdrop } as CSSProperties;

  return (
    <div className={`anc-world-viewport anc-world-viewport--${biome}`} data-world-viewport="">
      <WorldScreenStyles />

      {/* Full-viewport edge-to-edge 15x15 connected autotiled world stage */}
      <div className="anc-world-stage">
        <div className="anc-world-board">
          <div className="anc-world-board__inner" style={boardInnerStyle}>
            <Grid
              size={WORLD_SIZE.tiles}
              tile="minmax(0, 1fr)"
              className="anc-grid--overworld"
              label={`Map of ${WORLD_SIZE.tiles} by ${WORLD_SIZE.tiles} tiles. You are on tile ${tile.x + 1}, ${tile.y + 1}.`}
              underlay={
                <AutotileTerrainCanvas
                  cells={cells}
                  size={WORLD_SIZE.tiles}
                  biome={biome}
                  entrance={here.entrance}
                  sideEntrances={here.sideEntrances}
                  boss={here.boss}
                />
              }
              renderCell={(at) => {
                const autoCell = cells[at.y * WORLD_SIZE.tiles + at.x];
                const symbol = here.tiles[at.y]?.[at.x] ?? ".";
                const asset = tileAssetForSymbol(symbol);
                const isPlayer = sameCell(at, tile);
                const isEntrance = sameCell(at, here.entrance);
                const isBoss = Boolean(here.boss && sameCell(at, here.boss));
                const isSideEntrance =
                  !isEntrance && !isBoss && here.sideEntrances.some((side) => sameCell(at, side));
                const adjacentStep = canStepTiles ? resolveAdjacentStep(tile, at, here.tiles) : null;
                const delaySec = -(((at.x * 3 + at.y * 5) % 6) * 0.42).toFixed(2);
                const tileStyle = { "--anc-tile-delay": `${delaySec}s` } as CSSProperties;
                const tileMarker = isPlayer
                  ? "player"
                  : isEntrance
                    ? "E"
                    : isBoss
                      ? "B"
                      : isSideEntrance
                        ? "e"
                        : undefined;

                const tileClasses = [
                  "anc-tile",
                  !isEntrance && !isSideEntrance && asset === "wild"
                    ? `anc-tile--wild anc-tile--wild-${biomeMeta.wildKind}`
                    : "",
                  !isEntrance && !isSideEntrance && asset === "shallow" ? "anc-tile--shallow" : "",
                  !isEntrance && !isSideEntrance && asset === "deep"
                    ? `anc-tile--deep-${biomeMeta.deepKind}`
                    : "",
                  adjacentStep ? "anc-tile--adjacent" : "",
                  isEntrance ? "anc-tile--entrance" : "",
                  isSideEntrance ? "anc-tile--side-entrance" : "",
                  isBoss ? "anc-tile--boss" : "",
                  isPlayer ? "anc-tile--player" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <span
                    className={tileClasses}
                    style={tileStyle}
                    data-tile-symbol={symbol}
                    data-tile-mask={autoCell?.mask4 ?? 0}
                    data-tile-variant={autoCell?.variant ?? 0}
                    data-tile-marker={tileMarker}
                  >
                    {adjacentStep && (
                      <button
                        type="button"
                        className="anc-tile__step-btn"
                        aria-label={`Step ${adjacentStep.phrase} to tile ${at.x + 1}, ${at.y + 1}`}
                        data-adjacent-step={adjacentStep.direction}
                        onClick={() => onMove(adjacentStep.direction)}
                      />
                    )}
                    {isEntrance && <span aria-hidden="true" className="anc-tile__entrance-rim" />}
                    {isSideEntrance && <span aria-hidden="true" className="anc-tile__side-entrance-rim" />}
                    {isBoss && (
                      <span aria-hidden="true" className="anc-tile__boss-aura">
                        <span className="anc-tile__boss-crest">
                          <PixelIcon name="crown" scale={1} />
                        </span>
                      </span>
                    )}
                    {isPlayer && (
                      <>
                        <span aria-hidden="true" className="anc-tile__player-shadow" />
                        <span aria-hidden="true" className="anc-tile__player-ring" />
                        <PlayerToken className="anc-tile__player-sprite" />
                      </>
                    )}
                  </span>
                );
              }}
            />
            {resolvedMapAtmosphere && (
              <WorldLandmarkOverlay
                regionId={biome}
                mapX={map.x}
                mapY={map.y}
                playerX={tile.x}
                playerY={tile.y}
                atmosphere={resolvedMapAtmosphere.atmosphere}
                landmarkSource={resolvedMapAtmosphere.landmarkSource}
              />
            )}
          </div>
        </div>
      </div>

      {/* Top floating HUD bar + top-right action button dock */}
      <div className="anc-world-topbar">
        <div className={`anc-world-hud-float anc-world-hud-float--${biome}`}>
          <div className="anc-world-hud__title-row">
            <h2 className="anc-world-hud__region">{here.regionLabel}</h2>
            <span className="anc-world-hud__biome">
              <TerrainTileSwatch biome={biome} symbol="." className="anc-world-hud__biome-swatch" />
              <span>{biomeMeta.islandTitle}</span>
            </span>
            {resolvedMapAtmosphere?.atmosphere.sectorName && (
              <MapSectorTag
                atmosphere={resolvedMapAtmosphere.atmosphere}
                className="anc-world-hud__sector-tag"
              />
            )}
          </div>
          <p className="anc-world-hud__badges">
            <Badge>
              Map {map.x + 1}, {map.y + 1}
            </Badge>{" "}
            <Badge>
              Tile {tile.x + 1}, {tile.y + 1}
            </Badge>{" "}
            <Badge tone="energy">{here.stepEnergy} energy a step</Badge>
          </p>
        </div>

        <div className="anc-world-dock" role="toolbar" aria-label="World tools">
          <button
            type="button"
            className={atlasOpen ? "anc-world-toolbtn anc-world-toolbtn--active" : "anc-world-toolbtn"}
            aria-label="Map"
            aria-expanded={atlasOpen}
            aria-controls={atlasOpen ? "anc-world-atlas-overlay" : undefined}
            aria-keyshortcuts="M"
            data-world-action="map"
            onClick={() => onToggleOverlay("atlas")}
          >
            <PixelIcon name="world" scale={1} />
            <span>Map</span>
            <kbd className="anc-world-kbd" aria-hidden="true">
              M
            </kbd>
          </button>

          <button
            type="button"
            className={keyOpen ? "anc-world-toolbtn anc-world-toolbtn--active" : "anc-world-toolbtn"}
            aria-label="Terrain Key"
            aria-expanded={keyOpen}
            aria-controls={keyOpen ? "anc-world-key-popover" : undefined}
            aria-keyshortcuts="K"
            data-world-action="key"
            onClick={() => onToggleOverlay("key")}
          >
            <PixelIcon name="region" scale={1} />
            <span>Terrain Key</span>
            <kbd className="anc-world-kbd" aria-hidden="true">
              K
            </kbd>
          </button>

          {!inContest && (
            <button
              type="button"
              className={
                showControls
                  ? "anc-world-toolbtn anc-world-toolbtn--subtle"
                  : "anc-world-toolbtn anc-world-toolbtn--active"
              }
              aria-pressed={showControls}
              aria-label={showControls ? "Hide walk controls" : "Show walk controls"}
              data-world-action="controls"
              onClick={onToggleControls}
            >
              <svg width="14" height="14" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
                <path fill="currentColor" d="M4 1h4v3h3v4H8v3H4V8H1V4h3V1z" />
              </svg>
              <span>Controls</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom-left RPG status toast & subtle keyboard shortcut hint */}
      <div className={showPad ? "anc-world-bottom-left" : "anc-world-bottom-left anc-world-bottom-left--wide"}>
        <p role="status" className="anc-world-status anc-world-status--toast">
          {message}
        </p>
        {!inContest && <p className="anc-world-hint">Arrow keys work too (or WASD). M map, K key.</p>}
      </div>

      {/* In-world floating 8-way Compass Rose D-pad docked bottom-right */}
      {showPad && (
        <div className="anc-world-pad-dock" data-world-pad-dock="">
          <ArrowPad floating disabled={inFight || needsTeam} onMove={onMove} />
        </div>
      )}

      {/* Active PvP draft or match notice */}
      {here.contest && <InContest reason={here.contest.reason} pickBy={here.contest.pickBy} />}

      {/* Empty team notice blocking movement until a creature is chosen */}
      {!here.contest && here.needsTeam && (
        <div className="anc-world-encounter-dock">
          <div className="anc-encounter-banner anc-encounter-banner--contest" role="status">
            <div className="anc-encounter-banner__lead">
              <span className="anc-encounter-banner__crest anc-encounter-banner__crest--contest" aria-hidden="true">
                <PixelIcon name="team" scale={2} />
              </span>
              <p className="anc-encounter-banner__copy">
                <strong>{here.needsTeam}</strong> You can do that on the Team page.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Dramatic floating wild encounter overlay */}
      {here.fight && (
        <div className="anc-world-encounter-dock">
          <div className="anc-encounter-banner">
            <div className="anc-encounter-banner__lead">
              <span className="anc-encounter-banner__crest" aria-hidden="true">
                <PixelIcon name="pvp" scale={2} />
              </span>
              <p className="anc-encounter-banner__copy">
                <strong>A wild creature appears!</strong> Battles are not built yet, so for now fighting always wins.
              </p>
            </div>
            <p className="anc-encounter-banner__actions">
              <Button variant="primary" onClick={onFight}>
                Fight
              </Button>{" "}
              <Button onClick={onRunAway}>Run away</Button>
            </p>
          </div>
        </div>
      )}

      {/* Floating gilded boss challenge banner when standing on a boss tile */}
      {here.bossOffer && (
        <div className="anc-world-encounter-dock">
          <div className="anc-encounter-banner anc-encounter-banner--boss">
            <div className="anc-encounter-banner__lead">
              <span className="anc-encounter-banner__crest" aria-hidden="true">
                <PixelIcon name="crown" scale={2} />
              </span>
              <div className="anc-encounter-banner__text">
                <p className="anc-encounter-banner__copy">
                  <strong>A boss and its escorts are here!</strong> Fight them, or walk on.
                </p>
                <p className="anc-encounter-banner__cost">{entryCostWords(here.bossOffer)}</p>
              </div>
            </div>
            <p className="anc-encounter-banner__actions">
              <Button
                variant="primary"
                disabled={!here.bossOffer.canPay || here.bossOffer.opensAgainAt !== undefined}
                onClick={onBossFight}
              >
                Fight
              </Button>
            </p>
          </div>
        </div>
      )}

      {/* Floating translucent Terrain Key popover (K hotkey) */}
      {keyOpen && (
        <aside id="anc-world-key-popover" className="anc-world-key-popover" role="region" aria-label="Terrain Key">
          <div className="anc-world-popover__header">
            <h3 className="anc-world-popover__title">
              <PixelIcon name="region" scale={1} />
              <span>Terrain Key</span>
            </h3>
            <button
              type="button"
              className="anc-world-closebtn"
              aria-label="Close terrain key"
              onClick={onCloseOverlay}
            >
              <PixelIcon name="close" scale={1} />
            </button>
          </div>

          <ul className="anc-legend-markers" aria-label="Map markers">
            <li className="anc-legend-markers__chip">
              <PlayerToken className="anc-legend__thumb anc-legend__thumb--sprite" />
              <span>Traveler</span>
            </li>
            <li className="anc-legend-markers__chip">
              <TerrainTileSwatch biome={biome} landmark="entrance" className="anc-legend__thumb" />
              <span>Entrance (E)</span>
            </li>
            <li className="anc-legend-markers__chip">
              <TerrainTileSwatch biome={biome} landmark="side" className="anc-legend__thumb anc-legend__thumb--side" />
              <span>Side entrance (e)</span>
            </li>
            {here.boss && (
              <li className="anc-legend-markers__chip">
                <span aria-hidden="true" className="anc-legend__thumb anc-legend__thumb--boss">
                  <PixelIcon name="crown" scale={1} />
                </span>
                <span>Boss (B)</span>
              </li>
            )}
          </ul>

          <ul className="anc-legend-grid" aria-label="Terrain tiles">
            {Object.entries(TILE_TYPES).map(([symbol, { label, walk }]) => {
              const displayLabel =
                biome === "region-1"
                  ? label.toLowerCase()
                  : biome === "region-2"
                    ? symbol === "."
                      ? "basalt ground"
                      : symbol === "*"
                        ? "cinder field"
                        : symbol === "="
                          ? "lava"
                          : symbol === "T"
                            ? "volcanic barriers"
                            : label.toLowerCase()
                    : symbol === "."
                      ? "cavern slate"
                      : symbol === "*"
                        ? "luminous flora"
                        : symbol === "="
                          ? "magma chasm"
                          : symbol === "T"
                            ? "crystal grove"
                            : label.toLowerCase();
              return (
                <li key={symbol} className={walk ? "anc-legend__item" : "anc-legend__item anc-legend__item--blocked"}>
                  <TerrainTileSwatch biome={biome} symbol={symbol} className="anc-legend__thumb" />
                  <span className="anc-legend__text">
                    <span className="anc-legend__symbol">{symbol}</span> {displayLabel}
                    {walk ? "" : <span className="anc-legend__blocked"> (blocked)</span>}
                  </span>
                </li>
              );
            })}
          </ul>

          <p className="anc-legend-note">
            e is where you can also walk in from the next map. If you lose a fight, you wake up at one of these or at E.
          </p>
        </aside>
      )}

      {/* Floating Island Atlas overlay (M hotkey) */}
      {atlasOpen && (
        <div
          className="anc-world-atlas-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) onCloseOverlay();
          }}
        >
          <div
            id="anc-world-atlas-overlay"
            className="anc-world-atlas-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Island Cartographer's Atlas"
          >
            <header className="anc-world-atlas-panel__header">
              <h2 className="anc-world-atlas-panel__title">
                <PixelIcon name="world" scale={2} />
                <span>Island Atlas</span>
              </h2>
              <div className="anc-world-atlas-panel__actions">
                <span className="anc-world-atlas-panel__shortcut" aria-hidden="true">
                  {atlasRegionId ? "Esc back · M close" : "M or Esc"}
                </span>
                <button
                  type="button"
                  className="anc-world-closebtn"
                  aria-label="Close map"
                  onClick={onCloseOverlay}
                >
                  <PixelIcon name="close" scale={1} />
                </button>
              </div>
            </header>
            <div className="anc-world-atlas-panel__body">
              <WorldMapCard
                embedded
                onTraveled={onCloseOverlay}
                zoomedRegionId={onAtlasRegionChange ? atlasRegionId : undefined}
                onZoomRegionChange={onAtlasRegionChange}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Stateful container connecting Convex walk/fight/boss queries and keyboard shortcuts to the full-screen overworld. */
function MapCard({
  onBossFight,
  initialOverlay,
  initialAtlasRegionId,
  initialShowControls,
  serverLandmarks,
  serverAtmosphere,
}: {
  initialOverlay: WorldOverlay;
  initialAtlasRegionId: string | null;
  initialShowControls: boolean;
  serverLandmarks?: readonly MapLandmarkPlacement[];
  serverAtmosphere?: ServerMapAtmosphere;
  onBossFight: (encounterId: FightView["encounterId"]) => void;
}) {
  const here = useQuery(api.walk.here);
  // Shows a step inside the map at once and lets the server correct it. A step onto another map waits for the
  // server, because only the server knows what is there.
  const move = useMutation(api.walk.move).withOptimisticUpdate((store, { direction }) => {
    const shown = store.getQuery(api.walk.here, {});
    const position = shown?.canMove && neighbour(shown.position, direction);
    if (!position || mapKey(position) !== mapKey(shown.position)) return;
    const canStand = ({ tile }: typeof position) => tileAt(shown, tile).walk;
    const beside = tilesBeside(shown.position, direction);
    if (canStand(position) && (beside.length === 0 || beside.some(canStand))) {
      store.setQuery(api.walk.here, {}, { ...shown, position, bossOffer: null });
    }
  });
  const fight = useMutation(api.fights.fight);
  const runAway = useMutation(api.fights.runAway);
  const fightBoss = useMutation(api.bossTile.fight);
  const { message, run } = useAction(3);
  const [overlay, setOverlay] = useState<WorldOverlay>(initialOverlay);
  const [atlasRegionId, setAtlasRegionId] = useState<string | null>(initialAtlasRegionId);
  const [showControls, setShowControls] = useState<boolean>(initialShowControls);
  const inFight = Boolean(here?.fight);
  const inContest = Boolean(here?.contest);
  const needsTeam = Boolean(here?.needsTeam);

  const handleMove = useCallback(
    (direction: Direction) => {
      if (here && here.canMove && !inFight && !inContest && !needsTeam) {
        const nextPos = neighbour(here.position, direction);
        let blocked = !nextPos;
        if (nextPos && mapKey(nextPos) === mapKey(here.position)) {
          const canStand = ({ tile }: typeof nextPos) => tileAt(here, tile).walk;
          const beside = tilesBeside(here.position, direction);
          blocked = !canStand(nextPos) || (beside.length > 0 && !beside.some(canStand));
        }
        if (blocked) {
          playCardDisabled();
        } else {
          playUiClick("soft");
        }
      }
      void run(async () => void (await move({ direction })));
    },
    [here, inFight, inContest, needsTeam, move, run],
  );

  const handleToggleOverlay = useCallback(
    (target: WorldOverlayKind) => {
      const next = toggleWorldOverlay(overlay, target);
      playUiClick(next === "none" ? "back" : "tab");
      setOverlay(next);
      if (next !== "atlas") setAtlasRegionId(null);
    },
    [overlay],
  );

  const handleCloseOverlay = useCallback(() => {
    if (overlay !== "none") {
      playUiClick("back");
    }
    setOverlay("none");
    setAtlasRegionId(null);
  }, [overlay]);

  const handleToggleControls = useCallback(() => {
    playUiClick("soft");
    setShowControls((visible) => !visible);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const intent = resolveWorldKeyIntent(event, {
        inFight,
        inContest,
        needsTeam,
        overlay,
        atlasZoomed: overlay === "atlas" && atlasRegionId !== null,
      });
      if (!intent) return;
      event.preventDefault();
      if (intent.type === "atlasBack") {
        playUiClick("back");
        setAtlasRegionId(null);
        return;
      }
      if (intent.type === "closeOverlay") {
        handleCloseOverlay();
        return;
      }
      if (intent.type === "toggleOverlay") {
        handleToggleOverlay(intent.overlay);
        return;
      }
      handleMove(intent.direction);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inFight, inContest, needsTeam, overlay, atlasRegionId, handleCloseOverlay, handleToggleOverlay, handleMove]);

  const regionIdMaybe = here && "regionId" in here && typeof here.regionId === "string" ? here.regionId : undefined;
  const biome = resolveBiomeId({
    regionId: regionIdMaybe,
    regionLabel: here?.regionLabel,
    regionCell: here?.position.region,
  });
  const biomeMeta = BIOME_META[biome];
  useAmbientScene(here ? resolveWorldAmbientScene(biome) : "none");
  const musicZone = here
    ? resolveMusicZoneForRegion({
        regionId: regionIdMaybe,
        regionLabel: here.regionLabel,
        regionCell: here.position.region,
        biome,
      })
    : null;
  useZoneMusic(musicZone);

  // Memoize connected 4-neighbor autotile grid per map so stepping within a map stays 60fps.
  const regionX = here?.position.region.x ?? 0;
  const regionY = here?.position.region.y ?? 0;
  const mapX = here?.position.map.x ?? 0;
  const mapY = here?.position.map.y ?? 0;
  const tiles = here?.tiles;
  const entrance = here?.entrance;
  const sideEntrances = here?.sideEntrances;
  const autotileCells = useMemo(() => {
    if (!tiles || !entrance || !sideEntrances) return undefined;
    const seed = `${biome}:${regionX},${regionY}:${mapX},${mapY}`;
    return computeAutotileGrid(tiles, seed, {
      pathConnectors: [entrance, ...sideEntrances],
    });
  }, [tiles, biome, regionX, regionY, mapX, mapY, entrance, sideEntrances]);

  if (!here) {
    return (
      <div className="anc-world-viewport anc-world-viewport--region-1" data-world-viewport="">
        <WorldScreenStyles />
        <p className="anc-world-loading-card">
          <PixelIcon name="world" scale={2} />
          <span>Loading…</span>
        </p>
      </div>
    );
  }

  return (
    <OverworldViewport
      here={here}
      biome={biome}
      biomeMeta={biomeMeta}
      inFight={inFight}
      inContest={inContest}
      message={message}
      overlay={overlay}
      atlasRegionId={atlasRegionId}
      showControls={showControls}
      autotileCells={autotileCells}
      serverLandmarks={serverLandmarks}
      serverAtmosphere={serverAtmosphere}
      onMove={handleMove}
      onFight={() => {
        playUiClick("confirm");
        void run(async () => RESULTS[await fight()]);
      }}
      onRunAway={() => {
        playBattleOutcome("escaped");
        void run(async () => (await runAway(), "You ran away."));
      }}
      onBossFight={() => {
        playUiClick("confirm");
        void run(async () => onBossFight((await fightBoss()).encounterId));
      }}
      onToggleOverlay={handleToggleOverlay}
      onCloseOverlay={handleCloseOverlay}
      onAtlasRegionChange={setAtlasRegionId}
      onToggleControls={handleToggleControls}
    />
  );
}
