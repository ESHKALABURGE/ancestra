# Real-World Economy & Progression Design (`docs/design/economy.md`)

**Owner:** Justin (`@justincimafranca10`), since 28 December. Jasper decided sections 1, 2 and 4
**Canonical source of numeric values for runtime:** `content/economy.json` (`D-47`, created in `#37`).

---

## 1. Daily Energy Rule — No Hard Daily Cap (`D-59` — Settles `#12`)

- **No hard daily energy maximum (`MAX_DAILY_ENERGY = null` / uncapped).** Players earn Energy for every real-life daily task they complete without hitting an artificial daily ceiling.
- **Energy lasts until the end of the next day** (`docs/decisions/2027-01-01-energy-lasts-two-days.md`, which replaces use it or lose it in `D-09`). What is left of yesterday's is spent first and ends at the next reset. The header says how much ends and when.
- **Energy won in a match is as old as yesterday's,** so it ends at the next reset. Otherwise two players could pass it to each other and keep it for ever.
- Only **Daily tasks** award Energy (`D-52`). Weekly tasks, monthly tasks, and quests award larger XP and unlock progress only (`0` Energy).
- **Anti-spam without a hard cap:** Each skill's finite tick-box daily task list (checked against anti-padding rules) plus the shared honesty feed (`D-11`) naturally bound daily Energy without penalizing a player who genuinely has a huge active day (e.g., running + tennis + cooking + survival).
- **Pricing benchmark & `×5` whole-number scale (`D-10`, `#37`):** All Energy payouts and costs use the **`×5` whole-number scale** (`500` Energy is the yardstick the prices were set against. It is neither a typical day nor an earning cap: an average day with all six skills brings about 425, see 1.2), so `1` move = **`1` Energy** and `Run away` = **`2` Energy** with zero decimals and zero second counter. There is no welcome gift: earn it (`D-09`).
- **The server uses this scale everywhere:** every price and every task reward comes from [`content/economy.json`](../../content/economy.json) (`#37`, `#502`).
- **Scope note:** What each task pays is in section 3; all unit economics (`#37`, folding in `#62` and `#151`) live canonically in [`content/economy.json`](../../content/economy.json).

### 1.1 Single Economy File & Season 1 Unit Economics (`#37`, `D-47`)

Decision log: `docs/decisions/2026-12-27-energy-prices-and-5x-scale.md`. Calibrated to Round `#359`'s **2–3 month Season 1** with **zero quiet steps** (`50` open-ground fights or `100` wild-growth fights per `500` Energy) and **rarer catches** (`1 in 3` down to `1 in 5–6`). Every single cost sits well below `500` Energy (`D-10`) and is stored as a named setting in [`content/economy.json`](../../content/economy.json) for post-playtest tuning (`#137`).

