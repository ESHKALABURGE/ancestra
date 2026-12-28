import { ENERGY_COSTS } from "./economy";

// The boss numbers that are not part of a boss entry itself. The limits a boss is written within have their own
// home: STARTING_BOSS_LIMITS in packages/game-rules/src/encounter/boss-limits.ts. The design is
// docs/design/battle.md section 3.

/**
 * What entering a boss fight costs in energy, on every attempt, win or lose, including the first (battle.md 3.3,
 * D-63, D-81). The amount is Jasper's (content/economy.json).
 */
export const BOSS_ENTRY_ENERGY = ENERGY_COSTS.bossAttempt;

/**
 * How many fights a day a player gets against a boss they have beaten, counted in their own day (battle.md 3.3).
 * A boss they have not beaten yet has no daily limit.
 */
export const DAILY_FIGHTS_WITH_A_BEATEN_BOSS = 1;
