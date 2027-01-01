import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AutotileTerrainCanvas } from "../../apps/web/src/screens/Grid";
import { computeAutotileGrid } from "../../apps/web/src/screens/worldAutotile";
import { ALL_MAP_ATMOSPHERES } from "../../apps/web/src/screens/worldLandmarks/registry";
import type { LandmarkKind, RegionBiomeId } from "../../apps/web/src/screens/worldLandmarks/types";
import { WorldLandmarkSprite } from "../../apps/web/src/screens/worldLandmarks/WorldLandmarkLayer";
import { WORLD_SIZE, type Region, type WorldMap } from "../../packages/contracts/src/index.ts";

// A page with every region as one picture, drawn by the same parts as the game's own map screen, so that the secret
// session sees what a player will see. It has no script and loads nothing.

/** One map is this many pixels wide. */
const SIZE = 480;
const TILE = SIZE / WORLD_SIZE.tiles;

/** The practice world has its landmarks in the screens, and a new one in its map. */
const landmarksOf = (region: Region, { map, landmarks }: WorldMap) =>
  landmarks ?? ALL_MAP_ATMOSPHERES.find(({ regionId, mapX, mapY }) => regionId === region.id && mapX === map.x && mapY === map.y)?.landmarks ?? [];

function oneMap(region: Region, map: WorldMap) {
  const biome = region.id as RegionBiomeId;
  const at = ({ x, y }: { x: number; y: number }, unit = TILE) => ({ left: x * unit, top: y * unit });
  return h(
    "div",
    { key: `${map.map.x},${map.map.y}`, className: "map", style: at(map.map, SIZE) },
    h(AutotileTerrainCanvas, { cells: computeAutotileGrid(map.tiles, `${biome}:${map.map.x},${map.map.y}`), size: WORLD_SIZE.tiles, biome, entrance: map.entrance, sideEntrances: map.sideEntrances, boss: map.boss?.tile ?? null }),
    ...landmarksOf(region, map).map(({ x, y, kind, label }) => h("div", { key: `${x},${y}`, className: "landmark", style: at({ x, y }) }, h(WorldLandmarkSprite, { kind: kind as LandmarkKind, label }))),
    map.boss && h("div", { className: "boss", style: at(map.boss.tile) }),
  );
}

const STYLE = `body{margin:0;background:#222}section{position:relative;width:${3 * SIZE}px;height:${3 * SIZE}px;margin-bottom:${TILE}px}
.map{position:absolute;box-sizing:border-box;width:${SIZE}px;height:${SIZE}px;outline:1px solid #0006}.map>svg{display:block;width:100%;height:100%}
.landmark,.boss{position:absolute;width:${TILE}px;height:${TILE}px}.boss{box-sizing:border-box;border:3px solid #f0f}`;

/** The three regions below each other, with a thin line where one map ends. A pink square is a boss. */
export const mapPicture = (regions: readonly Region[]): string =>
  `<!doctype html><meta charset="utf-8"><title>Maps</title><style>${STYLE}</style>${renderToStaticMarkup(h("main", null, regions.map((region) => h("section", { key: region.id }, region.maps.map((map) => oneMap(region, map))))))}\n`;