| Action / Setting | `content/economy.json` Key | Season 1 Value (`×5`) | Share of `500` Benchmark / Trade-off Rationale |
| :--- | :--- | :---: | :--- |
| **Daily earning cap / Reset / Welcome** | `energyScale.*` | `null` / `0` / `0` | Uncapped (`D-59`); lasts until the end of the next day, no welcome gift (`D-09`). What a day pays differs per skill and per task (section 3), and doing several skills pays the most. |
| **Walk 1 tile** | `energyCosts.walkStep` | **`1` Energy** | `1` move = `1` Energy (`0` quiet steps → `10` Energy/fight on Open ground/Shallow water 10%, `5` Energy/fight in Wild growth 20%). |
| **Run away (flee)** | `energyCosts.runAway` | **`2` Energy** | Exact `2×` move cost (`D-67`, Round `#359`). |
| **Wild PvE battle** | `energyCosts.wildBattle` | **`0` Energy** | FREE beyond the steps that started it (`D-44`). |
| **Fast travel** | `energyCosts.fastTravelPerMap` / `fastTravelMin` | **`5` / map** (`5` min) | 3x cheaper than walking a 15-tile map (`D-69`). From Start (`1,1/1,1`): Start -> Boss (`region-2` `0,1/0,1`, `4` maps) = `20`; Start -> Region 3 (`locked-region` `0,0/*`, `3-5` maps via 8-direction `mapsAway()`) = `15-25` (`15` to entrance map `(1,2)`, `20` to mid maps, `25` to the far row). |
| **One try to catch** | `energyCosts.captureTry` | **`5`** and up | `5` for any creature, plus `10` for each rare skill the player can see (`docs/design/capture.md` section 7). What it does to a season is in 1.3. |
| **Capture boosts (up to 3, additive, on top of the try)** | `energyCosts.captureBoosts` | **`[15, 30, 55]`** | Cumulative totals: **`15` / `45` / `100`**. Tempting under rarer catches (`1` boost ≈ 2 fights, `2` boosts ≈ 1 egg, `3` boosts = `20%` of `500` — two all-in throws still leave `60%` of a strong day). |
| **Breeding (1 egg)** | `energyCosts.breedingEgg` | **`50` Energy** | **`5` open-ground fights** or **`10` wild-growth fights** (about `6` when travelling around) — fixes Round `#359`'s lopsided 10+-fight egg price so breeding vs. fighting/catching is a real choice. All 5 nests = `250` (`50%` of `500`). |
| **Boss attempt (win or lose)** | `energyCosts.bossAttempt` | **`75` Energy** | Unlimited paid tries before first win, `1/day` after first win (settled in Justin's 2026-12-28 boss daily-limit decision). From Start to Boss map (`0,1/0,1`, main entrance `(7,7)` to boss tile `(7,5)` = `2` steps): 3 pre-kill tries = `20` travel + `225` entry (`3 x 75`) + `6` minimum approach steps (`3 x 2`) = **`251` Energy** (up to `265` on side-entrance loss wake-ups; ~70% win odds at 1-in-3), about half of the `500` benchmark. Post-kill `1/day` visit = `20` travel + `2` approach steps + `75` entry = **`97` Energy** (`~19%` of `500`). |
| **PvP wager caps (`#62`)** | `pvpWagerCapPerMatch` / `pvpWagerCapPerDay` | **`100` / `250`** | `20%` per match (2 eggs at stake) / `50%` per day of `500` benchmark — fun stakes while capping daily energy funneling (`D-35`). |
| **Total-Level unlocks** | `totalLevelUnlocks.*` | **`25` / `35`, `50` / `60` / `65` / `70`** | Region 2 is open on day 1. Breeding `25`, rare wild creatures of region 2 `35` and `50`, region 3 `60` and a win over the boss, the awakened boss `65`, the last rare creatures `70`. |

### 1.2 What a day's energy buys (`#137`)

Decision: `docs/decisions/2026-12-28-the-economy-numbers-stay.md`. A whole season of 90 days was played by the computer with the real tasks, the real prices, the real catch chances and the real breeding rules. **No price changed.** It was played with the five skills as they were before `docs/decisions/2026-12-28-six-skills-and-three-month-goals.md`. The tables on fights and prices below are from that check, and are to be played again once the new tasks are agreed.

**How long a day of energy lasts with the six skills.** What each activity pays is fitted to minutes of play: Survival and Running together give 20 to 30 minutes a day, one or two more skills give more, and doing everything gives 60 to 90.

| What somebody does, in average weeks | Energy a day | Minutes of play a day |
| :--- | :---: | :---: |
| Survival | 145 | 21 |
| Survival and Running | 195 | 26 |
| One more skill (Strength) | 260 | 34 |
| Two more (Strength and Cooking) | 320 | 41 |
| All six | 425 | 54 |
| All six, in big weeks | 625 | 84 |

These are from before water went from 40 to 100 energy: a day with the 8 glasses now brings 60 more. Push-ups and pull-ups went up on the same day, which is not in the lines with Strength either. They are also from before every try to catch cost energy. With it, play is a little shorter: see 1.3. They are averages over 90 days, days without a tick included, with the real maps, prices and nests. The minutes are guesses until we have played: 2 for a fight, 5 for a boss try, 1 for an egg and a second for a step. Survival counts the most because it can be done every day. **Someone who does more real-life things plays longer, and there is still no daily limit.**

- **500 energy is a yardstick for the prices, not an ordinary day.** Only all six skills in a big week bring more than that. Nobody plays tennis or golf every day.
- **A fight takes about 2 minutes** by hand, at 6 seconds for each of the player's turns and 3 for each of the others. That is a guess to check when we play.

**Fights on a day somebody plays,** as an average over the season, with the five skills as they were before:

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

### 1.3 What a try to catch does to a season (`#587`)

**Since 2 January 2027 new skills add nothing** (`docs/decisions/2027-01-02-an-ordinary-catch-costs-five.md`), so an ordinary try is 5 instead of 10 or 15. The table was played with the older prices. With the number of tries in it, the change saves at most about a tenth of a season's energy.

Decision: `docs/decisions/2026-12-29-every-capture-try-costs-energy.md`. 100 seasons of 90 days for each row, in average weeks, with the real maps, tasks, wild creatures, catch chances and prices. **Before**, a try was free, so the player tries everything. **After**, they leave a creature that has nothing new and nothing rare. Three skills are Survival, Running and Strength.

| Player | | Creatures tried | Caught | Energy for catching, of all energy | Energy for each catch | Breeding opens on day | Eggs | Fights | Minutes a day |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 skill | before | 1,231 | 533 | 27% | 6 | 55 | 27 | 820 | 21 |
| | after | 130 | 58 | 20% | 45 | 55 | 34 | 869 | 22 |
| 3 skills | before | 1,910 | 807 | 23% | 7 | 13 | 107 | 1,270 | 34 |
| | after | 268 | 115 | 34% | 68 | 13 | 96 | 1,077 | 28 |
| 6 skills | before | 3,050 | 1,277 | 23% | 7 | 6 | 189 | 2,025 | 54 |
| | after | 403 | 165 | 33% | 77 | 6 | 166 | 1,733 | 46 |

- **Far fewer creatures are caught, and the collection fills almost as fast.** Before, most catches were copies. After 30 days a player with three skills has 122 different skills instead of 124. The first week is slower: 80 instead of 103.
- **The first two catches still come on day 1 or 2.** The first try costs about 15.
- **Breeding opens on the same day,** because the total level decides that, not the number of creatures.
- **With three or six skills there is about 15% less play a day,** if the player buys as many boosts as before. With half as many it is about 8% less: 31 and 50 minutes.
- **Still trying everything is the bad deal.** It takes half of all energy, and play drops to 14, 22 and 36 minutes a day.
- A dearer rare skill (15) and 5 for every single new skill were tried too. Both cost a little more play, and the second made the first catch cost almost 30.
- **What is a guess:** that a player has seen about half of a creature's skills after the fight, that 92 of 100 fights are won, and how often somebody boosts. Region 3 and catches at the boss are not in it.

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

*The two "days" columns and the times under "Pacing Philosophy" are plain sums at one flat speed, made before the tasks were written. With the tasks of section 3 a skill can go faster than that: level 41 to 47 after 90 days of average weeks. Section 3.11 has the checked numbers for the first 90 days. The curve itself has not changed.*

---

## 3. The six real-life skills (`#14`, `#76` to `#78`)

Decisions: `docs/decisions/2026-12-28-real-life-skills-work-like-osrs.md` for how a skill works, and `docs/decisions/2026-12-28-six-skills-and-three-month-goals.md` for the tasks below. **Each skill is built towards one goal for the first 3 months,** realistic for an average person:

| Skill | The goal | Opens at level | An average week |
| :--- | :--- | :---: | :--- |
| Running | First half marathon. Walking breaks are fine | 40 | 3 runs, one of them long |
| Tennis | Win a singles tournament in the next class up | 35 | 2 trainings, 1 match, jump rope |
| Golf | 3 rounds under 90 in one month | 30 | 1 time at the range, 1 time putting, 1 round |
| Survival | A week with all four: sleep, water, steps and healthy food | 20 | Most days |
| Cooking | A week without takeout | 20 | 4 days of cooking |
| Strength | 12 workouts in a month | 20 | 3 full body workouts, or 4 to 5 smaller ones |

The goal is the last quest of each skill and is marked `goal` in its file (3.8). The three at level 20 open in week 4 of average weeks, so there is time to work on them. Golf opens at level 30, in week 7. Tennis opens at level 35, in week 8, right after "Reached a singles final", and a win from earlier in the season counts too, because tournaments are rare. The half marathon opens at level 40, in week 10, because the long runs have to come first. The tasks are in `content/skills/`, one file for each skill. The amounts are in `content/economy.json`, under `taskRewards`. Quests are in 3.8.

**Why the numbers look like this:**

- **Tasks and goals open at level 1, 5, 10, 15, 20 and so on.** That is easy to remember, and there is always a next one to look forward to.
- **Harder steps pay more XP, and more energy too.** So the bigger step is worth it on the day itself, and not only for the level.
- **Energy is fitted to minutes of play,** and XP to how fast a skill climbs. That is why the two do not go up together from one skill to the next (1.2).
- **Keeping it up pays the most.** The first weekly goal of a skill is 300 XP, more than almost any single task of the first weeks. In average weeks, the weekly and monthly goals bring 30% of all XP in Running and about half in Tennis, Survival and Cooking.
- **What not everybody can do as often has a limit a week:** matches, tournaments, rounds, races, long runs, hills and a lesson with a coach. Somebody with a club, a coach or more money cannot run away from the rest. Each kind of dish has a limit too, so cooking something different pays.

### 3.1 The rules, the same for every skill

1. **Everyone starts at level 1.** Fitter players tick bigger tasks as they open, so they go faster.
2. **A task opens at its level in that skill and never goes away.** The easy ones keep paying forever. A half marathon, a marathon or a race is only ever extra. No level depends on one. A daily task that opened with today's XP can be ticked from the next day on. Weekly and monthly goals do not wait (`docs/decisions/2026-12-29-what-opened-today-waits.md`).
3. **One tick for each activity a day, and the biggest one counts.** Ticking 5 km after 1 km replaces the 1 km. It does not add to it. Every step of an activity is harder than the one before it. An activity can also split into **branches** side by side, like an easy run, a long run and a race, or the three sizes of a workout (3.6b). Each branch has its own steps, and they share the one tick.
4. **Different activities add up.** Serve practice and a match both count, if they are two separate things (3.9).
5. **You did it or you did not.** No serves to count, nothing to measure beyond the one plain fact in the task. A round of golf under 90 is such a fact, because everybody who plays keeps that score anyway.
6. **Harder tasks pay more XP, and as much energy or more.** A later step of a branch never pays less energy than an earlier one. The easy tasks pay enough that nobody needs a hard day to be able to play.
7. **A full day does not pay the same in every skill.** It depends on what the tasks ask of you, and on how often people really do them: a round of golf once a week pays more than a night of sleep. Every amount sits in one block of the economy file.
8. **Some branches count only on so many days a week,** for what the body or the wallet cannot do every day, such as one race or two matches. When the week is full the task says when it opens again. Changing the tick of a day into another task of the same branch uses no second day, and removing it, or changing it into another branch, gives the day back.
9. **A smaller tick that is replaced is not a removed tick.** The same entry changes to the bigger task. The player gets the difference in XP, and in energy if the bigger task pays more. Energy is never taken back by it, and no region ever closes (`D-68`). An objection to it stays. A smaller task cannot be ticked after a bigger one.

### 3.2 Running

| Activity | Branch | Opens at level | Task | XP | Energy | Counts |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: |
| Run | Easy run | 1 | Ran 1 km | 60 | 75 | every day |
| Run | Easy run | 5 | Ran 2 km | 100 | 90 | every day |
| Run | Easy run | 10 | Ran 3 km | 175 | 110 | every day |
| Run | Easy run | 15 | Ran 5 km | 240 | 130 | every day |
| Run | Easy run | 20 | Ran 8 km | 320 | 145 | every day |
| Run | Long run | 25 | Ran 10 km | 460 | 150 | 2 a week |
| Run | Long run | 30 | Ran 15 km | 580 | 165 | 2 a week |
| Run | Long run | 35 | Ran 18 km | 660 | 170 | 2 a week |
| Run | Long run | 40 | Ran 21 km | 765 | 180 | 2 a week |
| Run | Long run | 70 | Ran 42 km | 1380 | 210 | 2 a week |
| Run | Race | 15 | Ran a race of 5 km or more | 340 | 150 | 1 a week |
| Run | Race | 25 | Ran a race of 10 km or more | 550 | 165 | 1 a week |
| Run | Race | 30 | Ran a race of 15 km or more | 690 | 180 | 1 a week |
| Run | Race | 40 | Ran a race of 21 km or more | 910 | 200 | 1 a week |
| Run | Hills or intervals | 10 | Hill runs or intervals, 30 minutes | 460 | 160 | 1 a week |

- A distance can be one run or several on the same day. From 21 km on it is one go.
- **A long run counts on 2 days a week, and a race and hills or intervals on 1.** Easy runs count every day.
- **A race** is a run where somebody else set the time and the place. It pays about 20% more XP than the same distance alone.
- Hills or intervals open at level 10 (Justin, 1 January 2027: 25 was too late for people who already train).
- A treadmill, run and walk in turns, and rolling in a wheelchair all count.
- Stretching is not a task, and strength exercises belong to Strength.

### 3.3 Tennis

| Activity | Branch | Opens at level | Task | XP | Energy | Counts |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: |
| Training | Serve | 1 | Serve practice, 30 minutes | 95 | 75 | every day |
| Training | Session | 5 | Training session, 1 hour | 165 | 115 | every day |
| Training | Session | 20 | Training session, 90 minutes | 215 | 135 | every day |
| Training | Coach | 10 | Lesson with a coach | 195 | 135 | 1 a week |
| Jump rope |  | 1 | Jump rope, 15 minutes | 35 | 30 | every day |
| Jump rope |  | 10 | Jump rope, 30 minutes | 65 | 45 | every day |
| Match | Singles | 1 | Played a singles match | 100 | 75 | 2 a week |
| Match | Singles | 5 | Won a set in singles | 120 | 85 | 2 a week |
| Match | Singles | 10 | Won a singles match | 150 | 95 | 2 a week |
| Match | Tournament | 15 | Played a singles match in a tournament | 180 | 115 | 1 a week |
| Match | Tournament | 25 | Won a singles match in a tournament | 230 | 130 | 1 a week |
| Match | Tournament | 30 | Reached a singles final | 290 | 145 | 1 a week |

- **A training session is mostly drills, not match play.** With a partner, a ball machine or a wall is all fine.
- **An hour of training pays more than winning a normal match,** because everybody can train and not everybody can win.
- **Only singles count.** Doubles is no task here, and the goal is about singles as well. A match is at least one full set and counts on 2 days a week.
- **Tournaments are in because the goal needs them:** nobody wins one without playing some first. They pay more than a normal match, and count on 1 day a week, because not everybody has one nearby equally often. If a tournament goes on for another day, that day can be ticked as a normal singles match.
- **The goal is equally hard for everybody:** it is the next class up for you, whatever your class is now.
- A lesson with a coach counts on 1 day a week. Serves and jump rope need no partner.
- Breaks during jump rope are fine.

### 3.4 Golf

| Activity | Branch | Opens at level | Task | XP | Energy | Counts |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: |
| Practice | Range | 1 | Driving range or simulator | 155 | 120 | every day |
| Practice | Putting | 1 | Practiced putting | 35 | 30 | every day |
| Round |  | 1 | Played 9 holes | 215 | 130 | 2 a week |
| Round |  | 5 | Played 18 holes | 305 | 170 | 2 a week |
| Round |  | 10 | Broke 100 | 360 | 180 | 2 a week |
| Round |  | 15 | Broke 95 | 405 | 185 | 2 a week |
| Round |  | 20 | Broke 90 | 470 | 190 | 2 a week |
| Round |  | 30 | Broke 85 | 560 | 200 | 2 a week |
| Round |  | 45 | Broke 80 | 665 | 210 | 2 a week |

- **Practice is the range or putting, that is all.** No minutes to count. Putting at home on a carpet is fine.
- **A round is one line that gets better:** 9 holes, 18 holes, and then your score over 18 holes. "Broke 90" is 89 shots or fewer. Going under 90 once can be luck, so the goal asks for three times in one month.
- A round counts on 2 days a week.
- A simulator counts for the range and for a round, and so does riding in a cart.

### 3.5 Survival

| Activity | Opens at level | Task | XP | Energy |
| :--- | :---: | :--- | :---: | :---: |
| Sleep | 1 | Slept 6 hours | 5 | 15 |
| Sleep | 1 | Slept 8 hours | 20 | 50 |
| Water | 1 | Drank 8 glasses of water | 20 | 100 |
| Food | 1 | Ate one healthy meal | 5 | 15 |
| Food | 1 | Ate healthy all day | 20 | 45 |
| Steps | 1 | Walked 5,000 steps | 15 | 30 |
| Steps | 10 | Walked 7,000 steps | 20 | 40 |
| Steps | 20 | Walked 10,000 steps | 30 | 50 |

- **Four habits with almost no steps.** You can do them today, so the game rewards doing them again. Each habit has its own weekly goal (3.7).
- **Sleep:** all the sleep since your last day added up, naps included. It counts on the day you wake up.
- **Water pays the most energy of the four,** because it is the one the group most wants to encourage (`docs/decisions/2027-01-02-water-pays-more-energy.md`).
- **Water:** any normal glass, cup or bottle of about that size. Plain tea counts. **Nothing pays for more than 8 glasses.** If a doctor gives you a lower limit, reaching that limit counts as the 8 glasses.
- **Water is counted through the day.** The player taps one glass at a time and the server keeps the count, so it is the same on every device. The 8th logs the task like any tick, and nothing is paid before it. It cannot be ticked in one go. Taking the 8th back is removing the entry, and leaves 7. The glasses are empty again at the player's own reset. Any daily task can work like this (`throughTheDay` in `content/skills/README.md`).
- **A healthy meal** has vegetables or fruit in it. **A healthy day** means vegetables or fruit in two meals, no fast food and no soda. It is about what you ate, whoever made it.
- **Steps:** what your phone or watch counted that day. Pushes count for somebody in a wheelchair. Steps from a run, a match or a round of golf you tick that day do not count again here. **Nothing pays for more than 10,000 steps,** so nobody has to overdo it.
- Tick the healthy day at the end of your day. Tick the one healthy meal earlier if you want the energy first. You get the rest when you change it.

### 3.6 Cooking

| Activity | Branch | Opens at level | Task | XP | Energy | Counts |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: |
| Cook |  | 1 | Cooked a meal at home | 65 | 65 | every day |
| Cook |  | 10 | Cooked two meals at home | 95 | 85 | every day |
| Cook |  | 20 | Cooked everything I ate today | 140 | 105 | every day |
| Dish | Vegetables | 1 | Cooked a dish with vegetables | 25 | 20 | 1 a week |
| Dish | Chicken | 1 | Cooked a dish with chicken | 25 | 20 | 1 a week |
| Dish | Soup | 5 | Cooked a soup | 25 | 20 | 1 a week |
| Dish | Pork | 10 | Cooked a dish with pork | 25 | 20 | 1 a week |
| Dish | Beef | 15 | Cooked a dish with beef | 25 | 20 | 1 a week |
| Dish | Fish or seafood | 20 | Cooked a dish with fish or seafood | 25 | 20 | 1 a week |
| Cook ahead |  | 1 | Made food for tomorrow | 20 | 15 | every day |
| Cook ahead |  | 10 | Made food for three days | 45 | 30 | every day |

- Cooking means making it yourself from ingredients, hot or cold. A rice cooker, microwave or camping stove is fine. Only warming up a ready meal is not cooking.
- **Cook is how much of the day you cooked, Dish is variety, and Cook ahead is for later.** One meal at home can be ticked under Cook and under Dish.
- **Each kind of dish counts once a week,** and you tick one a day. A dish with chicken and vegetables is one of the two, as you like.
- The food under Cook ahead is other food than the meals you ticked under Cook. Leftovers are not a second task.

### 3.6b Strength

| Activity | Branch | Opens at level | Task | XP | Energy |
| :--- | :--- | :---: | :--- | :---: | :---: |
| Workout | Full body | 1 | Full body workout | 140 | 100 |
| Workout | Split | 1 | Push, pull or leg workout | 90 | 80 |
| Workout | One muscle group | 1 | One muscle group, like arms | 50 | 55 |
| Pull-ups |  | 1 | Dead hang until I let go, 3 times | 15 | 25 |
| Pull-ups |  | 5 | 1 pull-up in a day | 25 | 35 |
| Pull-ups |  | 10 | 3 pull-ups in a day | 30 | 50 |
| Pull-ups |  | 15 | 5 pull-ups in a day | 40 | 75 |
| Pull-ups |  | 20 | 10 pull-ups in a day | 55 | 100 |
| Pull-ups |  | 30 | 15 pull-ups in a day | 70 | 115 |
| Pull-ups |  | 40 | 25 pull-ups in a day | 95 | 130 |
| Pull-ups |  | 60 | 50 pull-ups in a day | 135 | 150 |
| Push-ups |  | 1 | 10 push-ups in a day | 5 | 25 |
| Push-ups |  | 10 | 25 push-ups in a day | 10 | 50 |
| Push-ups |  | 20 | 50 push-ups in a day | 20 | 75 |
| Push-ups |  | 30 | 100 push-ups in a day | 30 | 100 |

- **A workout comes in three sizes, and you tick one a day.** All three are open on day 1. Full body pays the most, then a push, pull or leg day, then one muscle group. Three full body workouts a week and four smaller ones bring about the same XP.
- **Weights or your own body, at a gym or at home.** Nobody writes down kilos, sets or repetitions. There is no task for doing better than last time, because nobody can check it. **A gym selfie is all the proof there is.**
- **Pull-ups climb like the distances in running,** from hanging on the bar until you let go. Each step of both pays clearly more energy than the one before it, so the next step is worth training for (`docs/decisions/2027-01-02-push-ups-and-pull-ups-pay-more-energy.md`). Their XP stays small: workouts are what levels Strength.
- **Push-ups and pull-ups are their own activities.** They can be spread over the day. On your knees, against a wall, seated, or as rows under a table all count. The ones inside a workout do not count again (3.9). They are not a day for the weekly goal, only a workout is.

### 3.7 Weekly and monthly tasks

They pay **XP only** (`D-52`). How many days they ask for follows what is realistic in that skill: 2 days of golf, 3 runs, 3 days of cooking. **The first weekly goal pays the most,** so the step from nothing to a habit is the best paid one of all. More days in a week add less. In Survival it is 100 XP for each of the four habits.

| Skill | Opens at level | Goal | What counts | XP |
| :--- | :---: | :--- | :--- | :---: |
| Running | 1 | Run on 3 days this week | Any Running task | 300 |
| Running | 20 | Run on 4 days this week | Any Running task | 150 |
| Running | 1 | Run on 12 days this month | Any Running task | 400 |
| Running | 20 | Run on 16 days this month | Any Running task | 350 |
| Tennis | 1 | Tennis on 2 days this week | Serve practice, 30 minutes; Training session, 1 hour; Training session, 90 minutes; Lesson with a coach; Played a singles match; Won a set in singles; Won a singles match; Played a singles match in a tournament; Won a singles match in a tournament; Reached a singles final | 300 |
| Tennis | 10 | Tennis on 3 days this week | Serve practice, 30 minutes; Training session, 1 hour; Training session, 90 minutes; Lesson with a coach; Played a singles match; Won a set in singles; Won a singles match; Played a singles match in a tournament; Won a singles match in a tournament; Reached a singles final | 150 |
| Tennis | 20 | Tennis on 4 days this week | Serve practice, 30 minutes; Training session, 1 hour; Training session, 90 minutes; Lesson with a coach; Played a singles match; Won a set in singles; Won a singles match; Played a singles match in a tournament; Won a singles match in a tournament; Reached a singles final | 100 |
| Tennis | 1 | Tennis on 8 days this month | Serve practice, 30 minutes; Training session, 1 hour; Training session, 90 minutes; Lesson with a coach; Played a singles match; Won a set in singles; Won a singles match; Played a singles match in a tournament; Won a singles match in a tournament; Reached a singles final | 400 |
| Tennis | 20 | Tennis on 12 days this month | Serve practice, 30 minutes; Training session, 1 hour; Training session, 90 minutes; Lesson with a coach; Played a singles match; Won a set in singles; Won a singles match; Played a singles match in a tournament; Won a singles match in a tournament; Reached a singles final | 350 |
| Golf | 1 | Golf on 2 days this week | Driving range or simulator; Played 9 holes; Played 18 holes; Broke 100; Broke 95; Broke 90; Broke 85; Broke 80 | 300 |
| Golf | 20 | Golf on 3 days this week | Driving range or simulator; Played 9 holes; Played 18 holes; Broke 100; Broke 95; Broke 90; Broke 85; Broke 80 | 150 |
| Golf | 1 | Golf on 6 days this month | Driving range or simulator; Played 9 holes; Played 18 holes; Broke 100; Broke 95; Broke 90; Broke 85; Broke 80 | 400 |
| Golf | 20 | Golf on 10 days this month | Driving range or simulator; Played 9 holes; Played 18 holes; Broke 100; Broke 95; Broke 90; Broke 85; Broke 80 | 350 |
| Survival | 1 | 8 hours of sleep on 5 days this week | Slept 8 hours | 100 |
| Survival | 1 | 8 glasses of water on 5 days this week | Drank 8 glasses of water | 100 |
| Survival | 1 | Healthy food on 5 days this week | Ate healthy all day | 100 |
| Survival | 1 | Steps on 5 days this week | Walked 5,000 steps; Walked 7,000 steps; Walked 10,000 steps | 100 |
| Survival | 1 | Survival on 20 days this month | Any Survival task | 400 |
| Survival | 20 | Survival on 25 days this month | Any Survival task | 350 |
| Cooking | 1 | Cook on 3 days this week | Cooked a meal at home; Cooked two meals at home; Cooked everything I ate today | 300 |
| Cooking | 10 | Cook on 4 days this week | Cooked a meal at home; Cooked two meals at home; Cooked everything I ate today | 150 |
| Cooking | 20 | Cook on 5 days this week | Cooked a meal at home; Cooked two meals at home; Cooked everything I ate today | 100 |
| Cooking | 1 | Cook on 12 days this month | Cooked a meal at home; Cooked two meals at home; Cooked everything I ate today | 400 |
| Cooking | 20 | Cook on 18 days this month | Cooked a meal at home; Cooked two meals at home; Cooked everything I ate today | 350 |
| Strength | 1 | Work out on 3 days this week | Full body workout; Push, pull or leg workout; One muscle group, like arms | 300 |
| Strength | 10 | Work out on 4 days this week | Full body workout; Push, pull or leg workout; One muscle group, like arms | 150 |
| Strength | 20 | Work out on 5 days this week | Full body workout; Push, pull or leg workout; One muscle group, like arms | 100 |
| Strength | 1 | Work out on 12 days this month | Full body workout; Push, pull or leg workout; One muscle group, like arms | 400 |
| Strength | 20 | Work out on 16 days this month | Full body workout; Push, pull or leg workout; One muscle group, like arms | 350 |

These do add up: 5 days of cooking pay the goals of 3, 4 and 5 days that are open. **None of them asks for more than 5 days a week,** so rest never costs XP. **A week starts on Monday and a month on the 1st** (Justin, 28 December, `#89`), at each player's own reset time (`D-78`).

**Most goals count only certain tasks,** so that the smallest ones do not carry a week: not jump rope in Tennis, putting in Golf, dishes and cooking ahead in Cooking, or push-ups and pull-ups in Strength. Every harder step of a task that counts does count too.

**They finish by themselves** (Justin, 29 December): the tick that brings the last day brings the goal and its XP too, and so does any later tick in that skill if the days were there already. Nobody ticks a goal, and the page only shows how far it is. A goal cannot be removed or objected to by itself, because it says nothing its days do not say. If removing a daily task leaves too few days, the goal goes with it, and the screen says so before the player confirms. Changing a day into a bigger task never takes a goal away.

### 3.8 Quests (`#16`, `#84`)

Decision: `docs/decisions/2026-12-28-quests-are-one-time-firsts-no-perks-in-v1.md`. 30 real-life firsts, five for each skill. The last one of each skill is its goal for the season. It has the mark `goal` in the file and pays the most, 300 XP. It may open earlier than a quest that pays less. They are in `content/quests/`, and their XP is in `content/economy.json`, under `questRewards`.

1. **A quest can be done once ever.** It pays **XP only**, never energy (`D-52`).
2. **"First" means the first time after the season started and the quest opened.** What you did before that does not matter, so somebody who has run for years can do every one. There are three exceptions, all goals: a tournament win of this season from before the goal of Tennis opened counts, workouts of this season from before the goal of Strength opened count for its 12, and rounds under 90 from before the goal of Golf opened count for its 3. Where a quest says "never", such as a route you had never run, it does mean never.
3. **A quest opens at a level of its skill,** like a task. Nobody can do them all on day 1. You tick it on the day you do it, and it stays open until you do.
4. **A quest may be the same outing as a daily task.** A run on a new route is ticked as the run and as the quest. This is the one exception to 3.9. It is fine because a quest pays once and gives no energy. One outing can finish two quests.
5. **A quest is not a day for a weekly or monthly task.** The daily task of that day is.
6. **Four goals come by themselves,** because the log already knows the answer: the half marathon (a task of 21 km or more), 3 rounds under 90 in one month, a week with all four, and a month with 12 workouts. Days of this season from before the quest opened count for them. They cannot be ticked, removed or objected to by themselves, like the goals in 3.7. The rules are in `packages/game-rules/src/questsFromLogs.ts`. The two other goals ask something the log does not know: a tournament in a higher class, and a week without takeout.
7. **Removing a quest works like removing a task** (`docs/design/honesty.md` section 3). The XP goes back, a region can close, and the quest can be done again. The others can object to it in the feed.
8. **Nothing depends on a quest.** Skipping one costs its XP and nothing else.

**Running**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First run on a new route | Any route you had never run before, as short as you like. A new treadmill programme or a loop the other way round counts. | 40 |
| 10 | First run with somebody | Anyone who comes along the whole way, also walking, on a bike or on the phone. A dog counts. | 60 |
| 20 | First organised run | Any run where somebody else set the time and the place. Free ones and small ones count, and so does walking parts of it. | 80 |
| 30 | First run in another town | Any town, village or part of a city you had never run in. | 200 |
| 40 | **First half marathon** (the goal) | 21 km in one go. Walking breaks are fine. | 300 |

**Tennis**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First practice in a new place | Any park, yard or court where you had never practised. No court is needed. | 40 |
| 10 | First match against somebody new | Somebody you had never played before. Singles only. | 60 |
| 20 | First match on a new court | Any place where you had never played a match. It does not have to be a real court. | 80 |
| 30 | First organised match | A singles match in a club, a league or a tournament. | 200 |
| 35 | **Win a tournament in a higher class** (the goal) | Singles only. The class is the next one up for you. A win from before this opened counts too. | 300 |

**Golf**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First game of mini golf | A course, or one you build at home out of cups and books. At least six holes. | 40 |
| 10 | First par | Any hole, on a course or a simulator. On holes you set out yourself, par is three shots. Better than par counts too. | 60 |
| 20 | First round in a new place | At least 9 holes somewhere you had never played: a course, a course on a simulator, or holes you set out yourself. | 80 |
| 30 | First birdie | Any hole in one shot under par, on a course or a simulator. | 200 |
| 30 | **First month with 3 rounds under 90** (the goal) | 18 holes in 89 shots or fewer, three times in one month. A simulator counts. Rounds from before this opened count too. | 300 |

**Survival**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First visit to a park, beach or forest | At least half an hour, at any time of the day or night. Sitting there counts. | 40 |
| 10 | First new fruit or vegetable | One you had never eaten, or not for a year. Fresh, frozen or from a tin. | 60 |
| 20 | First check-up | Any doctor, nurse, dentist or optician, also a free one. Only that you went counts, never what they said, and you do not have to say which. | 80 |
| 30 | First two days in a row without sugary drinks | Any two days. Tick it at the end of the second one. A drink you need for your health does not break it. | 200 |
| 20 | **First week with all four** (the goal) | 8 hours, 8 glasses, 10,000 steps and healthy food, on 5 days of one week. | 300 |

**Cooking**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First family recipe | A dish somebody in your family or a friend taught you or told you about. | 40 |
| 10 | First thing baked | Bread, cake, a pie or anything like it. A pan, a rice cooker or a steamer will do. | 60 |
| 20 | First meal cooked for somebody else | They eat it with you, or you bring it to them. Family you live with counts. | 80 |
| 30 | First meal from three countries | One meal with a dish from each of three countries. Small dishes count. | 200 |
| 20 | **First week without takeout** (the goal) | Seven days in a row without takeout or delivery. Eating out with people is fine. | 300 |

**Strength**

| Opens at level | Quest | What counts | XP |
| :---: | :--- | :--- | :---: |
| 1 | First time doing a new exercise | Any exercise you had never done. | 40 |
| 10 | First workout with somebody | In the same room or on the phone. | 60 |
| 20 | First workout in a new place | A park, a gym or a hotel room. | 80 |
| 30 | First plank of 2 minutes | In one go, on your arms or your hands. | 200 |
| 20 | **First month with 12 workouts** (the goal) | At the gym or at home, any kind of workout. Workouts from before this opened count too. | 300 |

**No perks in version 1.** A perk would be a lasting bonus for the player, such as cheaper travel. Version 1 has none (Justin, 28 December). This is not about the special effects of creature classes, such as burn. Those stay.

### 3.9 One thing is never ticked twice

- **The serves inside a match are not serve practice,** and putting during a round is not putting practice. Practice is its own session.
- **One good dinner can count in both Cooking and Survival.** Cooking is about who made it, and Survival is about what you ate. The same meal can also be the dish of the day under Dish.
- **Food made ahead** is other food than the meals you ticked under Cook that day.
- **Steps are walking.** Steps from a run, a match or a round you already ticked do not count for Survival too.
- **Push-ups and pull-ups inside a workout** are part of the workout. Ticking them as well needs other ones.
- **Strength exercises belong to Strength only,** also after a run, tennis or golf.

### 3.10 It has to work for everyone

| Who | How it works for them |
| :--- | :--- |
| Night shifts, small children, broken nights | Sleep is counted whenever it is, naps included. No task names an hour of the clock. |
| No court, no course, bad weather | Jump rope and putting can be done at home from level 1 and pay energy as well, but they are no day for the weekly goal. Treadmills and simulators count. The golf birdie and the goal of Golf need a course or a simulator, and the goal of Tennis needs a tournament. |
| Living alone | Every meal you cook counts, also for one. In the quests, somebody can come along on the phone, and you can bring a meal to them. |
| Fasting, or eating once a day | One healthy meal is enough for a tick, at any hour: before dawn, or after sunset. If you cook it yourself, it counts in both skills. Water after sunset counts for the day it falls in. |
| Injured, ill or on a rest day | Survival and cooking go on, and one muscle group you can still train counts too. There are no streaks. A missed day costs that day and nothing more. |
| Using a wheelchair | Rolling the distance counts as running it. |
| Somebody else cooks | Food in Survival still counts. |
| Food and health | Nothing is about weight or calories. Whatever you take for your health never breaks a healthy day. |
| Already very fit | On day 1 a 10 km run is ticked as "Ran 1 km". The 10 km task opens at level 25, in week 6 of three runs a week, sooner for somebody who runs more often. |

### 3.11 The balance check

A golf round pays more than a glass of water, because people play it once a week and drink every day. So the XP follows how often people really do each thing in the average week at the top of section 3. With that, all six skills climb at about the same speed.

The computer played 250 to 310 seasons for each number below, with the real tasks and the real limits. The days of the week are drawn anew every week, and the season starts on any day in January. Weekly and monthly goals are ticked as soon as there are enough days. "80%" means that one whole day in five is missed, and what was planned for it is not made up for later. The player sometimes does a smaller task than the biggest open one.

**Level in one skill after this many days.** Each box says: average weeks / 80% of the days / 60% of the days.

| Skill | 7 | 14 | 28 | 42 | 60 | 90 | The goal opens on day |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Running | 5 / 4 / 3 | 10 / 8 / 5 | 18 / 13 / 9 | 26 / 18 / 13 | 35 / 25 / 17 | 47 / 36 / 24 | 70 / after 90 / after 90 |
| Tennis | 8 / 6 / 4 | 14 / 11 / 8 | 24 / 19 / 15 | 30 / 25 / 20 | 36 / 31 / 25 | 45 / 39 / 32 | 55 / 72 / after 90 |
| Golf | 8 / 7 / 5 | 14 / 12 / 9 | 22 / 18 / 15 | 28 / 24 / 19 | 34 / 29 / 23 | 41 / 36 / 29 | 48 / 61 / after 90 |
| Survival | 8 / 6 / 5 | 14 / 11 / 8 | 23 / 17 / 13 | 29 / 22 / 16 | 35 / 28 / 20 | 43 / 34 / 25 | 23 / 35 / 61 |
| Cooking | 9 / 7 / 5 | 15 / 12 / 9 | 23 / 20 / 15 | 30 / 25 / 19 | 36 / 31 / 24 | 44 / 38 / 30 | 22 / 28 / 43 |
| Strength | 8 / 7 / 6 | 14 / 11 / 9 | 22 / 18 / 14 | 28 / 23 / 18 | 35 / 28 / 22 | 43 / 35 / 28 | 23 / 33 / 48 |

**The day something opened with the levels before Season 1** (section 4). In brackets: somebody who always does the biggest open task. Two skills are Running and Survival, the third is Strength, and the fourth Cooking.

| Player | Breeding (40) | Rare creatures (60) | Region 3 (100, and the boss) |
| :--- | :---: | :---: | :---: |
| 6 skills, average weeks | 6 (6) | 10 (9) | 19 (17) |
| 6 skills at 80% | 8 (8) | 13 (12) | 26 (23) |
| 4 skills at 80% | 12 (12) | 23 (21) | 49 (43) |
| 3 skills, average weeks | 13 (13) | 24 (22) | 53 (47) |
| 3 skills at 80% | 18 (17) | 35 (31) | 77 (66) |
| 3 skills at 60% | 29 (25) | 56 (47) | after 90 |
| 2 skills, average weeks | 23 (21) | 43 (38) | after 90 (80) |
| 2 skills at 80% | 35 (28) | 65 (52) | after 90 |
| 1 skill, average weeks | 58 (47) | after 90 (83) | after 90 |
| 1 skill at 80% | 86 (65) | after 90 | after 90 |

**With the levels of Season 1,** from one run each of 13 weeks ticked through the real server (`WEEKS=13 npx vitest run convex/seasonPlaythrough.test.ts -t "weeks of real life"`). On its days a skill is ticked as far as it goes, so a real player is a little slower. Energy is the average of all days.

| Player | 25 | 35 | 50 | 60 | 65 | 70 | Level after 91 days | Energy a day |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 6 skills, every planned day | 3 | 4 | 6 | 6 | 7 | 8 | 321 | 627 |
| 3 skills, 4 days in 5 | 5 | 8 | 17 | 25 | 29 | 31 | 140 | 263 |
| 2 skills, 4 days in 5 | 11 | 27 | 36 | 47 | 50 | 55 | 100 | 205 |
| 2 skills, 3 days in 5 | 20 | 28 | 45 | 62 | 69 | 76 | 77 | 157 |
| Only Survival, every day | 19 | 33 | 81 | never | never | never | 52 | 182 |
| Only Strength, 4 days in 5 | 40 | 75 | never | never | never | never | 42 | 46 |

- **A second skill matters most.** It opens breeding in less than half the time, because the first levels of any skill are quick.
- **Missing days costs more than before,** because the weekly goals pay so much. Three skills open region 3 around day 53 in average weeks, but around day 77 when one day in five is missed. Somebody who moves a missed run to the next day loses less than this.
- **The half marathon is just out of reach for somebody who misses a day in five:** it opens after day 90. At 80%, the goals of Survival, Cooking and Strength open on day 28 to 35, Golf on day 61 and Tennis on day 72. That leaves Golf a month. In Tennis an earlier win counts, so nobody has to wait for day 72.
- **Running every day is no longer far ahead.** Always the longest distance that still counts is level 79 after 90 days, and an average runner has 47. Nobody runs like that, so no real player gets there.
- **Small tasks count for a lot when they are done every single day.** The smallest tick of every activity, every day, brings a skill to level 35 to 59 in 90 days.
- Quests are not in these numbers. **Beyond 90 days is not checked.**

### 3.12 Checked for abuse

- **Splitting:** one tick for each activity a day, so two short runs pay once.
- **Almost no effort:** the smallest tasks pay the least XP, and all but putting say how much is enough. They pay enough energy to play, which is the price of rule 6.
- **A little of everything, at home:** 15 minutes of jump rope, putting, food for tomorrow, 10 push-ups, a dead hang and the four habits of Survival with 5,000 steps, every single day. It pays about 350 energy and opens region 3 around day 62, later than three skills in average weeks. More than a third of those levels come from Survival, which is real effort. Nobody misses a day in this check.
- **One small tick every day,** after 90 days, next to an average player of that skill:

| Every day only | Level | Average player | Energy a day |
| :--- | :---: | :---: | :---: |
| Ran 1 km | 44 | 47 | 75 |
| Serve practice, 30 minutes | 51 | 45 | 75 |
| Driving range or simulator | 56 | 41 | 120 |
| Practiced putting | 22 | 41 | 30 |
| Cooked a meal at home | 46 | 44 | 65 |
| One muscle group | 44 | 43 | 55 |
| Jump rope | 28 | 45 | 42 |
| 10 push-ups and a dead hang | 16 | 43 | 50 |

  The weekly and monthly goals do most of this: they pay for the day, not for how much was done. That is on purpose, because keeping it up is what the game rewards.
- **Needs somebody to judge:** no. Each is a plain fact, and the others can object in the feed (`D-11`).
- **Ticking a healthy day too early:** if you break it later that day, you remove the tick yourself, like any other.
- **The content check** (`npm run validate:content`) refuses an activity without a level 1 task, a later daily task that does not pay more XP than the earlier ones of its branch or pays less energy, tasks of one branch with a different number of days a week, a weekly or monthly task that is counted through the day, a goal that counts a task of another skill, skips a harder step or can never be reached, energy on a weekly or monthly task, and a task without a reward or a reward without a task. For quests it refuses a skill without a level 1 quest, a later quest that does not pay more XP (the goal of the skill is left out of this), more than one goal, any energy, an id that a task already has, and a quest without a reward or a reward without a quest.

## 4. Season 1 Total-Level Unlocks (Settles `#36`)

Decision log: `docs/decisions/2026-12-29-rare-skills-open-in-steps.md`, which replaces the levels in `docs/decisions/2026-12-27-total-level-unlocks.md` (which replaced the provisional placeholder `50` in `D-66`). Calibrated to Round `#359`'s **2–3 month Season 1 timeline** (`docs/meetings/2026-12-27-merge-review-round-359.md` §1). Exact numbers live as named tunable settings in `content/economy.json` (`D-47`, `#37`).

### 4.1 Always Open on Day 1 (Total Level `6`)
- **Starter creature, Regions 1 AND 2** (Region 2 has **zero** Total-Level or Energy gate — walkable from Day 1), **wild battles, capture, live PvP, wagers, and tournaments** are open immediately so family members can explore and battle together from minute one.

### 4.2 Season 1 Unlock Ladder (Total Level `6 → 594` across 6 skills × Lv 1–99)

*The days below come from a computer that plays the season with quests and goals. Real days can be a week off. All levels are named settings in `content/economy.json`.*

| Milestone | Requirement | 3 skills at 80% | 4 skills at 80% | 6 skills, no day missed | What opens |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Launch play** | Total level `6` | Day 1 | Day 1 | Day 1 | Starter creature, **Regions 1 & 2** (zero gate), wild fights, captures, live PvP, wagers, tournaments. |
| **Breeding** | Total level `25` | Day 9 | Day 7 | Day 4 | Breeding nests (5 slots) & egg hatching (`#56`) once a player owns 2+ creatures (`D-30`). |
| **Rare creatures** | Total level `35` | Day 14 | Day 10 | Day 5 | 6 of the 12 rare skills of region 2, one of each class. |
| **More rares** | Total level `50` | Day 26 | Day 17 | Day 8 | The other 6 rare skills of region 2. |
| **Region 3** | Total level `60` **and** a win over the boss of region 2 | Day 33 | Day 25 | Day 15 | Underglow, inside the volcano, with 6 of its 12 rare skills. |
| **The awakened boss** | Total level `65` | about day 40 | about day 26 | Day 15 | A stronger version of the season's boss, with one try a day (`docs/design/battle.md` section 3.6). |
| **The last rares** | Total level `70` | about day 45 | about day 28 | Day 15 | The other 6 rare skills of region 3. |

- **Every step has one rare skill of each class,** so nobody waits longer because of the class they play. Which ones is fixed for the season and the same for everybody (`docs/design/world.md` section 6.2).
- **Nothing opens by date.** Whoever logs more gets there earlier.
- **Any level may challenge the boss of region 2** (`D-66`). Its two helpers carry their rare skills at any level (`D-63`), so a win over the boss can bring one early.

### 4.3 Total level by day

| Player | Day 1 | Day 7 | Day 14 | Day 21 | Day 42 | Day 60 | Day 90 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 skill at 80% | 6 | 9 | 13 | 16 | 23 | 30 | 41 |
| 2 skills at 80% | 7 | 14 | 22 | 29 | 45 | 56 | 74 |
| 3 skills at 60% | 7 | 17 | 26 | 33 | 50 | 62 | 81 |
| 3 skills at 80% | 8 | 21 | 33 | 43 | 67 | 84 | 109 |
| 4 skills at 80% | 9 | 27 | 45 | 58 | 90 | 113 | 146 |
| 6 skills, average weeks | 11 | 47 | 82 | 109 | 171 | 211 | 264 |

*Averages of many tries, so a day more or less than the table above is normal.*

*Note on post-Season-1 runway:* After the Month 3 Final Tournament, nothing resets (`docs/meetings/2026-12-27-merge-review-round-359.md` §1). Later regions (Regions 4–9) follow the same Boss + Total Level pattern across `TL 140 → 400+` as future content patches ship.

### 4.4 Dropping Below an Unlock Level (`D-14`, `D-68`)
- If removing a disputed or mistaken task drops a player's Total Level below an unlock threshold, that unlock **pauses** cleanly until Total Level climbs back up.
- Nothing is deleted: existing creatures stay, eggs stay in nests with hatch timers paused, and a player standing inside a newly locked region is moved free of charge **to the entrance of the closest map they are still allowed on** (`D-68`), with that region staying closed for **1 day** (`docs/decisions/2026-12-27-region-penalty-is-a-1-day-closure.md`).

### 4.5 Anti-Padding & Rule Check (`CLAUDE.md` Rule 4)
- **Padding:** False ticks are policed by the shared activity feed, 1-day objections, 30-day disputed percentage, self-removal soft lock, and 1-day region closure penalty (`D-11`, `D-14`, `D-68`).
- **Double counting:** Locked regions check two independent conditions (Region 2 Boss win AND Total Level `60`); neither feeds the other.
- **Judgement calls:** None — the server compares plain numbers.
- **More than V1 needs:** No — sets exact Season 1 thresholds for three systems already in V1 scope.
