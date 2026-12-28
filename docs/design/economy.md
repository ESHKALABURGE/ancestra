# Real-World Economy & Progression Design (`docs/design/economy.md`)

**Owner:** Justin (`@justincimafranca10`), since 28 December. Jasper decided sections 1, 2 and 4
**Canonical source of numeric values for runtime:** `content/economy.json` (`D-47`, created in `#37`).

---

## 1. Daily Energy Rule — No Hard Daily Cap (`D-59` — Settles `#12`)

- **No hard daily energy maximum (`MAX_DAILY_ENERGY = null` / uncapped).** Players earn Energy for every real-life daily task they complete without hitting an artificial daily ceiling.
- Unspent Energy still resets to `0` each day (**use it or lose it**, `D-09`, using the agreed daily reset rule).
- Only **Daily tasks** award Energy (`D-52`). Weekly tasks, monthly tasks, and quests award larger XP and unlock progress only (`0` Energy).
- **Anti-spam without a hard cap:** Each skill's finite tick-box daily task list (checked against anti-padding rules) plus the shared honesty feed (`D-11`) naturally bound daily Energy without penalizing a player who genuinely has a huge active day (e.g., running + tennis + cooking + survival).
- **Pricing benchmark & `×5` whole-number scale (`D-10`, `#37`):** All Energy payouts and costs use the **`×5` whole-number scale** (`500` Energy = strong active benchmark day across multiple skills, NOT a hard earning cap), so `1` move = **`1` Energy** and `Run away` = **`2` Energy** with zero decimals and zero second counter. Daily Energy resets to `0` every morning (`0` welcome gift — earn it, `D-09`).
- **The server uses this scale everywhere:** every price and every task reward comes from [`content/economy.json`](../../content/economy.json) (`#37`, `#502`).
- **Scope note:** What each task pays is in section 3; all unit economics (`#37`, folding in `#62` and `#151`) live canonically in [`content/economy.json`](../../content/economy.json).

### 1.1 Single Economy File & Season 1 Unit Economics (`#37`, `D-47`)

Decision log: `docs/decisions/2026-12-27-energy-prices-and-5x-scale.md`. Calibrated to Round `#359`'s **2–3 month Season 1** with **zero quiet steps** (`50` open-ground fights or `100` wild-growth fights per `500` Energy) and **rarer catches** (`1 in 3` down to `1 in 5–6`). Every single cost sits well below `500` Energy (`D-10`) and is stored as a named setting in [`content/economy.json`](../../content/economy.json) for post-playtest tuning (`#137`).

