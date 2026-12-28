# Real-World Economy & Progression Design (`docs/design/economy.md`)

**Owner:** Justin (`@justincimafranca10`), since 28 December. Jasper decided what is written here so far
**Canonical source of numeric values for runtime:** `content/economy.json` (`D-47`, created in `#37`).

---

## 1. Daily Energy Rule — No Hard Daily Cap (`D-59` — Settles `#12`)

- **No hard daily energy maximum (`MAX_DAILY_ENERGY = null` / uncapped).** Players earn Energy for every real-life daily task they complete without hitting an artificial daily ceiling.
- Unspent Energy still resets to `0` each day (**use it or lose it**, `D-09`, using the agreed daily reset rule).
- Only **Daily tasks** award Energy (`D-52`). Weekly tasks, monthly tasks, and quests award larger XP and unlock progress only (`0` Energy).
- **Anti-spam without a hard cap:** Each skill's finite tick-box daily task list (checked against anti-padding rules) plus the shared honesty feed (`D-11`) naturally bound daily Energy without penalizing a player who genuinely has a huge active day (e.g., running + tennis + cooking + survival).
- **Pricing benchmark & `×5` whole-number scale (`D-10`, `#37`):** All Energy payouts and costs use the **`×5` whole-number scale** (`500` Energy = strong active benchmark day across multiple skills, NOT a hard earning cap; lean per-skill target = `115` Energy/skill, `5 × 115 = 575` max theoretical), so `1` move = **`1` Energy** and `Run away` = **`2` Energy** with zero decimals and zero second counter. Daily Energy resets to `0` every morning (`0` welcome gift — earn it, `D-09`).
- **Simultaneous server switch on `#37` merge:** Kristian's server task rewards (`convex/standIns.ts`), movement costs (`energyCosts.walkStep = 1`, `energyCosts.runAway = 2`, paired with Kristian's quiet-step removal in `#365`), fast travel (`energyCosts.fastTravelPerMap = 5`), and Justin's stand-in capture/breeding/boss/wager settings switch to this `×5` scale simultaneously when PR `#255` merges.
- **Scope note:** Individual task XP/Energy payouts live in `#13`–`#14` and `#76`–`#78`; all unit economics (`#37`, folding in `#62` and `#151`) live canonically in [`content/economy.json`](../../content/economy.json).

### 1.1 Single Economy File & Season 1 Unit Economics (`#37`, `D-47`)

Decision log: `docs/decisions/2026-12-27-energy-prices-and-5x-scale.md`. Calibrated to Round `#359`'s **2–3 month Season 1** with **zero quiet steps** (`50` open-ground fights or `100` wild-growth fights per `500` Energy) and **rarer catches** (`1 in 3` down to `1 in 5–6`). Every single cost sits well below `500` Energy (`D-10`) and is stored as a named setting in [`content/economy.json`](../../content/economy.json) for post-playtest tuning (`#137`).

