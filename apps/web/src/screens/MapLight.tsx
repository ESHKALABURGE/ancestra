import { WORLD_SIZE } from "../../../../packages/contracts/src/index.ts";
import type { LandmarkKind } from "./worldLandmarks";
import { tileAssetForSymbol, type BiomeId } from "./worldScreenStyles";

// The light over a map, and the small lights in it. Everything is drawn on top of the tiles: no picture is changed.
// Which of it shows is up to `data-light` on <html> (dayLight.ts). Which lights there are comes from the map alone, so
// a map that was generated for a season gets them too.

type Glow = "warm" | "lava" | "teal" | "violet" | "gate";
interface Lamp {
  x: number;
  y: number;
  glow: Glow;
  /** How far it reaches, in tiles. */
  reach: number;
}

const COLOURS: Record<Exclude<Glow, "gate">, string> = { warm: "#FFC46B", lava: "#FF7A2E", teal: "#6FF0DC", violet: "#C79BFF" };

/** The landmarks that give light. */
const LIT: Partial<Record<LandmarkKind, [Glow, number]>> = {
  harbor_lantern: ["warm", 2.1],
  lighthouse_ruin: ["warm", 2.6],
  sun_shrine_arch: ["warm", 1.9],
  ember_brazier: ["lava", 2.1],
  magma_fissure: ["lava", 1.7],
  fumarole_vent: ["lava", 1.4],
  lava_bridge_post: ["lava", 1.4],
  spore_lantern: ["teal", 2.1],
  glow_pool: ["teal", 2],
  luminous_root_bridge: ["teal", 1.6],
  crystal_spire: ["violet", 1.8],
  prism_cluster: ["violet", 1.7],
  amethyst_geode: ["violet", 1.6],
};

export interface MapLightProps {
  biome: BiomeId;
  tiles: readonly string[];
  /** The ways in and out, which are lit so that they are found at night. */
  entrances: readonly { x: number; y: number }[];
  landmarks: readonly { x: number; y: number; kind: LandmarkKind }[];
}

/** Every light on a map: its entrances, the landmarks that shine, and the lava of a volcano. */
export function lampsOn({ biome, tiles, entrances, landmarks }: MapLightProps): Lamp[] {
  const lava = biome === "region-2" ? tiles.flatMap((row, y) => [...row].flatMap((symbol, x) => (tileAssetForSymbol(symbol) === "deep" ? [{ x, y, glow: "lava" as const, reach: 1.15 }] : []))) : [];
  return [
    ...lava,
    ...entrances.map(({ x, y }) => ({ x, y, glow: "gate" as const, reach: 1.7 })),
    ...landmarks.flatMap(({ x, y, kind }) => {
      const lit = LIT[kind];
      return lit ? [{ x, y, glow: lit[0], reach: lit[1] }] : [];
    }),
  ];
}

export function MapLight(props: MapLightProps) {
  const size = WORLD_SIZE.tiles;
  return (
    <div className="anc-light" data-under={props.biome === "locked-region" || undefined} data-lava={props.biome === "region-2" || undefined} aria-hidden="true">
      <i className="anc-light__morning" />
      <i className="anc-light__evening" />
      <i className="anc-light__night" />
      <svg className="anc-light__lamps" viewBox={`0 0 ${size} ${size}`} focusable="false">
        <defs>
          {Object.entries(COLOURS).map(([glow, colour]) => (
            <radialGradient key={glow} id={`anc-glow-${glow}`}>
              {/* Weak enough in the middle that what stands there keeps its outline. */}
              <stop offset="0" stopColor={colour} stopOpacity="0.36" />
              <stop offset="0.35" stopColor={colour} stopOpacity="0.27" />
              <stop offset="1" stopColor={colour} stopOpacity="0" />
            </radialGradient>
          ))}
          {/* Around an entrance, not on it, so that its arrow stays sharp. */}
          <radialGradient id="anc-glow-gate">
            <stop offset="0" stopColor={COLOURS.warm} stopOpacity="0.06" />
            <stop offset="0.24" stopColor={COLOURS.warm} stopOpacity="0.1" />
            <stop offset="0.42" stopColor={COLOURS.warm} stopOpacity="0.32" />
            <stop offset="1" stopColor={COLOURS.warm} stopOpacity="0" />
          </radialGradient>
        </defs>
        {lampsOn(props).map(({ x, y, glow, reach }, at) => (
          <circle key={at} cx={x + 0.5} cy={y + 0.5} r={reach} fill={`url(#anc-glow-${glow})`} />
        ))}
      </svg>
    </div>
  );
}
