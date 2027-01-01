import { describe, expect, test } from "vitest";
import { CLASSES } from "../../../../../convex/classes";
import { moveKey } from "./fightSounds";
import { momentSound, MOMENT_SOUNDS } from "./momentSound";
import { fallSound, fightSound, FIGHT_SOUNDS, hurtSound, LEVELS, NOTES, plainSound, skillSound, soundEffects, ULTRA_NOTES, type SkillSound, type SkillSoundOf, type SoundPart } from "./skillSound";
import { loudness, peak, SYNTH_RATE, type Clip } from "./synth";
import type { AudioClassId } from "./types";

// Nobody can listen here, so what can be measured is measured.

const skills = CLASSES.flatMap((one) => one.skills);
const of = (skill: (typeof skills)[number], ex = false): SkillSoundOf => ({ seed: skill.id, classId: skill.classId as AudioClassId, part: skill.part, effects: soundEffects(ex ? skill.exEffects : skill.effects), rare: skill.rare, ex });
const made = new Map(skills.map((skill) => [skill.id, skillSound(of(skill))]));
const classes = Object.keys(NOTES) as AudioClassId[];

const BANDS = [130, 220, 350, 560, 880, 1400, 2200, 3500];
/** How a sound goes: how loud it is around a few pitches, a twentieth of a second at a time, in decibels. */
function outline({ hit, tail }: SkillSound): number[] {
  const step = SYNTH_RATE / 20;
  return [hit, tail].flatMap((clip) =>
    BANDS.flatMap((hz) => {
      // A small filter that rings along with one pitch.
      const again = 2 * 0.985 * Math.cos((2 * Math.PI * hz) / SYNTH_RATE);
      let one = 0;
      let two = 0;
      return Array.from({ length: 14 }, (_, at) => {
        let power = 0;
        for (let i = 0; i < step; i += 1) {
          const now = (clip[at * step + i] ?? 0) + again * one - 0.985 ** 2 * two;
          two = one;
          one = now;
          power += (now * Math.sin((2 * Math.PI * hz) / SYNTH_RATE)) ** 2;
        }
        return Math.max(-70, 10 * Math.log10(power / step + 1e-9));
      });
    }),
  );
}
/** The difference between two sounds, over everything that can be heard of either. */
function apart(a: readonly number[], b: readonly number[]): number {
  const heard = a.map((value, i) => [value, b[i]!] as const).filter(([one, other]) => Math.max(one, other) > -55);
  return heard.reduce((sum, [one, other]) => sum + Math.abs(one - other), 0) / heard.length;
}

function expectClean(clip: Clip, name: string) {
  expect(clip.every(Number.isFinite), name).toBe(true);
  expect(peak(clip), name).toBeLessThanOrEqual(LEVELS.most + 0.001);
  // Starts and ends in silence, or it would click.
  expect(Math.abs(clip[0]!), name).toBeLessThan(0.03);
  expect(Math.abs(clip.at(-1)!), name).toBeLessThan(0.005);
}

