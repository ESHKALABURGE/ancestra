# World design (`docs/design/world.md`)

**Owner:** Kristian. This note holds the locked design of the world and movement. Each section names the decision and the card that settled it. Anything not here, or marked open, is not decided yet.

Already fixed by the group: the world shape (`D-77`, which replaces `D-31`), and that locked regions open by total level plus a boss (`D-32`).

| Layer | What it is |
|---|---|
| **Universe** | The whole world: 9 by 9 maps, which makes nine regions |
| **Region** | A block of 3 by 3 maps with **one theme** |
| **Map** | 15 by 15 tiles, walked one tile at a time |

## 1. Launch world (`D-66`, from #29)

### 1.1 Layout

Two regions are open at launch, 18 maps in all. The first locked region touches the start.

```text
The nine regions          The maps along the middle row

  .   .   .                region 2       region 1       locked
  2   1   L              [B] [ ] [ ] | [ ] [S] [ ] | [ ] [ ] [ ]
  .   .   .

1 = start region, in the middle of the universe     S = start map
2 = second open region                              B = boss map
L = first locked region        . = closed at launch
```

- **Start:** the middle map of region 1.
- **Inside a region:** all nine maps are open, and a player can walk between any two that touch.
- **Between regions:** one crossing, on the middle row. Region 2 and the locked region are each entered only from region 1.
- **Order:** maps get harder the further they are from the start map. Region 2 is harder than region 1.
- **Room to grow:** the start is in the middle, so later regions can open in any direction.

Each map has one fixed **entrance** tile, set in its region file.

### 1.2 The gate

The locked region opens when a player has **both**:

1. beaten the boss, on a fixed tile in the far map of **region 2**, four maps from the start map; and
2. reached the **total level** for it.

**The level is provisional.** 50 is only a placeholder until Jasper has run the economy simulation. The final number is agreed with Jasper and Justin in #36 and lives in the economy file (`D-47`), so nothing should be built with 50 written into it.

The boss tile stands close to that map's entrance, because a lost boss fight already costs the entry fee and the walk back.

### 1.3 Why this shape

Walking costs energy, so long paths hurt. Starting in the middle keeps both regions close, and putting the locked region beside the start shows every player the goal on day one. Two regions let players feel two themes, and two sets of rules once modifiers exist, without having to fill all nine.

### 1.4 Themes and creatures are separate

- A **region theme** sets the look and mood of its nine maps. Jasper decides how it looks.
- A **creature class** has its own theme, set by Jason (`docs/decisions/2026-12-27-creature-classes.md`).
- A region theme never decides which classes live there, and the two do not have to match. A volcano region does not have to be full of fire creatures.
- The only link is a **region modifier** (`D-76`), which may make one class stronger or weaker in that region. Its rules are Justin's, in `docs/design/battle.md`.

### 1.5 The theme choices

The theme is not decided; the question is in [Kristian's brief](../briefs/kristian.md), Q3. **For now the world is built general**, with the plain labels Region 1, Region 2 and Locked region as stand-ins. Names and themes are added later. The ideas below are kept for then.

| Region | A. Philippine-inspired | B. Classic nature | C. Ancestor themed |
|---|---|---|---|
| 1 (start) | Home Barrio: village and fields | Green Meadow: grassland | Hearth Village: the first home |
| 2 (boss) | Storm Ridge: windy cliffs | Frost Peak: snow | Guardian Steps: mountain stairs |
| Locked | Sleeping Volcano | Ember Crater | First Tomb |
| Ideas for later regions | Rice Terraces, Bamboo Forest, Limestone Caves, Mangrove Coast | Quiet Woods, River Valley, Stone Hills, Dry Canyon | Elder Grove, Whispering Marsh, Bone Hills, Sunken Shrine |

**How each could feel:**

- **A. Philippine-inspired:** nipa huts and dirt paths at home, lightning on the ridge, and a smoking volcano visible from the start. Personal to the group.
- **B. Classic nature:** flowers and tall grass, then ice, then lava. Familiar and simple to draw.
- **C. Ancestor themed:** a bonfire where the ancestors settled, and a stairway watched by statues. Mysterious, and closest to the game's name.

A mix is also possible.

## 2. Map and battle hand-off (`D-67`, from #32)

**Needs Justin's yes on running away.** He agreed to the first version on 2026-12-26. Losing and running away were split after the merge meeting on 27 December. `docs/design/battle.md` holds the battle side.

### 2.1 What the player experiences

| How the fight ends | Where the player is | What it costs |
|---|---|---|
| **Win** | Stays on the same tile | Nothing |
| **Lose** | Entrance of the **map** they are on | The walk back |
| **Run away** | Stays on the same tile | Energy: about **twice the cost of one move** |

- **Healing:** creatures heal fully after every fight, however it ends (`D-29`).
- **Losing** takes nothing else. The player keeps everything they own.
- **Running away** is chosen on the player's **own turn**, in place of a move, in **wild and boss fights only**. It gives no capture roll and no EX, and never counts as beating a boss. PvP has its own forfeit rules (Justin's).
- **Not enough energy to run:** the option is not available. The player can still fight on.
- **Interrupted** (app closed or signal lost): the fight is saved and waits. The player must finish it before walking again. If it is still unfinished at their daily reset, it counts as a **loss**, not as running away.

