---
date: 2026-12-27
owner: Jasper
status: accepted
issues: [#36]
replaces: D-66 placeholder total level 50 for first locked region
title: Compressed total-level unlock ladder (Breeding 20, Rare Wilds 30, Region 3 at 40 + Boss)
summary: Wild battles, capture, PvP, wagers and tournaments stay open on Day 1. Total Level unlocks Breeding at 20, Rare Wild creatures (outside starting Region 1) at 30, and the first locked region (Region 3) at 40 plus beating Region 2's boss. Full rules in docs/design/economy.md section 3.
---

## Decision

Total Level (sum of all 5 skills, starting at 5 and rising to 495 under `D-60`) unlocks three milestones in order while keeping all battle and social loops open from Day 1:

- **Day 1 (Total Level 5):** Wild battles, capture, live PvP, wagers, tournaments, Region 1 and Region 2 are open immediately.
- **Total Level 20:** Unlocks **Breeding** (~Day 3–5 at 60%–100% of a ~100 XP/day steady pace across 3 skills).
- **Total Level 30:** Unlocks **Rare Wild creatures** carrying rare genes (`D-28`, `#136`) in maps outside the starting region (~Day 7–12). *(Note: exact spawn maps remain Justin's call on `#136`, and boss escorts follow `D-63`.)*
- **Total Level 40 + Region 2 Boss win:** Unlocks **Region 3 (first locked region)**, replacing the provisional placeholder `50` in `D-66` (~Day 12–19 at 60%–100% across 3 skills, ~Day 6 across 5 skills).

All three thresholds live as tunable settings in `content/economy.json` (`D-47`, `#37`). Dropping below a threshold pauses that unlock cleanly without deleting creatures or eggs (`D-14`, `D-68`). Full details: `docs/design/economy.md` section 3.

## Why

With nine regions across the world and modern player attention spans, waiting three weeks (Total Level 55) just to leave the launch regions feels slow. Compressing the early ladder to 20 / 30 / 40 delivers a meaningful reward every 4–7 days of realistic real-life habits while letting players catch their first creatures before breeding opens (`D-30`).
