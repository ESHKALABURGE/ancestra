import { useEffect, useRef } from "react";
import { drawLight, lightScene, type LightKind, type Tint } from "./light";

/** Where a still picture of the light is at its best, as a share of the whole. */
const BEST = { burst: 0.34, gather: 0.7, drift: 0.4, embers: 0.5 } as const;

/**
 * The light behind a moment, over the whole of its parent. `lasts` is how long it goes on, in milliseconds. `still` is
 * for who wants no motion: one picture, at its best. `high` is where its middle is, as a share of the height.
 */
export function MomentLight({ kind, tint, lasts, still, high = 0.44 }: { kind: LightKind; tint: Tint; lasts: number; still: boolean; high?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [deep, bright] = tint;
  useEffect(() => {
    const target = canvas.current;
    const ctx = target?.getContext?.("2d");
    const box = target?.parentElement?.getBoundingClientRect();
    if (!target || !ctx || !box) return;
    // Light has no edges, so it needs no more than this many dots, and a phone stays quick.
    const sharp = Math.min(1.25, window.devicePixelRatio || 1);
    target.width = Math.round(box.width * sharp);
    target.height = Math.round(box.height * sharp);
    const size = Math.min(box.width * 0.62, box.height * 0.5);
    const scene = lightScene(kind, box.width < 768 ? 64 : 110);
    const draw = (t: number, seconds: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      drawLight(ctx, scene, [deep, bright], t, seconds, box.width / 2, box.height * high, size);
    };
    if (still) {
      draw(BEST[kind], 1);
      return;
    }
    let frame = 0;
    let began = 0;
    const step = (now: number) => {
      began ||= now;
      const t = (now - began) / lasts;
      draw(Math.min(1, t), (now - began) / 1000);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [kind, deep, bright, lasts, still, high]);
  return <canvas ref={canvas} className="anc-mo__light" aria-hidden="true" />;
}
