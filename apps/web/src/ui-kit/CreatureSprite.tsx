// High-level 96-unit layered Cartoon Cel-Shaded creature sprite with calibrated per-class sockets,
// split left/right arm gauntlets with unsplit fallback, animations, EX gleam, and SVG loading fallback
// (#39, #207, #523, D-23, D-26, amends D-83).
import { useMemo, useState } from "react";
import { CreatureLayers, snapScale, type CreatureAnimation, type CreatureFacing, type CreatureLayer } from "./CreatureLayers";
import {
  buildCreatureLayers,
  CREATURE_Z_ORDER,
  getClassMeta,
  getClassSockets,
  partPicture,
  withBodyEyes,
  wholePicture,
  type ClassSocketMap,
  type CreatureClassId,
  type CreaturePartSpec,
} from "./creatureRegistry";
import { cx } from "./cx";
import { partFit } from "./creatureFit";
import type { Act, Stance } from "./puppet/moves";
import { Puppet } from "./puppet/Puppet";
import { colors, CREATURE_NATIVE_SIZE, type PixelScale } from "./tokens";

export type CreatureSpritePart = CreaturePartSpec;

export interface CreatureSpriteProps {
  /** Base creature class id ("emberoth" | "gravorn" | "thalune" | "zephyrn" | "noctharn" | "briaroth" | "wanderyn"). */
  classId: CreatureClassId | string;
  /** Genetic body parts (up to 4: crown, arms, mantle, tail). */
  parts: readonly CreatureSpritePart[];
  /** Direction the creature faces. Defaults to "right" (player side). Enemies typically use "left". */
  facing?: CreatureFacing;
  /** Integer pixel zoom (1, 2, 3 or 4). Defaults to 2 (192×192px). */
  scale?: PixelScale | number;
  /** "none" is one still picture, for a small round portrait. Anything else is a puppet that breathes (docs/design/art-rig.md §4). Defaults to "none". */
  animate?: CreatureAnimation;
  /** In a fight: how it stands, and the last thing it did or that was done to it. */
  stance?: Stance;
  act?: Act | null;
  /** Accessible label. Defaults to a plain-language summary of class and EX count. */
  label?: string;
  /** Whether to include the ground shadow layer. Defaults to true. */
  showShadow?: boolean;
  className?: string;
}

