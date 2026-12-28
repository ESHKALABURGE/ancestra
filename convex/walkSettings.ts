import type { WalkSettings } from "../packages/game-rules/src/walking.ts";
import { ENERGY_COSTS } from "./economy";

/** Everything the walking rules need. The two prices are Jasper's (content/economy.json). */
export const WALKING: WalkSettings = {
  stepEnergy: ENERGY_COSTS.walkStep,
  runAwayEnergy: ENERGY_COSTS.runAway,
  // Kristian's decision (#365): no quiet moves, so a fight can start right after another.
  quietMovesAfterFight: 0,
};
