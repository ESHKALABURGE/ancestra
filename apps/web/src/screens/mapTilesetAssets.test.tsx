import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { useMutation, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import lockedRegionJson from "../../../../content/regions/locked-region.json";
import region1Json from "../../../../content/regions/region-1.json";
import region2Json from "../../../../content/regions/region-2.json";
import type { api } from "../../../../convex/_generated/api";
import { TILE_TYPES, WORLD_SIZE } from "../../../../packages/contracts/src/index.ts";
import { Grid } from "./Grid";
import { WorldScreen } from "./WorldScreen";
import {
  PLAYER_SPRITE_SRC,
  resolveBiomeId,
  tileAssetForSymbol,
  tileImageSrc,
  type BiomeId,
  type TileAssetName,
} from "./worldScreenStyles";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

type Here = NonNullable<FunctionReturnType<typeof api.walk.here>>;

interface RegionMapJson {
  map: { x: number; y: number };
  entrance: { x: number; y: number };
  sideEntrances: Array<{ x: number; y: number }>;
  boss?: { tile: { x: number; y: number }; bossRef: string };
  tiles: string[];
}

interface RegionJson {
  id: BiomeId;
  label: string;
  cell: { x: number; y: number };
  maps: RegionMapJson[];
}

const REGIONS: readonly RegionJson[] = [
  region1Json as RegionJson,
  region2Json as RegionJson,
  lockedRegionJson as RegionJson,
];

const BIOMES: readonly BiomeId[] = ["region-1", "region-2", "locked-region"];

const TILE_ASSET_NAMES: readonly TileAssetName[] = [
  "open",
  "wild",
  "shallow",
  "deep",
  "rock",
  "trees",
  "safe_path",
  "landmark",
];

const PUBLIC_ROOT = fileURLToPath(new URL("../../public", import.meta.url));
const MAX_ASSET_BYTES = 5 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function publicFilePath(publicUrl: string): string {
  const rel = publicUrl.replace(/^\/+/, "");
  return join(PUBLIC_ROOT, rel);
}

function inspectPngAsset(publicUrl: string): {
  bytes: number;
  width: number;
  height: number;
  sha256: string;
} {
  const absPath = publicFilePath(publicUrl);
  expect(existsSync(absPath), `Expected PNG asset on disk at ${absPath}`).toBe(true);

  const size = statSync(absPath).size;
  expect(size, `${publicUrl} must be non-empty`).toBeGreaterThan(0);
  expect(size, `${publicUrl} must stay <= 5 MB`).toBeLessThanOrEqual(MAX_ASSET_BYTES);

  const buf = readFileSync(absPath);
  expect(buf.length, `${publicUrl} must include PNG header and IHDR chunk`).toBeGreaterThanOrEqual(24);
  expect(buf.subarray(0, 8).equals(PNG_SIGNATURE), `${publicUrl} must have a valid PNG signature`).toBe(true);
  expect(buf.toString("ascii", 12, 16), `${publicUrl} must start with IHDR chunk`).toBe("IHDR");

  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const sha256 = createHash("sha256").update(buf).digest("hex");

  return { bytes: size, width, height, sha256 };
}

function uniqueSymbolsInMap(tiles: readonly string[]): string[] {
  return [...new Set(tiles.join("").split(""))].sort();
}

function findRegionMap(regionId: BiomeId, mapX: number, mapY: number): { region: RegionJson; map: RegionMapJson } {
  const region = REGIONS.find((r) => r.id === regionId);
  if (!region) throw new Error(`Missing region JSON for ${regionId}`);
  const map = region.maps.find((m) => m.map.x === mapX && m.map.y === mapY);
  if (!map) throw new Error(`Missing map (${mapX},${mapY}) in ${regionId}`);
  return { region, map };
}

function stubWorldHere(region: RegionJson, map: RegionMapJson): void {
  const here: Here = {
    position: {
      region: region.cell,
      map: map.map,
      tile: map.entrance,
    },
    fight: null,
    contest: null,
    canMove: true,
    needsTeam: null,
    stepEnergy: 1,
    regionLabel: region.label,
    entrance: map.entrance,
    sideEntrances: map.sideEntrances,
    boss: map.boss?.tile ?? null,
    bossOffer: null,
    tiles: map.tiles,
  };

  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (args === "skip") return undefined;
    if (name === "walk:here") return here;
    if (name === "battles:view") return null;
    if (name === "capture:waiting") return null;
    if (name === "creatures:list") return [];
    throw new Error(`Unexpected query in mapTilesetAssets test: ${name}`);
  }) as typeof useQuery);
}

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  const send = Object.assign(vi.fn(), { withOptimisticUpdate: () => vi.fn() });
  vi.mocked(useMutation).mockReturnValue(send as unknown as ReturnType<typeof useMutation>);
});

