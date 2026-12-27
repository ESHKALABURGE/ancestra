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

*Note on Total Level & Season 1:* Under the `D-60` curve plus realistic daily, weekly, and monthly task XP (`~130–180 XP/day` per active skill for 80%–100% play across 3–5 skills), Season 1's entire 2–3 month arc plays out cleanly across **Total Level 5 → 100+** (unlocks at `40 / 60 / 100` in Section 3), while Levels `50 → 99` (`Total Level 101 → 495`) remain the long-term multi-region prestige climb after Season 1's Final Tournament.

---

## 3. Season 1 Total-Level Unlocks (Settles `#36`)

Decision log: `docs/decisions/2026-12-27-total-level-unlocks.md` (replaces the provisional placeholder `50` in `D-66`). Calibrated to Round `#359`'s **2–3 month Season 1 timeline** (`docs/meetings/2026-12-27-merge-review-round-359.md` §1). Exact numbers live as named tunable settings in `content/economy.json` (`D-47`, `#37`).

### 3.1 Always Open on Day 1 (Total Level `5`)
- **Starter creature, Regions 1 AND 2** (Region 2 has **zero** Total-Level or Energy gate — walkable from Day 1), **wild battles, capture, live PvP, wagers, and tournaments** are open immediately so family members can explore and battle together from minute one.

### 3.2 Season 1 Unlock Ladder (Total Level `5 → 495` across 5 skills × Lv 1–99)

*Simulation uses the exact `D-60` XP formula (`packages/game-rules/src/levels.ts`) with Running-template task XP (`#13`: up to `95 XP/day` daily + progressive XP-only weekly `300 / 420 / 600` + monthly `750`), yielding `~135–180 XP/day` per active skill for 80%–100% play (`~95 XP/day` at 60% casual). All thresholds are named settings tunable after playtests (`#137`).*

| Milestone | Requirement | Round `#359` Target | Active 4-Skill (80%) | Active 3-Skill + Dabble (80%) | Steady 3-Skill (80%) | Casual 3-Skill (60%) | Dedicated 5-Skill (100%) | What Opens |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Launch Play** | **Total Level `5`** | **Day 1** | Day 1 | Day 1 | Day 1 | Day 1 | Day 1 | Starter creature, **Regions 1 & 2** (zero gate), wild fights, captures, live PvP, wagers, tournaments. |
| **Breeding** | **Total Level `40`** | **Weeks 1–2** *(Days 7–11)* | **Day 7** | **Day 10** | **Day 12** | Day 14 | Day 6 | Breeding nests (5 slots) & egg hatching (`#56`) once player owns 2+ creatures (`D-30`). |
| **Rare Wild Creatures** | **Total Level `60`** | **Weeks 2–3** *(Days 14–19)* | **Day 14** | **Day 20** | **Day 21** | Day 29 | Day 8 | Wild creatures carrying rare genes (`D-28`) begin appearing — **total-level locked even inside Region 2** (12 Region-2 rare skills; boss escorts remain governed by `D-63`). |
| **Region 3 + Boss + Ultra-Rare Skills** | **Total Level `100` + Region 2 Boss Win** | **~1.5 months** *(Days 38–48)* | **Day 30** *(+ Boss prep → ~D35–42)* | **Day 42** *(Week 6)* | **Day 49** | Day 67 | Day 20 *(+ Boss prep)* | Unlocks Region 3 (inside the volcano) & its 18 Region-3-exclusive rare/ultra-rare skills (`2026-12-27-encounter-tables.md`). Any level may challenge Region 2's fixed visible Boss (`D-66`, ~1-in-3 win rate for a good team), but Region 3 requires **both** the Boss win and Total Level `100`. |

### 3.3 Exact `D-60` Season 1 Progression Simulation (Day 1 → Month 3)

| Player Archetype | Real-World Activity Profile | Day 1 | Week 1 (D7) | Week 2 (D14) | Week 3 (D21) | Week 6 / 1.5 Mo (D42) | Month 2 (D60) | Month 3 / Tournament (D90) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Casual (3-Skill 60%)** | 3 skills @ ~60% (~95–100 XP/d/sk) | TL `8` | TL `26` | TL `41` | TL `53` | TL `77` | TL `95` | TL `116` *(~3+ wks in R3)* |
| **Steady 3-Skill (80%)** | 3 skills strictly @ 80% (~145 XP/d/sk), 2 idle | TL `8` | TL `32` | TL `50` | TL `62` | TL `92` | TL `113` | TL `137` *(~6 wks in R3)* |
| **Active 3-Skill + Dabble (80%)** | Survival/Cooking/Sport1 @ 75–85% + light Sport2 | TL `8` | TL `35` | TL `53` | TL `66` | **TL `101`** | TL `125` | TL `152` *(~7 wks in R3)* |
| **Active 4-Skill (80%)** | 4 skills @ 80% (~145 XP/d/sk), 1 idle | TL `9` | **TL `41`** | **TL `65`** | TL `81` | TL `121` | TL `149` | TL `181` *(~8 wks in R3)* |
| **Dedicated 5-Skill (100%)** | All 5 skills maxed (~180 XP/d/sk) | TL `15` | TL `55` | TL `85` | TL `110` | TL `170` | TL `205` | TL `245` *(+ Boss gate)* |

*Note on post-Season-1 runway:* After the Month 3 Final Tournament, nothing resets (`docs/meetings/2026-12-27-merge-review-round-359.md` §1). Later regions (Regions 4–9) follow the same Boss + Total Level pattern across `TL 140 → 400+` as future content patches ship.

### 3.4 Dropping Below an Unlock Level (`D-14`, `D-68`)
- If removing a disputed or mistaken task drops a player's Total Level below an unlock threshold, that unlock **pauses** cleanly until Total Level climbs back up.
- Nothing is deleted: existing creatures stay, eggs stay in nests with hatch timers paused, and a player standing inside a newly locked region is moved free of charge **to the entrance of the closest map they are still allowed on** (`D-68`), with that region staying closed for **1 day** (`docs/decisions/2026-12-27-region-penalty-is-a-1-day-closure.md`).

### 3.5 Anti-Padding & Rule Check (`CLAUDE.md` Rule 4)
- **Padding:** False ticks are policed by the shared activity feed, 1-day objections, 30-day disputed percentage, self-removal soft lock, and 1-day region closure penalty (`D-11`, `D-14`, `D-68`).
- **Double counting:** Locked regions check two independent conditions (Region 2 Boss win AND Total Level `100`); neither feeds the other.
- **Judgement calls:** None — the server compares plain numbers.
- **More than V1 needs:** No — sets exact Season 1 thresholds for three systems already in V1 scope.

---

## 4. Upcoming Economy Sections (Tracked on GitHub Issues)
- **Running (Pattern Skill):** `#13`
- **Tennis, Golf, Survival, Cooking:** `#14`, `#76`, `#77`, `#78`
- **Quests & Perks:** `#16`
- **Single Economy File & Season 1 Energy Prices (`#62` & `#151` folded in):** `#37`
