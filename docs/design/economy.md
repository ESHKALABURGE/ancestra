# Real-World Economy & Progression Design (`docs/design/economy.md`)

**Owner:** Jasper (`@AcidTCell`)
**Canonical source of numeric values for runtime:** `content/economy.json` (`D-47`, created in `#37`).

---

## 1. Daily Energy Rule — No Hard Daily Cap (`D-59` — Settles `#12`)

- **No hard daily energy maximum (`MAX_DAILY_ENERGY = null` / uncapped).** Players earn Energy for every real-life daily task they complete without hitting an artificial daily ceiling.
- Unspent Energy still resets to `0` each day (**use it or lose it**, `D-09`, using the agreed daily reset rule).
- Only **Daily tasks** award Energy (`D-52`). Weekly tasks, monthly tasks, and quests award larger XP and unlock progress only (`0` Energy).
- **Anti-spam without a hard cap:** Each skill's finite tick-box daily task list (checked against anti-padding rules) plus the shared honesty feed (`D-11`) naturally bound daily Energy without penalizing a player who genuinely has a huge active day (e.g., running + tennis + cooking + survival).
- **Pricing benchmark for Kristian & Justin (`D-10`):** Use **`100` Energy** as a rough **"typical active day" pricing guidepost** (NOT a hard earning cap) when proposing step, fast-travel, boss-entry, capture-gamble, breeding, and PvP wager costs into `content/economy.json` (`#37`), so normal actions stay comfortably within one typical active day's Energy.
- **Scope note:** Individual task XP/Energy payouts and action unit economics are finalized in `#13`–`#16`, `#76`–`#78`, `#151`, and `#37` (`content/economy.json`).

---

## 2. Two-Phase MMORPG Level Curve: Levels 1 to 99 (`D-60` — Settles `#15`)

Every real-world skill levels independently from **Level 1 to Level 99** (`D-08`). Total Level is the sum of all five skill levels (starting at **Total Level 5**).

### Pacing Philosophy (Classic MMORPG Feel)
- **Phase 1 — Fast, Rewarding Early Climb (Levels 1 → 20):** Feels snappy right from Day 1 so players hit frequent level-ups during their first few weeks of habits (Level 2 arrives on Day 1; Level 10 in ~1 week; Level 20 in ~3–4 weeks per active skill).
- **Phase 2 — Progressive MMORPG Prestige Climb (Levels 21 → 99):** Continues smoothly from Level 20 with zero sudden cliff, steadily scaling into a meaningful long-term badge of honor (Level 50 in ~4–6 months; Level 75 in ~10–15 months; Level 99 in ~1.8–2.8 years of consistent real-life activity).

### Exact Formula (`xpToNext(L)` = XP required to advance from Level `L` to `L + 1`)

- **Phase 1 (`1 <= L <= 19`):**
  ```text
  xpToNext(L) = roundToNearest5(45 + 7 * (L - 1) + 0.25 * (L - 1)^2)
  ```
- **Phase 2 (`20 <= L <= 98`):**
  ```text
  base19 = 250   // xpToNext(19)
  k = L - 19     // 1..79
  xpToNext(L) = roundToNearest10(base19 + 12 * k + 0.14 * k^2 + 0.0018 * k^3)
  ```
- Every per-level step ends cleanly in `0` or `5` and is strictly monotonically increasing.

### Verified Milestone Table *(Estimated at `~100 XP/day` steady active skill vs. `~150 XP/day` dedicated grinder)*

| Level | XP to Next Level | Cumulative Total XP | Active Skill (`~100 XP/day`) | Dedicated (`~150 XP/day`) |
| :---: | :---: | :---: | :---: | :---: |
| **1** | 45 | 0 | Start | Start |
| **2** | 50 | 45 | Day 1 | Day 1 |
| **5** | 75 | 225 | ~2 days | ~1.5 days |
| **10** | 130 | 700 | ~1 week | ~5 days |
| **15** | 190 | 1,465 | ~2 weeks | ~10 days |
| **20** | 260 | 2,565 | ~3.5 weeks | ~17 days |
| **30** | 400 | 5,785 | ~2 months | ~1.3 months |
| **40** | 580 | 10,565 | ~3.5 months | ~2.3 months |
| **50** | 810 | 17,355 | ~5.8 months | ~3.9 months |
| **60** | 1,100 | 26,725 | ~9 months | ~6 months |
| **75** | 1,680 | 47,055 | ~15.5 months | ~10.5 months |
| **90** | 2,450 | 77,365 | ~2.1 years | ~1.4 years |
| **99** | — | **101,665** | **~2.8 years** | **~1.9 years** |

*Note on Total Level:* Across 3–4 active skills, a player climbs from **Total Level 5** to **Total Level 20** within ~1–2 weeks and **Total Level 50** within ~1 month, giving smooth early pacing for breeding and region unlocks (`#36`).

---

## 3. Upcoming Economy Sections (Tracked on GitHub Issues)
- **Running (Pattern Skill):** `#13`
- **Tennis, Golf, Survival, Cooking:** `#14`, `#76`, `#77`, `#78`
- **Quests & Perks:** `#16`
- **Total-Level Unlock Table (with Kristian & Justin):** `#36`
- **PvP Wager Caps (with Justin):** `#62`
