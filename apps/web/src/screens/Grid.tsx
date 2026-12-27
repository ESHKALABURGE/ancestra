import type { CSSProperties, ReactNode } from "react";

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
  className?: string;
  style?: CSSProperties;
}

/** Square grid container supporting both plain text cells and 16-bit pixel-art tile renderers (D-48, #294). */
export function Grid({ size, label, tile, cell, renderCell, className, style }: GridProps) {
  const isCustom = Boolean(renderCell);
  const gridClassName = ["anc-grid", isCustom ? "anc-grid--art" : "", className ?? ""].filter(Boolean).join(" ");

  return (
    <div
      role="img"
      aria-label={label}
      className={gridClassName}
      style={{ display: "grid", gridTemplateColumns: `repeat(${size}, ${tile})`, ...style }}
    >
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
