import type { LifeSkillId, Reward, Rhythm, Task } from "../packages/contracts/src/index.ts";
import type { RolloverSettings } from "../packages/game-rules/src/period.ts";
import type { WalkSettings } from "../packages/game-rules/src/walking.ts";

/** STAND-INS. Nothing here is a decision. Each one is replaced by the card named beside it. */

// Until Jasper designs the real tasks (#13, #14, #76 to #78): one sample daily task per life skill,
// and one weekly and one monthly task to try the longer resets with.
const sample = (lifeSkillId: LifeSkillId, name: string): Task => ({
  id: `sample-${lifeSkillId}`,
  lifeSkillId,
  activity: "Sample",
  label: `Sample ${name} task`,
  rhythm: "daily",
});
export const TASKS: Task[] = [
  sample("running", "running"),
  sample("tennis", "tennis"),
  sample("golf", "golf"),
  sample("survival", "survival"),
  sample("cooking", "cooking"),
  { ...sample("running", "weekly running"), id: "sample-running-weekly", rhythm: "weekly" },
  { ...sample("running", "monthly running"), id: "sample-running-monthly", rhythm: "monthly" },
];

// Until Jasper writes content/economy.json (#37). Five tasks make the "typical active day" of 100 energy (D-59).
// Weekly and monthly tasks pay XP only (D-52).
const REWARDS: Record<Rhythm, Reward> = {
  daily: { xp: 50, energy: 20 },
  weekly: { xp: 100, energy: 0 },
  monthly: { xp: 200, energy: 0 },
};
export const rewardFor = (task: Task): Reward => REWARDS[task.rhythm];

// Until Jasper sets when weekly and monthly tasks reopen: Mondays, and the 1st of the month.
export const ROLLOVER: RolloverSettings = { weekStartsOn: 1, monthStartsOn: 1 };

// Until Jasper writes content/economy.json (#37). movesPerEnergy and runAwayMoves are Kristian's proposals to Jasper
// (D-69, D-67). The other one is Kristian's decision (#365): no quiet moves, so a fight can start right after another.
export const WALKING: WalkSettings = {
  movesPerEnergy: 5,
  quietMovesAfterFight: 0,
  runAwayMoves: 2,
};

// Until Jasper sets it (#37, D-69): fast travel costs this much energy for each map of distance.
export const TRAVEL_ENERGY_PER_MAP = 1;

// Until Justin's battles are joined on: every fight that is fought is won.
export const standInBattle = (): "win" | "loss" => "win";

// Until Jasper settles the unlock table (#36): PLACEHOLDER levels, kept low so they can be tried. Total level starts at 5.
export const UNLOCKS = {
  breeding: { name: "Breeding", level: 8 },
  // Aim for about 2 to 3 weeks in, after breeding and before region 3 (merge review of round #359).
  "rare-creatures": { name: "Rare creatures", level: 9 },
  "locked-region": { name: "Underglow", level: 10 },
} as const;
export type UnlockId = keyof typeof UNLOCKS;
