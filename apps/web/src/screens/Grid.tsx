import { memo, type CSSProperties, type ReactNode } from "react";
import type { BiomeId } from "./worldScreenStyles";
import {
  buildConcaveCornerPatches,
  buildConnectedPatchPath,
  getBiomeTerrainPalette,
  hashInt,
  hashUnit,
  isLiquidSymbol,
  MASK_E,
  MASK_N,
  MASK_S,
  MASK_W,
  normalizeTileSymbol,
  sideEntranceEdge,
  TILE_UNIT,
  type AutotileCell,
  type BiomeTerrainPalette,
  type CanonicalTileSymbol,
} from "./worldAutotile";

export type Cell = { x: number; y: number };

export interface GridProps {
  size: number;
  /** Read aloud in place of the picture. */
  label: string;
  tile: string;
  /** Plain-text cell renderer kept backwards-compatible for simple text grids. */
  cell?: (at: Cell) => string;
  /** Optional rich pixel-art / visual cell renderer for Daylight Shrine maps. */
  renderCell?: (at: Cell) => ReactNode;
  /** Optional seamless full-board SVG terrain underlay rendered beneath the interactive cell grid. */
  underlay?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** Square grid container supporting plain text cells, 16-bit visual cells, and seamless connected SVG terrain underlays (D-48, #95). */
export function Grid({ size, label, tile, cell, renderCell, underlay, className, style }: GridProps) {
  const isCustom = Boolean(renderCell);
  const gridClassName = [
    "anc-grid",
    isCustom ? "anc-grid--art" : "",
    underlay ? "anc-grid--layered" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      role="img"
      aria-label={label}
      className={gridClassName}
      style={{ display: "grid", gridTemplateColumns: `repeat(${size}, ${tile})`, ...style }}
    >
      {underlay && (
        <div className="anc-grid__underlay" aria-hidden="true">
          {underlay}
        </div>
      )}
      {Array.from({ length: size * size }, (_, i) => {
        const at: Cell = { x: i % size, y: Math.floor(i / size) };
        if (renderCell) {
          return (
            <span key={i} className="anc-grid__cell">
              {renderCell(at)}
            </span>
          );
        }
        return (
          <span
            key={i}
            className="anc-grid__cell anc-grid__cell--plain"
            style={{ aspectRatio: "1", border: "1px solid", display: "grid", placeItems: "center", textAlign: "center" }}
          >
            {cell?.(at)}
          </span>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   Connected 4-Neighbor Autotiling Multi-Tile SVG Terrain Renderer (#95)
   ========================================================================== */

const fmt = (value: number) => Number(value.toFixed(2));

/** Pass 1: Organic micro-ground variations on walkable tiles (zero checkerboard repetition). */
function GroundMicroDetail({
  cell,
  palette,
  biome,
}: {
  cell: AutotileCell;
  palette: BiomeTerrainPalette;
  biome: BiomeId;
}) {
  const ox = cell.x * TILE_UNIT;
  const oy = cell.y * TILE_UNIT;
  const h = cell.hash;
  const mottleX = fmt(ox + 6 + hashUnit(h, 1) * 20);
  const mottleY = fmt(oy + 6 + hashUnit(h, 2) * 20);
  const mottleRx = fmt(8 + hashUnit(h, 3) * 8);
  const mottleRy = fmt(6 + hashUnit(h, 4) * 6);
  const lightMottle = (h & 4) === 0;

  // Non-open ground tiles still get subtle ground mottling so edges around thickets/paths/shores feel organic.
  if (cell.symbol !== ".") {
    return (
      <ellipse
        cx={mottleX}
        cy={mottleY}
        rx={mottleRx}
        ry={mottleRy}
        fill={lightMottle ? palette.groundMottleLight : palette.groundMottleDark}
        opacity="0.28"
      />
    );
  }

  const px = fmt(ox + 7 + hashUnit(h, 5) * 18);
  const py = fmt(oy + 8 + hashUnit(h, 6) * 16);
  const qx = fmt(ox + 6 + hashUnit(h, 7) * 20);
  const qy = fmt(oy + 7 + hashUnit(h, 8) * 18);

  return (
    <g>
      <ellipse
        cx={mottleX}
        cy={mottleY}
        rx={mottleRx}
        ry={mottleRy}
        fill={lightMottle ? palette.groundMottleLight : palette.groundMottleDark}
        opacity="0.34"
      />

      {/* Variant 0: Sunlit grass tufts / volcanic fissures / mossy slate cracks */}
      {cell.variant === 0 && (
        <g fill="none" strokeLinecap="round">
          {biome === "region-1" ? (
            <>
              <path
                d={`M${px} ${py + 3} Q${px - 2.2} ${py - 1.5} ${px - 3} ${py - 3.2} M${px + 1} ${py + 3} Q${px + 1.5} ${py - 1} ${px + 3.2} ${py - 2.6}`}
                stroke={palette.groundTuftDark}
                strokeWidth="1.5"
              />
              <path
                d={`M${px + 0.5} ${py + 2.5} Q${px + 0.5} ${py - 1.8} ${px + 1.4} ${py - 3.6}`}
                stroke={palette.groundTuftLight}
                strokeWidth="1.3"
              />
            </>
          ) : (
            <>
              <path
                d={`M${px - 4} ${py} L${px - 0.5} ${py + 1.6} L${px + 3.8} ${py - 0.8}`}
                stroke={palette.groundTuftDark}
                strokeWidth="1.35"
                opacity="0.72"
              />
              <path
                d={`M${px - 0.5} ${py + 1.6} L${px + 1.2} ${py + 4.2}`}
                stroke={palette.groundTuftDark}
                strokeWidth="1.1"
                opacity="0.6"
              />
            </>
          )}
        </g>
      )}

      {/* Variant 1: Smooth pebbles + warm ember / glowing crystal shard */}
      {cell.variant === 1 && (
        <g>
          <ellipse cx={px} cy={py + 0.8} rx="2.7" ry="1.8" fill={palette.groundTuftDark} opacity="0.45" />
          <ellipse cx={px} cy={py} rx="2.4" ry="1.6" fill={palette.pebbleFill} />
          <ellipse cx={px - 0.6} cy={py - 0.4} rx="1" ry="0.6" fill={palette.pebbleHighlight} />
          <ellipse cx={px + 4.2} cy={py + 2.2} rx="1.5" ry="1.1" fill={palette.pebbleFill} />
          {biome === "locked-region" && (
            <polygon
              points={`${qx},${qy - 3.2} ${qx + 2},${qy} ${qx},${qy + 1.8} ${qx - 1.8},${qy}`}
              fill={palette.accentFloaterA}
              opacity="0.78"
            />
          )}
          {biome === "region-2" && (
            <circle cx={qx} cy={qy} r="1.2" fill={palette.accentFloaterA} opacity="0.72" />
          )}
        </g>
      )}

      {/* Variant 2: Tiny wildflowers / drifting ash wisps / glowing spore cluster */}
      {cell.variant === 2 && (
        <g>
          {biome === "region-1" && (
            <>
              <path
                d={`M${px} ${py + 3} Q${px - 1.8} ${py} ${px - 2.4} ${py - 2}`}
                fill="none"
                stroke={palette.groundTuftDark}
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              <circle
                cx={px}
                cy={py - 1.2}
                r="1.5"
                fill={hashInt(h, 3, 9) === 0 ? palette.accentFloaterA : hashInt(h, 3, 9) === 1 ? palette.accentFloaterB : palette.accentFloaterC}
              />
              <circle cx={px + 3.4} cy={py + 0.8} r="1.2" fill={palette.accentFloaterA} />
              <circle cx={qx} cy={qy} r="1.1" fill={palette.groundTuftLight} opacity="0.85" />
            </>
          )}
          {biome === "region-2" && (
            <>
              <ellipse cx={px} cy={py} rx="4.2" ry="1.6" fill={palette.groundTuftLight} opacity="0.34" />
              <circle cx={px + 2} cy={py - 0.5} r="1.1" fill={palette.accentFloaterB} opacity="0.68" />
              <circle cx={qx} cy={qy} r="0.9" fill={palette.accentFloaterA} opacity="0.58" />
            </>
          )}
          {biome === "locked-region" && (
            <>
              <circle cx={px} cy={py} r="2.2" fill={palette.accentFloaterA} opacity="0.22" />
              <circle cx={px} cy={py} r="1.1" fill={palette.accentFloaterA} opacity="0.9" />
              <circle cx={px + 3.2} cy={py + 1.8} r="0.95" fill={palette.accentFloaterB} opacity="0.85" />
              <circle cx={px - 2.6} cy={py + 2.2} r="0.85" fill={palette.accentFloaterC} opacity="0.75" />
            </>
          )}
        </g>
      )}

      {/* Variant 3: Breathing room clearing with subtle stepping stone or faint grass blade */}
      {cell.variant === 3 && (
        <ellipse
          cx={qx}
          cy={qy}
          rx={biome === "region-1" ? 2.1 : 3.2}
          ry={biome === "region-1" ? 1.1 : 1.7}
          fill={biome === "region-1" ? palette.groundTuftLight : palette.pebbleFill}
          opacity="0.38"
        />
      )}
    </g>
  );
}

/** Pass 2: Connected organic wild tall-grass / cinder-bramble / luminous-flora thickets (*). */
function WildThicketCell({
  cell,
  palette,
  biome,
}: {
  cell: AutotileCell;
  palette: BiomeTerrainPalette;
  biome: BiomeId;
}) {
  const ox = cell.x * TILE_UNIT;
  const oy = cell.y * TILE_UNIT;
  const h = cell.hash;
  const hasN = Boolean(cell.mask4 & MASK_N);
  const hasE = Boolean(cell.mask4 & MASK_E);
  const hasS = Boolean(cell.mask4 & MASK_S);
  const hasW = Boolean(cell.mask4 & MASK_W);

  const patchPath = buildConnectedPatchPath(cell.mask4, 3.0, 9.0);
  const concaveArcs = buildConcaveCornerPatches(cell.mask4, cell.diagMask, 4.5);

  // Scatter 3 organically staggered leafy tufts across the full 32x32 cell (zero row-aligned stripes!)
  const tufts = [
    {
      x: fmt(7.5 + hashUnit(h, 11) * 7.5),
      y: fmt(9.5 + hashUnit(h, 12) * 7.5),
      lean: fmt((hashUnit(h, 13) - 0.5) * 3.4),
      tall: fmt(4.4 + hashUnit(h, 14) * 2.2),
    },
    {
      x: fmt(17.5 + hashUnit(h, 15) * 8.5),
      y: fmt(11.5 + hashUnit(h, 16) * 8.5),
      lean: fmt((hashUnit(h, 17) - 0.5) * 3.4),
      tall: fmt(4.6 + hashUnit(h, 18) * 2.4),
    },
    {
      x: fmt(10.5 + hashUnit(h, 19) * 12),
      y: fmt(21.5 + hashUnit(h, 20) * 5.2),
      lean: fmt((hashUnit(h, 21) - 0.5) * 3.4),
      tall: fmt(4.2 + hashUnit(h, 22) * 2.2),
    },
  ];

  const blob1X = fmt(11 + hashUnit(h, 31) * 10);
  const blob1Y = fmt(11 + hashUnit(h, 32) * 10);

  return (
    <g transform={`translate(${ox}, ${oy})`}>
      {/* Soft grounded shadow ribbon ONLY along exposed southern edge */}
      {!hasS && (
        <path
          d={`M${hasW ? 0 : 5.5} 28.6 Q16 31.6 ${hasE ? 32 : 26.5} 28.6 L${hasE ? 32 : 26.5} 30.8 Q16 33.4 ${hasW ? 0 : 5.5} 30.8 Z`}
          fill={palette.wildOutline}
          opacity="0.34"
        />
      )}

      {/* Continuous organic thicket base */}
      <path d={patchPath} fill={palette.wildBase} />

      {/* Gentle scalloped foliage edges on exposed sides (same base tone, never dark dots!) */}
      {!hasN && (
        <g fill={palette.wildBase}>
          <ellipse cx="9.2" cy="4.2" rx="4.4" ry="2.6" />
          <ellipse cx="16.4" cy="3.2" rx="4.8" ry="2.8" />
          <ellipse cx="23.4" cy="4.3" rx="4.2" ry="2.5" />
        </g>
      )}
      {!hasS && (
        <g fill={palette.wildBase}>
          <ellipse cx="9.4" cy="27.8" rx="4.6" ry="2.4" />
          <ellipse cx="16.4" cy="28.4" rx="5.0" ry="2.6" />
          <ellipse cx="23.2" cy="27.7" rx="4.4" ry="2.4" />
        </g>
      )}
      {!hasW && (
        <g fill={palette.wildBase}>
          <ellipse cx="4.2" cy="10.2" rx="2.5" ry="4.4" />
          <ellipse cx="3.4" cy="16.8" rx="2.7" ry="4.8" />
          <ellipse cx="4.3" cy="23.2" rx="2.4" ry="4.2" />
        </g>
      )}
      {!hasE && (
        <g fill={palette.wildBase}>
          <ellipse cx="27.8" cy="10.2" rx="2.5" ry="4.4" />
          <ellipse cx="28.6" cy="16.8" rx="2.7" ry="4.8" />
          <ellipse cx="27.7" cy="23.2" rx="2.4" ry="4.2" />
        </g>
      )}

      {/* Concave inner corner softening where diagonal neighbor is open ground */}
      {concaveArcs.map((arc) => (
        <path key={arc.corner} d={arc.path} fill={palette.groundBase} />
      ))}

      {/* Soft dappled organic undergrowth highlights bridging softly across connected cells */}
      <ellipse cx={blob1X} cy={blob1Y} rx="9.5" ry="6.8" fill={palette.wildMid} opacity="0.46" />
      {hasE && <ellipse cx="31" cy={fmt(13 + hashUnit(h, 33) * 6)} rx="5.5" ry="4.5" fill={palette.wildMid} opacity="0.38" />}
      {hasS && <ellipse cx={fmt(13 + hashUnit(h, 34) * 6)} cy="31" rx="5.5" ry="4.5" fill={palette.wildMid} opacity="0.38" />}

      {/* Organic curved fanning grass / bramble / luminous-fern clumps */}
      {tufts.map((tuft, idx) => (
        <g key={idx}>
          <ellipse cx={tuft.x} cy={fmt(tuft.y + 1.8)} rx="4.2" ry="1.6" fill={palette.wildShadow} opacity="0.42" />
          <path
            d={`M${fmt(tuft.x - 1.2)} ${fmt(tuft.y + 1.6)} Q${fmt(tuft.x - 3.6 + tuft.lean * 0.4)} ${fmt(tuft.y - tuft.tall * 0.45)} ${fmt(tuft.x - 5.2 + tuft.lean * 0.6)} ${fmt(tuft.y - tuft.tall * 0.78)}`}
            fill="none"
            stroke={palette.wildMid}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d={`M${fmt(tuft.x + 1.2)} ${fmt(tuft.y + 1.6)} Q${fmt(tuft.x + 3.6 + tuft.lean * 0.5)} ${fmt(tuft.y - tuft.tall * 0.42)} ${fmt(tuft.x + 5.0 + tuft.lean * 0.7)} ${fmt(tuft.y - tuft.tall * 0.76)}`}
            fill="none"
            stroke={palette.wildMid}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d={`M${tuft.x} ${fmt(tuft.y + 1.8)} Q${fmt(tuft.x + tuft.lean * 0.7)} ${fmt(tuft.y - tuft.tall * 0.55)} ${fmt(tuft.x + tuft.lean)} ${fmt(tuft.y - tuft.tall)}`}
            fill="none"
            stroke={palette.wildTip}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* Delicate biome encounter accents (golden pollen, warm embers, glowing amethyst spores) */}
      {(h & 1) === 0 && (
        <circle
          cx={fmt(8 + hashUnit(h, 35) * 16)}
          cy={fmt(8 + hashUnit(h, 36) * 16)}
          r={biome === "locked-region" ? 1.5 : 1.25}
          fill={palette.wildSpark}
          opacity="0.88"
        />
      )}
      {biome === "locked-region" && (h & 2) === 0 && (
        <circle
          cx={fmt(7 + hashUnit(h, 37) * 18)}
          cy={fmt(7 + hashUnit(h, 38) * 18)}
          r="1.1"
          fill={palette.wildTip}
          opacity="0.82"
        />
      )}
    </g>
  );
}

/** Pass 3: Winding connected safe cobblestone / basalt / moonstone paths (+). */
function SafePathCell({
  cell,
  palette,
  biome,
}: {
  cell: AutotileCell;
  palette: BiomeTerrainPalette;
  biome: BiomeId;
}) {
  const ox = cell.x * TILE_UNIT;
  const oy = cell.y * TILE_UNIT;
  const h = cell.hash;
  const hasN = Boolean(cell.mask4 & MASK_N);
  const hasE = Boolean(cell.mask4 & MASK_E);
  const hasS = Boolean(cell.mask4 & MASK_S);
  const hasW = Boolean(cell.mask4 & MASK_W);

  // Build deterministic stone pavers distributed along the hub and active road arms.
  const pavers: Array<{ x: number; y: number; rx: number; ry: number; tone: string }> = [
    {
      x: fmt(15.5 + (hashUnit(h, 40) - 0.5) * 3.5),
      y: fmt(15.5 + (hashUnit(h, 41) - 0.5) * 3.5),
      rx: 3.4,
      ry: 2.6,
      tone: palette.pathStoneA,
    },
    {
      x: fmt(11.6 + (hashUnit(h, 42) - 0.5) * 2.2),
      y: fmt(19.2 + (hashUnit(h, 43) - 0.5) * 2.2),
      rx: 2.3,
      ry: 1.9,
      tone: palette.pathStoneB,
    },
    {
      x: fmt(20.4 + (hashUnit(h, 44) - 0.5) * 2.2),
      y: fmt(12.8 + (hashUnit(h, 45) - 0.5) * 2.2),
      rx: 2.2,
      ry: 1.8,
      tone: palette.pathStoneC,
    },
  ];
  if (hasN) pavers.push({ x: fmt(14.5 + (hashUnit(h, 46) - 0.5) * 4), y: 5.5, rx: 3.1, ry: 2.3, tone: palette.pathStoneA });
  if (hasS) pavers.push({ x: fmt(17 + (hashUnit(h, 47) - 0.5) * 4), y: 26.5, rx: 3.1, ry: 2.3, tone: palette.pathStoneB });
  if (hasW) pavers.push({ x: 5.5, y: fmt(15 + (hashUnit(h, 48) - 0.5) * 4), rx: 2.5, ry: 2.9, tone: palette.pathStoneA });
  if (hasE) pavers.push({ x: 26.5, y: fmt(17 + (hashUnit(h, 49) - 0.5) * 4), rx: 2.5, ry: 2.9, tone: palette.pathStoneB });

  return (
    <g transform={`translate(${ox}, ${oy})`}>
      {/* Outer warm earthen / carved verge border */}
      <g fill={palette.pathBorder}>
        <circle cx="16" cy="16" r="10.4" />
        {hasN && <rect x="5.6" y="0" width="20.8" height="16" />}
        {hasS && <rect x="5.6" y="16" width="20.8" height="16" />}
        {hasW && <rect x="0" y="5.6" width="16" height="20.8" />}
        {hasE && <rect x="16" y="5.6" width="16" height="20.8" />}
        {/* Smooth inner corner fillets for organic curving turns */}
        {hasN && hasE && <path d="M26.4 0 L32 0 L32 5.6 Q26.4 5.6 26.4 0 Z" />}
        {hasE && hasS && <path d="M32 26.4 L32 32 L26.4 32 Q26.4 26.4 32 26.4 Z" />}
        {hasS && hasW && <path d="M5.6 32 L0 32 L0 26.4 Q5.6 26.4 5.6 32 Z" />}
        {hasW && hasN && <path d="M0 5.6 L0 0 L5.6 0 Q5.6 5.6 0 5.6 Z" />}
      </g>

      {/* Inner continuous paved roadbed */}
      <g fill={palette.pathBed}>
        <circle cx="16" cy="16" r="8.2" />
        {hasN && <rect x="7.8" y="0" width="16.4" height="16" />}
        {hasS && <rect x="7.8" y="16" width="16.4" height="16" />}
        {hasW && <rect x="0" y="7.8" width="16" height="16.4" />}
        {hasE && <rect x="16" y="7.8" width="16" height="16.4" />}
        {hasN && hasE && <path d="M24.2 0 L32 0 L32 7.8 Q24.2 7.8 24.2 0 Z" />}
        {hasE && hasS && <path d="M32 24.2 L32 32 L24.2 32 Q24.2 24.2 32 24.2 Z" />}
        {hasS && hasW && <path d="M7.8 32 L0 32 L0 24.2 Q7.8 24.2 7.8 32 Z" />}
        {hasW && hasN && <path d="M0 7.8 L0 0 L7.8 0 Q7.8 7.8 0 7.8 Z" />}
      </g>

      {/* Individual cobblestone / basalt / moonstone pavers with subtle sunlit highlight */}
      {pavers.map((stone, idx) => (
        <g key={idx}>
          <ellipse cx={stone.x} cy={stone.y + 0.7} rx={stone.rx} ry={stone.ry} fill={palette.pathBorder} opacity="0.52" />
          <ellipse cx={stone.x} cy={stone.y} rx={stone.rx} ry={stone.ry} fill={stone.tone} />
          <ellipse
            cx={fmt(stone.x - stone.rx * 0.25)}
            cy={fmt(stone.y - stone.ry * 0.28)}
            rx={fmt(stone.rx * 0.45)}
            ry={fmt(stone.ry * 0.35)}
            fill={palette.pathHighlight}
            opacity="0.72"
          />
        </g>
      ))}

      {/* Luminous moonstone rune glints for Underglow paths */}
      {biome === "locked-region" && (
        <circle cx="16" cy="16" r="1.2" fill={palette.entranceGlow} opacity="0.78" />
      )}
    </g>
  );
}

/** Pass 4: Connected continuous water / shoreline (~) & deep sea / magma chasm (=). */
function LiquidCell({
  cell,
  palette,
}: {
  cell: AutotileCell;
  palette: BiomeTerrainPalette;
}) {
  const ox = cell.x * TILE_UNIT;
  const oy = cell.y * TILE_UNIT;
  const h = cell.hash;
  const isDeep = cell.symbol === "=";
  const hasN = Boolean(cell.mask4 & MASK_N);
  const hasE = Boolean(cell.mask4 & MASK_E);
  const hasS = Boolean(cell.mask4 & MASK_S);
  const hasW = Boolean(cell.mask4 & MASK_W);

  const outerShorePath = buildConnectedPatchPath(cell.mask4, 0.4, 9.5);
  const innerShorePath = buildConnectedPatchPath(cell.mask4, 2.5, 8.5);
  const liquidSurfacePath = buildConnectedPatchPath(cell.mask4, 4.4, 7.6);
  const concaveShoreOuter = buildConcaveCornerPatches(cell.mask4, cell.diagMask, 6.8);
  const concaveShoreInner = buildConcaveCornerPatches(cell.mask4, cell.diagMask, 5.2);
  const concaveLand = buildConcaveCornerPatches(cell.mask4, cell.diagMask, 3.6);

  const deepShelfPath = isDeep ? buildConnectedPatchPath(cell.deepMask4, 3.8, 8.2) : "";
  const deepCorePath = isDeep ? buildConnectedPatchPath(cell.deepMask4, 7.4, 6.8) : "";
  const deepConcave = isDeep ? buildConcaveCornerPatches(cell.deepMask4, cell.deepDiagMask, 5.4) : [];

  const waveX = fmt(8 + hashUnit(h, 52) * 10);
  const waveY = fmt(10 + hashUnit(h, 53) * 12);
  const wave2X = fmt(11 + hashUnit(h, 54) * 10);
  const wave2Y = fmt(15 + hashUnit(h, 55) * 10);

  // Match shallowBase seamlessly on coastal deep tiles so ~ transitions into = with zero rectangular step!
  const surfaceFill = isDeep && palette.deepIsLava ? palette.deepRim : palette.shallowBase;

  return (
    <g transform={`translate(${ox}, ${oy})`}>
      {/* Outer beach sand / scorched obsidian crust rim ONLY on edges touching land */}
      <path d={outerShorePath} fill={palette.shoreOuter} />
      <path d={innerShorePath} fill={palette.shoreInner} />

      {/* Main connected liquid body */}
      <path d={liquidSurfacePath} fill={surfaceFill} />

      {/* Deep sea bathymetry OR glowing molten lava core (=) */}
      {isDeep && (
        <>
          <path d={deepShelfPath} fill={palette.deepBase} />
          {deepConcave.map((arc) => (
            <path key={`d-${arc.corner}`} d={arc.path} fill={surfaceFill} />
          ))}
          <path d={deepCorePath} fill={palette.deepCore} opacity={palette.deepIsLava ? 0.92 : 0.78} />
        </>
      )}

      {/* Concave peninsula coastline rounding painted AFTER deep water/lava so inner corners NEVER look notched! */}
      {concaveShoreOuter.map((arc) => (
        <path key={`so-${arc.corner}`} d={arc.path} fill={palette.shoreInner} />
      ))}
      {concaveShoreInner.map((arc) => (
        <path key={`si-${arc.corner}`} d={arc.path} fill={palette.shoreOuter} />
      ))}
      {!palette.deepIsLava &&
        concaveLand.map((arc) => (
          <path key={`l-${arc.corner}`} d={arc.path} fill={palette.groundBase} />
        ))}

      {/* Shallow water translucent ripples & coastal surf foam arcs */}
      {!isDeep && (
        <>
          <g fill="none" stroke={palette.shallowFoam} strokeWidth="1.5" strokeLinecap="round" opacity="0.86">
            {!hasN && <path d={`M${hasW ? 1 : 8} 6.2 Q16 4.8 ${hasE ? 31 : 24} 6.2`} />}
            {!hasS && <path d={`M${hasW ? 1 : 8} 25.8 Q16 27.2 ${hasE ? 31 : 24} 25.8`} />}
            {!hasW && <path d={`M6.2 ${hasN ? 1 : 8} Q4.8 16 6.2 ${hasS ? 31 : 24}`} />}
            {!hasE && <path d={`M25.8 ${hasN ? 1 : 8} Q27.2 16 25.8 ${hasS ? 31 : 24}`} />}
          </g>
          <path
            d={`M${waveX} ${waveY} Q${waveX + 4} ${waveY - 1.8} ${waveX + 8} ${waveY}`}
            fill="none"
            stroke={palette.shallowGlint}
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.78"
          />
          <path
            d={`M${wave2X} ${wave2Y} Q${wave2X + 3.2} ${wave2Y - 1.2} ${wave2X + 6.4} ${wave2Y}`}
            fill="none"
            stroke={palette.shallowMid}
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity="0.75"
          />
        </>
      )}

      {/* Deep sea wave crests OR incandescent molten magma veins */}
      {isDeep &&
        (palette.deepIsLava ? (
          <>
            <path
              d={`M${waveX - 2} ${waveY + 1} Q${waveX + 3.5} ${waveY - 3} ${waveX + 9} ${waveY + 0.5}`}
              fill="none"
              stroke={palette.deepVein}
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.92"
            />
            <path
              d={`M${wave2X - 1} ${wave2Y} Q${wave2X + 2.8} ${wave2Y + 2.5} ${wave2X + 6.8} ${wave2Y - 1}`}
              fill="none"
              stroke={palette.deepSpark}
              strokeWidth="1.25"
              strokeLinecap="round"
              opacity="0.88"
            />
            {(h & 3) === 0 && <circle cx={waveX + 4} cy={waveY - 1.5} r="1.4" fill={palette.deepSpark} />}
          </>
        ) : (
          <>
            <g fill="none" stroke={palette.shallowFoam} strokeWidth="1.35" strokeLinecap="round" opacity="0.72">
              {!hasN && <path d={`M${hasW ? 1 : 8} 6.4 Q16 5.2 ${hasE ? 31 : 24} 6.4`} />}
              {!hasS && <path d={`M${hasW ? 1 : 8} 25.6 Q16 26.8 ${hasE ? 31 : 24} 25.6`} />}
              {!hasW && <path d={`M6.4 ${hasN ? 1 : 8} Q5.2 16 6.4 ${hasS ? 31 : 24}`} />}
              {!hasE && <path d={`M25.6 ${hasN ? 1 : 8} Q26.8 16 25.6 ${hasS ? 31 : 24}`} />}
            </g>
            <path
              d={`M${waveX} ${waveY} Q${waveX + 4.2} ${waveY - 2} ${waveX + 8.4} ${waveY}`}
              fill="none"
              stroke={palette.deepVein}
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.8"
            />
            {(h & 1) === 0 && (
              <path
                d={`M${wave2X} ${wave2Y} Q${wave2X + 2.8} ${wave2Y - 1.4} ${wave2X + 5.6} ${wave2Y}`}
                fill="none"
                stroke={palette.deepSpark}
                strokeWidth="1.15"
                strokeLinecap="round"
                opacity="0.62"
              />
            )}
          </>
        ))}
    </g>
  );
}

/** Pass 6: Soft directional terrain shadows cast onto open/walkable tiles south & east of ridges/woods. */
function CastTerrainShadow({ cell, palette }: { cell: AutotileCell; palette: BiomeTerrainPalette }) {
  if (!cell.shadowFromMountainNorth && !cell.shadowFromForestNorth && !cell.shadowFromMountainWest) return null;
  const ox = cell.x * TILE_UNIT;
  const oy = cell.y * TILE_UNIT;

  return (
    <g transform={`translate(${ox}, ${oy})`}>
      {cell.shadowFromMountainNorth && (
        <path d="M0 0 L32 0 L32 6.5 Q16 9.2 0 6.5 Z" fill={palette.castShadow} opacity="0.28" />
      )}
      {cell.shadowFromForestNorth && (
        <path
          d="M0 0 L32 0 L32 4.8 Q24 7.5 16 5.4 Q8 7.6 0 4.8 Z"
          fill={palette.castShadow}
          opacity="0.24"
        />
      )}
      {cell.shadowFromMountainWest && (
        <path d="M0 0 L4.5 0 Q5.8 16 4.5 32 L0 32 Z" fill={palette.castShadow} opacity="0.16" />
      )}
    </g>
  );
}

/** Pass 7A: Connected continuous multi-tile mountain plateaus, jagged ridges & stratified cliff walls (#). */
function MountainRidgeCell({
  cell,
  palette,
  biome,
}: {
  cell: AutotileCell;
  palette: BiomeTerrainPalette;
  biome: BiomeId;
}) {
  const ox = cell.x * TILE_UNIT;
  const oy = cell.y * TILE_UNIT;
  const h = cell.hash;
  const hasN = Boolean(cell.mask4 & MASK_N);
  const hasE = Boolean(cell.mask4 & MASK_E);
  const hasS = Boolean(cell.mask4 & MASK_S);
  const hasW = Boolean(cell.mask4 & MASK_W);

  const basePath = buildConnectedPatchPath(cell.mask4, 1.4, 7.6);
  const innerPlateauPath = buildConnectedPatchPath(cell.mask4, 4.4, 5.8);
  const concaveRock = buildConcaveCornerPatches(cell.mask4, cell.diagMask, 4.2);

  // Subtle deterministic ridge crest / boulder coordinates (varied organically, never stamped triangles!)
  const peakX = fmt(15.5 + (hashUnit(h, 60) - 0.5) * 9.5);
  const peakY = fmt((hasN ? 11.5 : 3.2) + (hashUnit(h, 61) - 0.5) * 4.5);
  const showCrestPeak = !hasN || cell.variant === 0 || (hasN && hasS && !hasW && !hasE && (h & 4) === 0);
  const ridgeTopY = hasN ? 0 : 2.2;
  const cliffTopY = 17.5;

  return (
    <g transform={`translate(${ox}, ${oy})`}>
      {/* Continuous unified mountain cliff outer base */}
      <path d={basePath} fill={palette.rockMid} />

      {/* Elevated sunlit continuous highland plateau connecting seamlessly across N/E/S/W neighbors */}
      <path d={innerPlateauPath} fill={palette.rockLight} />

      {/* Directional Daylight Shrine cliff bevels ONLY on exposed exterior walls */}
      {!hasW && (
        <path
          d={`M2.0 ${fmt(hasN ? 0 : 6)} L6.2 ${fmt(hasN ? 0 : 7.5)} L6.2 ${fmt(hasS ? 32 : 20)} L2.0 ${fmt(hasS ? 32 : 23)} Z`}
          fill={palette.rockHighlight}
          opacity="0.72"
        />
      )}
      {!hasE && (
        <path
          d={`M25.6 ${fmt(hasN ? 0 : 7.5)} L30.2 ${fmt(hasN ? 0 : 6)} L30.2 ${fmt(hasS ? 32 : 23)} L25.6 ${fmt(hasS ? 32 : 20)} Z`}
          fill={palette.rockCliff}
          opacity="0.74"
        />
      )}

      {/* Exposed northern alpine ridge crest highlight */}
      {!hasN && (
        <path
          d={`M${hasW ? 0 : 4.2} 5.4 Q${peakX} ${fmt(Math.max(0.5, peakY - 2.4))} ${hasE ? 32 : 27.8} 5.4 L${hasE ? 32 : 26.2} 10.2 Q${peakX} ${fmt(peakY + 2.8)} ${hasW ? 0 : 5.8} 10.2 Z`}
          fill={palette.rockHighlight}
          opacity="0.82"
        />
      )}

      {/* Exposed tall southern stratified vertical cliff wall */}
      {!hasS && (
        <g>
          <path
            d={`M${hasW ? 0 : 1.8} ${cliffTopY} Q16 ${fmt(cliffTopY + 1.8)} ${hasE ? 32 : 30.2} ${cliffTopY} L${hasE ? 32 : 29.8} 29.8 Q16 32.0 ${hasW ? 0 : 2.2} 29.8 Z`}
            fill={palette.rockCliff}
          />
          <path
            d={`M${hasW ? 0 : 2.8} 28.0 Q16 30.4 ${hasE ? 32 : 29.2} 28.0 L${hasE ? 32 : 29.2} 30.6 Q16 32.4 ${hasW ? 0 : 2.8} 30.6 Z`}
            fill={palette.rockShadow}
          />
          {/* Crisp top lip catching sunlight above the sheer southern drop */}
          <path
            d={`M${hasW ? 0 : 4.2} ${cliffTopY} Q16 ${fmt(cliffTopY + 1.6)} ${hasE ? 32 : 27.8} ${cliffTopY}`}
            fill="none"
            stroke={palette.rockHighlight}
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.72"
          />
          {/* Horizontal rock strata & vertical cliff cracks */}
          <path
            d={`M${hasW ? 2 : 6} 22.6 L${hasE ? 30 : 25.5} 23.4 M${hasW ? 3 : 8} 26.2 L${hasE ? 29 : 23} 25.8 M${fmt(peakX - 4)} 19.5 L${fmt(peakX - 5)} 27.2 M${fmt(peakX + 5)} 20 L${fmt(peakX + 6)} 26.5`}
            fill="none"
            stroke={palette.rockStrata}
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.78"
          />
        </g>
      )}

      {/* Organic non-repeating plateau rock ridges & occasional sculpted peaks (breaks monotony naturally!) */}
      {showCrestPeak ? (
        <g>
          <polygon
            points={`${fmt(Math.max(hasW ? 0 : 4, peakX - 9))},${fmt(hasS ? 22 : 17)} ${peakX},${peakY} ${fmt(peakX + 1.5)},${fmt(hasS ? 22 : 17)}`}
            fill={palette.rockHighlight}
            opacity="0.68"
          />
          <polygon
            points={`${peakX},${peakY} ${fmt(Math.min(hasE ? 32 : 28, peakX + 9.5))},${fmt(hasS ? 22 : 17)} ${fmt(peakX + 1.5)},${fmt(hasS ? 22 : 17)}`}
            fill={palette.rockMid}
            opacity="0.76"
          />
          <path
            d={`M${peakX} ${peakY} L${fmt(peakX + 1.6)} ${fmt(hasS ? 21 : 16.5)}`}
            stroke={palette.rockStrata}
            strokeWidth="1.15"
            strokeLinecap="round"
            opacity="0.55"
          />
        </g>
      ) : (
        /* Smooth organic rocky plateau terrace contours & weathered boulders on interior massif cells */
        <g>
          <path
            d={`M${fmt(5 + hashUnit(h, 64) * 6)} ${fmt(10 + hashUnit(h, 65) * 10)} Q${peakX} ${fmt(7 + hashUnit(h, 66) * 10)} ${fmt(22 + hashUnit(h, 67) * 6)} ${fmt(12 + hashUnit(h, 68) * 10)}`}
            fill="none"
            stroke={palette.rockStrata}
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.44"
          />
          <ellipse
            cx={fmt(10 + hashUnit(h, 69) * 12)}
            cy={fmt(10 + hashUnit(h, 70) * 11)}
            rx="4.8"
            ry="2.6"
            fill={palette.rockHighlight}
            opacity="0.34"
          />
        </g>
      )}

      {/* Concave inner-corner rock shadow notches for L-bends and horseshoe arenas */}
      {concaveRock.map((arc) => (
        <path key={arc.corner} d={arc.path} fill={palette.rockShadow} opacity="0.72" />
      ))}

      {/* Biome-defining rock character accents (distributed organically via hash, never every single tile) */}
      {biome === "region-1" && (cell.variant === 0 || (!hasN && cell.variant === 2)) && (
        <g>
          <path
            d={`M${fmt(peakX - 6)} ${fmt(peakY + 6.5)} Q${fmt(peakX - 1.2)} ${fmt(peakY + 2.6)} ${fmt(peakX + 4.4)} ${fmt(peakY + 6.2)} Q${fmt(peakX - 0.5)} ${fmt(peakY + 9.2)} ${fmt(peakX - 6)} ${fmt(peakY + 6.5)} Z`}
            fill={palette.rockAccent}
          />
          <ellipse cx={fmt(peakX - 1.2)} cy={fmt(peakY + 5.2)} rx="2.8" ry="1.3" fill={palette.rockAccentBright} />
        </g>
      )}
      {biome === "region-2" && (cell.variant === 0 || (cell.variant === 2 && !hasS)) && (
        <g fill="none" strokeLinecap="round">
          <path
            d={`M${fmt(peakX - 3)} ${fmt(peakY + 5)} L${fmt(peakX + 1.5)} ${fmt(peakY + 11)} L${fmt(peakX - 1.5)} ${fmt(peakY + 16.5)}`}
            stroke={palette.rockAccent}
            strokeWidth="1.9"
          />
          <path
            d={`M${fmt(peakX - 2.2)} ${fmt(peakY + 6.4)} L${fmt(peakX + 1.2)} ${fmt(peakY + 11)}`}
            stroke={palette.rockAccentBright}
            strokeWidth="0.95"
          />
        </g>
      )}
      {biome === "locked-region" && (cell.variant === 0 || cell.variant === 2) && (
        <g>
          <polygon
            points={`${fmt(peakX - 2.6)},${fmt(peakY + 9.2)} ${fmt(peakX - 0.4)},${fmt(peakY + 2)} ${fmt(peakX + 2.4)},${fmt(peakY + 9.2)}`}
            fill={palette.rockAccent}
          />
          <polygon
            points={`${fmt(peakX - 0.4)},${fmt(peakY + 2)} ${fmt(peakX + 1.4)},${fmt(peakY + 8.2)} ${fmt(peakX - 0.8)},${fmt(peakY + 8.2)}`}
            fill={palette.rockAccentBright}
            opacity="0.86"
          />
          {cell.variant === 0 && (
            <polygon
              points={`${fmt(peakX + 4.4)},${fmt(peakY + 12)} ${fmt(peakX + 6.4)},${fmt(peakY + 6.4)} ${fmt(peakX + 8.2)},${fmt(peakY + 12)}`}
              fill={palette.rockAccentBright}
              opacity="0.88"
            />
          )}
        </g>
      )}

      {/* Crisp dark-ink outer cliff silhouette ONLY along exposed exterior boundaries */}
      <g fill="none" stroke={palette.rockShadow} strokeWidth="1.45" strokeLinecap="round" opacity="0.84">
        {!hasN && (
          <path d={`M${hasW ? 0 : 4.2} 4.8 Q${peakX} ${fmt(Math.max(0.8, ridgeTopY - 0.4))} ${hasE ? 32 : 27.8} 4.8`} />
        )}
        {!hasW && <path d={`M1.8 ${hasN ? 0 : 6} L1.8 ${hasS ? 32 : 29.6}`} />}
        {!hasE && <path d={`M30.2 ${hasN ? 0 : 6} L30.2 ${hasS ? 32 : 29.6}`} />}
      </g>
    </g>
  );
}

/** Pass 7B: Connected overlapping multi-tile woodland / volcanic / bioluminescent canopies (T). */
function ForestCanopyCell({
  cell,
  palette,
  biome,
}: {
  cell: AutotileCell;
  palette: BiomeTerrainPalette;
  biome: BiomeId;
}) {
  const ox = cell.x * TILE_UNIT;
  const oy = cell.y * TILE_UNIT;
  const h = cell.hash;
  const hasN = Boolean(cell.mask4 & MASK_N);
  const hasE = Boolean(cell.mask4 & MASK_E);
  const hasS = Boolean(cell.mask4 & MASK_S);
  const hasW = Boolean(cell.mask4 & MASK_W);

  // 3 organically varied crowns per cell for lush non-repeating woodland volume
  const c1x = fmt(9.2 + (hashUnit(h, 70) - 0.5) * 4.5);
  const c1y = fmt((hasN ? 10.5 : 7.8) + (hashUnit(h, 71) - 0.5) * 3.8);
  const c2x = fmt(22.8 + (hashUnit(h, 72) - 0.5) * 4.5);
  const c2y = fmt((hasN ? 11.4 : 9.0) + (hashUnit(h, 73) - 0.5) * 3.8);
  const c3x = fmt(16 + (hashUnit(h, 74) - 0.5) * 5.2);
  const c3y = fmt((hasS ? 21.5 : 15.8) + (hashUnit(h, 75) - 0.5) * 3.2);

  const r1 = fmt(8.2 + hashUnit(h, 76) * 2.2);
  const r2 = fmt(7.8 + hashUnit(h, 77) * 2.2);
  const r3 = fmt(9.0 + hashUnit(h, 78) * 1.9);

  return (
    <g transform={`translate(${ox}, ${oy})`}>
      {/* Grounded trunks / mushroom stems shown cleanly along exposed southern grove edges */}
      {!hasS && (
        <g>
          <ellipse cx="16" cy="29.4" rx={hasW && hasE ? 15.5 : 12.2} ry="3.2" fill={palette.canopyShadow} opacity="0.48" />
          <rect x={fmt(c1x - 1.9)} y="19.5" width="3.8" height="9.6" rx="1.4" fill={palette.trunkDark} />
          <rect x={fmt(c1x - 1.3)} y="20" width="1.5" height="8.6" rx="0.7" fill={palette.trunkLight} />
          <rect x={fmt(c2x - 1.8)} y="20.5" width="3.6" height="8.6" rx="1.4" fill={palette.trunkDark} />
          <rect x={fmt(c2x - 1.2)} y="21" width="1.4" height="7.6" rx="0.7" fill={palette.trunkLight} />
        </g>
      )}

      {/* Seamless multi-tone canopy bridges fusing adjacent N/E/S/W forest cells into ONE rolling canopy */}
      <g fill={palette.canopyBase}>
        {hasN && (
          <>
            <circle cx="8" cy="1" r="9.5" />
            <circle cx="17" cy="0" r="9.2" />
            <circle cx="25" cy="1" r="9.4" />
          </>
        )}
        {hasS && (
          <>
            <circle cx="8.5" cy="31" r="9.5" />
            <circle cx="17" cy="32" r="9.4" />
            <circle cx="25" cy="31" r="9.4" />
          </>
        )}
        {hasW && (
          <>
            <circle cx="1" cy="10" r="9.2" />
            <circle cx="1" cy="22" r="9.2" />
          </>
        )}
        {hasE && (
          <>
            <circle cx="31" cy="10" r="9.2" />
            <circle cx="31" cy="22" r="9.2" />
          </>
        )}
      </g>
      <g fill={palette.canopyMid}>
        {hasN && <circle cx="16" cy="1" r="8.2" />}
        {hasS && <circle cx="16" cy="30" r="8.2" />}
        {hasW && <circle cx="2" cy="15.5" r="7.8" />}
        {hasE && <circle cx="30" cy="15.5" r="7.8" />}
      </g>

      {/* Deep canopy shadow undercarriage */}
      <g fill={palette.canopyShadow}>
        <circle cx={c1x} cy={fmt(c1y + 2.4)} r={r1} />
        <circle cx={c2x} cy={fmt(c2y + 2.4)} r={r2} />
        <circle cx={c3x} cy={fmt(c3y + 2.4)} r={r3} />
      </g>

      {/* Biome-specific multi-tree foliage silhouettes */}
      {biome === "region-2" ? (
        /* Cinderback: Tiered smoky charred ember-pines & glowing warm sap buds */
        <g>
          {[
            { x: c1x, y: c1y, s: r1 / 7.8 },
            { x: c2x, y: c2y, s: r2 / 7.8 },
            { x: c3x, y: c3y, s: r3 / 8.0 },
          ].map((pine, idx) => (
            <g key={idx}>
              <polygon
                points={`${pine.x},${fmt(pine.y - 9.4 * pine.s)} ${fmt(pine.x + 9.2 * pine.s)},${fmt(pine.y + 4.8 * pine.s)} ${fmt(pine.x - 9.2 * pine.s)},${fmt(pine.y + 4.8 * pine.s)}`}
                fill={palette.canopyBase}
                stroke={palette.canopyShadow}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <polygon
                points={`${pine.x},${fmt(pine.y - 9.6 * pine.s)} ${fmt(pine.x + 6.8 * pine.s)},${fmt(pine.y + 0.6 * pine.s)} ${fmt(pine.x - 6.8 * pine.s)},${fmt(pine.y + 0.6 * pine.s)}`}
                fill={palette.canopyMid}
              />
              <polygon
                points={`${pine.x},${fmt(pine.y - 9.6 * pine.s)} ${fmt(pine.x + 3.5 * pine.s)},${fmt(pine.y - 2.6 * pine.s)} ${fmt(pine.x - 4.4 * pine.s)},${fmt(pine.y - 2.2 * pine.s)}`}
                fill={palette.canopyLight}
              />
              <circle cx={fmt(pine.x - 1.4)} cy={fmt(pine.y - 2.2)} r="1.25" fill={palette.canopyAccent} />
            </g>
          ))}
        </g>
      ) : biome === "locked-region" ? (
        /* Underglow: Overlapping glowing bioluminescent mushroom & crystal-canopy domes */
        <g>
          {[
            { x: c1x, y: c1y, r: r1 },
            { x: c2x, y: c2y, r: r2 },
            { x: c3x, y: c3y, r: r3 },
          ].map((cap, idx) => (
            <g key={idx}>
              <ellipse
                cx={cap.x}
                cy={cap.y}
                rx={fmt(cap.r * 1.1)}
                ry={fmt(cap.r * 0.85)}
                fill={palette.canopyBase}
                stroke={palette.canopyShadow}
                strokeWidth="1.2"
              />
              <ellipse
                cx={fmt(cap.x - 0.6)}
                cy={fmt(cap.y - 1.1)}
                rx={fmt(cap.r * 0.88)}
                ry={fmt(cap.r * 0.65)}
                fill={palette.canopyMid}
              />
              <ellipse
                cx={fmt(cap.x - 1.6)}
                cy={fmt(cap.y - 2.4)}
                rx={fmt(cap.r * 0.54)}
                ry={fmt(cap.r * 0.36)}
                fill={palette.canopyLight}
              />
              <circle cx={fmt(cap.x - 2.2)} cy={fmt(cap.y - 1.4)} r="1.4" fill={palette.canopyHighlight} />
              <circle cx={fmt(cap.x + 2.4)} cy={fmt(cap.y - 0.4)} r="1.15" fill={palette.canopyAccent} />
            </g>
          ))}
        </g>
      ) : (
        /* Wakeshore: Sunlit lush overlapping coastal oak & pine woodland crowns */
        <g>
          <circle cx={c1x} cy={c1y} r={r1} fill={palette.canopyBase} />
          <circle cx={c2x} cy={c2y} r={r2} fill={palette.canopyBase} />
          <circle cx={c3x} cy={c3y} r={r3} fill={palette.canopyBase} />

          {/* Mid-canopy leaf clusters bridging smoothly */}
          <circle cx={fmt(c1x - 0.8)} cy={fmt(c1y - 1)} r={fmt(r1 * 0.86)} fill={palette.canopyMid} />
          <circle cx={fmt(c2x - 0.8)} cy={fmt(c2y - 1)} r={fmt(r2 * 0.86)} fill={palette.canopyMid} />
          <circle cx={fmt(c3x - 0.6)} cy={fmt(c3y - 1.1)} r={fmt(r3 * 0.86)} fill={palette.canopyMid} />

          {/* Sunlit upper-left crown puffs */}
          <circle cx={fmt(c1x - 2.1)} cy={fmt(c1y - 2.4)} r={fmt(r1 * 0.58)} fill={palette.canopyLight} />
          <circle cx={fmt(c2x - 2)} cy={fmt(c2y - 2.4)} r={fmt(r2 * 0.56)} fill={palette.canopyLight} />
          <circle cx={fmt(c3x - 2.2)} cy={fmt(c3y - 2.6)} r={fmt(r3 * 0.58)} fill={palette.canopyLight} />
          {hasE && <circle cx="30" cy="14" r="5.2" fill={palette.canopyLight} opacity="0.72" />}
          {hasS && <circle cx="15" cy="29" r="5.4" fill={palette.canopyLight} opacity="0.72" />}

          {/* Crisp golden-green top dapple highlights */}
          <ellipse cx={fmt(c1x - 2.8)} cy={fmt(c1y - 3.6)} rx="2.8" ry="1.9" fill={palette.canopyHighlight} />
          <ellipse cx={fmt(c3x - 2.8)} cy={fmt(c3y - 4)} rx="3.2" ry="2.1" fill={palette.canopyHighlight} />
          {(h & 3) === 0 && (
            <circle cx={fmt(c2x + 1.4)} cy={fmt(c2y - 1.8)} r="1.15" fill={palette.canopyAccent} opacity="0.88" />
          )}
        </g>
      )}
    </g>
  );
}

/** Pass 5: Carved shrine dais under Entrance (E), directional portal stones under Side Entrances (e), and Boss dais (B). */
function TerrainLandmarkDais({
  entrance,
  sideEntrances,
  boss,
  size,
  palette,
  pathSet,
}: {
  entrance: Cell;
  sideEntrances: readonly Cell[];
  boss: Cell | null;
  size: number;
  palette: BiomeTerrainPalette;
  pathSet?: ReadonlySet<string>;
}) {
  const renderThresholdSpokes = (cell: Cell) => {
    if (!pathSet) return null;
    const n = pathSet.has(`${cell.x},${cell.y - 1}`);
    const s = pathSet.has(`${cell.x},${cell.y + 1}`);
    const w = pathSet.has(`${cell.x - 1},${cell.y}`);
    const e = pathSet.has(`${cell.x + 1},${cell.y}`);
    if (!n && !s && !w && !e) return null;
    return (
      <>
        <g fill={palette.pathBorder}>
          {n && <rect x="5.6" y="0" width="20.8" height="12" />}
          {s && <rect x="5.6" y="20" width="20.8" height="12" />}
          {w && <rect x="0" y="5.6" width="12" height="20.8" />}
          {e && <rect x="20" y="5.6" width="12" height="20.8" />}
        </g>
        <g fill={palette.pathBed}>
          {n && <rect x="7.8" y="0" width="16.4" height="12" />}
          {s && <rect x="7.8" y="20" width="16.4" height="12" />}
          {w && <rect x="0" y="7.8" width="12" height="16.4" />}
          {e && <rect x="20" y="7.8" width="12" height="16.4" />}
        </g>
      </>
    );
  };

  return (
    <g>
      {/* Main Entrance Shrine Waypoint Dais (E) */}
      <g transform={`translate(${entrance.x * TILE_UNIT}, ${entrance.y * TILE_UNIT})`}>
        {renderThresholdSpokes(entrance)}
        <circle cx="16" cy="17.2" r="12.5" fill={palette.castShadow} opacity="0.34" />
        <circle cx="16" cy="16" r="12" fill={palette.entranceStone} stroke={palette.castShadow} strokeWidth="1.6" />
        <circle cx="16" cy="16" r="8.6" fill="none" stroke={palette.entranceGlow} strokeWidth="1.6" strokeDasharray="4 2.5" />
        <polygon points="16,8.2 18.2,13.8 23.8,16 18.2,18.2 16,23.8 13.8,18.2 8.2,16 13.8,13.8" fill={palette.entranceGlow} opacity="0.88" />
      </g>

      {/* Side Entrance Directional Border Portals (e) */}
      {sideEntrances.map((side, idx) => {
        const edge = sideEntranceEdge(side, size);
        const angle =
          edge === "north" ? 0 : edge === "east" ? 90 : edge === "south" ? 180 : edge === "west" ? 270 : 0;
        return (
          <g key={idx} transform={`translate(${side.x * TILE_UNIT}, ${side.y * TILE_UNIT})`}>
            {renderThresholdSpokes(side)}
            <rect
              x="4"
              y="4"
              width="24"
              height="24"
              rx="6"
              fill={palette.entranceStone}
              fillOpacity="0.82"
              stroke={palette.castShadow}
              strokeWidth="1.5"
            />
            <g transform={`translate(16, 16) rotate(${angle})`}>
              <polygon
                points="0,-8.5 6.8,1.2 2.4,1.2 2.4,7.5 -2.4,7.5 -2.4,1.2 -6.8,1.2"
                fill={palette.entranceGlow}
                stroke={palette.castShadow}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </g>
          </g>
        );
      })}

      {/* Boss Sanctuary Pedestal (B) */}
      {boss && (
        <g transform={`translate(${boss.x * TILE_UNIT}, ${boss.y * TILE_UNIT})`}>
          <circle cx="16" cy="17" r="13.5" fill={palette.castShadow} opacity="0.45" />
          <circle cx="16" cy="16" r="13" fill={palette.bossAltarDark} stroke={palette.bossAltarGlow} strokeWidth="2" />
          <circle cx="16" cy="16" r="9.2" fill="none" stroke={palette.bossAltarGlow} strokeWidth="1.2" strokeDasharray="3 3" opacity="0.85" />
        </g>
      )}
    </g>
  );
}

export interface AutotileTerrainCanvasProps {
  cells: readonly AutotileCell[];
  size: number;
  biome: BiomeId;
  entrance: Cell;
  sideEntrances: readonly Cell[];
  boss: Cell | null;
}

/**
 * Full-board 480x480 connected SVG terrain canvas rendered seamlessly behind the 15x15 Grid.
 * Eliminates subpixel tile grid seams and renders continuous shorelines, fused mountain ridges,
 * overlapping forest canopies, curving cobblestone/basalt/moonstone paths, and lush wild thickets.
 */
export const AutotileTerrainCanvas = memo(function AutotileTerrainCanvas({
  cells,
  size,
  biome,
  entrance,
  sideEntrances,
  boss,
}: AutotileTerrainCanvasProps) {
  const palette = getBiomeTerrainPalette(biome);
  const boardPx = size * TILE_UNIT;

  const wildCells: AutotileCell[] = [];
  const pathCells: AutotileCell[] = [];
  const pathSet = new Set<string>();
  const liquidCells: AutotileCell[] = [];
  const rowsObstacles: AutotileCell[][] = Array.from({ length: size }, () => []);

  for (const cell of cells) {
    if (cell.symbol === "*") wildCells.push(cell);
    else if (cell.symbol === "+") {
      pathCells.push(cell);
      pathSet.add(`${cell.x},${cell.y}`);
    } else if (isLiquidSymbol(cell.symbol)) liquidCells.push(cell);
    else if (cell.symbol === "#" || cell.symbol === "T") {
      rowsObstacles[cell.y]?.push(cell);
    }
  }

  return (
    <svg
      viewBox={`0 0 ${boardPx} ${boardPx}`}
      className={`anc-autotile-canvas anc-autotile-canvas--${biome}`}
      data-autotile-biome={biome}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* Pass 1: Continuous seamless biome ground surface + ambient sunlight/volcanic/cavern pools */}
      <g data-terrain-layer="ground">
        <rect width={boardPx} height={boardPx} fill={palette.groundBase} />
        <ellipse cx={boardPx * 0.24} cy={boardPx * 0.22} rx={boardPx * 0.34} ry={boardPx * 0.24} fill={palette.sunWash} opacity="0.1" />
        <ellipse cx={boardPx * 0.78} cy={boardPx * 0.36} rx={boardPx * 0.28} ry={boardPx * 0.26} fill={palette.shadeWash} opacity="0.09" />
        <ellipse cx={boardPx * 0.48} cy={boardPx * 0.76} rx={boardPx * 0.38} ry={boardPx * 0.24} fill={palette.sunWash} opacity="0.08" />
        {cells.map((cell) =>
          isLiquidSymbol(cell.symbol) ? null : (
            <GroundMicroDetail key={`g-${cell.x}-${cell.y}`} cell={cell} palette={palette} biome={biome} />
          ),
        )}
      </g>

      {/* Pass 2: Connected organic wild tall-grass / cinder / luminous-flora thickets */}
      <g data-terrain-layer="wild">
        {wildCells.map((cell) => (
          <WildThicketCell key={`w-${cell.x}-${cell.y}`} cell={cell} palette={palette} biome={biome} />
        ))}
      </g>

      {/* Pass 3: Winding connected cobblestone / basalt / moonstone safe paths */}
      <g data-terrain-layer="paths">
        {pathCells.map((cell) => (
          <SafePathCell key={`p-${cell.x}-${cell.y}`} cell={cell} palette={palette} biome={biome} />
        ))}
      </g>

      {/* Pass 4: Connected continuous water / shorelines & deep sea / molten magma chasms */}
      <g data-terrain-layer="liquid">
        {liquidCells.map((cell) => (
          <LiquidCell key={`l-${cell.x}-${cell.y}`} cell={cell} palette={palette} />
        ))}
      </g>

      {/* Pass 5: Shrine entrance & boss ground stone pedestals */}
      <g data-terrain-layer="landmarks">
        <TerrainLandmarkDais
          entrance={entrance}
          sideEntrances={sideEntrances}
          boss={boss}
          size={size}
          palette={palette}
          pathSet={pathSet}
        />
      </g>

      {/* Pass 6: Soft directional terrain shadows cast southward/eastward onto open ground */}
      <g data-terrain-layer="shadows">
        {cells.map((cell) => (
          <CastTerrainShadow key={`s-${cell.x}-${cell.y}`} cell={cell} palette={palette} />
        ))}
      </g>

      {/* Pass 7: Row-sorted 2.5D connected mountain ranges (#) & overlapping forest canopies (T) */}
      <g data-terrain-layer="obstacles">
        {rowsObstacles.map((rowCells, rowIndex) => (
          <g key={`row-${rowIndex}`}>
            {rowCells.map((cell) =>
              cell.symbol === "#" ? (
                <MountainRidgeCell key={`m-${cell.x}-${cell.y}`} cell={cell} palette={palette} biome={biome} />
              ) : (
                <ForestCanopyCell key={`f-${cell.x}-${cell.y}`} cell={cell} palette={palette} biome={biome} />
              ),
            )}
          </g>
        ))}
      </g>
    </svg>
  );
});

/** Crisp 32x32 inline SVG terrain swatch matching the connected autotile biome palette (zero broken PNG icons). */
export function TerrainTileSwatch({
  biome,
  symbol,
  landmark,
  className,
}: {
  biome: BiomeId;
  symbol?: string;
  landmark?: "entrance" | "side";
  className?: string;
}) {
  const palette = getBiomeTerrainPalette(biome);
  const canonical: CanonicalTileSymbol = normalizeTileSymbol(symbol);
  const sampleCell: AutotileCell = {
    x: 0,
    y: 0,
    symbol: canonical,
    rawSymbol: symbol ?? ".",
    mask4: canonical === "+" ? MASK_W | MASK_E : canonical === "~" || canonical === "=" ? MASK_S | MASK_E : 0,
    diagMask: 0,
    deepMask4: canonical === "=" ? MASK_N | MASK_E | MASK_S | MASK_W : 0,
    deepDiagMask: 0,
    shadowFromMountainNorth: false,
    shadowFromForestNorth: false,
    shadowFromMountainWest: false,
    hash: 0x2468ace1,
    variant: 0,
  };

  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      data-terrain-swatch={landmark ?? canonical}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" fill={palette.groundBase} />
      {landmark === "entrance" ? (
        <TerrainLandmarkDais
          entrance={{ x: 0, y: 0 }}
          sideEntrances={[]}
          boss={null}
          size={15}
          palette={palette}
        />
      ) : landmark === "side" ? (
        <TerrainLandmarkDais
          entrance={{ x: 99, y: 99 }}
          sideEntrances={[{ x: 0, y: 0 }]}
          boss={null}
          size={15}
          palette={palette}
        />
      ) : canonical === "." ? (
        <GroundMicroDetail cell={sampleCell} palette={palette} biome={biome} />
      ) : canonical === "*" ? (
        <WildThicketCell cell={sampleCell} palette={palette} biome={biome} />
      ) : canonical === "+" ? (
        <SafePathCell cell={sampleCell} palette={palette} biome={biome} />
      ) : isLiquidSymbol(canonical) ? (
        <LiquidCell cell={sampleCell} palette={palette} />
      ) : canonical === "#" ? (
        <MountainRidgeCell cell={sampleCell} palette={palette} biome={biome} />
      ) : (
        <ForestCanopyCell cell={sampleCell} palette={palette} biome={biome} />
      )}
    </svg>
  );
}

/** Crisp 16-bit Daylight Shrine adventurer SVG fallback if `/assets/ui/player-overworld.png` is absent. */
export function TravelerFallbackSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* Traveler cloak & boots */}
      <ellipse cx="12" cy="21" rx="6.2" ry="2.2" fill="#1E172E" opacity="0.48" />
      <rect x="8.5" y="17.5" width="2.8" height="3.2" rx="1" fill="#4A2E1B" stroke="#1E172E" strokeWidth="1" />
      <rect x="12.7" y="17.5" width="2.8" height="3.2" rx="1" fill="#4A2E1B" stroke="#1E172E" strokeWidth="1" />
      {/* Sunlit hooded explorer mantle */}
      <path
        d="M6.2 17.8 L8.4 10.6 L15.6 10.6 L17.8 17.8 Q12 19.6 6.2 17.8 Z"
        fill="#D9573B"
        stroke="#1E172E"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M9.6 11.2 L12 18.2 L14.4 11.2 Z" fill="#FBF3DE" />
      <rect x="8" y="14.2" width="8" height="1.8" rx="0.8" fill="#F2B33D" stroke="#1E172E" strokeWidth="0.9" />
      {/* Face & wide sunlit shrine hat */}
      <circle cx="12" cy="9.2" r="3.4" fill="#F8D8B0" stroke="#1E172E" strokeWidth="1.1" />
      <circle cx="10.8" cy="9.6" r="0.65" fill="#1E172E" />
      <circle cx="13.2" cy="9.6" r="0.65" fill="#1E172E" />
      <ellipse cx="12" cy="6.1" rx="6.6" ry="2.0" fill="#E8B951" stroke="#1E172E" strokeWidth="1.1" />
      <path d="M8.6 5.8 Q12 1.8 15.4 5.8 Z" fill="#D49A30" stroke="#1E172E" strokeWidth="1.1" strokeLinejoin="round" />
    </svg>
  );
}
