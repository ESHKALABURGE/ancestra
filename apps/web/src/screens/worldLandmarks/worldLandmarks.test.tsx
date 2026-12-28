import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import lockedRegionJson from "../../../../../content/regions/locked-region.json";
import region1Json from "../../../../../content/regions/region-1.json";
import region2Json from "../../../../../content/regions/region-2.json";
import {
  ALL_AMBIENT_PARTICLE_KINDS,
  ALL_LANDMARK_KINDS,
  ALL_MAP_ATMOSPHERES,
  extractServerMapAtmosphere,
  getMapLandmarks,
  lookupLandmarkAt,
  lookupMapAtmosphere,
  MapSectorTag,
  normalizeLandmarkPlacements,
  resolveMapAtmosphere,
  WorldAmbientLayer,
  WorldLandmarkLayer,
  WorldLandmarkOverlay,
  WorldLandmarkSprite,
  worldLandmarkCss,
} from "./index";

interface RegionMapJson {
  map: { x: number; y: number };
  entrance: { x: number; y: number };
  sideEntrances?: Array<{ x: number; y: number }>;
  boss?: { tile: { x: number; y: number }; bossRef: string };
  tiles: string[];
}

interface RegionJson {
  id: string;
  label: string;
  maps: RegionMapJson[];
}

const REGIONS: readonly RegionJson[] = [
  region1Json as RegionJson,
  region2Json as RegionJson,
  lockedRegionJson as RegionJson,
];

function findLockedMap(regionId: string, mapX: number, mapY: number): RegionMapJson {
  const region = REGIONS.find((r) => r.id === regionId);
  if (!region) throw new Error(`Missing region JSON for ${regionId}`);
  const found = region.maps.find((m) => m.map.x === mapX && m.map.y === mapY);
  if (!found) throw new Error(`Missing map (${mapX},${mapY}) in ${regionId}`);
  return found;
}

