// Daylight Shrine 16-bit compact sound toggle button for Project Ancestra (#480).
// Toggles ancestraAudio mute state, stays keyboard accessible, and plays a crisp welcome chime on unmute.

import type { CSSProperties } from "react";
import { ancestraAudio, useAudioState } from "./audioEngine";
import type { AudioBus } from "./types";

const SPEAKER_OUTLINE_ROWS = [
  "................",
  ".......##.......",
  "......#.#.......",
  ".....#..#.......",
  ".#####..#.......",
  ".#...#..#.......",
  ".#...#..#.......",
  ".#...#..#.......",
  ".#...#..#.......",
  ".#...#..#.......",
  ".#...#..#.......",
  ".#####..#.......",
  ".....#..#.......",
  "......#.#.......",
  ".......##.......",
  "................",
] as const;

const SPEAKER_FILL_ROWS = [
  "................",
  "................",
  ".......#........",
  "......##........",
  "......##........",
  "..###.##........",
  "..###.##........",
  "..###.##........",
  "..###.##........",
  "..###.##........",
  "..###.##........",
  "......##........",
  "......##........",
  ".......#........",
  "................",
  "................",
] as const;

const SOUND_WAVES_ROWS = [
  "................",
  "................",
  "................",
  "...........#....",
  "............#...",
  "..........#..#..",
  "...........#..#.",
  "...........#..#.",
  "...........#..#.",
  "...........#..#.",
  "..........#..#..",
  "............#...",
  "...........#....",
  "................",
  "................",
  "................",
] as const;

const MUTE_CROSS_ROWS = [
  "................",
  "................",
  "................",
  "................",
  "................",
  "..........#....#",
  "...........#..#.",
  "............##..",
  "............##..",
  "...........#..#.",
  "..........#....#",
  "................",
  "................",
  "................",
  "................",
  "................",
] as const;

function pixelRowsToPath(rows: readonly string[]): string {
  const segments: string[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== "#") {
        x += 1;
        continue;
      }
      let end = x;
      while (end < row.length && row[end] === "#") {
        end += 1;
      }
      segments.push(`M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });
  return segments.join("");
}

const SPEAKER_OUTLINE_PATH = pixelRowsToPath(SPEAKER_OUTLINE_ROWS);
const SPEAKER_FILL_PATH = pixelRowsToPath(SPEAKER_FILL_ROWS);
const SOUND_WAVES_PATH = pixelRowsToPath(SOUND_WAVES_ROWS);
const MUTE_CROSS_PATH = pixelRowsToPath(MUTE_CROSS_ROWS);

/**
 * Play a tiny, crisp two-note Daylight Shrine chime (E5 to B5) through the shared warm audio bus.
 * Safe no-op in SSR, jsdom, muted state, or minimal mock contexts.
 */
export function playWelcomeChime(bus: AudioBus = ancestraAudio): void {
  const ctx = bus.ensureContext();
  const destination = bus.getMasterNode();
  if (!ctx || !destination) return;

  try {
    const now = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
    const notes: ReadonlyArray<{ freq: number; offset: number; duration: number; peak: number }> = [
      { freq: 659.25, offset: 0.004, duration: 0.12, peak: 0.13 },
      { freq: 987.77, offset: 0.068, duration: 0.2, peak: 0.15 },
    ];

    for (const note of notes) {
      const start = now + note.offset;
      const attackEnd = start + 0.007;
      const stopAt = start + note.duration;

      const bodyOsc = ctx.createOscillator();
      const sparkleOsc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      const sparkleGain = ctx.createGain();

      bodyOsc.type = "triangle";
      bodyOsc.frequency.setValueAtTime(note.freq, start);

      sparkleOsc.type = "sine";
      sparkleOsc.frequency.setValueAtTime(note.freq * 2, start);

      bodyGain.gain.setValueAtTime(0.0001, start);
      bodyGain.gain.linearRampToValueAtTime(note.peak, attackEnd);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, stopAt);

      sparkleGain.gain.setValueAtTime(0.0001, start);
      sparkleGain.gain.linearRampToValueAtTime(note.peak * 0.28, attackEnd);
      sparkleGain.gain.exponentialRampToValueAtTime(0.0001, start + note.duration * 0.72);

      bodyOsc.connect(bodyGain);
      bodyGain.connect(destination);

      sparkleOsc.connect(sparkleGain);
      sparkleGain.connect(destination);

      bodyOsc.onended = () => {
        try {
          bodyOsc.disconnect();
          bodyGain.disconnect();
        } catch {
          // Ignore teardown errors if context already closed.
        }
      };

      sparkleOsc.onended = () => {
        try {
          sparkleOsc.disconnect();
          sparkleGain.disconnect();
        } catch {
          // Ignore teardown errors if context already closed.
        }
      };

      bodyOsc.start(start);
      bodyOsc.stop(stopAt + 0.015);
      sparkleOsc.start(start);
      sparkleOsc.stop(stopAt + 0.015);
    }
  } catch {
    // Never break UI interactions if Web Audio synthesis fails in a restricted runtime.
  }
}

function SpeakerPixelIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block", flexShrink: 0, imageRendering: "pixelated" }}
    >
      <path
        fill={muted ? "var(--anc-color-parchment-deep, #EAD3A0)" : "var(--anc-color-sunlight, #F2B33D)"}
        d={SPEAKER_FILL_PATH}
      />
      <path fill="currentColor" d={SPEAKER_OUTLINE_PATH} />
      {muted ? (
        <path fill="var(--anc-color-ember, #B5402F)" d={MUTE_CROSS_PATH} />
      ) : (
        <path fill="currentColor" d={SOUND_WAVES_PATH} />
      )}
    </svg>
  );
}

export interface SoundToggleButtonProps {
  /** Audio bus instance to control (defaults to singleton ancestraAudio). */
  bus?: AudioBus;
  /** Optional extra CSS class name. */
  className?: string;
  /** Slightly tighter padding for dense mobile headers. */
  compact?: boolean;
  /** Optional inline style overrides. */
  style?: CSSProperties;
  /** Optional callback fired after toggling mute state, receiving the new muted value. */
  onToggle?: (muted: boolean) => void;
}

/**
 * Compact Daylight Shrine 16-bit toggle button for Ancestra's Web Audio bus.
 * Displays "Sound On" or "Muted" with a crisp 16x16 pixel speaker icon and plays a welcome chime when unmuting.
 */
export function SoundToggleButton({
  bus = ancestraAudio,
  className,
  compact = false,
  style,
  onToggle,
}: SoundToggleButtonProps) {
  const { muted } = useAudioState(bus);

  const handleClick = (): void => {
    const nextMuted = bus.toggleMuted();
    if (!nextMuted) {
      playWelcomeChime(bus);
    }
    onToggle?.(nextMuted);
  };

  const buttonClass = [
    "anc-button",
    "anc-button--small",
    "anc-sound-toggle",
    compact ? "anc-sound-toggle--compact" : "",
    muted ? "anc-sound-toggle--muted" : "anc-sound-toggle--on",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      className={buttonClass}
      style={style}
      aria-pressed={!muted}
      aria-label={muted ? "Sound muted. Activate to turn sound on" : "Sound on. Activate to mute"}
      title={muted ? "Turn sound on" : "Mute sound"}
      onClick={handleClick}
    >
      <SpeakerPixelIcon muted={muted} />
      <span className="anc-sound-toggle__label">{muted ? "Muted" : "Sound On"}</span>
    </button>
  );
}
