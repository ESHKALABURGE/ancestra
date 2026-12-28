---
date: 2026-12-27
owner: Jasper
status: accepted
issues: [#37]
replaces: D-59 100-energy pricing guidepost (scaled 5x to 500) and the batch-payment part of D-69
title: Single economy file with 5x whole-number Energy scale and Season 1 unit economics
summary: Multiplies all Energy payouts and costs by 5x so 1 move = 1 Energy and Run away = 2 Energy (zero decimals, zero second moves-left counter). Calibrates every launch Energy price in content/economy.json to Round #359's 2-3 month Season 1 (zero quiet steps, rarer catches, 50-Energy fair egg price, 15/30/55 capture boosts, 75-Energy boss attempt, 100/250 PvP wager caps) against a 500-Energy active benchmark while keeping daily earning uncapped (D-59) and daily reset at 0 (D-09).
---

## Decision

All numeric XP curve values, Season 1 Total-Level unlocks, and Energy prices live in one file, `content/economy.json` (`D-47`), using the **`5x` whole-number Energy scale** calibrated to merge review round `#359` (`docs/meetings/2026-12-27-merge-review-round-359.md`):

1. **5x whole-number Energy scale (zero decimals):** Multiplying every Energy payout and cost by `5` eliminates fractional steps (`0.2 -> 1` Energy per move, `0.4 -> 2` Energy to run away, exact `2x` move cost per Round `#359` and `D-67`) and removes any need for a separate "moves left" counter in the UI.
   - **Simultaneous server switch required on merge:** When PR `#255` merges, Kristian's server task rewards (`convex/standIns.ts`), movement costs (`energyCosts.walkStep = 1`, `energyCosts.runAway = 2`), fast travel (`energyCosts.fastTravelPerMap = 5`), and Justin's stand-in costs (`captureSettings.ts`, `breedingSettings.ts`, `bossSettings.ts`, `challengeSettings.ts`) switch to this `5x` scale at the exact same moment so rewards and prices stay 100% aligned.
2. **Honours `D-09`, `D-59`, and multi-skill play:** Daily Energy resets to `0` every morning (`morningResetEnergy: 0`, `newAccountOneTimeWelcomeEnergy: 0`, no welcome gift, earn it!), and daily earning stays uncapped (`dailyEnergyCap: null`). Lean per-skill daily target is `115` Energy (`5` skills x `115` = `575` max theoretical; `500` Energy = strong active benchmark day across multiple skills, honoring Round `#359` that one skill alone (`115` Energy, 23% of `500`) is not enough to play heavily).
3. **Season 1 calibrated unit economics (zero quiet steps + rarer `1 in 3` to `1 in 5-6` catches, every single price well below `500` per `D-10`, all tunable as named settings):**
   - **Movement & Fights:** Walk (`energyCosts.walkStep`) = `1` / step · Run away (`energyCosts.runAway`) = `2` · Wild PvE battle (`energyCosts.wildBattle`) = `0` (FREE, `D-44`) · With zero quiet steps (settled in `#365`), on `500` Energy: Open ground/Shallow water (10%) = `~50` fights (`10` Energy/fight), Wild growth (20%) = `~100` fights (`5` Energy/fight), mixed exploring = `~67` fights (`~7.5` Energy/fight).
   - **Fast travel (`D-69`):** `5` / map (`5` min), 3x cheaper than walking across a 15-tile map. From Start (`region-1` `1,1/1,1`): Start -> Boss map (`region-2` `0,1/0,1`, `4` maps) = `20`; Start -> Region 3 (`locked-region` `0,0/*`, `3-5` maps via 8-direction `mapsAway()`) = `15-25` (`15` to entrance map `(1,2)`, `20` to mid maps, `25` to the far row).
   - **Capture boosts (`#53`, additive cumulative per creature, spent win or lose):** `[15, 30, 55]` -> cumulative totals **`15` / `45` / `100`** Energy. Tempting under rarer catches (`15` = ~2 fights; `45` = ~1 egg; full 3-boost dream shot = `100` = 20% of a benchmark day, so even two all-in throws leave 60% of the day to play).
   - **Breeding (`#56`):** **`50` / egg**, equal to `5` open-ground fights or `10` wild-growth fights (`~6.7` mixed fights), directly fixing Round `#359`'s warning that 1 egg costing ~10+ fights was too lopsided and making breeding vs. fighting/catching a real daily choice. Filling all 5 nests = `250` Energy (50% of a strong day).
   - **Boss attempt (`D-63`, `D-81`, `#151`, paid win or lose):** **`75` / attempt** (unlimited paid tries before first win, `1` attempt/day after first win per Justin's 2026-12-28 boss daily-limit decision). From Start to the Cinderback boss map (`region-2` `0,1/0,1`, main entrance `(7,7)` to boss tile `(7,5)` = `2` steps): 3 pre-kill tries for a 1-in-3 team = `20` fast travel (`4` maps x `5`) + `225` entry (`3 x 75`) + `6` minimum approach steps (`3 x 2` from main entrance `(7,7)`) = **`251` Energy** (up to `265` if random loss wake-ups land on side entrances `7-9` steps away), fitting comfortably inside a typical 3-skill `345`-Energy day (`3 x 115`) while still deterring free spam. After first win, 1 daily visit from Start = `20` travel + `2` approach steps + `75` entry = **`97` Energy** (`~19%` of a `500` benchmark day).
   - **PvP wager caps (`D-35`, `#62`):** **`100` / match, `250` / day** (20% / 50% of a benchmark day, giving meaningful 2-egg stakes per match while capping daily energy funneling).
4. **Unlock levels stand-in:** `totalLevelUnlocks` carries `40 / 60 / 100` (`region2OpenFromDay1: true`), synced with `#36` (`PR #253`) as a clearly marked stand-in until `#36` merges.

## Why

Whole-number `1` Energy per step removes UI clutter and matches Round `#359`'s exact movement rule (`1` move = `1` unit, flee = `2`). Recalibrating eggs (`150 -> 50`), boosts (`[25, 50, 100] -> [15, 30, 55]`), boss entry (`125 -> 75`), and wager caps (`150/300 -> 100/250`) specifically for zero quiet steps and rarer catches turns every Energy decision during Season 1 into a crisp, rewarding trade-off while keeping every number cleanly tunable in one file.
