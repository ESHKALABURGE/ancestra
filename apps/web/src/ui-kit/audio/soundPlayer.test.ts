import { describe, expect, test, vi } from "vitest";
import { playSound } from "./soundPlayer";
import { clip } from "./synth";
import type { AudioBus } from "./types";

const param = () => ({ value: 0, setTargetAtTime: vi.fn() });
/** A bus with a clock that stands still, and everything that was started on it. */
function busWith({ state = "running", can = true }: { state?: string; can?: boolean } = {}) {
  const started: { at: number; gain: number; stopped: boolean }[] = [];
  const ctx = {
    state,
    currentTime: 10,
    createGain: () => ({ gain: param(), connect: vi.fn(), disconnect: vi.fn() }),
    createDynamicsCompressor: () => ({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: vi.fn() }),
    createStereoPanner: () => ({ pan: param(), connect: vi.fn(), disconnect: vi.fn() }),
    createBuffer: (_: number, length: number, rate: number) => ({ duration: length / rate, getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => {
      const one = { at: 0, gain: 0, stopped: false };
      return {
        buffer: null,
        playbackRate: param(),
        connect: (level: { gain: { value: number } }) => (one.gain = level.gain.value),
        start: (at: number) => started.push(Object.assign(one, { at })),
        stop: () => (one.stopped = true),
      };
    },
  };
  const bus = { canPlaySfx: () => can, ensureContext: () => ctx, getMasterNode: () => ({}) } as unknown as AudioBus;
  return { bus, started };
}
const beep = () => clip(0.5);

describe("playing a sound", () => {
  test("comes when it is asked for, is made once, and can be stopped before it is heard", () => {
    const { bus, started } = busWith();
    const make = vi.fn(beep);
    const stop = playSound("once", make, { at: 0.4 }, bus);
    playSound("once", make, {}, bus);
    expect(started.map(({ at }) => at)).toEqual([10.4, 10]);
    expect(make).toHaveBeenCalledTimes(1);
    stop();
    expect(started[0]!.stopped).toBe(true);
  });

  test("is silent while muted, and does not wait for the first touch to be heard late", () => {
    for (const asked of [busWith({ can: false }), busWith({ state: "suspended" })]) {
      playSound("silent", beep, {}, asked.bus);
      expect(asked.started).toEqual([]);
    }
  });

  test("many at once get softer, and there is an end to it", () => {
    const { bus, started } = busWith();
    for (let i = 0; i < 40; i += 1) playSound("many", beep, {}, bus);
    expect(started.length).toBeLessThan(20);
    expect(started[0]!.gain).toBe(1);
    expect(started.at(-1)!.gain).toBeLessThan(0.6);
    // Six together are never as loud as six times one.
    const six = started.slice(0, 6).reduce((sum, { gain }) => sum + gain ** 2, 0);
    expect(Math.sqrt(six)).toBeLessThan(2.3);
  });
});
