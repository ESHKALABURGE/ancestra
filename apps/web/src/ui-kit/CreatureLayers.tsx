import { CREATURE_NATIVE_SIZE, PIXEL_SCALES, type PixelScale } from "./tokens";
import { cx } from "./cx";

/**
 * One drawn layer: the class body or one gene part, placed by its socket (docs/design/art-rig.md §2).
 * All numbers are native pixels on the creature canvas.
 */
export interface CreatureLayer {
  id: string;
  src: string;
  x: number;
  y: number;
  zIndex: number;
  /** Native width of the image. Defaults to the full canvas. */
  width?: number;
  /** Native height of the image. Defaults to the full canvas. */
  height?: number;
  flipX?: boolean;
  /** EX gene: draws the programmatic gleam on this layer only (D-26). */
  ex?: boolean;
}

export interface CreatureLayersProps {
  layers: readonly CreatureLayer[];
  /** What the creature is, for screen readers, e.g. "Creature: class body with five parts". */
  label: string;
  /** Integer zoom: 1, 2, 3 or 4. Anything else snaps to the nearest allowed value. */
  scale?: number;
  /** Native canvas size in pixels. Defaults to 96 until #26 locks it. */
  canvasSize?: number;
  className?: string;
}

/** Whole pixels only. Fractions would smear pixel art into blur. */
export function toPixel(n: number): number {
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/** Snap any zoom to the nearest allowed integer scale. */
export function snapScale(scale: number): PixelScale {
  const min = PIXEL_SCALES[0];
  const max = PIXEL_SCALES[PIXEL_SCALES.length - 1];
  if (!Number.isFinite(scale)) return min;
  return Math.min(max, Math.max(min, Math.round(scale))) as PixelScale;
}

/** Stacked pixel-art creature: base body plus part layers, drawn crisp at an integer zoom. */
export function CreatureLayers({
  layers,
  label,
  scale = 2,
  canvasSize = CREATURE_NATIVE_SIZE,
  className,
}: CreatureLayersProps) {
  const s = snapScale(scale);
  const canvas = Math.max(1, toPixel(canvasSize));
  const box = canvas * s;
  const ordered = [...layers].sort((a, b) => toPixel(a.zIndex) - toPixel(b.zIndex));

  return (
    <div
      role="img"
      aria-label={label}
      className={cx("anc-creature", ordered.length === 0 && "anc-creature--empty", className)}
      style={{ width: box, height: box }}
      data-scale={s}
    >
      {ordered.map((layer) => (
        <img
          key={layer.id}
          src={layer.src}
          alt=""
          draggable={false}
          data-layer={layer.id}
          className={cx(
            "anc-creature__layer",
            layer.flipX && "anc-creature__layer--flip",
            layer.ex && "anc-creature__layer--ex",
          )}
          width={toPixel(layer.width ?? canvas) * s}
          height={toPixel(layer.height ?? canvas) * s}
          style={{
            left: toPixel(layer.x) * s,
            top: toPixel(layer.y) * s,
            zIndex: toPixel(layer.zIndex),
          }}
        />
      ))}
    </div>
  );
}
