import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { TILE_TYPES, tileAt, WORLD_SIZE } from "../../../../packages/contracts/src/index.ts";
import { MapLight } from "./MapLight";
import { neighbour, tilesBeside, type Direction } from "../../../../packages/game-rules/src/walking.ts";
import { mapKey, sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import {
  Button,
  Loading,
  PixelIcon,
  playBattleOutcome,
  playCardDisabled,
  playUiClick,
  resolveMusicZoneForRegion,
  resolveWorldAmbientScene,
  useAmbientScene,
  useZoneMusic,
  type PixelIconName,
  picture,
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
  /**
   * Optional Season 1 Seed server-supplied landmark placements for the current map (docs/design/season-seed.md §5).
   * When provided (or when `api.walk.here` attaches server placements via `landmarks` / `map.landmarks`),
   * these placements strictly override the practice-world fallback registry (`getMapLandmarks`).
   */
  serverLandmarks?: readonly MapLandmarkPlacement[];
  /** Optional Season 1 Seed server-supplied atmosphere metadata override for the current map. */
  serverAtmosphere?: ServerMapAtmosphere;
  /** Leads to the tasks, where energy comes from. */
  onTasks?: () => void;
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
  serverLandmarks,
  serverAtmosphere,
  onTasks,
}: WorldScreenProps = {}) {
  const { view, leave, show, justBegun } = useFightToShow();
  if (view) return <BattleScreen view={view} onLeave={leave} justBegun={justBegun} />;
  return (
    <MapCard
      onBossFight={show}
      initialOverlay={initialOverlay}
      initialAtlasRegionId={initialAtlasRegionId}
      serverLandmarks={serverLandmarks}
      serverAtmosphere={serverAtmosphere}
      onTasks={onTasks}
    />
  );
}

/** Something to know or to choose, over the map: at the end of it where the player does not stand. */
function Notice({ icon, says, children, choices }: { icon: PixelIconName; says: string; children?: ReactNode; choices?: ReactNode }) {
  return (
    <div className="anc-pn anc-world-notice" role={choices ? undefined : "status"}>
      <span className="anc-world-notice__crest" aria-hidden="true">
        <PixelIcon name={icon} scale={2} />
      </span>
      <div>
        <strong>{says}</strong> {children}
      </div>
      {choices && <div className="anc-world-notice__choices">{choices}</div>}
    </div>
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
    <Notice icon="pvp" says={reason} />
  );
}

