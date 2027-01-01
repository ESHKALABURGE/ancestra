import { CREATURE_NATIVE_SIZE, PIXEL_SCALES, type PixelScale } from "./tokens";
import { cx } from "./cx";
import { picture } from "./pictures";

/** Battle / portrait animation states (#207): standing still, and the flash of a hit. How the body moves is in ui-kit/puppet. */
export type CreatureAnimation = "idle" | "hit" | "attack" | "none";

/** Direction the creature faces in battle or portraits. */
export type CreatureFacing = "right" | "left";

/**
 * One drawn layer: the class body or one gene part, placed by its calibrated socket (docs/design/art-rig.md §2).
 * Coordinates live in the 96-unit logical creature canvas and scale smoothly with `scale`.
 */
export interface CreatureLayer {
  id: string;
  src: string;
  /** Optional fallback image URL used if `src` fails to load (e.g. unsplit arm PNG fallback). */
  fallbackSrc?: string;
  x: number;
  y: number;
  zIndex: number;
  /** Logical width on the 96-unit canvas. Defaults to the full canvas. */
  width?: number;
  /** Logical height on the 96-unit canvas. Defaults to the full canvas. */
  height?: number;
  flipX?: boolean;
  /** Turned clockwise round its middle, in degrees, after it is mirrored. */
  rotate?: number;
  /** What is shown of the picture, as a CSS `clip-path`, for a part that is drawn in two halves. */
  clip?: string;
  /** Hidden until this other picture is there. */
  after?: string;
  /** EX gene: draws the programmatic gleam + sparkle on this layer only (D-26). */
  ex?: boolean;
  /** False for the second half of a part, so that an EX part sparkles once. */
  sparkle?: boolean;
}

export interface CreatureLayersProps {
  layers: readonly CreatureLayer[];
  /** What the creature is, for screen readers, e.g. "Creature: class body with four parts". */
  label: string;
  /** Integer display scale: 1, 2, 3 or 4. Anything else snaps to the nearest allowed value. */
  scale?: number;
  /** Logical canvas size in units. Defaults to 96 for layout compatibility across screens. */
  canvasSize?: number;
  /** Optional battle animation state (#207). */
  animate?: CreatureAnimation;
  /** The side it looks to. Defaults to "right". */
  facing?: CreatureFacing;
  /** Optional callback when an individual layer image finishes loading. */
  onLayerLoad?: (id: string) => void;
  /** Optional callback when an individual layer image fails to load. */
  onLayerError?: (id: string) => void;
  /** Optional set of layer IDs to visually suppress (e.g. failed images while fallback displays). */
  hiddenLayerIds?: ReadonlySet<string>;
  className?: string;
}

/** Whole-integer rounding helper retained for backward compatibility and discrete z-index / canvas sizes. */
export function toPixel(n: number): number {
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/** Smooth sub-pixel coordinate rounded to 2 decimal places for crisp HD Cartoon Cel-Shaded part alignment (#523). */
export function toCoord(n: number): number {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/** Snap any zoom to the nearest allowed integer scale. */
export function snapScale(scale: number): PixelScale {
  const min = PIXEL_SCALES[0];
  const max = PIXEL_SCALES[PIXEL_SCALES.length - 1];
  if (!Number.isFinite(scale)) return min;
  return Math.min(max, Math.max(min, Math.round(scale))) as PixelScale;
}

const EX_SPARKLE_Z = 50;

/** Stacked Cartoon Cel-Shaded creature: 512x512 class body plus calibrated 256x256 part layers (#523). */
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
        const w = toCoord((layer.width ?? canvas) * s);
        const h = toCoord((layer.height ?? canvas) * s);
        const left = toCoord(layer.x * s);
        const top = toCoord(layer.y * s);
        const hidden = hiddenLayerIds?.has(layer.id) ?? false;
        return (
          <img
            key={layer.id}
            src={picture(layer.src)}
            alt=""
            draggable={false}
            data-layer={layer.id}
            data-fallback-src={layer.fallbackSrc}
            onLoad={onLayerLoad ? () => onLayerLoad(layer.id) : undefined}
            onError={onLayerError ? () => onLayerError(layer.id) : undefined}
            className={cx(
              "anc-creature__layer",
              layer.flipX && "anc-creature__layer--flip",
              layer.ex && "anc-creature__layer--ex",
              hidden && "anc-creature__layer--hidden",
            )}
            width={Math.round(w)}
            height={Math.round(h)}
            style={{
              left,
              top,
              width: w,
              height: h,
              zIndex: toPixel(layer.zIndex),
              ...(layer.rotate ? { transform: `rotate(${toCoord(layer.rotate)}deg)${layer.flipX ? " scaleX(-1)" : ""}` } : {}),
              ...(layer.clip ? { clipPath: layer.clip } : {}),
            }}
          />
        );
      })}
      {ordered
        .filter((layer) => layer.ex && layer.sparkle !== false && !(hiddenLayerIds?.has(layer.id) ?? false))
        .map((layer) => (
          <span
            key={`sparkle-${layer.id}`}
            className="anc-creature__sparkle"
            aria-hidden="true"
            style={{
              left: toCoord(layer.x * s),
              top: toCoord(layer.y * s),
              width: toCoord((layer.width ?? canvas) * s),
              height: toCoord((layer.height ?? canvas) * s),
              zIndex: EX_SPARKLE_Z,
            }}
          />
        ))}
    </div>
  );
}