/** Deterministic integer hash so different skillIds on the same part get subtle silhouette variety in SVG fallback. */
function hashSkill(skillId: string): number {
  let h = 0;
  for (let i = 0; i < skillId.length; i += 1) h = (h * 31 + skillId.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Crisp 96×96 native pixel-art SVG fallback matching the class silhouette and its part sockets. */
function FallbackCreatureSvg({
  classId,
  parts,
  facing,
  showShadow,
}: {
  classId: string;
  parts: readonly CreatureSpritePart[];
  facing: CreatureFacing;
  showShadow: boolean;
}) {
  const bodyMeta = getClassMeta(classId);
  const sockets = getClassSockets(classId);
  const ink = colors.ink;

  const bySlot = new Map<string, CreatureSpritePart>();
  for (const p of parts) bySlot.set(p.part, p);

  const tail = bySlot.get("tail");
  const mantle = bySlot.get("mantle");
  const arms = bySlot.get("arms");
  const eyes = bySlot.get("eyes");
  const crown = bySlot.get("crown");

  const tailMeta = tail ? getClassMeta(tail.classId) : bodyMeta;
  const mantleMeta = mantle ? getClassMeta(mantle.classId) : bodyMeta;
  const armsMeta = arms ? getClassMeta(arms.classId) : bodyMeta;
  const eyesMeta = eyes ? getClassMeta(eyes.classId) : bodyMeta;
  const crownMeta = crown ? getClassMeta(crown.classId) : bodyMeta;

  const crownVariant = crown ? hashSkill(crown.skillId) % 3 : 0;
  const tailVariant = tail ? hashSkill(tail.skillId) % 3 : 0;
  const bodyKind = bodyMeta.id;

  return (
    <svg
      className={cx("anc-creature-sprite__fallback", facing === "left" && "anc-creature__layer--flip")}
      viewBox={`0 0 ${CREATURE_NATIVE_SIZE} ${CREATURE_NATIVE_SIZE}`}
      width="100%"
      height="100%"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {/* Shadow (z=0) */}
      {showShadow && (
        <g data-fallback-slot="shadow">
          <rect x="24" y="79" width="48" height="7" fill={ink} opacity="0.22" />
          <rect x="28" y="77" width="40" height="11" fill={ink} opacity="0.16" />
        </g>
      )}

      {/* Tail (z=10) */}
      {tail && (
        <g data-fallback-slot="tail" className={tail.ex ? "anc-creature__layer--ex" : undefined}>
          {tailVariant === 0 && (
            <>
              <rect x={sockets.tail.anchorX - 12} y={sockets.tail.anchorY - 6} width="16" height="8" fill={ink} />
              <rect x={sockets.tail.anchorX - 16} y={sockets.tail.anchorY - 12} width="10" height="10" fill={ink} />
              <rect x={sockets.tail.anchorX - 10} y={sockets.tail.anchorY - 4} width="12" height="4" fill={tailMeta.color} />
              <rect x={sockets.tail.anchorX - 14} y={sockets.tail.anchorY - 10} width="6" height="6" fill={tailMeta.bodyHighlight} />
              <rect x={sockets.tail.anchorX - 14} y={sockets.tail.anchorY - 10} width="3" height="3" fill={tailMeta.accent} />
            </>
          )}
          {tailVariant === 1 && (
            <>
              <rect x={sockets.tail.anchorX - 14} y={sockets.tail.anchorY - 4} width="18" height="10" fill={ink} />
              <rect x={sockets.tail.anchorX - 18} y={sockets.tail.anchorY - 2} width="8" height="6" fill={ink} />
              <rect x={sockets.tail.anchorX - 12} y={sockets.tail.anchorY - 2} width="14" height="6" fill={tailMeta.color} />
              <rect x={sockets.tail.anchorX - 16} y={sockets.tail.anchorY} width="6" height="2" fill={tailMeta.accent} />
            </>
          )}
          {tailVariant === 2 && (
            <>
              <rect x={sockets.tail.anchorX - 10} y={sockets.tail.anchorY - 14} width="14" height="18" fill={ink} />
              <rect x={sockets.tail.anchorX - 8} y={sockets.tail.anchorY - 12} width="10" height="14" fill={tailMeta.color} />
              <rect x={sockets.tail.anchorX - 6} y={sockets.tail.anchorY - 10} width="4" height="6" fill={tailMeta.accent} />
            </>
          )}
        </g>
      )}

      {/* Mantle Back (z=12) */}
      {mantle && (
        <g data-fallback-slot="mantleBack" className={mantle.ex ? "anc-creature__layer--ex" : undefined}>
          <rect x={sockets.mantleBack.anchorX - 18} y={sockets.mantleBack.anchorY - 8} width="20" height="28" fill={ink} />
          <rect x={sockets.mantleBack.anchorX - 16} y={sockets.mantleBack.anchorY - 6} width="16" height="24" fill={mantleMeta.bodyShadow} />
          <rect x={sockets.mantleBack.anchorX - 14} y={sockets.mantleBack.anchorY - 4} width="10" height="16" fill={mantleMeta.color} />
        </g>
      )}

      {/* Class Body Silhouette (z=20) */}
      <g data-fallback-slot="body">
        {bodyKind === "gravorn" ? (
          <>
            {/* Bulky stacked-stone body */}
            <rect x="26" y="42" width="44" height="34" fill={ink} />
            <rect x="30" y="24" width="36" height="22" fill={ink} />
            <rect x="28" y="44" width="40" height="30" fill={bodyMeta.bodyShadow} />
            <rect x="28" y="44" width="36" height="22" fill={bodyMeta.bodyMid} />
            <rect x="32" y="26" width="32" height="18" fill={bodyMeta.bodyMid} />
            <rect x="32" y="26" width="24" height="6" fill={bodyMeta.bodyHighlight} />
            <rect x="30" y="56" width="36" height="2" fill={ink} />
            <rect x="44" y="44" width="2" height="12" fill={ink} />
            {/* Feet */}
            <rect x="28" y="74" width="14" height="8" fill={ink} />
            <rect x="54" y="74" width="14" height="8" fill={ink} />
            <rect x="30" y="74" width="10" height="6" fill={bodyMeta.bodyShadow} />
            <rect x="56" y="74" width="10" height="6" fill={bodyMeta.bodyShadow} />
          </>
        ) : bodyKind === "zephyrn" ? (
          <>
            {/* Sleek swift forward-leaning body */}
            <rect x="34" y="24" width="30" height="22" fill={ink} />
            <rect x="30" y="44" width="36" height="28" fill={ink} />
            <rect x="36" y="26" width="26" height="18" fill={bodyMeta.bodyMid} />
            <rect x="36" y="26" width="20" height="6" fill={bodyMeta.bodyHighlight} />
            <rect x="32" y="46" width="32" height="24" fill={bodyMeta.bodyShadow} />
            <rect x="34" y="46" width="26" height="18" fill={bodyMeta.bodyMid} />
            <rect x="42" y="48" width="14" height="14" fill={bodyMeta.bodyHighlight} />
            {/* Agile legs */}
            <rect x="34" y="70" width="8" height="12" fill={ink} />
            <rect x="52" y="70" width="8" height="12" fill={ink} />
            <rect x="36" y="70" width="4" height="10" fill={bodyMeta.bodyMid} />
            <rect x="54" y="70" width="4" height="10" fill={bodyMeta.bodyMid} />
          </>
        ) : bodyKind === "thalune" ? (
          <>
            {/* Smooth floating water-spirit silhouette */}
            <rect x="32" y="24" width="32" height="24" fill={ink} />
            <rect x="28" y="46" width="40" height="28" fill={ink} />
            <rect x="34" y="26" width="28" height="20" fill={bodyMeta.bodyMid} />
            <rect x="36" y="26" width="18" height="6" fill={bodyMeta.bodyHighlight} />
            <rect x="30" y="48" width="36" height="24" fill={bodyMeta.bodyShadow} />
            <rect x="32" y="48" width="32" height="18" fill={bodyMeta.bodyMid} />
            <rect x="36" y="52" width="20" height="6" fill={bodyMeta.bodyHighlight} />
            <rect x="34" y="66" width="28" height="4" fill={bodyMeta.accent} />
            <rect x="34" y="74" width="28" height="6" fill={ink} />
            <rect x="36" y="74" width="24" height="4" fill={bodyMeta.bodyHighlight} />
          </>
        ) : bodyKind === "noctharn" ? (
          <>
            {/* Crouching shadowy body */}
            <rect x="32" y="28" width="34" height="22" fill={ink} />
            <rect x="28" y="48" width="40" height="26" fill={ink} />
            <rect x="34" y="30" width="30" height="18" fill={bodyMeta.bodyMid} />
            <rect x="34" y="30" width="22" height="5" fill={bodyMeta.bodyHighlight} />
            <rect x="30" y="50" width="36" height="22" fill={bodyMeta.bodyShadow} />
            <rect x="32" y="50" width="28" height="14" fill={bodyMeta.bodyMid} />
            <rect x="44" y="56" width="10" height="4" fill={bodyMeta.accent} />
            <rect x="32" y="72" width="10" height="10" fill={ink} />
            <rect x="52" y="72" width="10" height="10" fill={ink} />
            <rect x="34" y="72" width="6" height="8" fill={bodyMeta.bodyShadow} />
            <rect x="54" y="72" width="6" height="8" fill={bodyMeta.bodyShadow} />
          </>
        ) : bodyKind === "briaroth" ? (
          <>
            {/* Bark and vine guardian silhouette */}
            <rect x="30" y="24" width="36" height="24" fill={ink} />
            <rect x="28" y="46" width="40" height="30" fill={ink} />
            <rect x="32" y="26" width="32" height="20" fill={bodyMeta.bodyMid} />
            <rect x="34" y="26" width="22" height="6" fill={bodyMeta.bodyHighlight} />
            <rect x="30" y="48" width="36" height="26" fill={bodyMeta.bodyShadow} />
            <rect x="32" y="48" width="30" height="18" fill={bodyMeta.bodyMid} />
            <rect x="40" y="50" width="14" height="16" fill="#6E4A2E" />
            <rect x="44" y="54" width="6" height="8" fill={bodyMeta.accent} />
            <rect x="30" y="74" width="12" height="8" fill={ink} />
            <rect x="54" y="74" width="12" height="8" fill={ink} />
            <rect x="32" y="74" width="8" height="6" fill="#6E4A2E" />
            <rect x="56" y="74" width="8" height="6" fill="#6E4A2E" />
          </>
        ) : (
          <>
            {/* Emberoth (coal cracks) and Wanderyn (balanced adventurer) */}
            <rect x="30" y="24" width="36" height="24" fill={ink} />
            <rect x="28" y="46" width="40" height="30" fill={ink} />
            <rect x="32" y="26" width="32" height="20" fill={bodyMeta.bodyMid} />
            <rect x="34" y="26" width="22" height="6" fill={bodyMeta.bodyHighlight} />
            <rect x="30" y="48" width="36" height="26" fill={bodyMeta.bodyShadow} />
            <rect x="32" y="48" width="32" height="18" fill={bodyMeta.bodyMid} />
            {bodyKind === "emberoth" ? (
              <>
                <rect x="38" y="52" width="12" height="4" fill={bodyMeta.accent} />
                <rect x="44" y="56" width="8" height="8" fill={bodyMeta.color} />
                <rect x="46" y="58" width="4" height="4" fill={bodyMeta.accent} />
              </>
            ) : (
              <rect x="38" y="52" width="20" height="12" fill={bodyMeta.bodyHighlight} />
            )}
            <rect x="32" y="74" width="11" height="8" fill={ink} />
            <rect x="53" y="74" width="11" height="8" fill={ink} />
            <rect x="34" y="74" width="7" height="6" fill={bodyMeta.bodyShadow} />
            <rect x="55" y="74" width="7" height="6" fill={bodyMeta.bodyShadow} />
          </>
        )}
      </g>

      {/* Mantle Front (z=30) */}
      {mantle && (
        <g data-fallback-slot="mantleFront" className={mantle.ex ? "anc-creature__layer--ex" : undefined}>
          <rect x={sockets.mantleFront.anchorX - 16} y={sockets.mantleFront.anchorY - 6} width="32" height="12" fill={ink} />
          <rect x={sockets.mantleFront.anchorX - 14} y={sockets.mantleFront.anchorY - 4} width="28" height="8" fill={mantleMeta.color} />
          <rect x={sockets.mantleFront.anchorX - 12} y={sockets.mantleFront.anchorY - 4} width="20" height="3" fill={mantleMeta.bodyHighlight} />
          <rect x={sockets.mantleFront.anchorX - 2} y={sockets.mantleFront.anchorY - 2} width="6" height="6" fill={mantleMeta.accent} />
        </g>
      )}

      {/* Arms (z=31, strictly OVER mantleFront!) */}
      {arms && (
        <g data-fallback-slot="arms" className={arms.ex ? "anc-creature__layer--ex" : undefined}>
          {/* Foreground arm / gauntlet */}
          <rect x={sockets.arms.anchorX - 4} y={sockets.arms.anchorY - 6} width="20" height="14" fill={ink} />
          <rect x={sockets.arms.anchorX - 2} y={sockets.arms.anchorY - 4} width="16" height="10" fill={armsMeta.color} />
          <rect x={sockets.arms.anchorX} y={sockets.arms.anchorY - 4} width="10" height="4" fill={armsMeta.bodyHighlight} />
          <rect x={sockets.arms.anchorX + 10} y={sockets.arms.anchorY - 2} width="4" height="6" fill={armsMeta.accent} />
        </g>
      )}

      {/* Eyes & Face Markings (z=40) */}
      <g data-fallback-slot="eyes" className={eyes?.ex ? "anc-creature__layer--ex" : undefined}>
        {/* Bold face marking band so eyes are unmistakable at phone scale */}
        <rect x={sockets.eyes.anchorX - 14} y={sockets.eyes.anchorY - 5} width="24" height="10" fill={ink} />
        <rect x={sockets.eyes.anchorX - 12} y={sockets.eyes.anchorY - 3} width="20" height="6" fill={eyesMeta.color} />
        {/* Left & right crisp 16-bit eyes */}
        <rect x={sockets.eyes.anchorX - 9} y={sockets.eyes.anchorY - 2} width="5" height="5" fill={colors.white} />
        <rect x={sockets.eyes.anchorX + 1} y={sockets.eyes.anchorY - 2} width="5" height="5" fill={colors.white} />
        <rect x={sockets.eyes.anchorX - 7} y={sockets.eyes.anchorY - 1} width="3" height="3" fill={ink} />
        <rect x={sockets.eyes.anchorX + 3} y={sockets.eyes.anchorY - 1} width="3" height="3" fill={ink} />
        <rect x={sockets.eyes.anchorX - 9} y={sockets.eyes.anchorY - 2} width="2" height="2" fill={eyesMeta.accent} />
        <rect x={sockets.eyes.anchorX + 1} y={sockets.eyes.anchorY - 2} width="2" height="2" fill={eyesMeta.accent} />
      </g>

      {/* Crown (z=41) */}
      {crown && (
        <g data-fallback-slot="crown" className={crown.ex ? "anc-creature__layer--ex" : undefined}>
          {crownVariant === 0 && (
            <>
              <rect x={sockets.crown.anchorX - 16} y={sockets.crown.anchorY - 8} width="32" height="14" fill={ink} />
              <rect x={sockets.crown.anchorX - 14} y={sockets.crown.anchorY - 14} width="8" height="10" fill={ink} />
              <rect x={sockets.crown.anchorX + 6} y={sockets.crown.anchorY - 14} width="8" height="10" fill={ink} />
              <rect x={sockets.crown.anchorX - 14} y={sockets.crown.anchorY - 6} width="28" height="10" fill={crownMeta.color} />
              <rect x={sockets.crown.anchorX - 12} y={sockets.crown.anchorY - 12} width="4" height="8" fill={crownMeta.accent} />
              <rect x={sockets.crown.anchorX + 8} y={sockets.crown.anchorY - 12} width="4" height="8" fill={crownMeta.accent} />
              <rect x={sockets.crown.anchorX - 3} y={sockets.crown.anchorY - 4} width="6" height="6" fill={crownMeta.bodyHighlight} />
            </>
          )}
          {crownVariant === 1 && (
            <>
              <rect x={sockets.crown.anchorX - 14} y={sockets.crown.anchorY - 6} width="28" height="12" fill={ink} />
              <rect x={sockets.crown.anchorX - 6} y={sockets.crown.anchorY - 16} width="12" height="14" fill={ink} />
              <rect x={sockets.crown.anchorX - 12} y={sockets.crown.anchorY - 4} width="24" height="8" fill={crownMeta.color} />
              <rect x={sockets.crown.anchorX - 4} y={sockets.crown.anchorY - 14} width="8" height="12" fill={crownMeta.bodyHighlight} />
              <rect x={sockets.crown.anchorX - 2} y={sockets.crown.anchorY - 12} width="4" height="6" fill={crownMeta.accent} />
            </>
          )}
          {crownVariant === 2 && (
            <>
              <rect x={sockets.crown.anchorX - 16} y={sockets.crown.anchorY - 10} width="32" height="14" fill={ink} />
              <rect x={sockets.crown.anchorX - 14} y={sockets.crown.anchorY - 8} width="28" height="10" fill={crownMeta.color} />
              <rect x={sockets.crown.anchorX - 10} y={sockets.crown.anchorY - 6} width="20" height="4" fill={crownMeta.accent} />
            </>
          )}
        </g>
      )}
    </svg>
  );
}

/**
 * Resolves runtime fallback URLs and hidden layer IDs when a split layer (such as `-left.png` / `-right.png` arms)
 * fails to load before #524 merges or on a rare unsplit asset.
 * Ensures an unsplit arm fallback renders once at `sockets.arms` instead of duplicating across both hands.
 */
export function resolveCreatureFallbackLayers(
  baseLayers: readonly CreatureLayer[],
  failedSrcs: ReadonlySet<string>,
  sockets: ClassSocketMap,
  facing: CreatureFacing,
): { layers: CreatureLayer[]; hiddenLayerIds: Set<string> } {
  const resolved: CreatureLayer[] = [];
  const hiddenLayerIds = new Set<string>();
  const usedFallbacks = new Set<string>();
  const flipX = facing === "left";

  for (const layer of baseLayers) {
    if (!failedSrcs.has(layer.src)) {
      resolved.push(layer);
      continue;
    }

    if (layer.fallbackSrc && !usedFallbacks.has(layer.fallbackSrc) && !failedSrcs.has(layer.fallbackSrc)) {
      usedFallbacks.add(layer.fallbackSrc);
      const isArmLayer = layer.id.startsWith("armLeft-") || layer.id.startsWith("armRight-");
      if (isArmLayer) {
        const w = sockets.arms.width ?? CREATURE_NATIVE_SIZE;
        const h = sockets.arms.height ?? CREATURE_NATIVE_SIZE;
        resolved.push({
          ...layer,
          src: layer.fallbackSrc,
          x: flipX ? CREATURE_NATIVE_SIZE - sockets.arms.x - w : sockets.arms.x,
          y: sockets.arms.y,
          width: w,
          height: h,
          zIndex: CREATURE_Z_ORDER.arms,
          // The unsplit picture lies flat over the whole body.
          flipX,
          rotate: undefined,
          clip: undefined,
        });
      } else {
        resolved.push({
          ...layer,
          src: layer.fallbackSrc,
        });
      }
      continue;
    }

    resolved.push(layer);
    hiddenLayerIds.add(layer.id);
  }

  return { layers: resolved, hiddenLayerIds };
}

/** Pictures this page has shown before. The browser has them at hand, so a creature that comes back is there at once. */
const everLoaded = new Set<string>();

/**
 * High-level 96-unit logical layered Cartoon Cel-Shaded creature sprite component (#39, #523).
 * Resolves 512x512 body & 256x256 part PNGs from `CREATURE_SOCKETS` with graceful split-arm fallback and SVG placeholder for a missing body.
 */
export function CreatureSprite({
  classId,
  parts,
  facing = "right",
  scale = 2,
  animate = "none",
  stance,
  act,
  label,
  showShadow = true,
  className,
}: CreatureSpriteProps) {
  const s = snapScale(scale);
  const box = CREATURE_NATIVE_SIZE * s;
  const meta = getClassMeta(classId);
  const sockets = useMemo(() => getClassSockets(classId), [classId]);

  const whole = wholePicture(parts);
  const drawn = useMemo(() => withBodyEyes(classId, parts), [classId, parts]);

  // A puppet is built looking to the right and mirrored as a whole, so that everything it does is mirrored too.
  const moves = animate !== "none";
  const built = moves ? "right" : facing;
  const baseLayers = useMemo(
    (): CreatureLayer[] =>
      whole
        ? [{ id: "body", src: whole, x: 0, y: 0, width: CREATURE_NATIVE_SIZE, height: CREATURE_NATIVE_SIZE, zIndex: CREATURE_Z_ORDER.body, flipX: built === "left" }]
        : buildCreatureLayers(classId, drawn, { includeShadow: false, facing: built }),
    [classId, drawn, built, whole],
  );

  const [loadedSrcs, setLoadedSrcs] = useState<ReadonlySet<string>>(() => new Set(everLoaded));
  const [failedSrcs, setFailedSrcs] = useState<ReadonlySet<string>>(() => new Set());

  const { layers, hiddenLayerIds } = useMemo(() => {
    const resolved = resolveCreatureFallbackLayers(baseLayers, failedSrcs, sockets, built);
    for (const { id, after } of resolved.layers) if (after && !loadedSrcs.has(after)) resolved.hiddenLayerIds.add(id);
    return resolved;
  }, [baseLayers, failedSrcs, loadedSrcs, sockets, built]);

  const srcById = useMemo(() => {
    const map = new Map<string, string>();
    for (const layer of layers) map.set(layer.id, layer.src);
    return map;
  }, [layers]);

  const handleLoad = (id: string) => {
    const src = srcById.get(id);
    if (!src) return;
    everLoaded.add(src);
    setLoadedSrcs((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  };

  const handleError = (id: string) => {
    const src = srcById.get(id);
    if (!src) return;
    setFailedSrcs((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  };

  const exCount = parts.filter((p) => p.ex).length;
  const computedLabel =
    label ??
    `${meta.name} creature${parts.length > 0 ? ` with ${parts.length} parts` : ""}${exCount > 0 ? ` (${exCount} EX)` : ""}`;

  const eyesPicture = partPicture(drawn, "eyes");
  const blinks = !whole && eyesPicture !== null && !partFit("eyes", eyesPicture).mask;
  const bodySrc = srcById.get("body");
  const bodyReady = Boolean(bodySrc && loadedSrcs.has(bodySrc) && !failedSrcs.has(bodySrc));

  // The creature appears as a whole: no part floats about before its body is there. The simple figure is only for a body
  // whose picture is really missing.
  const settled = layers.every(({ id, src }) => hiddenLayerIds.has(id) || loadedSrcs.has(src) || failedSrcs.has(src));
  const pictures = !bodySrc || failedSrcs.has(bodySrc) ? "missing" : !bodyReady ? "coming" : settled ? "ready" : "partly";

  return (
    <div
      className={cx("anc-creature-sprite", className)}
      data-pictures={pictures}
      style={{ width: box, height: box }}
      data-class-id={meta.id}
      data-facing={facing}
      data-scale={s}
      data-z-arms={CREATURE_Z_ORDER.arms}
      data-z-mantle-front={CREATURE_Z_ORDER.mantleFront}
    >
      <div
        className={cx(
          "anc-creature-sprite__anim",
          animate !== "none" && `anc-creature--anim-${animate}`,
          facing === "left" && "anc-creature--facing-left",
        )}
      >
        {showShadow && <span className="anc-creature-sprite__shadow" aria-hidden="true" />}
        {!bodyReady && (
          <FallbackCreatureSvg classId={classId} parts={parts} facing={facing} showShadow={showShadow} />
        )}
        {moves ? (
          <Puppet
            classId={classId}
            layers={layers}
            mantlePicture={partPicture(parts, "mantle")}
            label={computedLabel}
            scale={s}
            facing={facing}
            stance={stance}
            act={act}
            blinks={blinks}
            whole={whole !== null}
            onLayerLoad={handleLoad}
            onLayerError={handleError}
            hiddenLayerIds={hiddenLayerIds}
          />
        ) : (
          <CreatureLayers
            layers={layers}
            label={computedLabel}
            scale={s}
            animate="none"
            facing={facing}
            onLayerLoad={handleLoad}
            onLayerError={handleError}
            hiddenLayerIds={hiddenLayerIds}
            className="anc-creature-sprite__layers"
          />
        )}
      </div>
    </div>
  );
}
