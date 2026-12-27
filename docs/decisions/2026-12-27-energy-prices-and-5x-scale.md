---
date: 2026-12-27
owner: Jasper
status: accepted
issues: [#37]
replaces: D-59 100-energy pricing guidepost (scaled 5x to 500) and the batch-payment part of D-69
title: Single economy file with 5x whole-number Energy scale and all launch Energy prices
summary: Multiplies all Energy payouts and costs by 5x so 1 step = 1 Energy and Run away = 2 Energy (zero decimals, zero second moves-left counter). Sets every launch Energy cost in content/economy.json against a 500-Energy typical active-day benchmark while keeping daily earning uncapped (D-59) and starting energy at 0 (D-09).
---

## Decision

All numeric XP curve values, Total-Level unlocks and Energy prices now live in one file, `content/economy.json` (`D-47`), using the **`5x` whole-number Energy scale**:

1. **5x whole-number Energy scale:** Multiplying every Energy payout and cost by 5 keeps game balance 100% identical while eliminating fractional steps (`0.2` -> **`1`** Energy per step, `0.4` -> **`2`** Energy to run away) and eliminating any need for a separate "moves left" counter in the UI.
2. **Honours `D-09` and `D-59`'s no-cap rule:** No free energy on any day (`0` morning reset, `0` signup grant — aligned with `#52` / `PR #213`), and no hard daily earning cap (`dailyEnergyCap: null`); rescales `D-59`'s typical-day guidepost `100 -> 500` and sets a lean per-skill daily target of `115` Energy (`23` at `1×`, shared with `#13`–`#14`, `#76`–`#78`).
3. **Complete first-pass unit economics (all set together in one sitting per Justin's `#37` request, every single cost well below `500` per `D-10`, all tunable after playtests):**
   - Walking: `1` / step · Run away: `2` · Wild PvE battle: `0` (FREE, `D-44`) · Fast travel: `5` / map (cheaper than walking across a full 15-tile map = `15`, `D-69`).
   - Capture boosts (up to 3 per creature, spent win or lose, `#53`): `25 -> 50 -> 100`.
   - Breeding (`#56`): `150` / egg · Boss attempt (win or lose, `D-63`/`#151`): `125` · PvP wager cap (`D-35`/`#62`): `150` / match, `300` / day.
4. **Unlock levels stand-in:** `totalLevelUnlocks` carries `20 / 30 / 40` matching `#36` (`PR #253`) as a clearly marked stand-in until `#36` merges.

## Why

Whole-number `1` Energy per step removes UI clutter and prevents players from ever wondering where fractional Energy went. Setting every cost together in `content/economy.json` unblocks world movement, capture, breeding, bosses and PvP immediately while keeping every number cleanly tunable in one file.