The running cost is an exception to `D-44` (a wild battle costs no energy beyond the steps). Jasper sets the amount in the economy file (`D-47`).

### 2.2 What the map sends

| Field | Meaning |
|---|---|
| `encounterId` | One id for this fight, so it can never be started or paid out twice |
| `playerId` | Who is fighting |
| `regionId`, `mapId`, `tile` | Where it started. The region is needed for its modifier (`D-76`) |
| `kind` | `wild` or `boss` |
| `encounterRef` | Which encounter table or which boss to use |
| `team` | The player's one to three creatures (`D-45`) |

The battle side picks the actual wild creatures from the table, using its own seeded randomness.

**Bosses:** a boss has an entry cost on every attempt (`D-63`, `D-81`). The player sees it and confirms first. The server charges it once, before the fight starts. Resuming an interrupted fight never charges again, and running away does not give it back.

### 2.3 What the battle sends back

| Field | Meaning |
|---|---|
| `encounterId` | The same id |
| `result` | `win`, `loss` or `fled` |
| `endedBy` | `played` or `reset`, so the player can be told why a fight was lost |
| `captured` | Creatures captured, after the capture step is finished |
| `exProgress` | EX progress earned by each creature |

The map uses `result` to place the player: `loss` moves them to the map entrance, while `win` and `fled` leave them where they are. For `fled` it also charges the running cost. For a boss win, it records the win for the region gate.

The server handles both messages. The browser never reports a result.

### 2.4 Checked for abuse

- **Closing the app to dodge a loss:** the fight waits, then counts as a loss.
- **Running away to hunt for rare creatures:** costs energy every time, plus the moves to find the next fight. It is cheaper than losing, so Jasper should check it in the economy simulation.
- **Losing on purpose for a free trip to the entrance:** possible, and close to harmless because it gives no reward and only reaches the same map's entrance.
- **Running from a boss and trying again:** the entry cost is charged again.

### 2.5 To watch when playing

A fight interrupted shortly before a player's reset has very little time to be resumed. If that feels unfair, add a short grace period.

## 3. Soft lock (`D-68`, from #31)

If removing a task drops a player below an unlock, nothing already made is undone, but the feature switches off until the XP is earned back (`D-14`).

### 3.1 What switches off

| Unlock lost | Switched off | Still works |
|---|---|---|
| A region | Entering it or travelling to it | Every other open region; the boss win still counts |
| Breeding | Starting a new breeding; hatch timers pause | Creatures already hatched; paused eggs continue once breeding is unlocked again |

Any other unlock added in #36 follows the same rule: it cannot be started or used until the level is back, and nothing already owned is lost.

### 3.2 Standing in a region that locks

The player is moved to the entrance of the **closest map they are still allowed on**, at no energy cost, and keeps everything. If they are in a fight, it finishes first.

Regions lock and unlock as a whole, so this is always a map in another region. Closest means the fewest maps away along open borders. If two are equally close, the easier one is used.

### 3.3 Removing a task after spending its energy

- Unspent energy from the task is removed straight away.
- Any part already spent is **owed**, and comes off the energy the player earns next.
- Exactly: owed energy is what the player spent on the day of that task, minus what they still earned that day after the removal, never below zero. This also covers removing a task from an earlier day.
- Energy owed stays until it is paid, so a player can start the next day below zero, and skipping a day does not clear it.
- Justin is fine with it carrying over. Jasper still has to confirm it for the energy side.

### 3.4 The penalty: the region stays closed for 1 day

