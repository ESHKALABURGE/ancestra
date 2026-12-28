// How a creature stands still: it breathes, its tail, cloak and arms sway, and it blinks (docs/design/art-rig.md §4).
//
// These are script animations and not CSS on purpose. React listens to `animationiteration`, so for a CSS animation that
// never ends the browser wakes the page at every round: with six creatures that was 40 times a second. A script animation
// tells nobody, and the browser moves the pictures all by itself.
//
// `rotate`, `scale` and `translate` belong to standing still. `transform` belongs to what a creature does (moves.ts), so
// one goes on under the other.
import type { Nature } from "./bodyJoints";
import type { Bone } from "./bones";
import type { Stance } from "./moves";
import { movement } from "./movement";

export interface Idle {
  frames: Keyframe[];
  /** In milliseconds, all of them. A round goes there and back, except for a blink. */
  time: number;
  /** How far it already is when it starts. */
  ahead: number;
  oneWay?: true;
}

/** How long a bone takes compared with a breath, and how far it is behind, in seconds: nothing on a body moves in step. */
const SWAYS: Partial<Record<Bone, { slow: number; late: number }>> = {
  head: { slow: 1, late: 0.4 },
  armLeft: { slow: 1, late: 0.7 },
  armRight: { slow: 1, late: 0.5 },
  mantle: { slow: 1.35, late: 0.2 },
  tail: { slow: 1.2, late: 1.1 },
};

const round = (value: number) => Math.round(value * 1000) / 1000;
const sway = (angle: number): Keyframe[] => [{ rotate: `${round(-angle / 2)}deg` }, { rotate: `${round(angle / 2)}deg` }];

/** Everything goes up by one of the 96 pixels and down again, in steps. */
const BOB: Keyframe[] = [{ translate: "0% 0%", easing: "step-end" }, { translate: `0% ${round(-100 / 96)}%`, offset: 0.5, easing: "step-end" }, { translate: "0% 0%" }];

/** What a bone does all the time. `step`, from nothing to one, makes every creature different. */
export function idlesOf(bone: Bone, nature: Nature, stance: Stance, step: number, blinks: boolean): Idle[] {
  if (stance === "down") return [];
  if (movement.kind === "whole") return bone === "root" ? [{ frames: BOB, time: 700, ahead: step * 9000, oneWay: true }] : [];
  const breath = nature.breath * 1000;
  if (bone === "root") {
    const { deep, float } = nature;
    return [
      // Tired: it breathes fast.
      { frames: [{ scale: "1 1" }, { scale: `${round(1 - deep * 0.35)} ${round(1 + deep)}` }], time: breath * (stance === "weary" ? 0.55 : 1), ahead: step * 9000 },
      ...(float ? [{ frames: [{ translate: `${-float.side}% 0%` }, { translate: `${float.side}% ${-float.up}%` }], time: float.time * 1000, ahead: step * 13000 }] : []),
    ];
  }
  if (bone === "eyes") {
    if (!blinks || stance === "stunned") return [];
    const [open, shut] = ["1 1", "1 0.15"];
    return [{ frames: [{ scale: open }, { scale: open, offset: 0.954 }, { scale: shut, offset: 0.972 }, { scale: shut, offset: 0.982 }, { scale: open }], time: 4200 + step * 3000, ahead: step * 17000, oneWay: true }];
  }
  const own = SWAYS[bone];
  if (!own) return [];
  // Dizzy: the head goes round slowly and the arms hang loose.
  const dizzy = stance === "stunned";
  const angle = bone === "head" ? (dizzy ? 9 : nature.head) : bone === "mantle" ? nature.mantle : bone === "tail" ? nature.tail : (dizzy ? 3 : nature.arms) * (bone === "armRight" ? -0.8 : 1);
  return [{ frames: sway(angle), time: breath * (dizzy && bone === "head" ? 0.7 : own.slow), ahead: (step * 9 + own.late) * 1000 }];
}

/** Starts it on the page. All of them count from the same moment, so an arm and its glove go together. */
export function playIdle(element: HTMLElement, { frames, time, ahead, oneWay }: Idle): Animation {
  const animation = element.animate(oneWay ? frames : [{ ...frames[0], easing: "ease-in-out" }, frames[1]], { duration: time, delay: -ahead, iterations: Infinity, direction: oneWay ? "normal" : "alternate" });
  animation.startTime = 0;
  return animation;
}