describe("27-map environmental landmarks & atmosphere registry (#479)", () => {
  test("covers all 27 launch maps uniquely across Wakeshore, Cinderback, and Underglow", () => {
    expect(ALL_MAP_ATMOSPHERES).toHaveLength(27);

    const seenMapKeys = new Set<string>();
    const seenSectorNames = new Set<string>();

    for (const region of REGIONS) {
      expect(region.maps).toHaveLength(9);
      for (const mapData of region.maps) {
        const key = `${region.id}:${mapData.map.x},${mapData.map.y}`;
        const spec = lookupMapAtmosphere(region.id, mapData.map.x, mapData.map.y);
        expect(spec, `Expected atmosphere spec for ${key}`).toBeDefined();
        expect(seenMapKeys.has(key)).toBe(false);
        seenMapKeys.add(key);

        expect(spec!.sectorName.trim().length).toBeGreaterThan(2);
        expect(seenSectorNames.has(spec!.sectorName)).toBe(false);
        seenSectorNames.add(spec!.sectorName);
      }
    }

    expect(seenMapKeys.size).toBe(27);
    expect(lookupMapAtmosphere("unknown-region", 0, 0)).toBeUndefined();
  });

  test("strictly anchors every landmark across all 27 maps to Kristian's locked tile matrices with zero collisions", () => {
    let totalLandmarks = 0;

    for (const spec of ALL_MAP_ATMOSPHERES) {
      const mapData = findLockedMap(spec.regionId, spec.mapX, spec.mapY);
      expect(spec.landmarks.length).toBeGreaterThanOrEqual(5);
      expect(spec.landmarks.length).toBeLessThanOrEqual(9);

      const blocked = new Set<string>();
      blocked.add(`${mapData.entrance.x},${mapData.entrance.y}`);
      for (const side of mapData.sideEntrances ?? []) {
        blocked.add(`${side.x},${side.y}`);
      }
      if (mapData.boss?.tile) {
        blocked.add(`${mapData.boss.tile.x},${mapData.boss.tile.y}`);
      }

      const usedCoords = new Set<string>();
      for (const lm of spec.landmarks) {
        totalLandmarks++;
        const loc = `${spec.regionId} (${spec.mapX},${spec.mapY}) landmark "${lm.label}" at (${lm.x},${lm.y})`;

        expect(Number.isInteger(lm.x), `${loc}: x must be integer`).toBe(true);
        expect(Number.isInteger(lm.y), `${loc}: y must be integer`).toBe(true);
        expect(lm.x, `${loc}: x in 0..14`).toBeGreaterThanOrEqual(0);
        expect(lm.x, `${loc}: x in 0..14`).toBeLessThanOrEqual(14);
        expect(lm.y, `${loc}: y in 0..14`).toBeGreaterThanOrEqual(0);
        expect(lm.y, `${loc}: y in 0..14`).toBeLessThanOrEqual(14);

        const actualTile = mapData.tiles[lm.y]?.[lm.x];
        expect(actualTile, `${loc}: expected anchorTile '${lm.anchorTile}' but map has '${actualTile}'`).toBe(
          lm.anchorTile
        );

        const coordKey = `${lm.x},${lm.y}`;
        expect(blocked.has(coordKey), `${loc}: must not collide with entrance, sideEntrance, or boss tile`).toBe(false);
        expect(usedCoords.has(coordKey), `${loc}: duplicate coordinate on same map`).toBe(false);
        usedCoords.add(coordKey);

        if (lm.scale !== undefined) {
          expect(lm.scale).toBeGreaterThanOrEqual(0.85);
          expect(lm.scale).toBeLessThanOrEqual(1.25);
        }

        expect(lookupLandmarkAt(spec.regionId, spec.mapX, spec.mapY, lm.x, lm.y)).toEqual(lm);
      }

      expect(
        lookupLandmarkAt(spec.regionId, spec.mapX, spec.mapY, mapData.entrance.x, mapData.entrance.y)
      ).toBeUndefined();
    }

    expect(totalLandmarks).toBeGreaterThanOrEqual(200);
  });

  test("contains zero em dashes across all 27 sector names, subtitles, and landmark labels", () => {
    const emDash = "\u2014";
    for (const spec of ALL_MAP_ATMOSPHERES) {
      expect(spec.sectorName).not.toContain(emDash);
      expect(spec.subtitle).not.toContain(emDash);
      for (const lm of spec.landmarks) {
        expect(lm.label).not.toContain(emDash);
      }
    }
  });

  test("uses all 30 landmark kinds and all 9 ambient particle kinds across the launch universe", () => {
    const usedKinds = new Set(ALL_MAP_ATMOSPHERES.flatMap((m) => m.landmarks.map((l) => l.kind)));
    const usedAmbients = new Set(ALL_MAP_ATMOSPHERES.map((m) => m.ambient));

    expect(ALL_LANDMARK_KINDS).toHaveLength(30);
    for (const kind of ALL_LANDMARK_KINDS) {
      expect(usedKinds.has(kind), `Expected landmark kind '${kind}' to appear on at least one map`).toBe(true);
    }

    expect(ALL_AMBIENT_PARTICLE_KINDS).toHaveLength(9);
    for (const ambient of ALL_AMBIENT_PARTICLE_KINDS) {
      expect(usedAmbients.has(ambient), `Expected ambient '${ambient}' to appear on at least one map`).toBe(true);
    }
  });
});

