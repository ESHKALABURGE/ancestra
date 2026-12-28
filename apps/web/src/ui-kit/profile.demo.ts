import type { ProfileView } from "./ProfilePanel";
import { DEMO_SKILL_LEVELS } from "./skillLevels.demo";

/**
 * PREVIEW ONLY. Stand-in data for `ProfilePanel` until the server sends a real profile (#123).
 * Never render this in a live screen; it is not game data and no rule reads it.
 * The disputed numbers follow the worked example in docs/design/honesty.md §2 (2 of 40 tasks, 5%).
 */
export const DEMO_PROFILE: ProfileView = {
  displayName: "Wren",
  isOwn: true,
  levels: DEMO_SKILL_LEVELS,
  disputed: { percent: 5, disputed: 2, counted: 40, windowDays: 30 },
  wins: 7,
  losses: 4,
  captures: 12,
  resetTime: "04:00",
  timeZone: "Asia/Manila",
};
