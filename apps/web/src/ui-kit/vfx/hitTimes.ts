// When the hits of a move are seen, for whatever has to happen with them. The same sums as in BattleVfxCanvas.tsx.
import type { VfxRecipe } from "./aaaVfxTypes";
import { VFX_PLAYBACK_PACE } from "./BattleVfxCanvas";

/** Milliseconds between two hits of a move that hits several times, before the pace. */
const GAP = { "twin-cross-slash": 90, "flurry-barrage": 105, "projectile-volley": 105 } as const;
const MOST_HITS = 4;

/** The milliseconds at which each hit lands. `hits` is how often it really hit, when that is more than the picture shows. */
export function vfxHitTimes({ archetype, hitCount, impactMs }: Pick<VfxRecipe, "archetype" | "hitCount" | "impactMs">, hits = 1): number[] {
  const seen = archetype in GAP ? hitCount : 1;
  const gap = GAP[archetype as keyof typeof GAP] ?? 105;
  return Array.from({ length: Math.min(MOST_HITS, Math.max(seen, hits)) }, (_, n) => Math.round((impactMs + n * gap) * VFX_PLAYBACK_PACE));
}
