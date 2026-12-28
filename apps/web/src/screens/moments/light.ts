// The light of a moment, drawn by code on one canvas: rays, a glow, and small things that fly. In the manner of the
// skill effects (ui-kit/vfx). Everything that glows is painted once, small, and only moved after that.

/** What the light does. `gather` draws everything in, `burst` lets it out, `drift` lets something go, `embers` rise. */
export type LightKind = "burst" | "gather" | "drift" | "embers";
export type Tint = readonly [deep: string, bright: string];

export const GOLD_LIGHT: Tint = ["#E8A93A", "#FFE9A8"];
/** The light of each class: the colours its skills have. */
export const CLASS_LIGHT: Readonly<Record<string, Tint>> = {
  emberoth: ["#F2702A", "#FFD27A"],
  thalune: ["#2FA6D8", "#B5F1FF"],
  noctharn: ["#7A4AD0", "#D9BCFF"],
  gravorn: ["#C08A3E", "#F4DFA8"],
  zephyrn: ["#35C0A8", "#D6FFF4"],
  briaroth: ["#6FA832", "#E4F59A"],
  wanderyn: GOLD_LIGHT,
};

interface Mote {
  /** Where it starts and where it goes, from the middle, as shares of the size of the light. */
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  /** When it begins and how long it lives, as shares of the whole. */
  from: number;
  long: number;
  leaf: boolean;
  turn: number;
}
export interface LightScene {
  kind: LightKind;
  rays: readonly { angle: number; wide: number; long: number; loud: number; pace: number }[];
  motes: readonly Mote[];
}

/** Small and quick, and the same every time for the same seed. */
function dice(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** What flies where. `many` is about how many small things there are: fewer on a phone. */
export function lightScene(kind: LightKind, many: number, seed = 7): LightScene {
  const roll = dice(seed);
  const rays = kind === "gather" || kind === "drift" ? [] : Array.from({ length: 16 }, (_, n) => ({ angle: ((n + roll() * 0.7) / 16) * Math.PI * 2, wide: 0.5 + roll() * 0.9, long: 0.62 + roll() * 0.38, loud: 0.35 + roll() * 0.65, pace: n % 2 === 0 ? 1 : -0.7 }));
  const motes = Array.from({ length: many }, (_, n): Mote => {
    const angle = roll() * Math.PI * 2;
    const far = 0.35 + roll() * 0.75;
    const size = 0.5 + roll() ** 2 * 1.6;
    const leaf = kind === "drift" && n % 2 === 0;
    const base = { size, leaf, turn: (roll() - 0.5) * 8 };
    if (kind === "gather") return { ...base, x: Math.cos(angle) * far, y: Math.sin(angle) * far * 0.9, dx: -Math.cos(angle) * far * 0.94, dy: -Math.sin(angle) * far * 0.85, from: roll() * 0.7, long: 0.3 };
    if (kind === "drift") return { ...base, x: (roll() - 0.5) * 0.34, y: (roll() - 0.5) * 0.4, dx: 0.15 + roll() * 0.65, dy: -0.12 + roll() * 0.4, from: roll() * 0.35, long: 0.4 + roll() * 0.3 };
    if (kind === "embers") return { ...base, x: (roll() - 0.5) * 1.5, y: 0.5 + roll() * 0.25, dx: (roll() - 0.5) * 0.3, dy: -0.6 - roll() * 0.7, from: roll() * 0.7, long: 0.35 + roll() * 0.3 };
    // A burst: most fly out at once, the rest rise slowly after them.
    const late = n % 3 === 0;
    return late
      ? { ...base, x: (roll() - 0.5) * 1.3, y: 0.15 + roll() * 0.4, dx: (roll() - 0.5) * 0.12, dy: -0.25 - roll() * 0.35, from: roll() * 0.6, long: 0.35 + roll() * 0.25 }
      : { ...base, x: 0, y: 0, dx: Math.cos(angle) * far, dy: Math.sin(angle) * far, from: roll() * 0.05, long: 0.3 + roll() * 0.35 };
  });
  return { kind, rays, motes };
}

type Painted = HTMLCanvasElement;
const painted = new Map<string, Painted>();
function paint(key: string, wide: number, tall: number, draw: (ctx: CanvasRenderingContext2D) => void): Painted {
  const known = painted.get(key);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = tall;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  painted.set(key, canvas);
  return canvas;
}
const glowOf = (colour: string) =>
  paint(`glow ${colour}`, 128, 128, (ctx) => {
    const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, colour);
    light.addColorStop(0.35, `${colour}88`);
    light.addColorStop(1, `${colour}00`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 128, 128);
  });