/** Renders the traveler pixel sprite with a seamless 16-bit SVG fallback if the sprite PNG is absent. */
function PlayerToken({ className }: { className: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <TravelerFallbackSvg className={className} />;
  return (
    <img
      src={picture(PLAYER_SPRITE_SRC)}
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
  onTasks?: () => void;
  /** Whether to point at where creatures are: for somebody who never caught one. */
  firstWalk?: boolean;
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
  onTasks,
  firstWalk = false,
}: OverworldViewportProps) {
  const { map, tile } = here.position;
  const atlasOpen = overlay === "atlas";
  const keyOpen = overlay === "key";
  const needsTeam = Boolean(here.needsTeam);
  // Nothing else keeps the player here, so it is the energy that is gone.
  const tired = !here.canMove && !inFight && !inContest && !needsTeam;
  const canStepTiles = !inFight && !inContest && !needsTeam && here.canMove && !atlasOpen;
  const palette = getBiomeTerrainPalette(biome);
  const terrainSeed = `${biome}:${here.position.region.x},${here.position.region.y}:${map.x},${map.y}`;
  const cells =
    autotileCells ??
    computeAutotileGrid(here.tiles, terrainSeed);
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
            <MapLight biome={biome} tiles={here.tiles} entrances={[here.entrance, ...here.sideEntrances]} landmarks={resolvedMapAtmosphere?.atmosphere.landmarks ?? []} />
            {/* Over the landmarks, and not in a tile, so a step is seen as a step. On another map it is there at once. */}
            <span
              key={terrainSeed}
              className="anc-walker"
              aria-hidden="true"
              style={{ width: `${100 / WORLD_SIZE.tiles}%`, height: `${100 / WORLD_SIZE.tiles}%`, transform: `translate(${tile.x * 100}%, ${tile.y * 100}%)` }}
            >
              <span className="anc-walker__lamp" />
              <span className="anc-tile__player-shadow" />
              <span className="anc-tile__player-ring" />
              <PlayerToken className="anc-tile__player-sprite" />
            </span>
          </div>
          <div className="anc-world-says" data-end={tile.y > 7 ? "top" : "bottom"}>
            <p role="status" className="anc-world-message">
              {tired ? null : message}
            </p>
            {tired && (
              <Notice
                icon="energy"
                says="You are out of energy."
                choices={
                  <Button variant="primary" onClick={onTasks}>
                    Earn energy
                  </Button>
                }
              />
            )}
            {firstWalk && canStepTiles && !message && !here.bossOffer && here.tiles[tile.y]?.[tile.x] !== "*" && (
              <p className="anc-world-message anc-world-hint">
                Creatures hide here: <TerrainTileSwatch biome={biome} symbol="*" className="anc-legend__thumb" />
              </p>
            )}
            {here.contest && <InContest reason={here.contest.reason} pickBy={here.contest.pickBy} />}
            {!here.contest && here.needsTeam && (
              <Notice icon="team" says={here.needsTeam}>
                You can do that on the Team page.
              </Notice>
            )}
            {here.fight && (
              <Notice
                icon="pvp"
                says="A wild creature appears!"
                choices={
                  <>
                    <Button variant="primary" onClick={onFight}>
                      Fight
                    </Button>{" "}
                    <Button onClick={onRunAway}>Run away</Button>
                  </>
                }
              >
                Battles are not built yet, so for now fighting always wins.
              </Notice>
            )}
            {here.bossOffer && !tired && (
              <Notice
                icon="crown"
                says={here.bossOffer.name ? `${here.bossOffer.name} is here!` : "A boss and its escorts are here!"}
                choices={
                  <Button variant="primary" disabled={!here.bossOffer.canPay || here.bossOffer.opensAgainAt !== undefined || here.bossOffer.lockedReason !== undefined} onClick={onBossFight}>
                    Fight
                  </Button>
                }
              >
                {here.bossOffer.tileLine} {entryCostWords(here.bossOffer)}
              </Notice>
            )}
          </div>
        </div>
      </div>

      {/* Where you are, the map and the key, and the arrows: around the map, or in one bar under it where there is no room beside it. */}
      <div className="anc-world-bar">
        <div className="anc-world-where">
          <h2>{here.regionLabel}</h2>
          {resolvedMapAtmosphere?.atmosphere.sectorName && (
            <MapSectorTag atmosphere={resolvedMapAtmosphere.atmosphere} className="anc-world-where__map" />
          )}
          <p>
            <PixelIcon name="energy" scale={1} />
            <span className="anc-sr-only">Energy </span>
            {here.stepEnergy} a step
          </p>
        </div>
        <div className="anc-world-dock" role="toolbar" aria-label="World tools">
          <button
            type="button"
            className="anc-round anc-world-tool"
            aria-label="Map"
            title="Map (M)"
            aria-expanded={atlasOpen}
            aria-controls={atlasOpen ? "anc-world-atlas-overlay" : undefined}
            aria-keyshortcuts="M"
            data-world-action="map"
            onClick={() => onToggleOverlay("atlas")}
          >
            <PixelIcon name="world" scale={2} />
          </button>
          <button
            type="button"
            className="anc-round anc-world-tool"
            aria-label="Terrain Key"
            title="Terrain Key (K)"
            aria-expanded={keyOpen}
            aria-controls={keyOpen ? "anc-world-key-popover" : undefined}
            aria-keyshortcuts="K"
            data-world-action="key"
            onClick={() => onToggleOverlay("key")}
          >
            <PixelIcon name="region" scale={2} />
          </button>
        </div>
        {!inContest && (
          <div className="anc-world-pad-dock" data-world-pad-dock="">
            <ArrowPad floating disabled={inFight || needsTeam} onMove={onMove} />
          </div>
        )}
      </div>

      {/* Floating translucent Terrain Key popover (K hotkey) */}
      {keyOpen && (
        <aside id="anc-world-key-popover" className="anc-pn anc-world-key-popover" role="region" aria-label="Terrain Key">
          <div className="anc-world-popover__header">
            <h3>Terrain Key</h3>
            <button
              type="button"
              className="anc-round"
              aria-label="Close terrain key"
              onClick={onCloseOverlay}
            >
              <PixelIcon name="close" scale={1} />
            </button>
          </div>

          <ul className="anc-legend-markers" aria-label="Map markers">
            <li className="anc-legend-markers__chip">
              <PlayerToken className="anc-legend__thumb anc-legend__thumb--sprite" />
              <span>You</span>
            </li>
            <li className="anc-legend-markers__chip">
              <TerrainTileSwatch biome={biome} landmark="entrance" className="anc-legend__thumb" />
              <span>Entrance</span>
            </li>
            <li className="anc-legend-markers__chip">
              <TerrainTileSwatch biome={biome} landmark="side" className="anc-legend__thumb anc-legend__thumb--side" />
              <span>Side entrance</span>
            </li>
            {here.boss && (
              <li className="anc-legend-markers__chip">
                <span aria-hidden="true" className="anc-legend__thumb anc-legend__thumb--boss">
                  <PixelIcon name="crown" scale={1} />
                </span>
                <span>Boss</span>
              </li>
            )}
          </ul>

          <ul className="anc-legend-grid" aria-label="Terrain tiles">
            {Object.entries(TILE_TYPES).filter(([symbol]) => here.tiles.some((row) => row.includes(symbol))).map(([symbol, { label, walk }]) => {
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
                    {displayLabel}
                    {walk ? "" : <small> (blocked)</small>}
                    {symbol === "*" && <small className="anc-legend__most"> most creatures</small>}
                  </span>
                </li>
              );
            })}
          </ul>

          <p className="anc-legend-note">If you lose a fight, you wake up at an entrance.</p>
          <p className="anc-legend-note anc-legend-note--keys">Arrow keys or WASD walk. M opens the map, K this key.</p>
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
            className="anc-pn anc-world-atlas-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Island Cartographer's Atlas"
          >
            <header className="anc-world-atlas-panel__header">
              <h2>Island Atlas</h2>
              <div>
                <button
                  type="button"
                  className="anc-round"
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
  serverLandmarks,
  serverAtmosphere,
  onTasks,
}: {
  initialOverlay: WorldOverlay;
  initialAtlasRegionId: string | null;
  serverLandmarks?: readonly MapLandmarkPlacement[];
  serverAtmosphere?: ServerMapAtmosphere;
  onBossFight: (encounterId: FightView["encounterId"]) => void;
  onTasks?: () => void;
}) {
  const here = useQuery(api.walk.here);
  const creatures = useQuery(api.creatures.list);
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
  const autotileCells = useMemo(() => {
    if (!tiles) return undefined;
    const seed = `${biome}:${regionX},${regionY}:${mapX},${mapY}`;
    return computeAutotileGrid(tiles, seed);
  }, [tiles, biome, regionX, regionY, mapX, mapY]);

  if (!here) {
    return (
      <div className="anc-world-viewport anc-world-viewport--region-1" data-world-viewport="">
        <WorldScreenStyles />
        <Loading />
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
      onTasks={onTasks}
      firstWalk={creatures?.length === 1 && creatures[0]?.origin === "starter"}
    />
  );
}