describe("27-map landmark & ambient UI components (#479)", () => {
  test("renders bespoke 16-bit SVG sprites cleanly for every single one of the 30 LandmarkKinds", () => {
    for (const kind of ALL_LANDMARK_KINDS) {
      const html = renderToStaticMarkup(<WorldLandmarkSprite kind={kind} accent="#F2B33D" label={`Test ${kind}`} />);
      expect(html).toContain('viewBox="0 0 32 32"');
      expect(html).toContain(`data-landmark-sprite="${kind}"`);
      expect(html).toContain("<rect");
      expect(html).toContain(`Test ${kind}`);
    }
  });

  test("renders WorldLandmarkLayer for all 3 regions and dims landmark gently when player stands on its tile", () => {
    const samples = [
      { regionId: "region-1", mapX: 1, mapY: 1 },
      { regionId: "region-2", mapX: 0, mapY: 1 },
      { regionId: "locked-region", mapX: 1, mapY: 1 },
    ] as const;

    for (const sample of samples) {
      const spec = lookupMapAtmosphere(sample.regionId, sample.mapX, sample.mapY)!;
      const stoodOn = spec.landmarks[0];

      const html = renderToStaticMarkup(
        <WorldLandmarkLayer
          regionId={sample.regionId}
          mapX={sample.mapX}
          mapY={sample.mapY}
          playerX={stoodOn.x}
          playerY={stoodOn.y}
        />
      );

      expect(html).toContain(`data-world-landmarks="${sample.regionId}:${sample.mapX},${sample.mapY}"`);
      expect(html).toContain(`grid-column:${stoodOn.x + 1}`);
      expect(html).toContain(`grid-row:${stoodOn.y + 1}`);
      expect(html).toContain("anc-wl-cell--under-player");
      expect(html).toContain('data-under-player="true"');
      expect(html).toContain(`data-landmark-kind="${stoodOn.kind}"`);
    }

    expect(renderToStaticMarkup(<WorldLandmarkLayer regionId="nonexistent" mapX={0} mapY={0} />)).toBe("");
  });

  test("renders WorldAmbientLayer cleanly for all 9 ambient kinds and honors reduced motion in CSS", () => {
    for (const ambient of ALL_AMBIENT_PARTICLE_KINDS) {
      const html = renderToStaticMarkup(
        <WorldAmbientLayer ambient={ambient} tintOverlay="rgba(255, 224, 150, 0.08)" />
      );
      expect(html).toContain(`data-world-ambient="${ambient}"`);
      expect(html).toContain(`anc-wl-particle--${ambient}`);
      expect(html).toContain("rgba(255, 224, 150, 0.08)");
    }

    expect(worldLandmarkCss).toContain("pointer-events: none;");
    expect(worldLandmarkCss).toContain("opacity: 0.45;");
    expect(worldLandmarkCss).toContain("@media (prefers-reduced-motion: reduce)");
  });

  test("renders MapSectorTag and WorldLandmarkOverlay cleanly across all 3 regions", () => {
    const regionSamples = [
      lookupMapAtmosphere("region-1", 1, 1)!,
      lookupMapAtmosphere("region-2", 0, 1)!,
      lookupMapAtmosphere("locked-region", 2, 2)!,
    ];

    for (const spec of regionSamples) {
      const tagHtml = renderToStaticMarkup(<MapSectorTag atmosphere={spec} />);
      expect(tagHtml).toContain(`anc-wl-sector-tag--${spec.regionId}`);
      expect(tagHtml).toContain(spec.sectorName);
      expect(tagHtml).toContain('role="tooltip"');

      const overlayHtml = renderToStaticMarkup(
        <WorldLandmarkOverlay regionId={spec.regionId} mapX={spec.mapX} mapY={spec.mapY} />
      );
      expect(overlayHtml).toContain(`data-world-landmarks="${spec.regionId}:${spec.mapX},${spec.mapY}"`);
      expect(overlayHtml).toContain(`data-world-ambient="${spec.ambient}"`);
    }
  });

  test("resolves Season 1 server-supplied landmark placements over practice defaults and validates placements (#522)", () => {
    const practice = getMapLandmarks("region-1", 1, 1);
    expect(practice.length).toBeGreaterThanOrEqual(5);
    expect(getMapLandmarks("unknown-region", 0, 0)).toEqual([]);

    // Normalization filters out-of-bounds/unknown kinds, clamps scale, strips em dashes, and fills default labels.
    const normalized = normalizeLandmarkPlacements([
      { x: 5, y: 7, kind: "sun_shrine_arch", scale: 2.5 },
      { x: 9, y: 3, kind: "crystal_spire", label: "Deep\u2014Crystal", scale: 0.4, accent: "#67E8F9" },
      { x: -1, y: 2, kind: "ember_brazier" },
      { x: 15, y: 2, kind: "ember_brazier" },
      { x: 3.5, y: 2, kind: "ember_brazier" },
      { x: 2, y: 2, kind: "not_a_real_kind" as never },
    ]);
    expect(normalized).toHaveLength(2);
    expect(normalized[0]).toMatchObject({ x: 5, y: 7, kind: "sun_shrine_arch", label: "Sun Shrine Arch", scale: 1.25 });
    expect(normalized[1]).toMatchObject({
      x: 9,
      y: 3,
      kind: "crystal_spire",
      label: "Deep-Crystal",
      scale: 0.85,
      accent: "#67E8F9",
    });

    // Server placements strictly replace practice coordinates without leaking old coordinates.
    const resolvedServer = resolveMapAtmosphere({
      regionId: "region-1",
      mapX: 1,
      mapY: 1,
      serverLandmarks: [{ x: 1, y: 1, kind: "obsidian_arch", label: "Seed Gate" }],
      serverAtmosphere: { sectorName: "Generated Inlet", subtitle: "Created by the Season 1 seed." },
    });
    expect(resolvedServer?.landmarkSource).toBe("server");
    expect(resolvedServer?.atmosphere.landmarks).toHaveLength(1);
    expect(resolvedServer?.atmosphere.landmarks[0].label).toBe("Seed Gate");
    expect(resolvedServer?.atmosphere.sectorName).toBe("Generated Inlet");

    // Empty server placement list yields zero landmarks (never falls back to practice placements).
    const resolvedEmpty = resolveMapAtmosphere({
      regionId: "region-1",
      mapX: 1,
      mapY: 1,
      serverLandmarks: [],
    });
    expect(resolvedEmpty?.landmarkSource).toBe("server");
    expect(resolvedEmpty?.atmosphere.landmarks).toEqual([]);

    // Extractor supports both top-level `landmarks` and nested `map.landmarks`.
    expect(extractServerMapAtmosphere({ position: {} })).toBeUndefined();
    const extracted = extractServerMapAtmosphere({
      map: {
        landmarks: [{ x: 6, y: 6, kind: "harbor_lantern" }],
        sectorName: "Hidden Cove",
        ambient: "gull_shadows",
      },
    });
    expect(extracted?.landmarks).toHaveLength(1);
    expect(extracted?.sectorName).toBe("Hidden Cove");
    expect(extracted?.ambient).toBe("gull_shadows");

    // WorldLandmarkOverlay honors `serverLandmarks` directly.
    const serverOverlayHtml = renderToStaticMarkup(
      <WorldLandmarkOverlay
        regionId="region-2"
        mapX={0}
        mapY={1}
        serverLandmarks={[{ x: 8, y: 8, kind: "caldera_monolith", label: "Season Monolith" }]}
      />
    );
    expect(serverOverlayHtml).toContain('data-landmark-source="server"');
    expect(serverOverlayHtml).toContain('data-landmark-label="Season Monolith"');
    expect(serverOverlayHtml.match(/data-landmark-kind="/g)).toHaveLength(1);

    // MapSectorTag omits rendering when server explicitly clears sectorName.
    expect(
      renderToStaticMarkup(
        <MapSectorTag
          atmosphere={{
            ...lookupMapAtmosphere("region-1", 1, 1)!,
            sectorName: "",
          }}
        />
      )
    ).toBe("");
  });
});
