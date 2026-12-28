// Draws a creature as a paper puppet and plays what it does (docs/design/art-rig.md §4).
//
// Standing still is CSS (puppetStyles.ts). An act is played once by the browser, on top of it: only transforms and
// opacity, so nothing on the page is measured or laid out again while a creature moves.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { toCoord, type CreatureFacing, type CreatureLayer } from "../CreatureLayers";
import { CREATURE_NATIVE_SIZE } from "../tokens";
import { cx } from "../cx";
import { getClassMeta, type CreaturePartSlot } from "../creatureRegistry";
import { NATURES } from "./bodyJoints";
import { behindMask, keyframesOf, playOf, standing, transformOf, type Act, type Stance } from "./moves";
import { limbsOf, originOf, pinsOf, type Bone } from "./bones";

export interface PuppetProps {
  classId: string;
  /** The layers of a creature that looks to the right. */
  layers: readonly CreatureLayer[];
  /** The file name of its mantle, to know where that hangs. */
  mantlePicture: string | null;
  label: string;
  /** 1 to 4, times 96 pixels. */
  scale: number;
  facing: CreatureFacing;
  /** How it stands, and the last thing it did or that was done to it. */
  stance?: Stance;
  act?: Act | null;
  /** The eye part may be squeezed into a blink. */
  blinks: boolean;
  onLayerLoad: (id: string) => void;
  onLayerError: (id: string) => void;
  hiddenLayerIds: ReadonlySet<string>;
}

const LEADING: Record<CreaturePartSlot, readonly Bone[]> = { crown: ["crown"], eyes: [], arms: [], mantle: ["mantle"], tail: ["tail"] };

const wantsStillness = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** From nothing to one, different for each creature, and the same each time it is drawn. */
const stepOf = (id: string): number => {
  let hash = 7;
  for (const letter of id) hash = (hash * 31 + letter.charCodeAt(0)) % 9973;
  return ((hash * 137) % 997) / 997;
};

/** Plays each new act once, and the fall of a creature that has just been beaten. */
function useActs(root: React.RefObject<HTMLDivElement | null>, classId: string, act: Act | null, stance: Stance, masked: boolean) {
  const seen = useRef(new Set<string>());
  const stood = useRef<Stance | null>(null);
  const running = useRef<Animation[]>([]);

  useLayoutEffect(() => {
    const fell = stance === "down" && stood.current !== null && stood.current !== "down";
    stood.current = stance;
    const isNew = act !== null && !seen.current.has(act.key);
    if (act) seen.current.add(act.key);
    const now = fell ? "fall" : isNew && stance !== "down" ? act : null;
    const puppet = root.current;
    if (!now || !puppet || typeof puppet.animate !== "function") return;

    if (wantsStillness()) {
      // No movement, only a short light on whoever acts or is hit.
      const delay = now === "fall" || now.name === "move" ? 0 : now.at;
      puppet.animate([{ filter: "brightness(1)" }, { filter: "brightness(1.45)", offset: 0.3 }, { filter: "brightness(1)" }], { duration: 480, delay });
      return;
    }
    const nature = NATURES[getClassMeta(classId).id];
    const play = playOf(now, nature, stance, masked);
    const leading = now !== "fall" && now.name === "move" && now.part ? LEADING[now.part] : [];
    // Something that comes later leaves what still goes on alone. Something that comes now takes over from where it is.
    const going = running.current.filter(({ playState }) => playState === "running" || playState === "paused");
    const before = play.delay > 0 ? [] : going;
    const started: Animation[] = [];
    // First look at where everything is, then move: looking in between would make the browser work twice.
    const bones = [...puppet.querySelectorAll<HTMLElement>("[data-bone]")].map((element) => ({
      element,
      from: before.length > 0 ? { transform: getComputedStyle(element).transform, opacity: getComputedStyle(element).opacity } : null,
    }));
    for (const { element, from } of bones) {
      const bone = element.dataset.bone as Bone;
      const frames = keyframesOf(play, bone, leading.includes(bone));
      const isMoved = from !== null && (from.transform !== "none" || from.opacity !== "1");
      if (!frames && !isMoved) continue;
      const keyframes: Keyframe[] = frames ?? [{ transform: transformOf(undefined) }, { transform: transformOf(undefined) }];
      if (isMoved) keyframes[0] = { ...keyframes[0], transform: from.transform === "none" ? transformOf(undefined) : from.transform, ...("opacity" in keyframes[0] ? { opacity: from.opacity } : {}) };
      started.push(element.animate(keyframes, { delay: play.delay, duration: play.length }));
    }
    for (const old of before) old.cancel();
    running.current = before.length > 0 ? started : [...going, ...started];
  }, [root, classId, act, stance, masked]);

  useEffect(() => () => running.current.forEach((one) => one.cancel()), []);
}

/** Nothing moves while nobody can see it. */
function useAsleep(box: React.RefObject<HTMLDivElement | null>) {
  const [asleep, setAsleep] = useState(false);
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === "undefined") return;
    const watcher = new IntersectionObserver((entries) => setAsleep(!entries[entries.length - 1].isIntersecting), { rootMargin: "60px" });
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, [box]);
  return asleep;
}