const rayOf = (colour: string) =>
  paint(`ray ${colour}`, 256, 64, (ctx) => {
    // A wedge with soft sides: drawn as many thin lines, each fainter towards the edge.
    for (let y = 0; y < 64; y += 1) {
      const off = Math.abs(y - 31.5) / 32;
      const along = ctx.createLinearGradient(0, 0, 256, 0);
      const strong = Math.round(255 * (1 - off) ** 1.6 * 0.6)
        .toString(16)
        .padStart(2, "0");
      along.addColorStop(0, `${colour}00`);
      along.addColorStop(Math.min(0.9, 0.08 + off * 0.8), `${colour}${strong}`);
      along.addColorStop(1, `${colour}00`);
      ctx.fillStyle = along;
      ctx.fillRect(0, y, 256, 1);
    }
  });
const leafOf = (colour: string) =>
  paint(`leaf ${colour}`, 32, 18, (ctx) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(1, 9);
    ctx.quadraticCurveTo(12, -3, 31, 8);
    ctx.quadraticCurveTo(14, 21, 1, 9);
    ctx.fill();
  });

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

/**
 * One picture of the light. `t` goes from 0 to 1 over the whole moment, and `seconds` is how far it is in, for what
 * turns slowly. The middle of the light is at `x`, `y`, and `size` is half the shorter side of the screen.
 */
export function drawLight(ctx: CanvasRenderingContext2D, { kind, rays, motes }: LightScene, [deep, bright]: Tint, t: number, seconds: number, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = "lighter";
  const comes = kind === "gather" ? smooth(clamp(t * 1.1)) : smooth(clamp(t * 9));
  // What gathers stays until it is let go.
  const goes = kind === "gather" ? 1 : 1 - smooth(clamp((t - 0.78) / 0.22));
  const here = comes * goes;

  const flash = kind === "burst" ? 1 - smooth(clamp(t / 0.16)) : 0;
  const glow = glowOf(deep);
  const wide = size * (kind === "gather" ? 0.9 + 0.5 * t : kind === "drift" ? 1.3 - 0.6 * t : 2.1) * (1 + 0.03 * Math.sin(seconds * 2.4));
  ctx.globalAlpha = here * (kind === "drift" ? 0.35 * (1 - t) : kind === "embers" ? 0.5 : 0.62);
  ctx.drawImage(glow, -wide, -wide, wide * 2, wide * 2);
  const core = glowOf(bright);
  ctx.globalAlpha = Math.min(1, here * (kind === "gather" ? 0.25 + 0.5 * t : 0.3) + flash * 0.9);
  const inner = wide * (0.42 + flash * 0.9);
  ctx.drawImage(core, -inner, -inner, inner * 2, inner * 2);

  const ray = rayOf(bright);
  for (const one of rays) {
    ctx.save();
    ctx.rotate(one.angle + seconds * 0.1 * one.pace);
    ctx.globalAlpha = here * one.loud * (kind === "embers" ? 0.26 : 0.42) * (0.8 + 0.2 * Math.sin(seconds * 1.3 + one.angle * 5));
    const long = size * 2.5 * one.long * (0.55 + 0.45 * comes);
    const thick = size * 0.42 * one.wide;
    ctx.drawImage(ray, size * 0.08, -thick / 2, long, thick);
    ctx.restore();
  }

  for (const mote of motes) {
    const life = (t - mote.from) / mote.long;
    if (life <= 0 || life >= 1) continue;
    const gone = kind === "gather" ? life * life : 1 - (1 - life) ** 2.4;
    const px = (mote.x + mote.dx * gone + (kind === "burst" || kind === "gather" ? 0 : 0.03 * Math.sin(seconds * 2 + mote.turn * 4))) * size;
    const py = (mote.y + mote.dy * gone + (kind === "drift" ? 0.12 * life * life : 0)) * size;
    ctx.globalAlpha = Math.min(1, life * 8) * (1 - life) ** 0.7 * goes;
    if (mote.leaf) {
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.translate(px, py);
      ctx.rotate(mote.turn * (0.4 + life));
      const leaf = 9 * mote.size + 5;
      ctx.drawImage(leafOf(deep), -leaf / 2, -leaf / 4, leaf, leaf * 0.56);
      ctx.restore();
      continue;
    }
    const spot = (3.5 + 5 * mote.size) * (kind === "gather" ? 1.2 - 0.5 * life : 1);
    ctx.drawImage(core, px - spot, py - spot, spot * 2, spot * 2);
  }
  ctx.restore();
}