| Action / Setting | `content/economy.json` Key | Season 1 Value (`×5`) | Share of `500` Benchmark / Trade-off Rationale |
| :--- | :--- | :---: | :--- |
| **Daily earning cap / Reset / Welcome** | `energyScale.*` | `null` / `0` / `0` | Uncapped (`D-59`); resets to `0` daily, no welcome gift (`D-09`). What a day pays differs per skill and per task (section 3), and doing several skills pays the most. |
| **Walk 1 tile** | `energyCosts.walkStep` | **`1` Energy** | `1` move = `1` Energy (`0` quiet steps → `10` Energy/fight on Open ground/Shallow water 10%, `5` Energy/fight in Wild growth 20%). |
| **Run away (flee)** | `energyCosts.runAway` | **`2` Energy** | Exact `2×` move cost (`D-67`, Round `#359`). |
| **Wild PvE battle** | `energyCosts.wildBattle` | **`0` Energy** | FREE beyond the steps that started it (`D-44`). |
| **Fast travel** | `energyCosts.fastTravelPerMap` / `fastTravelMin` | **`5` / map** (`5` min) | 3x cheaper than walking a 15-tile map (`D-69`). From Start (`1,1/1,1`): Start -> Boss (`region-2` `0,1/0,1`, `4` maps) = `20`; Start -> Region 3 (`locked-region` `0,0/*`, `3-5` maps via 8-direction `mapsAway()`) = `15-25` (`15` to entrance map `(1,2)`, `20` to mid maps, `25` to the far row). |
| **Capture boosts (up to 3, additive)** | `energyCosts.captureBoosts` | **`[15, 30, 55]`** | Cumulative totals: **`15` / `45` / `100`**. Tempting under rarer catches (`1` boost ≈ 2 fights, `2` boosts ≈ 1 egg, `3` boosts = `20%` of `500` — two all-in throws still leave `60%` of a strong day). |
| **Breeding (1 egg)** | `energyCosts.breedingEgg` | **`50` Energy** | **`5` open-ground fights** or **`10` wild-growth fights** (about `6` when travelling around) — fixes Round `#359`'s lopsided 10+-fight egg price so breeding vs. fighting/catching is a real choice. All 5 nests = `250` (`50%` of `500`). |
| **Boss attempt (win or lose)** | `energyCosts.bossAttempt` | **`75` Energy** | Unlimited paid tries before first win, `1/day` after first win (settled in Justin's 2026-12-28 boss daily-limit decision). From Start to Boss map (`0,1/0,1`, main entrance `(7,7)` to boss tile `(7,5)` = `2` steps): 3 pre-kill tries = `20` travel + `225` entry (`3 x 75`) + `6` minimum approach steps (`3 x 2`) = **`251` Energy** (up to `265` on side-entrance loss wake-ups; ~70% win odds at 1-in-3), about half of the `500` benchmark. Post-kill `1/day` visit = `20` travel + `2` approach steps + `75` entry = **`97` Energy** (`~19%` of `500`). |
| **PvP wager caps (`#62`)** | `pvpWagerCapPerMatch` / `pvpWagerCapPerDay` | **`100` / `250`** | `20%` per match (2 eggs at stake) / `50%` per day of `500` benchmark — fun stakes while capping daily energy funneling (`D-35`). |
| **Total-Level unlocks** | `totalLevelUnlocks.*` | **`40` / `60` / `100`** | Synced with `#36` (`PR #253`): Region 2 open Day 1; Breeding `40`, Rare Wilds `60`, Region 3 `100` + Boss win. |

### 1.2 What a day's energy buys (`#137`)

Decision: `docs/decisions/2026-12-28-the-economy-numbers-stay.md`. A whole season of 90 days was played by the computer with the real tasks, the real prices, the real catch chances and the real breeding rules. **No price changed.** It was played with the five skills as they were before `docs/decisions/2026-12-28-six-skills-and-three-month-goals.md`. With the tasks of section 3 now, three skills earn about 200 energy on a day they play instead of 260, because an average week asks for three runs and not five. The prices are to be checked again once these tasks are agreed.

- **500 energy is a yardstick for the prices, not an ordinary day.** On a day they play, somebody with three skills earns about 260. Nobody plays tennis or golf every day. Two skills give about 175, and one gives about 90.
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

Every real-world skill levels independently from **Level 1 to Level 99** (`D-08`). Total Level is the sum of all six skill levels (starting at **Total Level 6**).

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

*The two "days" columns and the times under "Pacing Philosophy" are plain sums at one flat speed, made before the tasks were written. With the tasks of section 3 a skill can go faster than that: level 46 to 48 after 90 days of average weeks. Section 3.11 has the checked numbers for the first 90 days. The curve itself has not changed.*

---

## 3. The six real-life skills (`#14`, `#76` to `#78`)

Decisions: `docs/decisions/2026-12-28-real-life-skills-work-like-osrs.md` for how a skill works, and `docs/decisions/2026-12-28-six-skills-and-three-month-goals.md` for the tasks below. **Each skill is built towards one goal for the first 3 months,** realistic for an average person:

| Skill | The goal | An average week |
| :--- | :--- | :--- |
| Running | Try a half marathon. Walking breaks are fine | 3 runs |
| Tennis | Play a real best-of-three match to the end | 1 practice, 2 times playing |
| Golf | Finish 18 holes with every shot counted | 2 practices, 1 time playing |
| Survival | Water, sleep, food and steps on 5 days of the week | 5 to 6 days |
| Cooking | Cook dinner from scratch for your people | 4 dinners, food ready for 3 days |
| Strength | 12 workouts in a month | 3 full body workouts, or 4 to 5 smaller ones |

The goal is the last quest of each skill (3.8). It opens at level 42, in week 10 or 11 of average weeks. The tasks are in `content/skills/`, one file for each skill. The amounts are in `content/economy.json`, under `taskRewards`. Quests are in 3.8.

### 3.1 The rules, the same for every skill

1. **Everyone starts at level 1.** Fitter players tick bigger tasks as they open, so they go faster.
2. **A task opens at its level in that skill and never goes away.** The easy ones keep paying forever. A half marathon, a marathon or a tournament is only ever extra. No level depends on one.
3. **One tick for each activity a day, and the biggest one counts.** Ticking 5 km after 1 km replaces the 1 km. It does not add to it. Every step of an activity is harder than the one before it. An activity can also split into **branches** side by side, like the three sizes of a workout (3.6b). Each branch has its own steps, and they share the one tick.
4. **Different activities add up.** A serve session and a singles match both count, if they are two separate things (3.9).
5. **You did it or you did not.** No scores, no serves to count, nothing to measure beyond the one plain fact in the task.
6. **Harder tasks pay more XP, and as much energy or more.** A later step of a branch never pays less energy than an earlier one. The easy tasks pay enough that nobody needs a hard day to be able to play.
7. **A full day does not pay the same in every skill.** It depends on what the tasks ask of you. Every amount sits in one block of the economy file.
8. **Some branches count only on so many days a week,** for what the body or the wallet cannot do every day, such as one race or two matches. When the week is full the task says when it opens again. Changing the tick of a day into another task of the same branch uses no second day, and removing it, or changing it into another branch, gives the day back.
9. **A smaller tick that is replaced is not a removed tick.** The same entry changes to the bigger task. The player gets the difference in XP, and in energy if the bigger task pays more. Energy is never taken back by it, and no region ever closes (`D-68`). An objection to it stays. A smaller task cannot be ticked after a bigger one.

### 3.2 Running

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Run | 1 | Ran 1 km | 105 | 115 |
| Run | 4 | Ran 2 km | 165 | 115 |
| Run | 8 | Ran 3 km | 245 | 115 |
| Run | 14 | Ran 5 km | 365 | 115 |
| Run | 21 | Ran 8 km | 500 | 115 |
| Run | 27 | Ran 10 km | 620 | 115 |
| Run | 32 | Ran 12 km | 720 | 115 |
| Run | 35 | Ran 15 km | 780 | 115 |
| Run | 39 | Ran 18 km | 860 | 115 |
| Run | 42 | Ran a half marathon | 920 | 115 |
| Run | 75 | Ran a marathon | 1570 | 115 |

- A distance can be one run or several on the same day. The half marathon (21 km) and the marathon (42 km) are in one go.
- A treadmill, run and walk in turns, and rolling in a wheelchair all count.
- Stretching is not a task, and strength exercises belong to Strength.

### 3.3 Tennis

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Practice | 1 | Wall or footwork practice, home is fine | 35 | 60 |
| Practice | 7 | Serve training, 30 minutes | 145 | 60 |
| Practice | 16 | Lesson or drills, 45 minutes | 210 | 60 |
| Practice | 27 | Tennis practice, 60 minutes | 285 | 60 |
| Practice | 40 | Tennis practice, 90 minutes | 380 | 60 |
| Play | 1 | Rallied with somebody | 185 | 55 |
| Play | 5 | Played one set | 235 | 55 |
| Play | 12 | Played a doubles match | 325 | 55 |
| Play | 20 | Played a singles match | 430 | 55 |
| Play | 29 | Played for 90 minutes | 545 | 55 |
| Play | 38 | Played a best-of-three match | 665 | 55 |
| Play | 48 | Played a club or league match | 795 | 55 |
| Play | 60 | Played in a tournament | 950 | 55 |

- Practice at home is at least 15 minutes: hitting against a wall, footwork, or swings without a ball. Rallying is at least 30 minutes with somebody. The 60 and 90 minutes can be any mix of serves, drills and rallies.
- A match is at least one full set. "Best of three" counts however it ends, so winning in two sets is not worse than winning in three.
- A club or league match is one that somebody organised, and so is a tournament. The size does not matter.

### 3.4 Golf

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Practice | 1 | Putting or chipping, home is fine | 45 | 60 |
| Practice | 5 | Went to the driving range | 170 | 60 |
| Practice | 13 | Short game practice, 30 minutes | 220 | 60 |
| Practice | 24 | Golf practice, 60 minutes | 285 | 60 |
| Practice | 37 | Golf practice, 90 minutes | 365 | 60 |
| Play | 1 | Played a few holes | 265 | 55 |
| Play | 8 | Played 6 holes or a short course | 340 | 55 |
| Play | 17 | Played 9 holes | 440 | 55 |
| Play | 25 | Played 9 holes and kept score | 530 | 55 |
| Play | 34 | Played 18 holes | 630 | 55 |
| Play | 42 | Played 18 holes and kept score | 715 | 55 |
| Play | 50 | Played 18 holes away from my usual course | 805 | 55 |
| Play | 60 | Played in a golf competition | 915 | 55 |

- Putting or chipping is at least 15 minutes, on a carpet if need be. The driving range is at least one bucket. A few holes means three or more. A short course can have any number of holes.
- The 30, 60 and 90 minutes of practice can be any mix, at home, at the range or on the course.
- A simulator counts for every task, and so does riding in a cart.
- "Away from my usual course" can be the same other course every time.

### 3.5 Survival

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Water | 1 | Drank 6 glasses of water | 15 | 30 |
| Water | 10 | Drank 8 glasses of water | 20 | 30 |
| Water | 26 | 8 glasses and no sugary drinks | 25 | 30 |
| Sleep | 1 | Slept 6 hours, naps count | 15 | 30 |
| Sleep | 8 | Slept 7 hours, naps count | 20 | 30 |
| Sleep | 22 | 7 hours, and to bed when I planned | 25 | 30 |
| Sleep | 36 | 7 hours, on time, no phone before | 30 | 30 |
| Food | 1 | Ate a proper meal | 15 | 25 |
| Food | 6 | A proper meal with fruit or vegetables | 20 | 25 |
| Food | 18 | Two meals with fruit or vegetables | 25 | 25 |
| Food | 32 | Two with vegetables, no fast food | 30 | 25 |
| Steps | 1 | Walked 5,000 steps | 15 | 30 |
| Steps | 14 | Walked 7,000 steps | 20 | 30 |
| Steps | 34 | Walked 10,000 steps | 25 | 30 |
| Steps | 50 | Walked 12,000 steps | 30 | 30 |

- **Every step contains the one before it.** "7 hours, and to bed when I planned" is both.
- **Water:** any normal glass, cup or bottle of about that size. Plain tea counts. **Nothing pays for more than 8 glasses.** If a doctor gives you a lower limit, reaching that limit counts as the 8 glasses.
- **Sleep:** all the sleep since your last day added up, naps included. It counts on the day you wake up. "When I planned" is the time you chose yourself, whatever that is. "No phone before" means the last 30 minutes.
- **Food:** what you ate over the day, whoever made it, but not the meal you tick under Cook that day (section 3.9). A proper meal is one that fills you, not a snack.
- **Steps:** what your phone or watch counted that day. Pushes count for somebody in a wheelchair. Steps from a run, a match or a round of golf you tick that day do not count again here. **Nothing pays for more than 12,000 steps,** so nobody has to overdo it.
- Tick the tasks with "no" at the end of your day. Tick the plain one earlier if you want the energy first. If the harder one pays more, you get the rest when you change it.

### 3.6 Cooking

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Cook | 1 | Cooked something simple | 65 | 85 |
| Cook | 4 | Cooked a one-pan meal | 75 | 85 |
| Cook | 9 | Cooked a hot meal with vegetables | 95 | 85 |
| Cook | 16 | Cooked a main and a side | 115 | 85 |
| Cook | 25 | A main and a side from scratch | 145 | 85 |
| Cook | 34 | From scratch, for two or two meals | 180 | 85 |
| Cook | 44 | Cooked three courses | 210 | 85 |
| Cook ahead | 1 | Prepared a meal for tomorrow | 25 | 30 |
| Cook ahead | 13 | Prepared food for two days | 35 | 30 |
| Cook ahead | 28 | Prepared food for three days | 55 | 30 |

- Cooking means making it yourself from ingredients, hot or cold. A rice cooker, microwave or camping stove is fine. Only warming up a ready meal is not cooking.
- "From scratch" means no ready-made sauce or mix.
- The "prepared" tasks are for other food than the meal you ticked under Cook. Leftovers are not a second task.

### 3.6b Strength

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Workout | 1 | Full body workout | 55 | 75 |
| Workout | 10 | Full body workout, 1 exercise better than last time | 95 | 75 |
| Workout | 24 | Full body workout, 2 exercises better than last time | 155 | 75 |
| Workout | 37 | Full body workout, 3 exercises better than last time | 210 | 75 |
| Workout | 1 | Push, pull or leg workout | 35 | 75 |
| Workout | 10 | Push, pull or leg workout, 1 exercise better than last time | 60 | 75 |
| Workout | 24 | Push, pull or leg workout, 2 exercises better than last time | 105 | 75 |
| Workout | 37 | Push, pull or leg workout, 3 exercises better than last time | 140 | 75 |
| Workout | 1 | One muscle group, like arms or chest | 25 | 75 |
| Workout | 10 | One muscle group, like arms or chest, 1 exercise better than last time | 40 | 75 |
| Workout | 24 | One muscle group, like arms or chest, 2 exercises better than last time | 70 | 75 |
| Workout | 37 | One muscle group, like arms or chest, 3 exercises better than last time | 95 | 75 |
| Push-ups | 1 | 10 push-ups | 15 | 20 |
| Push-ups | 5 | 20 push-ups | 20 | 20 |
| Push-ups | 12 | 30 push-ups | 25 | 20 |
| Push-ups | 21 | 50 push-ups | 35 | 20 |
| Push-ups | 31 | 75 push-ups | 45 | 20 |
| Push-ups | 42 | 100 push-ups | 60 | 20 |
| Pull-ups | 1 | 5 pull-ups or rows | 15 | 20 |
| Pull-ups | 8 | 10 pull-ups or rows | 20 | 20 |
| Pull-ups | 17 | 15 pull-ups or rows | 30 | 20 |
| Pull-ups | 27 | 20 pull-ups or rows | 40 | 20 |
| Pull-ups | 38 | 30 pull-ups or rows | 55 | 20 |

- **A workout comes in three sizes, and you tick one a day.** Full body pays the most, then a push, pull or leg day, then one muscle group. Three full body workouts a week and four or five smaller ones bring you to the same level.
- **Weights or your own body, at a gym or at home.** Nobody writes down kilos, sets or repetitions.
- **"Better than last time"** is one exercise with one more repetition, a bit more weight or a cleaner try than the last time you did it. You are the judge.
- **Push-ups and pull-ups are their own activities.** They can be spread over the day. On your knees, against a wall, seated, or as rows under a table all count. The ones inside a workout do not count again (3.9).

### 3.7 Weekly and monthly tasks

The same for every skill, except that **6 days this week is only for Survival and Cooking**. Running, tennis, golf and strength stop at 5, so rest never costs XP. They pay **XP only** (`D-52`). Any daily task of that skill makes the day count, so 10 push-ups or a meal prepared for tomorrow is enough, unless the goal says otherwise.

| Rhythm | Opens at level | Task | XP |
| :--- | :---: | :--- | :---: |
| Weekly | 1 | 3 days this week | 125 |
| Weekly | 12 | 4 days this week | 175 |
| Weekly | 22 | 5 days this week | 180 |
| Weekly | 32 | 6 days this week | 250 |
| Monthly | 1 | 12 days this month | 400 |
| Monthly | 18 | 18 days this month | 350 |

These do add up: a week of 5 days pays the 3, 4 and 5 day tasks that are open. **None of them asks for seven days,** so there is always a rest day. **A week starts on Monday and a month on the 1st** (Justin, 28 December, `#89`), at each player's own reset time (`D-78`).

**A goal can ask for something certain,** such as 8 hours of sleep on 5 days. Then only days with one of those tasks count, and every harder step of it counts too. Goals may ask for a different number of days in each skill.

The player ticks them like any other task. The server counts the days and refuses the tick until there are enough. If removing a daily task leaves too few days, the weekly or monthly tick goes with it. Changing a day into a bigger task never takes away a goal that was ticked already. The server names those before the player confirms, so the screen can warn them.

### 3.8 Quests (`#16`, `#84`)

Decision: `docs/decisions/2026-12-28-quests-are-one-time-firsts-no-perks-in-v1.md`. 30 real-life firsts, five for each skill. The last one of each skill is its goal for the season. They are in `content/quests/`, and their XP is in `content/economy.json`, under `questRewards`.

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
| 42 | First half marathon | 21 km in one go. Walking breaks are fine. | 300 |

**Tennis**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First practice in a new place | Any wall, park, yard or court where you had never practised. No court is needed. | 40 |
| 8 | First set against somebody | One set, to the end. Winning does not matter. Any flat ground counts, with a rope or a line as the net. | 60 |
| 20 | First match against somebody new | At least one person on the other side you had never played. | 80 |
| 33 | First match on a new court | Any place where you had never played a match. It does not have to be a real court. | 200 |
| 42 | First best-of-three singles match | Played to the end, on any flat ground. Winning does not matter. | 300 |

**Golf**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First game of mini golf | A course, or one you build at home out of cups and books. At least six holes. | 40 |
| 8 | First round in a new place | At least 6 holes somewhere you had never played: a course, a course on a simulator, or holes you set out yourself. | 60 |
| 18 | First 9 holes | On one day. A simulator, a short course or holes you set out yourself all count. | 80 |
| 33 | First par | Any hole, on a course or a simulator. On holes you set out yourself, par is three shots. Better than par counts too. | 200 |
| 42 | First full round with a score | 18 holes, every shot counted. A simulator or holes you set out yourself count. | 300 |

**Survival**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First visit to a park, beach or forest | At least half an hour, at any time of the day or night. Sitting there counts. | 40 |
| 10 | First new fruit or vegetable | One you had never eaten, or not for a year. Fresh, frozen or from a tin. | 60 |
| 18 | First check-up | Any doctor, nurse, dentist or optician, also a free one. Only that you went counts, never what they said, and you do not have to say which. | 80 |
| 33 | First two days in a row without sugary drinks | Any two days. Tick it at the end of the second one. A drink you need for your health does not break it. | 200 |
| 42 | First week with all four on 5 days | Water, sleep, food and steps. The week it opens in counts. | 300 |

**Cooking**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First family recipe | A dish somebody in your family or a friend taught you or told you about. | 40 |
| 10 | First thing baked | Bread, cake, a pie or anything like it. A pan, a rice cooker or a steamer will do. | 60 |
| 18 | First meal cooked for somebody else | They eat it with you, or you bring it to them. Family you live with counts. | 80 |
| 33 | First whole day of home cooking | Everything you ate that day you made yourself. One meal is enough if you are fasting. Leftovers you cooked count. | 200 |
| 42 | First dinner from scratch for your people | A main, a side and something sweet. You can bring it to them. | 300 |

**Strength**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First time doing a new exercise | Any exercise you had never done. | 40 |
| 8 | First workout with somebody | In the same room or on the phone. | 60 |
| 20 | First workout in a new place | A park, a gym or a hotel room. | 80 |
| 35 | First pull-up on your own | If you already could: 3 more than ever before. | 200 |
| 42 | First month with 12 workouts | Any workout counts, big or small. The month it opens in counts. | 300 |

**No perks in version 1.** A perk would be a lasting bonus for the player, such as cheaper travel. Version 1 has none (Justin, 28 December). This is not about the special effects of creature classes, such as burn. Those stay.

### 3.9 One thing is never ticked twice

- **The serves inside a match are not serve training,** and putting during a round is not putting practice. Practice is its own session.
- **One meal never counts in both Cooking and Survival.** The meal you tick under Cook is not also your meal, fruit or vegetables under Food. Anything else you ate that day is. The "no fast food" task looks at your whole day, and also needs other meals than the one you ticked under Cook.
- **Cooking for two meals and preparing tomorrow's meal** need two different dishes.
- **Steps are walking.** Steps from a run, a match or a round you already ticked do not count for Survival too.
- **Push-ups and pull-ups inside a workout** are part of the workout. Ticking them as well needs other ones.
- **Strength exercises belong to Strength only,** also after a run, tennis or golf.

### 3.10 It has to work for everyone

| Who | How it works for them |
| :--- | :--- |
| Night shifts, small children, broken nights | Sleep is counted whenever it is, naps included. No task names an hour of the clock. |
| No court, no course, bad weather | Tennis and Golf each have a home task from level 1 that pays energy as well. Treadmills and simulators count. Every quest of the two can be done without a real court or course too. |
| Living alone | "For two **or two meals**". If you cook everything yourself, tick one meal under Cook and another one under Food. In the quests, somebody can come along on the phone, and you can bring a meal to them. |
| Fasting, or eating once a day | One proper meal is enough, at any hour: before dawn, or after sunset. If you eat only one meal and cook it yourself, tick it in one of the two skills. Water after sunset counts for the day it falls in. |
| Injured, ill or on a rest day | Practice at home counts, and one muscle group you can still train does too. There are no streaks. A missed day costs that day and nothing more. |
| Using a wheelchair | Rolling the distance counts as running it. |
| Somebody else cooks | Food in Survival still counts. |
| Food and health | Nothing is about weight or calories. Whatever you take for your health never breaks a "no" task. |
| Already very fit | On day 1 a 10 km run is ticked as "Ran 1 km". The 10 km task opens at level 27, after about six weeks of three runs a week, sooner for somebody who runs more often. |

### 3.11 The balance check

A golf round pays more than a glass of water, because people play it once a week and drink every day. So the XP follows how often people really do each thing in the average week at the top of section 3. With that, all six skills climb at about the same speed.

The computer played 900 seasons for each level below and 300 for each day something opens, with the real tasks and the real limits. The days of the week are drawn anew every week, and the season starts on any day in January. Weekly and monthly tasks are ticked as soon as there are enough days. "80%" means that one whole day in five is missed. The player sometimes does a smaller task than the biggest open one.

**Level in one skill after this many days.** Each box says: average weeks / 80% of the days / 60% of the days.

| Skill | 7 | 14 | 28 | 42 | 60 | 90 | The goal opens on day |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Running | 7 / 5 / 4 | 11 / 9 / 7 | 20 / 16 / 12 | 28 / 22 / 17 | 37 / 29 / 23 | 48 / 40 / 31 | 71 |
| Tennis | 7 / 6 / 5 | 12 / 10 / 8 | 21 / 17 / 13 | 28 / 23 / 18 | 36 / 29 / 24 | 46 / 39 / 31 | 75 |
| Golf | 8 / 6 / 5 | 14 / 11 / 8 | 22 / 18 / 14 | 29 / 24 / 19 | 36 / 30 / 24 | 46 / 39 / 32 | 76 |
| Survival | 8 / 7 / 6 | 14 / 12 / 9 | 24 / 20 / 17 | 30 / 27 / 22 | 38 / 34 / 28 | 48 / 44 / 36 | 69 |
| Cooking | 8 / 6 / 5 | 13 / 10 / 8 | 22 / 19 / 14 | 30 / 25 / 19 | 38 / 32 / 25 | 48 / 41 / 32 | 71 |
| Strength | 7 / 6 / 4 | 11 / 9 / 7 | 20 / 17 / 13 | 28 / 23 / 18 | 36 / 31 / 23 | 46 / 40 / 31 | 77 |

**The day something opens** (section 4). In brackets: somebody who always does the biggest open task. Two skills are Running and Survival, the third is Strength, and the fourth Cooking.

| Player | Breeding (40) | Rare creatures (60) | Region 3 (100, and the boss) |
| :--- | :---: | :---: | :---: |
| 6 skills, average weeks | 7 (7) | 11 (11) | 20 (19) |
| 6 skills at 80% | 8 (8) | 14 (13) | 26 (24) |
| 4 skills at 80% | 13 (13) | 21 (20) | 43 (39) |
| 3 skills, average weeks | 14 (13) | 24 (22) | 50 (44) |
| 3 skills at 80% | 18 (17) | 30 (28) | 62 (55) |
| 3 skills at 60% | 23 (22) | 41 (37) | 88 (76) |
| 2 skills, average weeks | 22 (19) | 40 (34) | 89 (72) |
| 2 skills at 80% | 28 (24) | 50 (43) | after 90 (90) |
| 1 skill, average weeks | 55 (43) | after 90 (76) | after 90 |
| 1 skill at 80% | 74 (56) | after 90 | after 90 |

- **A second skill matters most.** It opens breeding in less than half the time, because the first levels of any skill are quick.
- **Missing a day in five puts the goal just out of reach** in most skills: it opens after day 90. The big try is still there in season 2, and nothing else depends on it.
- **Three skills reach region 3 later than before,** around day 50 to 62 instead of 43, because an average week is easier than the full weeks the old check assumed.
- **Small tasks count for a lot.** Doing only the smallest task every time brings a skill to level 31 to 45 in 90 days, against 46 to 48.
- **Running gains the most from going all out.** Always the longest open distance is level 61 after 90 days. Nobody runs a half marathon three times a week, so no real player gets there.
- Quests are not in these numbers. **Beyond 90 days is not checked.**

### 3.12 Checked for abuse

- **Splitting:** one tick for each activity a day, so two short runs pay once.
- **Almost no effort:** the smallest tasks pay the least XP and have a minimum. They pay enough energy to play, which is the price of rule 6.
- **A little of everything:** only the small home tasks of five skills, every single day: the wall, putting, a meal for tomorrow, push-ups, pull-ups and Survival. It pays about 305 energy and opens region 3 around day 27. Three skills done seriously get there around day 50, so five easy habits every day are still quick, but nobody misses a day in this check. The first practice step of golf and tennis can be done at home in a few minutes, so it keeps the XP it has in the game today (45 and 35). Putting every day brings golf to level 41 after 90 days, below an average golfer's 46.
- **Needs somebody to judge:** no. Each is a plain fact, and the others can object in the feed (`D-11`).
- **Ticking a "no" task too early:** if you break it later that day, you remove the tick yourself, like any other.
- **The content check** (`npm run validate:content`) refuses an activity without a level 1 task, a later daily task that does not pay more XP than the earlier ones of its branch or pays less energy, tasks of one branch with a different number of days a week, a goal that counts a task of another skill, skips a harder step or can never be reached, energy on a weekly or monthly task, and a task without a reward or a reward without a task. For quests it refuses a skill without a level 1 quest, a later quest that does not pay more XP, any energy, an id that a task already has, and a quest without a reward or a reward without a quest.

## 4. Season 1 Total-Level Unlocks (Settles `#36`)

Decision log: `docs/decisions/2026-12-27-total-level-unlocks.md` (replaces the provisional placeholder `50` in `D-66`). Calibrated to Round `#359`'s **2–3 month Season 1 timeline** (`docs/meetings/2026-12-27-merge-review-round-359.md` §1). Exact numbers live as named tunable settings in `content/economy.json` (`D-47`, `#37`).

### 4.1 Always Open on Day 1 (Total Level `6`)
- **Starter creature, Regions 1 AND 2** (Region 2 has **zero** Total-Level or Energy gate — walkable from Day 1), **wild battles, capture, live PvP, wagers, and tournaments** are open immediately so family members can explore and battle together from minute one.

### 4.2 Season 1 Unlock Ladder (Total Level `6 → 594` across 6 skills × Lv 1–99)

*The days below come from the check in section 3.11 (`#137`), without quests. The one- and two-skill players are there too. **The unlock levels themselves have not changed.** All of them are named settings that can be tuned after playing.*

| Milestone | Requirement | Round `#359` Target | 4 skills at 80% | 3 skills at 80% | 3 skills at 60% | 6 skills, average weeks | What Opens |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Launch Play** | **Total Level `6`** | **Day 1** | Day 1 | Day 1 | Day 1 | Day 1 | Starter creature, **Regions 1 & 2** (zero gate), wild fights, captures, live PvP, wagers, tournaments. |
| **Breeding** | **Total Level `40`** | **Weeks 1–2** *(Days 7–11)* | Day 13 | Day 18 | Day 23 | Day 7 | Breeding nests (5 slots) & egg hatching (`#56`) once player owns 2+ creatures (`D-30`). |
| **Rare Wild Creatures** | **Total Level `60`** | **Weeks 2–3** *(Days 14–19)* | Day 21 | Day 30 | Day 41 | Day 11 | Wild creatures carrying rare genes (`D-28`) begin appearing — **total-level locked even inside Region 2** (12 Region-2 rare skills; boss escorts remain governed by `D-63`). |
| **Region 3 + Boss + Ultra-Rare Skills** | **Total Level `100` + Region 2 Boss Win** | **~1.5 months** *(Days 38–48)* | Day 43 | Day 62 | Day 88 | Day 20 | Unlocks Region 3 (inside the volcano) & its 18 Region-3-exclusive rare/ultra-rare skills (`2026-12-27-encounter-tables.md`). Any level may challenge Region 2's fixed visible Boss (`D-66`, ~1-in-3 win rate for a good team), but Region 3 requires **both** the Boss win and Total Level `100`. |

Four skills at 80%, and three skills with average weeks, are close to the group's timeline: breeding at the end of week 2, rare creatures in week 3 or 4, and region 3 in week 7 or 8. Three skills at 80% are later than it: region 3 in week 9.

### 4.3 Total level by day

| Player | Day 1 | Day 7 | Day 14 | Day 21 | Day 42 | Day 60 | Day 90 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 skill at 80% | 7 | 10 | 14 | 18 | 27 | 35 | 45 |
| 2 skills at 80% | 7 | 16 | 25 | 33 | 53 | 68 | 88 |
| 3 skills at 60% | 7 | 17 | 27 | 36 | 60 | 77 | 102 |
| 3 skills at 80% | 8 | 21 | 33 | 46 | 75 | 98 | 127 |
| 4 skills at 80% | 8 | 26 | 42 | 60 | 99 | 128 | 167 |
| 6 skills, average weeks | 11 | 44 | 75 | 103 | 171 | 220 | 283 |

*Averages of many tries, so a day more or less than the table above is normal.*

*Note on post-Season-1 runway:* After the Month 3 Final Tournament, nothing resets (`docs/meetings/2026-12-27-merge-review-round-359.md` §1). Later regions (Regions 4–9) follow the same Boss + Total Level pattern across `TL 140 → 400+` as future content patches ship.

### 4.4 Dropping Below an Unlock Level (`D-14`, `D-68`)
- If removing a disputed or mistaken task drops a player's Total Level below an unlock threshold, that unlock **pauses** cleanly until Total Level climbs back up.
- Nothing is deleted: existing creatures stay, eggs stay in nests with hatch timers paused, and a player standing inside a newly locked region is moved free of charge **to the entrance of the closest map they are still allowed on** (`D-68`), with that region staying closed for **1 day** (`docs/decisions/2026-12-27-region-penalty-is-a-1-day-closure.md`).

### 4.5 Anti-Padding & Rule Check (`CLAUDE.md` Rule 4)
- **Padding:** False ticks are policed by the shared activity feed, 1-day objections, 30-day disputed percentage, self-removal soft lock, and 1-day region closure penalty (`D-11`, `D-14`, `D-68`).
- **Double counting:** Locked regions check two independent conditions (Region 2 Boss win AND Total Level `100`); neither feeds the other.
- **Judgement calls:** None — the server compares plain numbers.
- **More than V1 needs:** No — sets exact Season 1 thresholds for three systems already in V1 scope.