All four voted for a penalty (#161), and Kristian chose this one. The merge review of round #359 made it lighter, from 3 days to 1. It applies when a player removes a task and that locks the region they are standing in. It comes on top of the rest of this section.

- The region stays closed to that player for **1 day**, even if they earn the level back sooner. After that it opens as soon as they have the level.
- The day is 24 hours from the removal, not the next daily reset. Otherwise removing a task just before a reset would avoid nearly all of it.
- The length is one named setting, so it can change after playing.
- Ticking the task again does not shorten it.
- Only that region closes. Every other open region, the boss win and everything the player owns stay as they are.
- Before the player confirms the removal, the game says which region closes, until when, and where they will be moved.
- Losing any other unlock has no penalty.

**Still open:** what happens to something a player gained in a region they only reached through a false task. See question 8 in [docs/briefs/kristian.md](../briefs/kristian.md).

### 3.5 Checked for abuse

- **Tick, spend, then remove for free energy:** closed by owed energy.
- **Staying in a locked region by never leaving:** closed by the move.
- **Honest mistakes:** removing a wrong tick costs only what that tick gave, unless it locks the region the player is standing in. Then that region also closes for 1 day, and the player is told before confirming.
- **Walking out of the region before removing the task:** avoids the closure. The vote covers only the region a player is standing in, so this is left open and watched when playing.
- **Leaving a false tick up to avoid the closure:** possible, and the reason the penalty is not harsher. The others can still object to the tick.

## 4. Each player's daily reset (`D-78`)

The group decided that every player has their own reset time instead of one midnight for everyone (`D-78`, which replaces `D-43`). It means late-night tennis is not wiped at midnight. This section is how it is built.

- **Chosen once,** when the account is created: a time of day and a time zone. The sign-up screen says clearly that it cannot be changed later.
- **Fixed afterwards.** Only Kristian can correct it by hand, for a mistake or a move to another time zone.
- **What follows it:** energy, daily tasks, same-day logging (`D-06`) and unfinished fights (section 2). When weekly and monthly tasks roll over is Jasper's to set.
- **The server decides** when a player's day ends. The clock on their phone is never used.

### 4.1 New saved data

Two fields on the player's account, to be added to the shared data shapes in #33:

| Field | Meaning |
|---|---|
| `resetTime` | The time of day their day ends, for example `03:00` |
| `timeZone` | A named time zone, for example `Asia/Manila`, so clock changes in other countries are handled |

### 4.2 Checked for abuse

- **Moving the reset to get two days of energy in one:** closed, because players cannot change it. When Kristian corrects one by hand, it must not give a second reset within the same day.
- **Changing the phone's clock:** does nothing.

## 5. Moving around on a phone (`D-69`, settles #30)

| Extra | Version 1 |
|---|---|
| Add to the phone's home screen | **No.** Later; players use the browser for now |
| Tap a tile to walk there, with a cost preview | **No.** Walking uses arrow buttons |
| Travel between places already visited | **Yes, for energy** |

### 5.1 Walking

On-screen up, down, left and right buttons, one tile per press. Arrow keys do the same on a computer.

### 5.2 What walking costs

One energy for one move would use up a day too fast on maps this size, so moves are paid for in **batches**.

- **Kristian's proposal: 1 energy buys about 5 moves.** Crossing one map in a straight line, 15 tiles, then costs about 3 energy.
- The energy is taken on the first move of a batch. The player sees how many paid moves are left.
- Paid moves are saved on the server, so refreshing the page never loses or resets them. Unused ones are cleared at the player's daily reset, like energy.
- **Running away from a fight** (section 2) uses about two moves' worth, from the same batch.

Jasper sets the real numbers in the economy file (`D-47`) after his simulation.

### 5.3 Fast travel

- A player can jump to the entrance of any map that they have **already visited** and that is in a region open to them.
- The cost **grows with distance**, counted as the fewest maps away along open borders.
- It is always **cheaper than walking** the same way, or nobody would use it, and stays under one day's energy (`D-10`). Jasper sets the amounts.
- The player sees the cost and confirms before travelling.
- Not allowed during an unfinished fight.

Being moved after a loss (section 2) or a soft lock (section 3) is not fast travel and costs nothing.

### 5.4 How often a step starts a fight (settles #35)

Decided by Kristian on 27 December. The step cost stays as proposed in 5.2: **1 energy for about 5 moves**.

- **Any tile a player can walk on** can start a wild fight. There are no special encounter tiles and no safe paths. The only exceptions are a map's entrance and a boss's tile.
- Each move has a **1 in 10** chance of starting a fight.
- After any fight, however it ends, the next **5 moves are quiet**: no fight can start.
- Both numbers are the same on every map. Harder maps are harder because of what is in Justin's encounter tables, not because fights come more often.
- The server rolls the chance once for each move, and saves how many quiet moves are left. Refreshing the page changes neither.

**What this gives, from a simulation, not from play:**

| On a typical active day of 100 energy (`D-59`) | Result |
|---|---|
| Moves available | 500 |
| Fights, if all of it goes on walking | About 33 |
| Fights, if half of it does | About 17 |
| Crossing one map, 15 moves | About 1 fight |
| Walking from the start map to the boss | About 12 energy and 4 fights, usually between 2 and 6 |

**Watch in the first playtest:**

- **EX.** At about 100 wins for a full team, a player who spends every energy on walking could finish in about three days. If that is too fast, change the EX target (`D-65`, Justin's) or these two numbers.
- **Travel.** Every walk now brings fights, about 4 on the way to the boss. If that makes getting anywhere tiring, lower the chance first.

The two encounter numbers are world settings and belong with the region files. The step cost belongs in the economy file, where Jasper sets it (`D-47`).

**Checked for abuse:**

- **Refreshing or closing the app to avoid a fight:** closed, because the server rolls and remembers.
- **Running from fights to search for a rare creature:** each new search costs the running cost, the quiet moves and the walk to the next fight, about 3 energy on average.
- **Pacing back and forth between two tiles:** allowed. It is ordinary hunting, and every move is paid for.
- **Stepping on and off an entrance to use up the quiet moves:** gains nothing, because those moves cost the same.
