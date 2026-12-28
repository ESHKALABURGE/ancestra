import { useEffect, useRef, type CSSProperties } from "react";
import { paintMist, type Painted } from "./coveredPaint";
import { numbersFrom, type CoveredPath } from "./coveredPaths";
import type { Point } from "./skillMap";

/** The part of the map that is shown: its left top corner, its width and its height. */
export type Region = readonly [number, number, number, number];

/** Dots for each step of the map. More than this nobody sees on worn stone. */
const FINEST = 1.1;
const COARSEST = 0.75;

/** What was painted before, so that coming back to the map does not paint again. */
const kept = new Map<string, HTMLCanvasElement>();

function paint(paths: readonly CoveredPath[], region: Region, scale: number, onDone: (sheet: HTMLCanvasElement) => void): () => void {
  const [left, top, width, height] = region;
  const sheet = document.createElement("canvas");
  sheet.width = Math.round(width * scale);
  sheet.height = Math.round(height * scale);
  const pen = sheet.getContext("2d");
  if (!pen || typeof Worker === "undefined") return () => {};
  const worker = new Worker(new URL("./coveredWorker.ts", import.meta.url), { type: "module" });
  let waiting = paths.length;
  worker.onmessage = ({ data: one }: MessageEvent<Painted>) => {
    const piece = document.createElement("canvas");
    piece.width = one.width;
    piece.height = one.height;
    piece.getContext("2d")!.putImageData(new ImageData(one.data, one.width, one.height), 0, 0);
    pen.drawImage(piece, Math.round((one.x - left) * scale), Math.round((one.y - top) * scale));
    if (--waiting > 0) return;
    worker.terminate();
    // Faint where they leave the middle, and the further out, the deeper in the dark.
    pen.globalCompositeOperation = "destination-in";
    pen.setTransform((width * scale) / 2, 0, 0, (height * scale) / 2, -left * scale, -top * scale);
    const dusk = pen.createRadialGradient(0, 0, 0.1, 0, 0, 1.1);
    for (const [at, light] of [[0, 0.4], [0.06, 0.55], [0.26, 1], [0.5, 0.92], [0.78, 0.7], [1, 0.1]] as const) dusk.addColorStop(at, `rgba(0, 0, 0, ${light})`);
    pen.fillStyle = dusk;
    pen.fillRect(-2, -2, 4, 4);
    onDone(sheet);
  };
  worker.postMessage({ paths, scale });
  return () => worker.terminate();
}

const share = (part: number, of: number) => `${((part / of) * 100).toFixed(2)}%`;

/** Three of the lids and seals that catch the light now and then. */
function glints(paths: readonly CoveredPath[]): Point[] {
  const next = numbersFrom(41);
  const lids = paths.flatMap(({ places }) => places.filter(({ kind }) => kind !== "worn").map(({ at }) => at));
  return Array.from({ length: Math.min(3, lids.length) }, () => lids.splice(Math.floor(next() * lids.length), 1)[0]!);
}

/**
 * The covered paths under the skill map, with mist that drifts over them. They are only a picture: there is nothing to
 * press or to read. `region` is the part of the map this box shows.
 */
export function CoveredStone({ paths, region }: { paths: readonly CoveredPath[]; region: Region }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mist = useRef<HTMLDivElement>(null);
  const [left, top, width, height] = region;
  useEffect(() => {
    const own = canvas.current;
    if (!own) return;
    const seen = (own.clientWidth / width) * Math.min(3, window.devicePixelRatio || 1) * 1.2;
    const scale = Math.round(Math.min(FINEST, Math.max(COARSEST, seen)) * 20) / 20;
    const key = `${region.join()} ${paths.length} ${scale}`;
    const show = (sheet: HTMLCanvasElement) => {
      kept.set(key, sheet);
      own.width = sheet.width;
      own.height = sheet.height;
      own.getContext("2d")?.drawImage(sheet, 0, 0);
      own.dataset.done = "";
    };
    const before = kept.get(key);
    if (before) return show(before);
    return paint(paths, region, scale, show);
  }, [paths, region, width]);
  useEffect(() => {
    mist.current?.querySelectorAll("canvas").forEach((sheet, index) => {
      sheet.width = 256;
      sheet.height = 160;
      sheet.getContext("2d")?.putImageData(new ImageData(paintMist(256, 160, index * 97), 256, 160), 0, 0);
    });
  }, []);
  return (
    <div className="anc-covered" aria-hidden="true">
      <canvas ref={canvas} className="anc-covered__stone" />
      <div ref={mist} className="anc-covered__mist">
        <canvas />
        <canvas />
      </div>
      {glints(paths).map(([x, y], index) => (
        <i key={index} style={{ left: share(x - left, width), top: share(y - top, height), "--anc-nth": index } as CSSProperties} />
      ))}
    </div>
  );
}