describe("the sound of a skill", () => {
  test("every skill there is has one: short, clean, and no louder than another of its kind", () => {
    expect(skills.length).toBe(96);
    for (const skill of skills) {
      const sound = made.get(skill.id)!;
      for (const [piece, clip] of Object.entries(sound)) expectClean(clip as Clip, `${skill.id} ${piece}`);
      expect(sound.windup.length / SYNTH_RATE, skill.id).toBeLessThan(0.6);
      expect(sound.hit.length / SYNTH_RATE, skill.id).toBeLessThan(1.7);
      expect(sound.tail.length / SYNTH_RATE, skill.id).toBeLessThan(2);
      expect(loudness(sound.hit), skill.id).toBeGreaterThan(LEVELS.soft * 0.8);
      expect(loudness(sound.hit), skill.id).toBeLessThan(LEVELS.rareHit * 1.1);
      expect(loudness(sound.windup), skill.id).toBeLessThan(loudness(sound.hit));
    }
  });

  test("the same skill always sounds the same, and no two are alike", () => {
    const again = skillSound(of(skills[0]!));
    expect(Buffer.from(again.hit.buffer).equals(Buffer.from(made.get(skills[0]!.id)!.hit.buffer))).toBe(true);
    const outlines = skills.map((skill) => outline(made.get(skill.id)!));
    let nearest = Infinity;
    outlines.forEach((one, i) => outlines.slice(0, i).forEach((other) => (nearest = Math.min(nearest, apart(one, other)))));
    // In decibels, over every pitch and moment. A difference of one is where an ear begins to notice.
    expect(nearest).toBeGreaterThan(1.5);
  });

  test("EX is the same sound with a shimmer after it", () => {
    for (const skill of skills.filter((_, place) => place % 9 === 0)) {
      const same = { ...of(skill), ex: true };
      const ex = skillSound(same);
      expect(Buffer.from(ex.hit.buffer).equals(Buffer.from(made.get(skill.id)!.hit.buffer)), skill.id).toBe(true);
      expect(ex.tail.length, skill.id).toBeGreaterThan(SYNTH_RATE / 2);
      // The quietest shimmer of all, on a crest of wind, is 0.45 away from the same sound without it.
      expect(apart(outline(ex), outline(made.get(skill.id)!)), skill.id).toBeGreaterThan(0.4);
    }
  });

  test("a skill of a later season sounds like its class, its part and what it does, whatever it is called", () => {
    for (const classId of classes) for (const part of ["crown", "arms", "mantle", "tail", null] as const) expectClean(skillSound({ seed: `made up ${part}`, classId, part, effects: ["strike", "burn", "mana"] }).hit, `${classId} ${part}`);
    expect(skillSound({ seed: 5, classId: "wanderyn", part: null, effects: [] }).hit.length).toBeGreaterThan(0);
  });

  test("ultra skills produce distinct, non-silent, properly leveled mythic clips for all four body parts", () => {
    const parts: readonly SoundPart[] = ["crown", "arms", "mantle", "tail"];
    expect(ULTRA_NOTES.length).toBeGreaterThanOrEqual(6);

    const ultraClips = parts.map((part) => ({
      part,
      sound: skillSound({
        seed: `s1-ultra-${part}`,
        classId: "emberoth",
        part,
        effects: part === "mantle" ? ["shield", "heal"] : ["sweep"],
        rare: true,
        ultra: true,
      }),
    }));

    for (const { part, sound } of ultraClips) {
      for (const [piece, samples] of Object.entries(sound)) expectClean(samples as Clip, `ultra ${part} ${piece}`);
      expect(sound.windup.length / SYNTH_RATE, `ultra ${part} windup`).toBeLessThan(0.6);
      expect(sound.hit.length / SYNTH_RATE, `ultra ${part} hit`).toBeLessThan(1.7);
      expect(sound.tail.length / SYNTH_RATE, `ultra ${part} tail`).toBeLessThan(2);
      expect(loudness(sound.hit), `ultra ${part} hit loudness`).toBeGreaterThan(LEVELS.soft * 0.8);
      expect(loudness(sound.hit), `ultra ${part} hit loudness`).toBeLessThan(LEVELS.rareHit * 1.1);
      expect(loudness(sound.windup), `ultra ${part} windup quieter than hit`).toBeLessThan(loudness(sound.hit));
      expect(loudness(sound.tail), `ultra ${part} tail non-silent`).toBeGreaterThan(0.01);

      // Deterministic for the exact same input.
      const replay = skillSound({
        seed: `s1-ultra-${part}`,
        classId: "emberoth",
        part,
        effects: part === "mantle" ? ["shield", "heal"] : ["sweep"],
        rare: true,
        ultra: true,
      });
      expect(Buffer.from(replay.hit.buffer).equals(Buffer.from(sound.hit.buffer)), `ultra ${part} deterministic`).toBe(true);

      // EX variant stays cleanly leveled below LEVELS.most with shimmer added.
      const exUltra = skillSound({
        seed: `s1-ultra-${part}`,
        classId: "emberoth",
        part,
        effects: part === "mantle" ? ["shield", "heal"] : ["sweep", "burn"],
        rare: true,
        ultra: true,
        ex: true,
      });
      for (const [piece, samples] of Object.entries(exUltra)) expectClean(samples as Clip, `ultra ex ${part} ${piece}`);
    }

    // All four ultra body parts sound distinctly different from one another even with the same seed and effects.
    const sameSeedUltra = parts.map((part) =>
      outline(skillSound({ seed: "shared-ultra-seed", classId: "gravorn", part, effects: ["strike"], rare: true, ultra: true })),
    );
    for (let i = 0; i < sameSeedUltra.length; i += 1) {
      for (let j = 0; j < i; j += 1) {
        expect(apart(sameSeedUltra[i]!, sameSeedUltra[j]!), `ultra ${parts[i]} vs ${parts[j]}`).toBeGreaterThan(1.5);
      }
    }

    // Ultra sounds distinctly different from a regular rare skill sharing the same seed, class, part, and effects.
    const regularRare = skillSound({ seed: "shared-ultra-seed", classId: "gravorn", part: "crown", effects: ["strike"], rare: true });
    const mythicUltra = skillSound({ seed: "shared-ultra-seed", classId: "gravorn", part: "crown", effects: ["strike"], rare: true, ultra: true });
    expect(apart(outline(regularRare), outline(mythicUltra))).toBeGreaterThan(1.5);

    // Move cache key keeps ultra distinct from non-ultra so cached clips never collide.
    expect(
      moveKey({ seed: "shared-ultra-seed", classId: "gravorn", part: "crown", effects: ["strike"], rare: true, ultra: true }),
    ).not.toBe(
      moveKey({ seed: "shared-ultra-seed", classId: "gravorn", part: "crown", effects: ["strike"], rare: true }),
    );
  });

  test("reads the effects of a skill file and of a fight, and leaves out what it does not know", () => {
    expect(soundEffects([{ effect: "speed", direction: "down" }, { effect: "empowerExpose", kind: "expose" }, { effect: "damageOverTime", kind: "burn" }, { effect: "damageOverTime" }])).toEqual(["speedDown", "expose", "burn", "damageOverTime"]);
    expect(soundEffects([{ effect: "speed", kind: "speedUp" }, { effect: "dot", kind: "poison" }, { effect: "something new" }])).toEqual(["speedUp", "poison"]);
  });
});

test("everything else in a fight and every big moment is as clean", () => {
  for (const classId of classes) {
    expectClean(hurtSound(classId), `hurt ${classId}`);
    expectClean(fallSound(classId), `fall ${classId}`);
    expectClean(plainSound(classId).hit, `plain ${classId}`);
  }
  for (const name of FIGHT_SOUNDS) expectClean(fightSound(name), name);
  for (const name of MOMENT_SOUNDS) expectClean(momentSound(name), name);
  expect(momentSound("discovery").length).toBeLessThan(momentSound("boss").length);
});