| Action / Setting | `content/economy.json` Key | Season 1 Value (`×5`) | Share of `500` Benchmark / Trade-off Rationale |
| :--- | :--- | :---: | :--- |
| **Daily earning cap / Reset / Welcome** | `energyScale.*` | `null` / `0` / `0` | Uncapped (`D-59`); resets to `0` daily, no welcome gift (`D-09`). Lean per-skill target `115` (`23%` of `500`) rewards doing multiple skills. |
| **Walk 1 tile** | `energyCosts.walkStep` | **`1` Energy** | `1` move = `1` Energy (`0` quiet steps → `10` Energy/fight on Open ground/Shallow water 10%, `5` Energy/fight in Wild growth 20%). |
| **Run away (flee)** | `energyCosts.runAway` | **`2` Energy** | Exact `2×` move cost (`D-67`, Round `#359`). |
| **Wild PvE battle** | `energyCosts.wildBattle` | **`0` Energy** | FREE beyond the steps that started it (`D-44`). |
| **Fast travel** | `energyCosts.fastTravelPerMap` / `fastTravelMin` | **`5` / map** (`5` min) | 3x cheaper than walking a 15-tile map (`D-69`). From Start (`1,1/1,1`): Start -> Boss (`region-2` `0,1/0,1`, `4` maps) = `20`; Start -> Region 3 (`locked-region` `0,0/*`, `3-5` maps via 8-direction `mapsAway()`) = `15-25` (`15` to entrance map `(1,2)`, `20` to mid maps, `25` to the far row). |
| **Capture boosts (up to 3, additive)** | `energyCosts.captureBoosts` | **`[15, 30, 55]`** | Cumulative totals: **`15` / `45` / `100`**. Tempting under rarer catches (`1` boost ≈ 2 fights, `2` boosts ≈ 1 egg, `3` boosts = `20%` of `500` — two all-in throws still leave `60%` of a strong day). |
| **Breeding (1 egg)** | `energyCosts.breedingEgg` | **`50` Energy** | **`5` open-ground fights** or **`10` wild-growth fights** (`~6.7` mixed fights) — fixes Round `#359`'s lopsided 10+-fight egg price so breeding vs. fighting/catching is a real choice. All 5 nests = `250` (`50%` of `500`). |
| **Boss attempt (win or lose)** | `energyCosts.bossAttempt` | **`75` Energy** | Unlimited paid tries before first win, `1/day` after first win (settled in Justin's 2026-12-28 boss daily-limit decision). From Start to Boss map (`0,1/0,1`, main entrance `(7,7)` to boss tile `(7,5)` = `2` steps): 3 pre-kill tries = `20` travel + `225` entry (`3 x 75`) + `6` minimum approach steps (`3 x 2`) = **`251` Energy** (up to `265` on side-entrance loss wake-ups; ~70% win odds at 1-in-3), fitting inside a `345`-Energy 3-skill day (`3 x 115`). Post-kill `1/day` visit = `20` travel + `2` approach steps + `75` entry = **`97` Energy** (`~19%` of `500`). |
| **PvP wager caps (`#62`)** | `pvpWagerCapPerMatch` / `pvpWagerCapPerDay` | **`100` / `250`** | `20%` per match (2 eggs at stake) / `50%` per day of `500` benchmark — fun stakes while capping daily energy funneling (`D-35`). |
| **Total-Level unlocks (stand-in)** | `totalLevelUnlocks.*` | **`40` / `60` / `100`** | Synced with `#36` (`PR #253`): Region 2 open Day 1; Breeding `40`, Rare Wilds `60`, Region 3 `100` + Boss win. |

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

*Note on Total Level & Season 1:* Under the `D-60` curve plus realistic daily, weekly, and monthly task XP (`~130-180 XP/day` per active skill for 80%-100% play across 3-5 skills), Season 1's entire 2-3 month arc plays out cleanly across **Total Level 5 -> 100+** (unlocks at `40 / 60 / 100` in Section 4), while `Total Level 101 -> 495` remains the long-term multi-region prestige climb after Season 1's Final Tournament.

---

## 3. Pattern Skill: Running (Settles `#13`)

Decision log: `docs/decisions/2026-12-27-running-skill-template.md`. Running is the **template skill** copied by Tennis (`#14`), Golf (`#76`), Survival (`#77`) and Cooking (`#78`). Energy amounts below match today's `100`-Energy `D-59` pricing guidepost (`×5` whole-number equivalents for `#37` / PR `#255` are shown in parentheses).

### 3.1 Activities (`D-04`)
1. **Running Sessions** — tracked in **minutes** (no GPS watch or running app required; approximate km equivalents shown for guidance). Splitting a day into two safe shorter sessions (e.g., 15m morning + 20m evening = 35m) combines into **one** matching daily effort tier.
2. **Mobility & Stretch** — daily warm-up, cooldown, or dedicated stretching session to support injury-free consistency.

### 3.2 Tasks, Rhythms, XP & Energy

#### Daily Tasks (`XP + Energy`, `D-52`)
*Rule for Running Sessions: **pick at most ONE run tier per day** (mutually exclusive — ticking a higher tier replaces a lower one rather than stacking).*

| Activity | Task (Yes/No Minimum) | Reference Distance | XP | Energy *(5× equiv.)* | Daily Limit |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Running Sessions | **Easy Run** — run/jog at least 20 minutes | ~2.5–3 km | `40` | `10` *(50)* | Pick **1** run/day |
| Running Sessions | **Steady Run** — run at least 35 minutes (or combined split day) | ~5 km | `70` | `18` *(90)* | Pick **1** run/day |
| Running Sessions | **Intervals / Tempo** — 30+ min structured fast/recovery workout | ~4–5 km | `70` | `18` *(90)* | Pick **1** run/day |
| Mobility & Stretch | **Daily Stretch** — at least 10 minutes of mobility/stretching | — | `25` | `5` *(25)* | 1 / day |

- **Running daily per-skill cap:** **`95 XP`** and **`23` Energy** (`18 + 5`; scales cleanly to `115` under `×5`).
- **Overall account daily Energy cap:** **None / uncapped (`D-59`)** — logging all 5 skills at `23` Energy each earns up to `115` Energy/day, hitting the `100` Energy typical active-day guidepost cleanly at ~85% across 5 skills.

#### Weekly Tasks (`XP Only · 0 Energy`, `D-52`) — Progressive Level Milestones
*Base weekly tasks are open from Lv 1. Higher-level volume milestones unlock automatically as your Running level grows, giving fitter players extra **XP-only** progression without forcing heavier daily mileage or inflating daily Energy.*

| Unlocks At | Weekly Task (Yes/No Minimum) | XP | Energy | Limit |
| :---: | :--- | :---: | :---: | :---: |
| **Lv 1** | **Weekly Long Run** — one continuous run of 50+ minutes (~8 km) | `175` | `0` | 1 / week |
| **Lv 1** | **Weekly Consistency** — complete 3+ runs in the calendar week | `125` | `0` | 1 / week |
| **Lv 10** *(optional)* | **Strong Week** — accumulate 150+ total running minutes (~20 km) in the week | `120` | `0` | 1 / week |
| **Lv 25** *(optional)* | **Endurance Week** — accumulate 225+ total running minutes (~30 km) in the week | `180` | `0` | 1 / week |
| **Lv 50** *(optional)* | **Veteran Week** — accumulate 300+ total running minutes (~40 km) in the week | `250` | `0` | 1 / week |

#### Monthly Tasks (`XP Only · 0 Energy`, `D-52`)

| Monthly Task (Yes/No Minimum) | XP | Energy | Limit |
| :--- | :---: | :---: | :---: |
| **Monthly Consistency** — log 12+ runs in the calendar month | `400` | `0` | 1 / month |
| **Monthly Volume** — accumulate 500+ running minutes (~65 km) in the month | `350` | `0` | 1 / month |

*Effective XP pace:* Daily tasks cap at `95 XP/day` (`70` Steady/Intervals + `25` Stretch). Adding Lv 1 weekly (`~43 XP/day` averaged) and monthly (`~25 XP/day` averaged) milestones gives a dedicated daily runner up to `~150–163 XP/day` (and `~80–115 XP/day` for a realistic 3–5 runs/week player), fitting the `D-60` level curve cleanly.

### 3.3 Anti-Padding & Abuse Check (`CLAUDE.md` Rule 4)
1. **Clear yes/no fact with minimum?** Yes — every task specifies exact minutes (20m, 35m, 30m, 10m, 50m, 150m+, etc.) or count (3+ runs, 12+ runs).
2. **Can one workout be ticked twice?** No — the three daily run tiers are mutually exclusive (only one counts per day), preventing a single run from stacking Easy + Steady + Intervals.
3. **Can splitting a run cheese extra XP or Energy?** No — split sessions combine into one daily tier, and higher-level weekly tiers require full cumulative weekly minutes (`150+ / 225+ / 300+ min`) and pay XP only (`0` Energy).
4. **Does it overlap Tennis, Golf, Survival, or Cooking?** No — dedicated running + running mobility only.
5. **Can someone tick with almost no effort?** No — shortest daily run requires 20 continuous minutes; stretch requires 10 full minutes; shared honesty feed (`D-11`) covers verification.

## 4. Season 1 Total-Level Unlocks (Settles `#36`)

Decision log: `docs/decisions/2026-12-27-total-level-unlocks.md` (replaces the provisional placeholder `50` in `D-66`). Calibrated to Round `#359`'s **2–3 month Season 1 timeline** (`docs/meetings/2026-12-27-merge-review-round-359.md` §1). Exact numbers live as named tunable settings in `content/economy.json` (`D-47`, `#37`).

### 4.1 Always Open on Day 1 (Total Level `5`)
- **Starter creature, Regions 1 AND 2** (Region 2 has **zero** Total-Level or Energy gate — walkable from Day 1), **wild battles, capture, live PvP, wagers, and tournaments** are open immediately so family members can explore and battle together from minute one.

### 4.2 Season 1 Unlock Ladder (Total Level `5 → 495` across 5 skills × Lv 1–99)

*Simulation uses the exact `D-60` XP formula (`packages/game-rules/src/levels.ts`) with Running-template task XP (`#13`: up to `95 XP/day` daily + progressive XP-only weekly `300 / 420 / 600` + monthly `750`), yielding `~135–180 XP/day` per active skill for 80%–100% play (`~95 XP/day` at 60% casual). All thresholds are named settings tunable after playtests (`#137`).*

| Milestone | Requirement | Round `#359` Target | Active 4-Skill (80%) | Active 3-Skill + Dabble (80%) | Steady 3-Skill (80%) | Casual 3-Skill (60%) | Dedicated 5-Skill (100%) | What Opens |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Launch Play** | **Total Level `5`** | **Day 1** | Day 1 | Day 1 | Day 1 | Day 1 | Day 1 | Starter creature, **Regions 1 & 2** (zero gate), wild fights, captures, live PvP, wagers, tournaments. |
| **Breeding** | **Total Level `40`** | **Weeks 1–2** *(Days 7–11)* | **Day 7** | **Day 10** | **Day 12** | Day 14 | Day 6 | Breeding nests (5 slots) & egg hatching (`#56`) once player owns 2+ creatures (`D-30`). |
| **Rare Wild Creatures** | **Total Level `60`** | **Weeks 2–3** *(Days 14–19)* | **Day 14** | **Day 20** | **Day 21** | Day 29 | Day 8 | Wild creatures carrying rare genes (`D-28`) begin appearing — **total-level locked even inside Region 2** (12 Region-2 rare skills; boss escorts remain governed by `D-63`). |
| **Region 3 + Boss + Ultra-Rare Skills** | **Total Level `100` + Region 2 Boss Win** | **~1.5 months** *(Days 38–48)* | **Day 30** *(+ Boss prep → ~D35–42)* | **Day 42** *(Week 6)* | **Day 49** | Day 67 | Day 20 *(+ Boss prep)* | Unlocks Region 3 (inside the volcano) & its 18 Region-3-exclusive rare/ultra-rare skills (`2026-12-27-encounter-tables.md`). Any level may challenge Region 2's fixed visible Boss (`D-66`, ~1-in-3 win rate for a good team), but Region 3 requires **both** the Boss win and Total Level `100`. |

### 4.3 Exact `D-60` Season 1 Progression Simulation (Day 1 → Month 3)

| Player Archetype | Real-World Activity Profile | Day 1 | Week 1 (D7) | Week 2 (D14) | Week 3 (D21) | Week 6 / 1.5 Mo (D42) | Month 2 (D60) | Month 3 / Tournament (D90) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Casual (3-Skill 60%)** | 3 skills @ ~60% (~95–100 XP/d/sk) | TL `8` | TL `26` | TL `41` | TL `53` | TL `77` | TL `95` | TL `116` *(~3+ wks in R3)* |
| **Steady 3-Skill (80%)** | 3 skills strictly @ 80% (~145 XP/d/sk), 2 idle | TL `8` | TL `32` | TL `50` | TL `62` | TL `92` | TL `113` | TL `137` *(~6 wks in R3)* |
| **Active 3-Skill + Dabble (80%)** | Survival/Cooking/Sport1 @ 75–85% + light Sport2 | TL `8` | TL `35` | TL `53` | TL `66` | **TL `101`** | TL `125` | TL `152` *(~7 wks in R3)* |
| **Active 4-Skill (80%)** | 4 skills @ 80% (~145 XP/d/sk), 1 idle | TL `9` | **TL `41`** | **TL `65`** | TL `81` | TL `121` | TL `149` | TL `181` *(~8 wks in R3)* |
| **Dedicated 5-Skill (100%)** | All 5 skills maxed (~180 XP/d/sk) | TL `15` | TL `55` | TL `85` | TL `110` | TL `170` | TL `205` | TL `245` *(+ Boss gate)* |

*Note on post-Season-1 runway:* After the Month 3 Final Tournament, nothing resets (`docs/meetings/2026-12-27-merge-review-round-359.md` §1). Later regions (Regions 4–9) follow the same Boss + Total Level pattern across `TL 140 → 400+` as future content patches ship.

### 4.4 Dropping Below an Unlock Level (`D-14`, `D-68`)
- If removing a disputed or mistaken task drops a player's Total Level below an unlock threshold, that unlock **pauses** cleanly until Total Level climbs back up.
- Nothing is deleted: existing creatures stay, eggs stay in nests with hatch timers paused, and a player standing inside a newly locked region is moved free of charge **to the entrance of the closest map they are still allowed on** (`D-68`), with that region staying closed for **1 day** (`docs/decisions/2026-12-27-region-penalty-is-a-1-day-closure.md`).

### 4.5 Anti-Padding & Rule Check (`CLAUDE.md` Rule 4)
- **Padding:** False ticks are policed by the shared activity feed, 1-day objections, 30-day disputed percentage, self-removal soft lock, and 1-day region closure penalty (`D-11`, `D-14`, `D-68`).
- **Double counting:** Locked regions check two independent conditions (Region 2 Boss win AND Total Level `100`); neither feeds the other.
- **Judgement calls:** None — the server compares plain numbers.
- **More than V1 needs:** No — sets exact Season 1 thresholds for three systems already in V1 scope.

---

## 5. Upcoming Economy Sections (Tracked on GitHub Issues)
- **Tennis, Golf, Survival, Cooking (copying Running template):** `#14`, `#76`, `#77`, `#78`
- **Quests & Perks:** `#16`
