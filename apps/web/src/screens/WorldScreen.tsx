import { useMutation, useQuery } from "convex/react";
import { useEffect, type CSSProperties } from "react";
import { api } from "../../../../convex/_generated/api";
import { TILE_TYPES, tileAt, WORLD_SIZE } from "../../../../packages/contracts/src/index.ts";
import { neighbour, tilesBeside, type Direction } from "../../../../packages/game-rules/src/walking.ts";
import { mapKey, sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import { Badge, Button, Card, PixelIcon } from "../ui-kit";
import { ArrowPad } from "./ArrowPad";
import { BattleScreen, useFightToShow } from "./BattleScreen";
import { Grid } from "./Grid";
import { useAction } from "./useAction";
import { WorldMapCard } from "./WorldMapCard";
import {
  BIOME_META,
  PLAYER_SPRITE_SRC,
  resolveBiomeId,
  tileAssetForSymbol,
  tileImageSrc,
  WorldScreenStyles,
} from "./worldScreenStyles";

const KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const RESULTS = {
  win: "You won. You stay where you are.",
  loss: "You lost, and woke up at the entrance of this map.",
};

/** The map the player is on, then the whole world. A fight that can really be fought is shown in their place. */
export function WorldScreen() {
  const fight = useFightToShow();
  if (fight) return <BattleScreen view={fight.view} onLeave={fight.leave} />;
  return (
    <div className="anc-world-stack">
      <WorldScreenStyles />
      <MapCard />
      <WorldMapCard />
    </div>
  );
}

/** Sunlit 16-bit overworld exploration card with pixel tiles, carved shrine frame, and 8-way compass rose (D-69, #294). */
function MapCard() {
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
      store.setQuery(api.walk.here, {}, { ...shown, position });
    }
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

  if (!here) {
    return (
      <Card>
        <p className="anc-world-loading">
          <PixelIcon name="world" scale={2} />
          <span>Loading…</span>
        </p>
      </Card>
    );
  }

  const { map, tile } = here.position;
  const regionIdMaybe = "regionId" in here && typeof here.regionId === "string" ? here.regionId : undefined;
  const biome = resolveBiomeId({
    regionId: regionIdMaybe,
    regionLabel: here.regionLabel,
    regionCell: here.position.region,
  });
  const biomeMeta = BIOME_META[biome];

  return (
    <Card title={here.regionLabel} className={`anc-world-card anc-world-card--${biome}`}>
      <div className="anc-world-hud">
        <p className="anc-world-hud__badges">
          <Badge>
            Map {map.x + 1}, {map.y + 1}
          </Badge>{" "}
          <Badge>
            Tile {tile.x + 1}, {tile.y + 1}
          </Badge>{" "}
          <Badge tone="energy">{here.movesLeft} paid moves left</Badge>
        </p>
        <span className="anc-world-hud__biome">
          <img
            src={tileImageSrc(biome, "open")}
            alt=""
            aria-hidden="true"
            className="anc-world-hud__biome-swatch"
          />
          <span>{biomeMeta.islandTitle}</span>
        </span>
      </div>

      {here.fight && (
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
            <Button variant="primary" onClick={() => void run(async () => RESULTS[await fight()])}>
              Fight
            </Button>{" "}
            <Button onClick={() => void run(async () => (await runAway(), "You ran away."))}>Run away</Button>
          </p>
        </div>
      )}

      <div className="anc-overworld-layout">
        <div className="anc-map-stage">
          <div className="anc-map-frame">
            <div className="anc-map-frame__inner">
              <Grid
                size={WORLD_SIZE.tiles}
                tile="minmax(0, 1fr)"
                className="anc-grid--overworld"
                label={`Map of ${WORLD_SIZE.tiles} by ${WORLD_SIZE.tiles} tiles. You are on tile ${tile.x + 1}, ${tile.y + 1}.`}
                renderCell={(at) => {
                  const symbol = here.tiles[at.y]?.[at.x] ?? ".";
                  const asset = tileAssetForSymbol(symbol);
                  const isPlayer = sameCell(at, tile);
                  const isEntrance = sameCell(at, here.entrance);
                  const isBoss = Boolean(here.boss && sameCell(at, here.boss));
                  const delaySec = -(((at.x * 3 + at.y * 5) % 6) * 0.42).toFixed(2);
                  const tileStyle = { "--anc-tile-delay": `${delaySec}s` } as CSSProperties;

                  const tileClasses = [
                    "anc-tile",
                    !isEntrance && asset === "wild" ? `anc-tile--wild anc-tile--wild-${biomeMeta.wildKind}` : "",
                    !isEntrance && asset === "shallow" ? "anc-tile--shallow" : "",
                    !isEntrance && asset === "deep" ? `anc-tile--deep-${biomeMeta.deepKind}` : "",
                    isEntrance ? "anc-tile--entrance" : "",
                    isBoss ? "anc-tile--boss" : "",
                    isPlayer ? "anc-tile--player" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <span className={tileClasses} style={tileStyle}>
                      <img
                        src={tileImageSrc(biome, isEntrance ? "landmark" : asset)}
                        alt=""
                        aria-hidden="true"
                        className="anc-tile__img"
                      />
                      {isEntrance && <span aria-hidden="true" className="anc-tile__entrance-rim" />}
                      {isBoss && (
                        <span aria-hidden="true" className="anc-tile__boss-aura">
                          <span className="anc-tile__boss-crest">
                            <PixelIcon name="crown" scale={1} />
                          </span>
                        </span>
                      )}
                      {isPlayer && (
                        <>
                          <span aria-hidden="true" className="anc-tile__player-ring" />
                          <img
                            src={PLAYER_SPRITE_SRC}
                            alt=""
                            aria-hidden="true"
                            className="anc-tile__player-sprite"
                          />
                        </>
                      )}
                    </span>
                  );
                }}
              />
            </div>
          </div>
        </div>

        <aside className="anc-overworld-deck" aria-label="Explorer controls">
          <div className="anc-deck-panel">
            <h3 className="anc-deck-panel__title">
              <PixelIcon name="world" scale={1} />
              <span>Compass Rose</span>
            </h3>
            <div className="anc-deck-compass-wrap">
              <ArrowPad
                disabled={inFight}
                onMove={(direction) => void run(async () => void (await move({ direction })))}
              />
              <p className="anc-compass__hint">
                ● you, E entrance{here.boss ? ", B boss" : ""}. Arrow keys work too, except for the corners.
              </p>
            </div>
          </div>

          <p role="status" className="anc-world-status">
            {message}
          </p>

          <div className="anc-deck-panel anc-deck-panel--parchment">
            <h3 className="anc-deck-panel__title">
              <PixelIcon name="region" scale={1} />
              <span>Terrain Key</span>
            </h3>
            <ul className="anc-legend-markers" aria-label="Map markers">
              <li className="anc-legend-markers__chip">
                <img
                  src={PLAYER_SPRITE_SRC}
                  alt=""
                  aria-hidden="true"
                  className="anc-legend__thumb anc-legend__thumb--sprite"
                />
                <span>Traveler</span>
              </li>
              <li className="anc-legend-markers__chip">
                <img
                  src={tileImageSrc(biome, "landmark")}
                  alt=""
                  aria-hidden="true"
                  className="anc-legend__thumb"
                />
                <span>Entrance</span>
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
              {Object.entries(TILE_TYPES).map(([symbol, { label, walk }]) => {
                const displayLabel =
                  biome === "region-1"
                    ? label.toLowerCase()
                    : symbol === "."
                      ? "basalt ground"
                      : symbol === "*"
                        ? "cinder field"
                        : symbol === "="
                          ? "lava"
                          : symbol === "T"
                            ? "volcanic barriers"
                            : label.toLowerCase();
                return (
                  <li key={symbol} className={walk ? "anc-legend__item" : "anc-legend__item anc-legend__item--blocked"}>
                    <img
                      src={tileImageSrc(biome, tileAssetForSymbol(symbol))}
                      alt=""
                      aria-hidden="true"
                      className="anc-legend__thumb"
                    />
                    <span className="anc-legend__text">
                      <span className="anc-legend__symbol">{symbol}</span> {displayLabel}
                      {walk ? "" : <span className="anc-legend__blocked"> (blocked)</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>
    </Card>
  );
}