describe("Three-biome map tileset assets and real-map rendering (#294)", () => {
  test("all 24 biome PNG tiles and overworld traveler sprite exist on disk as unique valid 32x32 PNGs <= 5 MB", () => {
    const allTileHashes = new Set<string>();

    for (const biome of BIOMES) {
      const biomeHashes = new Set<string>();
      for (const asset of TILE_ASSET_NAMES) {
        const url = tileImageSrc(biome, asset);
        const info = inspectPngAsset(url);
        expect(info.width, `${url} width`).toBe(32);
        expect(info.height, `${url} height`).toBe(32);
        biomeHashes.add(info.sha256);
        allTileHashes.add(info.sha256);
      }
      expect(biomeHashes.size, `${biome} must have 8 visually distinct tile PNGs`).toBe(8);
    }

    expect(allTileHashes.size, "all 24 biome tiles must be distinct PNG assets").toBe(24);

    const playerInfo = inspectPngAsset(PLAYER_SPRITE_SRC);
    expect(playerInfo.width, `${PLAYER_SPRITE_SRC} width`).toBe(32);
    expect(playerInfo.height, `${PLAYER_SPRITE_SRC} height`).toBe(32);
  });

  test("every decided tile symbol in TILE_TYPES maps to a distinct on-disk PNG tile per launch biome", () => {
    const canonicalSymbols = Object.keys(TILE_TYPES);
    expect(canonicalSymbols).toHaveLength(7);

    const resolvedAssets = canonicalSymbols.map((symbol) => tileAssetForSymbol(symbol));
    expect(new Set(resolvedAssets).size).toBe(canonicalSymbols.length);

    for (const biome of BIOMES) {
      const urls = canonicalSymbols.map((symbol) => tileImageSrc(biome, tileAssetForSymbol(symbol)));
      expect(new Set(urls).size, `${biome} must resolve distinct tile URLs for all 7 symbols`).toBe(7);
      for (const url of urls) {
        const info = inspectPngAsset(url);
        expect(info.width).toBe(32);
        expect(info.height).toBe(32);
      }
    }
  });

  test("renders real maps from content/regions/ through Grid with distinct PNG tile imagery for every tile type present", () => {
    const samples = [
      { regionId: "region-1" as const, mapX: 0, mapY: 0, expectedSymbols: [".", "*", "~", "=", "#", "T", "+"] },
      { regionId: "region-2" as const, mapX: 0, mapY: 0, expectedSymbols: [".", "*", "=", "#", "T"] },
      { regionId: "region-2" as const, mapX: 0, mapY: 1, expectedSymbols: [".", "*", "=", "#", "T", "+"] },
      { regionId: "locked-region" as const, mapX: 1, mapY: 0, expectedSymbols: [".", "*", "=", "#", "T"] },
    ];

    for (const sample of samples) {
      const { region, map } = findRegionMap(sample.regionId, sample.mapX, sample.mapY);
      const biome = resolveBiomeId({ regionId: region.id, regionLabel: region.label, regionCell: region.cell });
      expect(biome).toBe(sample.regionId);

      const presentSymbols = uniqueSymbolsInMap(map.tiles);
      expect(presentSymbols).toEqual([...sample.expectedSymbols].sort());

      const html = renderToStaticMarkup(
        <Grid
          size={WORLD_SIZE.tiles}
          tile="32px"
          label={`${region.label} map ${map.map.x + 1}, ${map.map.y + 1}`}
          renderCell={(at) => {
            const symbol = map.tiles[at.y]?.[at.x] ?? ".";
            const asset = tileAssetForSymbol(symbol);
            const src = tileImageSrc(biome, asset);
            return (
              <img
                src={src}
                alt=""
                width={32}
                height={32}
                className="anc-tile__img"
                data-tile-symbol={symbol}
                data-tile-asset={asset}
              />
            );
          }}
        />,
      );

      const renderedImgs = [
        ...html.matchAll(/<img[^>]*src="([^"]+)"[^>]*data-tile-symbol="([^"]+)"[^>]*data-tile-asset="([^"]+)"[^>]*>/g),
      ];
      expect(renderedImgs).toHaveLength(WORLD_SIZE.tiles * WORLD_SIZE.tiles);

      const srcBySymbol = new Map<string, Set<string>>();
      renderedImgs.forEach((match, index) => {
        const [, src, symbol] = match;
        const x = index % WORLD_SIZE.tiles;
        const y = Math.floor(index / WORLD_SIZE.tiles);
        expect(symbol).toBe(map.tiles[y]?.[x]);
        if (!srcBySymbol.has(symbol)) srcBySymbol.set(symbol, new Set());
        srcBySymbol.get(symbol)!.add(src);
      });

      expect([...srcBySymbol.keys()].sort()).toEqual(presentSymbols);

      const distinctUrls = new Set<string>();
      for (const [symbol, urls] of srcBySymbol.entries()) {
        expect(urls.size, `${region.label} symbol '${symbol}' must use one canonical tile image`).toBe(1);
        const [onlyUrl] = [...urls];
        expect(onlyUrl).toBe(tileImageSrc(biome, tileAssetForSymbol(symbol)));
        expect(existsSync(publicFilePath(onlyUrl)), `Rendered tile image ${onlyUrl} must exist on disk`).toBe(true);
        distinctUrls.add(onlyUrl);
      }

      expect(
        distinctUrls.size,
        `${region.label} map (${map.map.x},${map.map.y}) must show each tile type as its own distinct image`,
      ).toBe(presentSymbols.length);
    }

    // Also verify every tile across all 27 launch maps resolves to an on-disk 32x32 PNG.
    const verifiedDiskUrls = new Set<string>();
    let totalTilesChecked = 0;
    for (const region of REGIONS) {
      const biome = resolveBiomeId({ regionId: region.id, regionLabel: region.label, regionCell: region.cell });
      for (const map of region.maps) {
        for (const row of map.tiles) {
          for (const symbol of row) {
            totalTilesChecked++;
            const url = tileImageSrc(biome, tileAssetForSymbol(symbol));
            if (!verifiedDiskUrls.has(url)) {
              expect(existsSync(publicFilePath(url)), `Missing PNG for ${region.id} symbol '${symbol}': ${url}`).toBe(
                true,
              );
              verifiedDiskUrls.add(url);
            }
          }
        }
      }
    }
    expect(totalTilesChecked).toBe(27 * WORLD_SIZE.tiles * WORLD_SIZE.tiles);
  });

  test.each([
    {
      name: "Wakeshore map (0,0) with all 7 tile types",
      regionId: "region-1" as const,
      mapX: 0,
      mapY: 0,
      expectedWildClass: "anc-tile--wild-grass",
      expectedDeepClass: "anc-tile--deep-water",
      expectShallow: true,
      expectSafePath: true,
    },
    {
      name: "Cinderback map (0,0)",
      regionId: "region-2" as const,
      mapX: 0,
      mapY: 0,
      expectedWildClass: "anc-tile--wild-cinder",
      expectedDeepClass: "anc-tile--deep-lava",
      expectShallow: false,
      expectSafePath: false,
    },
    {
      name: "Cinderback boss map (0,1) with safe paths",
      regionId: "region-2" as const,
      mapX: 0,
      mapY: 1,
      expectedWildClass: "anc-tile--wild-cinder",
      expectedDeepClass: "anc-tile--deep-lava",
      expectShallow: false,
      expectSafePath: true,
    },
    {
      name: "Underglow cavern map (1,1)",
      regionId: "locked-region" as const,
      mapX: 1,
      mapY: 1,
      expectedWildClass: "anc-tile--wild-magma",
      expectedDeepClass: "anc-tile--deep-lava",
      expectShallow: false,
      expectSafePath: false,
    },
  ])("renders real $name through live WorldScreen with distinct tile types, traveler sprite, and Terrain Key", (c) => {
    const { region, map } = findRegionMap(c.regionId, c.mapX, c.mapY);
    stubWorldHere(region, map);

    const html = renderToStaticMarkup(<WorldScreen initialOverlay="key" />);
    const bodyHtml = html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, "");

    expect(bodyHtml).toContain(`anc-world-viewport--${c.regionId}`);
    expect(bodyHtml).toContain(`data-autotile-biome="${c.regionId}"`);
    expect(bodyHtml).toContain(`src="${PLAYER_SPRITE_SRC}"`);
    expect(bodyHtml).not.toContain("\u2014");

    const renderedSymbols = [...bodyHtml.matchAll(/data-tile-symbol="([^"]+)"/g)].map((m) => m[1]);
    expect(renderedSymbols).toHaveLength(WORLD_SIZE.tiles * WORLD_SIZE.tiles);

    const expectedCells = map.tiles.flatMap((row) => row.split(""));
    expect(renderedSymbols).toEqual(expectedCells);

    const presentSymbols = uniqueSymbolsInMap(map.tiles);
    for (const symbol of presentSymbols) {
      expect(bodyHtml).toContain(`data-tile-symbol="${symbol}"`);
    }

    // Live autotile canvas renders distinct non-empty SVG terrain layers for tile types present in the map JSON.
    for (const layer of ["ground", "wild", "liquid", "obstacles"]) {
      expect(bodyHtml).toContain(`<g data-terrain-layer="${layer}">`);
      expect(bodyHtml).not.toContain(`<g data-terrain-layer="${layer}"></g>`);
    }
    if (c.expectSafePath) {
      expect(bodyHtml).toContain('<g data-terrain-layer="paths">');
      expect(bodyHtml).not.toContain('<g data-terrain-layer="paths"></g>');
      expect(bodyHtml).toContain('data-tile-symbol="+"');
    } else {
      expect(bodyHtml).toContain('<g data-terrain-layer="paths"></g>');
    }

    // Biome-specific live tile classes distinguish wild, shallow water, and deep water vs lava on real DOM cells.
    expect(bodyHtml).toContain(c.expectedWildClass);
    expect(bodyHtml).toContain(c.expectedDeepClass);
    if (c.expectShallow) {
      expect(bodyHtml).toContain("anc-tile--shallow");
    } else {
      expect(bodyHtml).not.toContain("anc-tile--shallow");
    }

    // The Terrain Key has a swatch for every kind of tile on this map, and for no other.
    for (const symbol of Object.keys(TILE_TYPES)) {
      expect(bodyHtml.includes(`data-terrain-swatch="${symbol}"`)).toBe(presentSymbols.includes(symbol));
    }
  });
});
