# Real-World Economy & Progression Design (`docs/design/economy.md`)

**Owner:** Justin (`@justincimafranca10`), since 28 December. Jasper decided sections 1, 2 and 4
**Canonical source of numeric values for runtime:** `content/economy.json` (`D-47`, created in `#37`).

---

## 1. Daily Energy Rule — No Hard Daily Cap (`D-59` — Settles `#12`)

- **No hard daily energy maximum (`MAX_DAILY_ENERGY = null` / uncapped).** Players earn Energy for every real-life daily task they complete without hitting an artificial daily ceiling.
- Unspent Energy still resets to `0` each day (**use it or lose it**, `D-09`, using the agreed daily reset rule).
- Only **Daily tasks** award Energy (`D-52`). Weekly tasks, monthly tasks, and quests award larger XP and unlock progress only (`0` Energy).
- **Anti-spam without a hard cap:** Each skill's finite tick-box daily task list (checked against anti-padding rules) plus the shared honesty feed (`D-11`) naturally bound daily Energy without penalizing a player who genuinely has a huge active day (e.g., running + tennis + cooking + survival).
- **Pricing benchmark & `×5` whole-number scale (`D-10`, `#37`):** All Energy payouts and costs use the **`×5` whole-number scale** (`500` Energy = strong active benchmark day across multiple skills, NOT a hard earning cap; lean per-skill target = `115` Energy/skill, `5 × 115 = 575` max theoretical), so `1` move = **`1` Energy** and `Run away` = **`2` Energy** with zero decimals and zero second counter. Daily Energy resets to `0` every morning (`0` welcome gift — earn it, `D-09`).
- **The server uses this scale everywhere:** every price and every task reward comes from [`content/economy.json`](../../content/economy.json) (`#37`, `#502`).
- **Scope note:** What each task pays is in section 3; all unit economics (`#37`, folding in `#62` and `#151`) live canonically in [`content/economy.json`](../../content/economy.json).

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
| **Breeding (1 egg)** | `energyCosts.breedingEgg` | **`50` Energy** | **`5` open-ground fights** or **`10` wild-growth fights** (about `6` when travelling around) — fixes Round `#359`'s lopsided 10+-fight egg price so breeding vs. fighting/catching is a real choice. All 5 nests = `250` (`50%` of `500`). |
| **Boss attempt (win or lose)** | `energyCosts.bossAttempt` | **`75` Energy** | Unlimited paid tries before first win, `1/day` after first win (settled in Justin's 2026-12-28 boss daily-limit decision). From Start to Boss map (`0,1/0,1`, main entrance `(7,7)` to boss tile `(7,5)` = `2` steps): 3 pre-kill tries = `20` travel + `225` entry (`3 x 75`) + `6` minimum approach steps (`3 x 2`) = **`251` Energy** (up to `265` on side-entrance loss wake-ups; ~70% win odds at 1-in-3), fitting inside a `345`-Energy 3-skill day (`3 x 115`). Post-kill `1/day` visit = `20` travel + `2` approach steps + `75` entry = **`97` Energy** (`~19%` of `500`). |
| **PvP wager caps (`#62`)** | `pvpWagerCapPerMatch` / `pvpWagerCapPerDay` | **`100` / `250`** | `20%` per match (2 eggs at stake) / `50%` per day of `500` benchmark — fun stakes while capping daily energy funneling (`D-35`). |
| **Total-Level unlocks** | `totalLevelUnlocks.*` | **`40` / `60` / `100`** | Synced with `#36` (`PR #253`): Region 2 open Day 1; Breeding `40`, Rare Wilds `60`, Region 3 `100` + Boss win. |

### 1.2 What a day's energy buys (`#137`)

Decision: `docs/decisions/2026-12-28-the-economy-numbers-stay.md`. A whole season of 90 days was played by the computer with the real tasks, the real prices, the real catch chances and the real breeding rules. **No price changed.**

- **500 energy is a yardstick for the prices, not an ordinary day.** On a day they play, somebody with three skills earns about 260. That is less than 345, because nobody plays tennis or golf every day. Two skills give about 175, and one gives about 90.
- **A fight takes about 2 minutes** by hand, at 6 seconds for each of the player's turns and 3 for each of the others. That is a guess to check when we play.

**Fights on a day somebody plays,** as an average over the season:

| Player | All energy on walking | Also eggs, boosts and the boss | The same, but stops after 15 fights |
| :--- | :---: | :---: | :---: |
| 1 skill at 80% | 11 | 6 | 6 |
| 2 skills at 80% | 21 | 9 | 8 |
| 3 skills at 80% | 32 | 17 | 11 |
| 5 skills at 60% | 53 | 31 | 13 |
| 5 skills, full weeks | 53 | 34 | 14 |

- **Little time is not a handicap.** Somebody who stops after 15 fights, about half an hour, puts more into eggs and boosts. With three skills they have four of the five parts they want on one creature around day 34, just as soon as somebody who plays on. The fifth part takes them a bit longer.
- **Only walking is the slow way.** In 348 seasons of only walking, nobody had all five wanted parts on one creature within 90 days.

**Is each price worth paying?**

| Price | What the numbers say |
| :--- | :--- |
| Egg, 50 | The best buy. It costs as much as 6 fights. At 100, eggs would eat 60% of a three-skill player's energy. At 25, they would hardly be a choice. |
| Boosts, 15 / 30 / 55 | Good for a creature you would not find again soon, and a waste on an ordinary one. One boost on a creature with a rare part pays off when finding another like it costs more than about 23 energy. Meeting one certain rare skill of region 2 takes 16 to 45 fights. The third boost is only for a dream catch. |
| Boss, 75 | About 3 tries before the first win. After that, 100 energy at the boss brings home about 2 to 3 times as many creatures with two rare parts as 100 energy in wild growth, without boosts. For anything else, walking is better. |
| Fast travel, 5 a map | It saves time, not fights. Walking the same way costs about 15 and brings about 2 fights. |
| Running away, 2 | Running from every fight to look for a rare creature costs about 7 energy a group in wild growth, against 5 for fighting them all. It saves time and never energy, so it is no trick. |
| Wagers, 100 and 250 | Nobody can win more than 250 a day from the others, because the cap counts what they stake themselves. |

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

*The two "days" columns and the times under "Pacing Philosophy" are plain sums at one flat speed, made before the tasks were written. With the tasks of section 3 a skill can go faster than that: level 50 after 65 to 75 days, for somebody who always does the biggest open task. Section 3.11 has the checked numbers for the first 90 days. The curve itself has not changed.*

---

## 3. The five real-life skills (`#14`, `#76` to `#78`)

Decision: `docs/decisions/2026-12-28-real-life-skills-work-like-osrs.md`. It replaces the Running pattern from `#13`. The tasks are in `content/skills/`, one file for each skill. The amounts are in `content/economy.json`, under `taskRewards`. Quests are in 3.8.

### 3.1 The rules, the same for every skill

1. **Everyone starts at level 1.** Fitter players tick bigger tasks as they open, so they go faster.
2. **A task opens at its level in that skill and never goes away.** The easy ones keep paying forever. A half marathon, a marathon or a tournament is only ever extra. No level depends on one.
3. **One tick for each activity a day, and the biggest one counts.** Ticking 5 km after 1 km replaces the 1 km. It does not add to it.
4. **Different activities add up.** A serve session and a singles match both count, if they are two separate things (3.9).
5. **You did it or you did not.** No scores, no serves to count, nothing to measure beyond the one plain fact in the task.
6. **Harder tasks pay more XP and the same energy.** So nobody needs a hard day to be able to play. The equal energy is a **starting value**: Justin has not made up his mind on it. It is easy to change until the season starts, because every amount sits in one block of the economy file.
7. **A full day pays 115 energy in every skill,** split over its activities. That is the amount the prices in section 1 are built on.
8. **A smaller tick that is replaced is not a removed tick.** The same entry changes to the bigger task. The player gets the difference in XP and no more energy, and no region ever closes (`D-68`). An objection to it stays. A smaller task cannot be ticked after a bigger one.

### 3.2 Running

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Run | 1 | Ran 1 km | 50 | 90 |
| Run | 3 | Ran 2 km | 65 | 90 |
| Run | 6 | Ran 3 km | 80 | 90 |
| Run | 10 | Ran 5 km | 105 | 90 |
| Run | 15 | Intervals or hills, 30 minutes | 125 | 90 |
| Run | 19 | Ran 8 km | 145 | 90 |
| Run | 24 | Ran 10 km | 175 | 90 |
| Run | 35 | Ran 15 km | 225 | 90 |
| Run | 50 | Ran a half marathon | 300 | 90 |
| Run | 75 | Ran a marathon | 600 | 90 |
| Body care | 1 | Stretched for 10 minutes | 25 | 25 |
| Body care | 8 | Strength exercises, 15 minutes | 30 | 25 |
| Body care | 29 | Strength exercises, 30 minutes | 45 | 25 |

- A distance can be one run or several on the same day. The half marathon (21 km) and the marathon (42 km) are in one go.
- A treadmill, run and walk in turns, and rolling in a wheelchair all count.
- Strength exercises can be anything for the legs, hips, back or core. No gym is needed.

### 3.3 Tennis

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Practice | 1 | Wall or footwork practice, home is fine | 35 | 60 |
| Practice | 4 | Serve training, 30 minutes | 45 | 60 |
| Practice | 12 | Serve training, 60 minutes | 55 | 60 |
| Practice | 28 | Serve training, 90 minutes | 75 | 60 |
| Play | 1 | Rallied with someone | 60 | 55 |
| Play | 1 | Played a doubles match | 70 | 55 |
| Play | 1 | Played a singles match | 80 | 55 |
| Play | 8 | Played for 90 minutes | 130 | 55 |
| Play | 16 | Played a best-of-three match | 185 | 55 |
| Play | 22 | Played two matches | 220 | 55 |
| Play | 35 | Played a club or league match | 295 | 55 |
| Play | 50 | Played in a tournament | 400 | 55 |

- Practice at home is at least 15 minutes: hitting against a wall, footwork, or swings without a ball. Rallying is at least 30 minutes with somebody.
- A match is at least one full set. "Best of three" counts however it ends, so winning in two sets is not worse than winning in three.
- A club or league match is one that somebody organised, and so is a tournament. The size does not matter.

### 3.4 Golf

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Practice | 1 | Putting or chipping, home is fine | 45 | 60 |
| Practice | 1 | Went to the driving range | 55 | 60 |
| Practice | 7 | Short game practice, 30 minutes | 75 | 60 |
| Practice | 15 | Golf practice, 60 minutes | 90 | 60 |
| Practice | 28 | Golf practice, 90 minutes | 115 | 60 |
| Play | 1 | Played a few holes | 80 | 55 |
| Play | 4 | Played 9 holes | 125 | 55 |
| Play | 11 | Played 18 holes | 185 | 55 |
| Play | 20 | Played 18 holes and kept score | 260 | 55 |
| Play | 35 | Played 18 holes away from my usual course | 330 | 55 |
| Play | 50 | Played in a golf competition | 420 | 55 |

- Putting or chipping is at least 15 minutes, on a carpet if need be. The driving range is at least one bucket. A few holes means three or more.
- The 30, 60 and 90 minutes of practice can be any mix, at home, at the range or on the course.
- A simulator counts for every task, and so does riding in a cart.
- "Away from my usual course" can be the same other course every time.

### 3.5 Survival

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Water | 1 | Drank 6 glasses of water | 15 | 30 |
| Water | 9 | Drank 8 glasses of water | 25 | 30 |
| Water | 20 | Drank water, no sugary drinks today | 35 | 30 |
| Sleep | 1 | Slept 6 hours, naps count | 15 | 30 |
| Sleep | 5 | Slept 7 hours, naps count | 25 | 30 |
| Sleep | 14 | Went to sleep when I planned to | 35 | 30 |
| Sleep | 30 | No phone for 30 minutes before sleep | 50 | 30 |
| Food | 1 | Ate a proper meal | 15 | 25 |
| Food | 3 | Ate fruit or vegetables | 22 | 25 |
| Food | 17 | A proper meal and no fast food today | 32 | 25 |
| Food | 25 | A proper meal, no sweets or chips today | 42 | 25 |
| Food | 38 | Ate vegetables in two meals | 52 | 25 |
| Steps | 1 | Walked 5,000 steps | 15 | 30 |
| Steps | 7 | Walked 8,000 steps | 25 | 30 |
| Steps | 22 | Walked 10,000 steps | 40 | 30 |
| Steps | 45 | Walked 12,000 steps | 65 | 30 |

- **Water:** any normal glass, cup or bottle of about that size. Plain tea counts. **Nothing pays for more than 8 glasses.** If a doctor gives you a lower limit, reaching that limit counts as the task.
- **Sleep:** all the sleep since your last day added up, naps included. It counts on the day you wake up. "When I planned to" is the time you chose yourself, whatever that is.
- **Food:** what you ate over the day, whoever made it, but not the meal you tick under Cook that day (section 3.9). A proper meal is one that fills you, not a snack.
- **Steps:** what your phone or watch counted that day. Pushes count for somebody in a wheelchair. Steps from a run, a match or a round of golf you tick that day do not count again here. **Nothing pays for more than 12,000 steps,** so nobody has to overdo it.
- The tasks with "no" also need the meal or the water. **Eating or drinking nothing never pays.** Tick them at the end of your day. Tick the plain one earlier if you want the energy first, because the energy is the same.

### 3.6 Cooking

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Cook | 1 | Cooked something simple | 45 | 85 |
| Cook | 3 | Cooked a one-pan meal | 60 | 85 |
| Cook | 6 | Cooked a hot meal with vegetables | 70 | 85 |
| Cook | 10 | Cooked a main and a side | 85 | 85 |
| Cook | 14 | Cooked for two people or two meals | 105 | 85 |
| Cook | 20 | Cooked a new recipe | 130 | 85 |
| Cook | 27 | Cooked a meal from scratch | 145 | 85 |
| Cook | 36 | Cooked a dish from another country | 165 | 85 |
| Cook | 50 | Cooked three courses | 220 | 85 |
| Kitchen | 1 | Cleaned up the kitchen | 25 | 30 |
| Kitchen | 8 | Prepared another meal for tomorrow | 30 | 30 |
| Kitchen | 23 | Prepared food for the next three days | 38 | 30 |

- Cooking means making it yourself from ingredients, hot or cold. A rice cooker, microwave or camping stove is fine. Only warming up a ready meal is not cooking.
- "From scratch" means no ready-made sauce or mix. "Another country" means a kitchen that is not the one you normally cook from.
- Cleaning up means the dishes and the counters, also after a meal somebody else cooked.
- The two "prepared" tasks are for other food than the meal you ticked under Cook. Leftovers are not a second task.

### 3.7 Weekly and monthly tasks

The same six for every skill. They pay **XP only** (`D-52`). Any daily task of that skill makes the day count, so a stretch or cleaning up the kitchen is enough.

| Rhythm | Opens at level | Task | XP |
| :--- | :---: | :--- | :---: |
| Weekly | 1 | 3 days this week | 125 |
| Weekly | 12 | 4 days this week | 175 |
| Weekly | 22 | 5 days this week | 180 |
| Weekly | 32 | 6 days this week | 250 |
| Monthly | 1 | 12 days this month | 400 |
| Monthly | 18 | 18 days this month | 350 |

These do add up: a week of 5 days pays the 3, 4 and 5 day tasks that are open. **None of them asks for seven days,** so there is always a rest day. **A week starts on Monday and a month on the 1st** (Justin, 28 December, `#89`), at each player's own reset time (`D-78`).

The player ticks them like any other task. The server counts the days and refuses the tick until there are enough. If removing a daily task leaves too few days, the weekly or monthly tick goes with it. The server names those before the player confirms, so the screen can warn them.

### 3.8 Quests (`#16`, `#84`)

Decision: `docs/decisions/2026-12-28-quests-are-one-time-firsts-no-perks-in-v1.md`. 25 real-life firsts, five for each skill. They are in `content/quests/`, and their XP is in `content/economy.json`, under `questRewards`.

1. **A quest can be done once ever.** It pays **XP only**, never energy (`D-52`).
2. **"First" means the first time after the season started and the quest opened.** What you did before that does not matter, so somebody who has run for years can do every one. Where a quest says "never", such as a route you had never run, it does mean never.
3. **A quest opens at a level of its skill,** like a task. Nobody can do them all on day 1. You tick it on the day you do it, and it stays open until you do.
4. **A quest may be the same outing as a daily task.** A run on a new route is ticked as the run and as the quest. This is the one exception to 3.9. It is fine because a quest pays once and gives no energy. One outing can finish two quests.
5. **A quest is not a day for a weekly or monthly task.** The daily task of that day is.
6. **Removing a quest works like removing a task** (`docs/design/honesty.md` section 3). The XP goes back, a region can close, and the quest can be done again. The others can object to it in the feed.
7. **Nothing depends on a quest.** Skipping one costs its XP and nothing else.

**Running**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First run on a new route | Any route you had never run before, as short as you like. A new treadmill programme or a loop the other way round counts. | 40 |
| 8 | First run with somebody | Anyone who comes along the whole way, also walking, on a bike or on the phone. A dog counts. | 60 |
| 20 | First organised run | Any run where somebody else set the time and the place. Free ones and small ones count, and so does walking parts of it. | 80 |
| 35 | First 15 km | One day, in one run or several. | 200 |
| 42 | First run in another town | Any town, village or part of a city you had never run in. | 300 |

**Tennis**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First practice in a new place | Any wall, park, yard or court where you had never practised. No court is needed. | 40 |
| 8 | First match | Singles or doubles, at least one full set. Any flat ground counts, with a rope or a line as the net. | 60 |
| 20 | First match against somebody new | At least one person on the other side you had never played. | 80 |
| 33 | First match on a new court | Any place where you had never played a match. It does not have to be a real court. | 200 |
| 42 | First organised match | A club, a league, a tournament or a day somebody set up. The size does not matter. | 300 |

**Golf**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First game of mini golf | A course, or one you build at home out of cups and books. At least six holes. | 40 |
| 8 | First 9 holes | On one day. A simulator, a short course or holes you set out yourself all count. | 60 |
| 18 | First 18 holes | On one day, also twice the same 9. A simulator, a short course or holes you set out yourself all count. | 80 |
| 33 | First par | Any hole, on a course or a simulator. On holes you set out yourself, par is three shots. Better than par counts too. | 200 |
| 42 | First round in a new place | At least 9 holes somewhere you had never played: a course, a course on a simulator, or holes you set out yourself. | 300 |

**Survival**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First visit to a park, beach or forest | At least half an hour, at any time of the day or night. Sitting there counts. | 40 |
| 10 | First new fruit or vegetable | One you had never eaten, or not for a year. Fresh, frozen or from a tin. | 60 |
| 18 | First check-up | Any doctor, nurse, dentist or optician, also a free one. Only that you went counts, never what they said, and you do not have to say which. | 80 |
| 33 | First two days in a row without sugary drinks | Any two days. Tick it at the end of the second one. A drink you need for your health does not break it. | 200 |
| 42 | First three hours without a screen before sleep | Before your main sleep, whenever that is. Calls you have to take do not break it. | 300 |

**Cooking**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First family recipe | A dish somebody in your family or a friend taught you or told you about. | 40 |
| 10 | First thing baked | Bread, cake, a pie or anything like it. A pan, a rice cooker or a steamer will do. | 60 |
| 18 | First meal cooked for somebody else | They eat it with you, or you bring it to them. Family you live with counts. | 80 |
| 33 | First whole day of home cooking | Everything you ate that day you made yourself. One meal is enough if you are fasting. Leftovers you cooked count. | 200 |
| 42 | First meal from three countries | One meal with a dish from each of three countries. Small dishes count. | 300 |

**No perks in version 1.** A perk would be a lasting bonus for the player, such as cheaper travel. Version 1 has none (Justin, 28 December). This is not about the special effects of creature classes, such as burn. Those stay.

### 3.9 One thing is never ticked twice

- **The serves inside a match are not serve training,** and putting during a round is not putting practice. Practice is its own session.
- **One meal never counts in both Cooking and Survival.** The meal you tick under Cook is not also your meal, fruit or vegetables under Food. Anything else you ate that day is. The "no fast food" and "no sweets" tasks look at your whole day, and also need another meal than the one you ticked under Cook.
- **Cooking for two meals and preparing tomorrow's meal** need two different dishes.
- **Steps are walking.** Steps from a run, a match or a round you already ticked do not count for Survival too.
- **Stretching and strength exercises belong to Running only,** also after tennis or golf.

### 3.10 It has to work for everyone

| Who | How it works for them |
| :--- | :--- |
| Night shifts, small children, broken nights | Sleep is counted whenever it is, naps included. No task names an hour of the clock. |
| No court, no course, bad weather | Tennis and Golf each have a home task from level 1 that pays its full energy share. Treadmills and simulators count. Every quest of the two can be done without a real court or course too. |
| Living alone | "For two people **or two meals**". If you cook everything yourself, tick one meal under Cook and another one under Food. In the quests, somebody can come along on the phone, and you can bring a meal to them. |
| Fasting, or eating once a day | One proper meal is enough, at any hour: before dawn, or after sunset. If you eat only one meal and cook it yourself, tick it in one of the two skills. Water after sunset counts for the day it falls in. |
| Injured, ill or on a rest day | Stretching counts, and so does practice at home. There are no streaks. A missed day costs that day and nothing more. |
| Using a wheelchair | Rolling the distance counts as running it. |
| Somebody else cooks | Food in Survival still counts, and cleaning up counts in Cooking. |
| Food and health | Nothing is about weight or calories. Whatever you take for your health never breaks a "no" task. |
| Already very fit | On day 1 a 10 km run is ticked as "Ran 1 km". The 10 km task opens after about three full weeks of running, sooner than for anybody who runs less. |

### 3.11 The balance check

A golf round pays more than a glass of water, because people play it twice a week and drink every day. So the XP follows how often people really do each thing in a full week: running 5 days and body care 7, tennis practice 6 and play 3, golf practice 5 and play 2, Survival every day, cooking and the kitchen 6. With that, all five skills climb at the same speed.

**Checked again for `#137`.** The first check paid the weekly and monthly tasks at the end of the week and the month. In the game they can be ticked as soon as there are enough days, so everything comes 1 to 5 days sooner. The numbers below count that. "80%" means that one whole day in five is missed. The season starts on any day in January. Each number is an average, or the middle one, of 900 seasons.

**Level in one skill after this many days.** Each box says: full weeks / 80% of the days / 60% of the days.

| Skill | 7 | 14 | 28 | 42 | 56 | 90 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Running | 9 / 8 / 6 | 17 / 14 / 11 | 28 / 25 / 20 | 38 / 33 / 26 | 46 / 40 / 32 | 60 / 53 / 44 |
| Tennis | 9 / 8 / 6 | 17 / 14 / 11 | 28 / 24 / 19 | 37 / 32 / 25 | 44 / 39 / 31 | 58 / 51 / 42 |
| Golf | 9 / 8 / 6 | 16 / 13 / 10 | 27 / 23 / 18 | 36 / 30 / 24 | 43 / 37 / 29 | 56 / 49 / 39 |
| Survival | 9 / 8 / 6 | 17 / 14 / 11 | 28 / 24 / 19 | 37 / 32 / 26 | 44 / 39 / 32 | 58 / 52 / 43 |
| Cooking | 9 / 8 / 6 | 17 / 14 / 11 | 28 / 24 / 19 | 37 / 32 / 26 | 44 / 39 / 32 | 58 / 51 / 43 |

**The day something opens** (section 4), for somebody who always does the biggest open task. In brackets: somebody who mostly does ordinary ones, such as a 5 km run, 9 holes or a simple hot meal, and half of the quests.

| Player | Breeding (40) | Rare creatures (60) | Region 3 (100, and the boss) |
| :--- | :---: | :---: | :---: |
| 5 skills, full weeks | 6 (6) | 10 (10) | 18 (19) |
| 4 skills at 80% | 10 (10) | 15 (15) | 29 (31) |
| 3 skills at 80% | 13 (13) | 21 (22) | 43 (48) |
| 3 skills at 60% | 17 (17) | 28 (29) | 60 (66) |
| 2 skills, full weeks | 16 (17) | 29 (32) | 66 (78) |
| 2 skills at 80% | 20 (20) | 35 (38) | 81 (after 90) |
| 1 skill, full weeks | 41 (46) | 84 (after 90) | after 90 |
| 1 skill at 80% | 49 (55) | after 90 | after 90 |

- **A second skill matters most.** It opens breeding in less than half the time, because the first levels of any skill are quick. One skill alone can never reach region 3 in a season: it would need level 96.
- **Quests hardly move this.** With every quest done on the very day it opens, which is faster than anybody manages, each of the three opens 1 to 2 days earlier. That is why the small quests come early and the big ones only from level 33.
- **Something new keeps opening.** At a full week, the longest wait for a new task in the first four weeks is 3 to 5 days, depending on the skill. After level 35 or 36, about day 40, no new task opens in Running, Tennis, Golf and Cooking until level 50, about day 66 to 73. One quest opens in between, at level 42.
- **Small tasks count for a lot.** Weekly and monthly tasks ask for days and not for hard days, so they are about half of an ordinary player's XP. Doing only the smallest task every time still brings a skill to level 45 in 90 days of full weeks, against 50 to 53 with ordinary tasks and 56 to 60 with the biggest.
- **These are the fastest speeds.** The check assumes everybody always does the biggest task that is open. From level 50 that means a half marathon or a tournament every time, which nobody does. So after about two months real players are slower than this table.
- **Beyond 90 days is not checked.**

### 3.12 Checked for abuse

- **Splitting:** one tick for each activity a day, so two short runs pay once.
- **Almost no effort:** the smallest tasks pay the least XP and have a minimum. They do pay the full energy, which is the price of rule 6.
- **A little of everything:** stretching, practice at home for tennis and golf, cleaning the kitchen and Survival, every day, is about an hour of effort. It pays about 290 energy and opens region 3 around day 28, sooner than three skills done seriously. Left as it is: these are five real habits, every day, and the others see each tick.
- **Needs somebody to judge:** no. Each is a plain fact, and the others can object in the feed (`D-11`).
- **Ticking a "no" task too early:** if you break it later that day, you remove the tick yourself, like any other.
- **The content check** (`npm run validate:content`) refuses an activity without a level 1 task, a later daily task that does not pay more XP, energy on a weekly or monthly task, and a task without a reward or a reward without a task. For quests it refuses a skill without a level 1 quest, a later quest that does not pay more XP, any energy, an id that a task already has, and a quest without a reward or a reward without a quest.

## 4. Season 1 Total-Level Unlocks (Settles `#36`)

Decision log: `docs/decisions/2026-12-27-total-level-unlocks.md` (replaces the provisional placeholder `50` in `D-66`). Calibrated to Round `#359`'s **2–3 month Season 1 timeline** (`docs/meetings/2026-12-27-merge-review-round-359.md` §1). Exact numbers live as named tunable settings in `content/economy.json` (`D-47`, `#37`).

### 4.1 Always Open on Day 1 (Total Level `5`)
- **Starter creature, Regions 1 AND 2** (Region 2 has **zero** Total-Level or Energy gate — walkable from Day 1), **wild battles, capture, live PvP, wagers, and tournaments** are open immediately so family members can explore and battle together from minute one.

### 4.2 Season 1 Unlock Ladder (Total Level `5 → 495` across 5 skills × Lv 1–99)

*The days below come from the check in section 3.11 (`#137`), without quests. The one- and two-skill players are there too. **The unlock levels themselves have not changed.** All of them are named settings that can be tuned after playing.*

| Milestone | Requirement | Round `#359` Target | 4 skills at 80% | 3 skills at 80% | 3 skills at 60% | 5 skills, full weeks | What Opens |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Launch Play** | **Total Level `5`** | **Day 1** | Day 1 | Day 1 | Day 1 | Day 1 | Starter creature, **Regions 1 & 2** (zero gate), wild fights, captures, live PvP, wagers, tournaments. |
| **Breeding** | **Total Level `40`** | **Weeks 1–2** *(Days 7–11)* | Day 10 | Day 13 | Day 17 | Day 6 | Breeding nests (5 slots) & egg hatching (`#56`) once player owns 2+ creatures (`D-30`). |
| **Rare Wild Creatures** | **Total Level `60`** | **Weeks 2–3** *(Days 14–19)* | Day 15 | Day 21 | Day 28 | Day 10 | Wild creatures carrying rare genes (`D-28`) begin appearing — **total-level locked even inside Region 2** (12 Region-2 rare skills; boss escorts remain governed by `D-63`). |
| **Region 3 + Boss + Ultra-Rare Skills** | **Total Level `100` + Region 2 Boss Win** | **~1.5 months** *(Days 38–48)* | Day 29 | Day 43 | Day 60 | Day 18 | Unlocks Region 3 (inside the volcano) & its 18 Region-3-exclusive rare/ultra-rare skills (`2026-12-27-encounter-tables.md`). Any level may challenge Region 2's fixed visible Boss (`D-66`, ~1-in-3 win rate for a good team), but Region 3 requires **both** the Boss win and Total Level `100`. |

Three and four skills at 80% are on the group's timeline: breeding in week 2, rare creatures in week 3, and region 3 between week 5 and week 7.

### 4.3 Total level by day

| Player | Day 1 | Day 7 | Day 14 | Day 21 | Day 42 | Day 60 | Day 90 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 skill at 80% | 6 | 12 | 18 | 23 | 36 | 44 | 55 |
| 2 skills at 80% | 6 | 19 | 31 | 42 | 67 | 84 | 106 |
| 3 skills at 60% | 7 | 21 | 35 | 48 | 79 | 100 | 129 |
| 3 skills at 80% | 7 | 26 | 44 | 60 | 98 | 124 | 156 |
| 4 skills at 80% | 8 | 32 | 56 | 78 | 129 | 163 | 207 |
| 5 skills, full weeks | 9 | 46 | 84 | 114 | 184 | 230 | 289 |

*Averages of many tries, so a day more or less than the table above is normal. The later days are the fastest possible, for the reason in section 3.11.*

*Note on post-Season-1 runway:* After the Month 3 Final Tournament, nothing resets (`docs/meetings/2026-12-27-merge-review-round-359.md` §1). Later regions (Regions 4–9) follow the same Boss + Total Level pattern across `TL 140 → 400+` as future content patches ship.

### 4.4 Dropping Below an Unlock Level (`D-14`, `D-68`)
- If removing a disputed or mistaken task drops a player's Total Level below an unlock threshold, that unlock **pauses** cleanly until Total Level climbs back up.
- Nothing is deleted: existing creatures stay, eggs stay in nests with hatch timers paused, and a player standing inside a newly locked region is moved free of charge **to the entrance of the closest map they are still allowed on** (`D-68`), with that region staying closed for **1 day** (`docs/decisions/2026-12-27-region-penalty-is-a-1-day-closure.md`).

### 4.5 Anti-Padding & Rule Check (`CLAUDE.md` Rule 4)
- **Padding:** False ticks are policed by the shared activity feed, 1-day objections, 30-day disputed percentage, self-removal soft lock, and 1-day region closure penalty (`D-11`, `D-14`, `D-68`).
- **Double counting:** Locked regions check two independent conditions (Region 2 Boss win AND Total Level `100`); neither feeds the other.
- **Judgement calls:** None — the server compares plain numbers.
- **More than V1 needs:** No — sets exact Season 1 thresholds for three systems already in V1 scope.
