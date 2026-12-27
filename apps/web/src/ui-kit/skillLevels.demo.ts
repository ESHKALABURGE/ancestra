import type { SkillLevelsView } from "./SkillLevels";

/**
 * PREVIEW ONLY. Stand-in data for `SkillLevelsPanel` until the server sends real levels (#40).
 * Never render this in a live screen; it is not game data and no rule reads it.
 * The XP needs match the D-60 table in docs/design/economy.md so the bars look realistic,
 * and `totalLevel` is written out by hand (the server owns the real sum).
 */
export const DEMO_SKILL_LEVELS: SkillLevelsView = {
  totalLevel: 51,
  skills: [
    { id: "running", name: "Running", level: 20, xpIntoLevel: 120, xpForNextLevel: 260 },
    { id: "tennis", name: "Tennis", level: 10, xpIntoLevel: 40, xpForNextLevel: 130 },
    { id: "golf", name: "Golf", level: 5, xpIntoLevel: 10, xpForNextLevel: 75 },
    { id: "survival", name: "Survival", level: 1, xpIntoLevel: 20, xpForNextLevel: 45 },
    { id: "cooking", name: "Cooking", level: 15, xpIntoLevel: 95, xpForNextLevel: 190 },
  ],
};
