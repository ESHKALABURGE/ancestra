---
date: 2026-12-27
owner: Jasper
status: accepted
issues: [#36]
replaces: D-66 placeholder total level 50 for first locked region
title: Season 1 total-level unlock ladder (Breeding 40, Rare Wilds 60, Region 3 at 100 + Boss)
summary: Starter creature, Regions 1 and 2, wild battles, capture, PvP, wagers and tournaments stay open on Day 1. Calibrated to Round #359's 2-3 month Season 1 timeline, Total Level unlocks Breeding at 40 (Weeks 1-2), Rare Wild creatures (even inside Region 2) at 60 (Weeks 2-3), and Region 3 plus its Region-3-only rare skills at 100 plus beating Region 2's boss (~1.5 months). Full simulation and rules in docs/design/economy.md section 3.
---

## Decision

Total Level (sum of all 5 skills, starting at `5` and rising to `495` under `D-60`) unlocks three Season 1 milestones calibrated directly to the **2–3 month Season 1 timeline** agreed in merge review round `#359` (`docs/meetings/2026-12-27-merge-review-round-359.md`), while keeping all core battle and social loops open from Day 1:

- **Day 1 (Total Level `5`):** Starter creature, **Regions 1 AND 2** (Region 2 has zero level or energy gate), wild battles, capture, live PvP, wagers, and tournaments are open immediately.
- **Total Level `40` → Breeding:** Opens breeding nests and egg hatching (`#56`) once a player owns 2+ creatures (`D-30`). Reached in **Days 7–12** for active 3–4 skill players (Day 14 for casual 60% play; Day 6 for 5-skill grinders) — hitting Round `#359`'s **Weeks 1–2** target.
- **Total Level `60` → Rare Wild Creatures:** Wild creatures carrying rare genes (`D-28`, `2026-12-27-rarity-levels.md`, `2026-12-27-encounter-tables.md`) begin appearing — **total-level locked even inside open Region 2** (12 Region-2 rare skills; boss escorts remain governed by `D-63`). Reached in **Days 14–21** for active 3–4 skill players (Day 29 casual; Day 8 five-skill grinder) — hitting Round `#359`'s **Weeks 2–3** target.
- **Total Level `100` + Region 2 Boss win → Region 3 (First Locked Region) & Ultra-Rare Skills:** Replaces the provisional placeholder `50` in `D-66` and unlocks Region 3 (inside the volcano, holding the 18 Region-3-exclusive rare/ultra-rare skills). Any level can challenge Region 2's fixed visible Boss (`D-66`, target ~1-in-3 win rate for a good team), but entering Region 3 requires **both** the Boss win and Total Level `100`. Reached around **Days 30–49 (~1.5 months)** for active 3–4 skill players (with Boss prep landing active players squarely in Days 38–48; Day 67 casual), leaving a full **1–1.5 months** of the 2–3 month season for Region 3 hunting, EX grinding, breeding, theorycrafting, and team building before the hand-started Final Tournament.

All three thresholds live as named tunable settings in `content/economy.json` (`D-47`, `#37`). Dropping below a threshold pauses that unlock cleanly without deleting creatures or eggs (`D-14`, `D-68`, plus the 1-day region closure rule in `docs/decisions/2026-12-27-region-penalty-is-a-1-day-closure.md`). Full simulation table and rules live in `docs/design/economy.md` section 3.

## Why

The earlier `20 / 30 / 40` draft opened Region 3 in under two weeks — far too fast for Round `#359`'s 2–3 month Season 1 arc — while pushing Region 3 past `115+` would lock out steady 3-skill relatives until Month 3. Setting crisp, low-friction milestones at **`40 / 60 / 100`** on top of the verified `D-60` XP curve nails every Season 1 pacing beat (Weeks 1–2 → Weeks 2–3 → ~1.5 months) while preserving `TL 101–495` for Regions 4–9 after the tournament carries on.
