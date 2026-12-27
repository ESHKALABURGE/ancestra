type Cell = { x: number; y: number };
interface GridProps {
  size: number;
  /** Read aloud in place of the picture. */
  label: string;
  tile: string;
  cell: (at: Cell) => string;
}

/** A plain square grid of text. Jasper styles it later (D-48). */
export function Grid({ size, label, tile, cell }: GridProps) {
  return (
    <div role="img" aria-label={label} style={{ display: "grid", gridTemplateColumns: `repeat(${size}, ${tile})` }}>
      {Array.from({ length: size * size }, (_, i) => (
        <span
          key={i}
          style={{ aspectRatio: "1", border: "1px solid", display: "grid", placeItems: "center", textAlign: "center" }}
        >
          {cell({ x: i % size, y: Math.floor(i / size) })}
        </span>
      ))}
    </div>
  );
}
