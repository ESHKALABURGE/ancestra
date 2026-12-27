import { CREATURE_NATIVE_SIZE, PIXEL_SCALES, type PixelScale } from "./tokens";
import { cx } from "./cx";

/** Battle / portrait animation states (#207): stepped 1px breathing idle, hit flash+recoil, or attack lunge. */
export type CreatureAnimation = "idle" | "hit" | "attack" | "none";

/** Direction the creature faces in battle or portraits. */
export type CreatureFacing = "right" | "left";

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
  /** EX gene: draws the programmatic gleam + pixel sparkle on this layer only (D-26). */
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
  /** Optional stepped 16-bit animation state (#207). */
  animate?: CreatureAnimation;
  /** Direction used for attack lunge animations. Defaults to "right". */
  facing?: CreatureFacing;
  /** Optional callback when an individual layer image finishes loading. */
  onLayerLoad?: (id: string) => void;
  /** Optional callback when an individual layer image fails to load. */
  onLayerError?: (id: string) => void;
  /** Optional set of layer IDs to visually suppress (e.g. failed images while fallback displays). */
  hiddenLayerIds?: ReadonlySet<string>;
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

const EX_SPARKLE_Z = 50;

/** Stacked pixel-art creature: base body plus part layers, drawn crisp at an integer zoom. */
export function CreatureLayers({
  layers,
  label,
  scale = 2,
  canvasSize = CREATURE_NATIVE_SIZE,
  animate = "none",
  facing = "right",
  onLayerLoad,
  onLayerError,
  hiddenLayerIds,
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
      className={cx(
        "anc-creature",
        ordered.length === 0 && "anc-creature--empty",
        animate !== "none" && `anc-creature--anim-${animate}`,
        facing === "left" && "anc-creature--facing-left",
        className,
      )}
      style={{ width: box, height: box }}
      data-scale={s}
      data-animate={animate !== "none" ? animate : undefined}
    >
      {ordered.map((layer) => {
        const w = toPixel(layer.width ?? canvas) * s;
        const h = toPixel(layer.height ?? canvas) * s;
        const left = toPixel(layer.x) * s;
        const top = toPixel(layer.y) * s;
        const hidden = hiddenLayerIds?.has(layer.id) ?? false;
        return (
          <img
            key={layer.id}
            src={layer.src}
            alt=""
            draggable={false}
            data-layer={layer.id}
            onLoad={onLayerLoad ? () => onLayerLoad(layer.id) : undefined}
            onError={onLayerError ? () => onLayerError(layer.id) : undefined}
            className={cx(
              "anc-creature__layer",
              layer.flipX && "anc-creature__layer--flip",
              layer.ex && "anc-creature__layer--ex",
              hidden && "anc-creature__layer--hidden",
            )}
            width={w}
            height={h}
            style={{
              left,
              top,
              zIndex: toPixel(layer.zIndex),
            }}
          />
        );
      })}
      {ordered
        .filter((layer) => layer.ex && !(hiddenLayerIds?.has(layer.id) ?? false))
        .map((layer) => (
          <span
            key={`sparkle-${layer.id}`}
            className="anc-creature__sparkle"
            aria-hidden="true"
            style={{
              left: toPixel(layer.x) * s,
              top: toPixel(layer.y) * s,
              width: toPixel(layer.width ?? canvas) * s,
              height: toPixel(layer.height ?? canvas) * s,
              zIndex: EX_SPARKLE_Z,
            }}
          />
        ))}
    </div>
  );
}