export function Puppet({ classId, layers, mantlePicture, label, scale, facing, stance = "calm", act = null, blinks, onLayerLoad, onLayerError, hiddenLayerIds }: PuppetProps) {
  const box = useRef<HTMLDivElement | null>(null);
  const size = CREATURE_NATIVE_SIZE * scale;
  const meta = getClassMeta(classId);
  const nature = NATURES[meta.id];
  const limbs = useMemo(() => limbsOf(classId, layers, size, hiddenLayerIds), [classId, layers, size, hiddenLayerIds]);
  const pins = useMemo(() => pinsOf(classId, mantlePicture), [classId, mantlePicture]);
  const step = stepOf(useId());
  const asleep = useAsleep(box);
  useActs(box, classId, act, stance, !blinks);

  // The two sides of a crown, or an arm and its glove, breathe as one, also when one of them came later.
  const built = limbs.map(({ key }) => key).join();
  useEffect(() => {
    if (asleep || typeof box.current?.getAnimations !== "function" || typeof CSSAnimation === "undefined") return;
    for (const animation of box.current.getAnimations({ subtree: true })) {
      if (animation instanceof CSSAnimation && animation.animationName.startsWith("anc-puppet") && animation.playState === "running") animation.startTime = 0;
    }
  }, [asleep, built, stance]);

  const pose = blinks ? standing(stance, nature) : behindMask(standing(stance, nature));
  const stand = (bone: Bone, zIndex?: number): CSSProperties => ({ transformOrigin: originOf(pins[bone]), ...(zIndex === undefined ? {} : { zIndex }), ...(pose[bone] ? { transform: transformOf(pose[bone]) } : {}) });
  const px = (units: number) => toCoord(units * scale);

  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      className="anc-creature anc-puppet anc-creature-sprite__layers"
      data-scale={scale}
      data-mirrored={facing === "left" || undefined}
      data-stance={stance}
      data-asleep={asleep || undefined}
      data-floats={nature.float ? true : undefined}
      style={
        {
          width: size,
          height: size,
          "--step": toCoord(step),
          "--breath": `${nature.breath}s`,
          "--deep": nature.deep,
          "--arms": `${nature.arms}deg`,
          "--head": `${nature.head}deg`,
          "--mantle": `${nature.mantle}deg`,
          "--tail": `${nature.tail}deg`,
          ...(nature.float ? { "--up": `${-nature.float.up}%`, "--side": `${nature.float.side}%`, "--float": `${nature.float.time}s` } : {}),
        } as CSSProperties
      }
    >
      <div className="anc-puppet__root" data-bone="root" style={stand("root")}>
        {limbs.map(({ key, bone, inner, zIndex, layers: drawn, sparkles }) => {
          const pictures = [
            ...drawn.map((layer) => (
              <img
                key={layer.id}
                src={layer.src}
                alt=""
                draggable={false}
                data-layer={layer.id}
                data-fallback-src={layer.fallbackSrc}
                onLoad={() => onLayerLoad(layer.id)}
                onError={() => onLayerError(layer.id)}
                className={cx("anc-creature__layer", layer.flipX && "anc-creature__layer--flip", layer.ex && "anc-creature__layer--ex", hiddenLayerIds.has(layer.id) && "anc-creature__layer--hidden")}
                width={Math.round(px(layer.width ?? CREATURE_NATIVE_SIZE))}
                height={Math.round(px(layer.height ?? CREATURE_NATIVE_SIZE))}
                style={{
                  left: px(layer.x),
                  top: px(layer.y),
                  width: px(layer.width ?? CREATURE_NATIVE_SIZE),
                  height: px(layer.height ?? CREATURE_NATIVE_SIZE),
                  ...(layer.rotate ? { transform: `rotate(${toCoord(layer.rotate)}deg)${layer.flipX ? " scaleX(-1)" : ""}` } : {}),
                  ...(layer.clip ? { clipPath: layer.clip } : {}),
                }}
              />
            )),
            ...sparkles.map((layer) => (
              <span
                key={`sparkle-${layer.id}`}
                className="anc-creature__sparkle"
                aria-hidden="true"
                style={{ left: px(layer.x), top: px(layer.y), width: px(layer.width ?? CREATURE_NATIVE_SIZE), height: px(layer.height ?? CREATURE_NATIVE_SIZE) }}
              />
            )),
          ];
          if (bone === null) {
            return (
              <div key={key} className="anc-puppet__limb" style={{ zIndex }}>
                {pictures}
              </div>
            );
          }
          return (
            <div key={key} className="anc-puppet__limb" data-bone={bone} style={stand(bone, zIndex)}>
              {inner ? (
                <div className="anc-puppet__limb" data-bone={inner} data-blinks={(inner === "eyes" && blinks) || undefined} style={stand(inner)}>
                  {pictures}
                </div>
              ) : (
                pictures
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
