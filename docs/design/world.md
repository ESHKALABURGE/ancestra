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

The three launch regions are **one island** (section 1.5). Two are open at launch, 18 maps in all. The third is locked, and sits behind region 2.

```text
The nine regions          The maps of the island

  3   .   .               [ ] [ ] [ ]
  2   1   .     region 3  [ ] [ ] [ ]
  .   .   .               [ ] [ ] [ ]
                               |
                          [ ] [G] [ ] | [ ] [ ] [ ]
                region 2  [B] [ ] [ ] - [ ] [S] [ ]  region 1
                          [ ] [ ] [ ] | [ ] [ ] [ ]

1 = Wakeshore, the start region, in the middle      S = start map
2 = Cinderback, the second open region              B = boss map
3 = Underglow, the first locked region              G = the way into region 3
. = closed at launch
```

- **Start:** the middle map of region 1.
- **Inside a region:** all nine maps are open, and a player can walk between any two that touch.
- **Between regions:** one crossing, in the middle of the side they share. Region 2 is entered only from region 1, and region 3 only from region 2.
- **Order:** maps get harder the further they are from the start map. Region 2 is harder than region 1.
- **Room to grow:** the start is in the middle, so later regions can open in any direction. Where one joins region 1, that stretch of coast is redrawn.

**One big grid.** The whole world is one grid of tiles, shown one map at a time. Walking off the edge of a map leads onto the tile beside it on the next map.

**Entrances (#369).** Each map marks these tiles in its region file:

- one **main entrance**, its middle tile; and
- one **side entrance** on each side where a player can walk in from the next map. A side nobody can walk in from has none. Between two regions, it is in the middle of the crossing.

| What happens | Where the player lands |
|---|---|
| Fast travel (section 5.3) | The main entrance |
| Moved out of a region that locked (section 3.2) | The main entrance |
| Losing a fight (section 2.1) | Any of the map's entrances, the main one included, picked at random by the server |

Marking an entrance does not limit anybody. A player may still cross an edge on any tile that can be walked on. A fight can start on an entrance too, the main one included, by the chance of its own tile (section 6.1).

### 1.2 The gate

The locked region opens when a player has **both**:

1. beaten the boss, on a fixed tile in the far map of **region 2**, four maps from the start map; and
2. reached the **total level** for it.

**The level is 100** (`docs/decisions/2026-12-27-total-level-unlocks.md`). It lives in the economy file (`D-47`), which is Justin's, and it may still change after playtests. So nothing should be built with 100 written into it.

The boss tile stands close to that map's main entrance, because a lost boss fight already costs the entry fee and the walk back. A player who loses may also wake up at the edge of that map, which is a longer walk.

### 1.3 Why this shape

Walking costs energy, so long paths hurt. Region 2 is right beside the start. Region 3 is behind it, so that beating the boss leads straight into the volcano. The trade-off is a longer walk to region 3, and new players do not see its gate on day one. Two regions let players feel two themes, and two sets of rules once modifiers exist, without having to fill all nine.

### 1.4 Themes and creatures are separate

- A **region theme** sets the look and mood of its nine maps. Jasper decides how it looks.
- A **creature class** has its own theme, set by Jason (`docs/decisions/2026-12-27-creature-classes.md`).
- A region theme never decides which classes live there, and the two do not have to match. A volcano region does not have to be full of fire creatures.
- The only link is a **region modifier** (`D-76`), which may make one class stronger or weaker in that region. Its rules are Justin's, in `docs/design/battle.md`.

### 1.5 The theme: one island (settles #286)

Chosen by Kristian on 27 December. The player wakes up on an island, and the three launch regions are parts of it.

| Region | Name | Part of the island | What it is like |
|---|---|---|---|
| **1** (start) | **Wakeshore** | Where you wake up | Beaches, grass and forest, with the sea around it |
| **2** (boss) | **Cinderback** | The volcano | Bare ash and dark rock, with lava in sight. No grass or trees |
| **3** (locked) | **Underglow** | Inside the volcano | A dark cave floor, sharp rocks and lakes of lava. No grass or trees |

- **Jasper decides how it looks** (section 1.4), in #294. Pictures made so far are only ideas.
- **It gets hotter as you get closer.** The grass dries out on the side of region 1 nearest the volcano. In region 2 the ash gets darker towards the way in. Region 3 is the darkest, and glows the most.
- **The tile types and their rules stay the same** (section 6.1). In regions 2 and 3 they only look different. The idea so far, for Jasper to settle:
  - **Deep water** is lava.
  - **Wild growth** is cracked, glowing ground. It still means more fights.
  - **Trees** are sharp rocks. They still block the way.
- **There is no water in the volcano (#464).** Regions 2 and 3 have no shallow water. The ground beside lava is wild growth instead.
- **The land has a natural shape (#464).** Region 1 has an uneven coast, a river from the hills to the sea, and undergrowth round its forests. In region 2 the lava runs downhill from the cone to the southern edge. Region 3 is a cave with thick walls round its lava lakes.
- **No opening scene in version 1.** Waking up on the island is the setting. A scene would be story, which version 1 leaves out.
- **The names** were chosen by Kristian on 28 December (#378). Players see only the names. These notes still use the numbers where the order matters, and the files and saved data keep their old ids: `region-1`, `region-2` and `locked-region`.

#### The background: the island is fading (#378)

> Long ago the world was empty and grey. Six ordinary travelers each did one small thing every day. One kept a fire burning, one stacked stones into shelter, one carried water, one ran messages, one kept watch in the dark, and one planted seeds. Over many years, the world came to life. They are called the First Six.
>
> Those small habits kept this island alive too. For a long time, other people carried them on. Then they skipped a day, and then another, until almost nobody did them at all. Nothing broke. The island only grew dimmer, a little at a time, and it is still fading.
>
> You wake up at Wakeshore, between the sea and the forest. Past the trees stands Cinderback, the volcano, all bare ash and dark rock. Inside it lies Underglow, where lakes of lava light the dark.
>
> You do not have to be a hero. Go for a run. Cook a meal. Every real thing you do helps to bring the island back.

- It builds on Jason's First Six (`docs/design/creatures.md` section 1.1) and changes nothing in that story.
- **It is background to read, not a story mode.** There are no scenes, quests or characters to meet, and it changes no rule. The island does not look any brighter as a player does tasks.
- The same words are in `content/lore.json`, so a screen can show them later. A test keeps the two the same.
- **Still open:** how much of it players see, and where. That is for Kristian and Jasper, in question 3 of [docs/briefs/kristian.md](../briefs/kristian.md). Until then the game shows only the names.

## 2. Map and battle hand-off (`D-67`, from #32)

**Needs Justin's yes on running away.** He agreed to the first version on 2026-12-26. Losing and running away were split after the merge meeting on 27 December. `docs/design/battle.md` holds the battle side.

### 2.1 What the player experiences

| How the fight ends | Where the player is | What it costs |
|---|---|---|
| **Win** | Stays on the same tile | Nothing |
| **Lose** | One of the entrances of the **map** they are on, picked at random (section 1.1) | The walk back |
| **Run away** | Stays on the same tile | Energy: **twice the cost of one step** |

- **Healing:** creatures heal fully after every fight, however it ends (`D-29`).
- **Losing** takes nothing else. The player keeps everything they own.
- **Running away** is chosen on the player's **own turn**, in place of a move, in **wild and boss fights only**. It gives no capture roll and no EX, and never counts as beating a boss. PvP has its own forfeit rules (Justin's).
- **Not enough energy to run:** the option is not available. The player can still fight on.
- **Interrupted** (app closed or signal lost): the fight is saved and waits. The player must finish it before walking again. If it is still unfinished at their daily reset, it counts as a **loss**, not as running away.

The running cost is an exception to `D-44` (a wild battle costs no energy beyond the steps). Justin sets the amount in the economy file (`D-47`).

### 2.2 What the map sends

| Field | Meaning |
|---|---|
| `encounterId` | One id for this fight, so it can never be started or paid out twice |
| `playerId` | Who is fighting |
| `regionId`, `mapId`, `tile` | Where it started. The region is needed for its modifier (`D-76`) |
| `kind` | `wild` or `boss` |
| `encounterRef` | Which encounter table or which boss to use |
| `team` | The player's one to three creatures (`D-45`) |

The battle side picks the actual wild creatures from the table, using its own seeded randomness. The seed is drawn when the encounter appears, so the player already sees these creatures before pressing Fight (`docs/design/battle.md` section 1.5).

**Bosses:** a boss has an entry cost on every attempt (`D-63`, `D-81`).

- **Stepping onto the boss's tile only offers the fight,** with its cost (#381). The player presses Fight, or walks on and pays nothing. A player without enough energy is told so there, and so is a player who has beaten this boss and already had today's fight with it (`docs/design/battle.md` section 3.3).
- **Pressing Fight is the confirmation.** The server opens the fight, charges the cost once and starts the battle, all in one step. If any part is refused, nothing is saved or charged.
- Resuming an interrupted fight never charges again, and running away does not give the cost back.
- **While no boss is ready, the tile does nothing.** There is no offer and no error, and the player walks on as normal.

### 2.3 What the battle sends back

| Field | Meaning |
|---|---|
| `encounterId` | The same id |
| `result` | `win`, `loss` or `fled` |
| `endedBy` | `played` or `reset`, so the player can be told why a fight was lost |
| `captured` | Creatures captured, after the capture step is finished |
| `exProgress` | EX progress earned by each creature |

The map uses `result` to place the player: `loss` moves them to one of the map's entrances, picked at random by the server, while `win` and `fled` leave them where they are. For `fled` it also charges the running cost. For a boss win, it records the win for the region gate.

The server handles both messages. The browser never reports a result.

### 2.4 Checked for abuse

- **Closing the app to dodge a loss:** the fight waits, then counts as a loss.
- **Running away to hunt for rare creatures:** costs energy every time, plus the moves to find the next fight. It is cheaper than losing, so Justin should check it when the numbers are tuned (#137).
- **Losing on purpose for a free trip to an entrance:** possible, and close to harmless because it gives no reward, stays on the same map and may lead the wrong way.
- **Closing the app to wake up somewhere else:** closed, because the server picks once, when the fight ends, and saves it.
- **Running from a boss and trying again:** the entry cost is charged again.

### 2.5 To watch when playing

A fight interrupted shortly before a player's reset has very little time to be resumed. If that feels unfair, add a short grace period.

## 3. Soft lock (`D-68`, from #31)

If removing a task drops a player below an unlock, nothing already made is undone, but the feature switches off until the XP is earned back (`D-14`).

### 3.1 What switches off

| Unlock lost | Switched off | Still works |
|---|---|---|
| A region | Entering it or travelling to it; fighting or breeding with creatures caught there and their children (section 3.6); hatch timers of their eggs pause | Every other open region; the boss win still counts |
| Breeding | Starting a new breeding; hatch timers pause | Creatures already hatched; paused eggs continue once breeding is unlocked again |
| Rare creatures | Meeting wild creatures that carry a rare skill | Every rare skill the player already owns, in battle and in breeding |

Any other unlock added in #36 follows the same rule: it cannot be started or used until the level is back, and nothing already owned is lost.

### 3.2 Standing in a region that locks

The player is moved to the main entrance of the **closest map they are still allowed on**, at no energy cost, and keeps everything. If they are in a fight, it finishes first.

Regions lock and unlock as a whole, so this is always a map in another region. Closest means the fewest maps away along open borders. If two are equally close, the easier one is used.

### 3.3 Removing a task after spending its energy

- Unspent energy from the task is removed straight away.
- Any part already spent is **owed**, and comes off the energy the player earns next.
- Exactly: the player ends up with what they would have without that task. This also covers removing a task from an earlier day, and what came over from it to the next day (`packages/game-rules/src/energyDays.ts`).
- Energy already owed at the start of that day is counted too. Otherwise, removing the task that paid off a debt would wipe the debt.
- Energy owed stays until it is paid, so a player can start the next day below zero, and skipping a day does not clear it.
- Justin is fine with it carrying over. He also answers for the energy side since 28 December (`docs/decisions/2026-12-28-real-life-side-moves-to-justin.md`).

### 3.4 The penalty: the region stays closed for 1 day

All four voted for a penalty (#161), and Kristian chose this one. The merge review of round #359 made it lighter, from 3 days to 1. It applies when a player removes a task and that locks the region they are standing in. It comes on top of the rest of this section.

- The region stays closed to that player for **1 day**, even if they earn the level back sooner. After that it opens as soon as they have the level.
- The day is 24 hours from the removal, not the next daily reset. Otherwise removing a task just before a reset would avoid nearly all of it.
- The length is one named setting, so it can change after playing.
- Ticking the task again does not shorten it.
- Only that region closes. Every other open region, the boss win and everything the player owns stay as they are.
- Before the player confirms the removal, the game says which region closes, until when, and where they will be moved.
- Losing any other unlock has no penalty.

What happens to creatures caught in a region the player has lost is in section 3.6.

### 3.5 Checked for abuse

- **Tick, spend, then remove for free energy:** closed by owed energy.
- **Staying in a locked region by never leaving:** closed by the move.
- **Honest mistakes:** removing a wrong tick costs only what that tick gave, unless it locks the region the player is standing in. Then that region also closes for 1 day, and the player is told before confirming.
- **Walking out of the region before removing the task:** avoids the closure. The vote covers only the region a player is standing in, so this is left open and watched when playing.
- **Leaving a false tick up to avoid the closure:** possible, and the reason the penalty is not harsher. The others can still object to the tick.

### 3.6 Creatures caught in a region you lost (#379)

Decided by Kristian on 28 December. It also covers what a player gained through a false task.

- **Every creature caught in a region** stays in the collection, but **cannot fight or breed** while the player is below that region's level. This is so even if the same kind of creature lives in a region they can still enter. When they reach the level again, it works again by itself.
- **Its children, and their children, lock and unlock with it.**
- **Nothing is ever deleted.** A locked creature keeps its parts, its EX and its breed count.
- **A player always keeps at least one creature that can fight.**

The lock looks only at the level the player has now. The game does not have to know which task was false, and a removal by mistake is treated the same way.

| Case | Rule |
|---|---|
| A locked creature in the team | It is taken out. The player puts it back themselves once it unlocks |
| A team with nobody left | The player cannot take a step until they choose a creature that can fight. The game says so and never picks for them |
| An egg whose child would be locked | Its timer stops, and continues from where it stopped when the level is back |
| A wild or boss fight already going | It is played to its end with the same team, and the result counts. After that the locked creature leaves the team |
| A draft already going | Picks already made stand. A locked creature cannot be picked after that. A player left with too few to pick forfeits, as in any draft |
| A match already going | It is played to its end with the same teams |
| Challenges and tournaments | A locked creature does not count when the game checks whether a player has enough creatures |
| Releasing a creature | A player cannot release their last creature that can never lock, such as the starter. The other release rules are in [breeding-ex.md](breeding-ex.md) section 3.6 |

Justin said yes to the rules for eggs, releasing, drafts and matches on 28 December (#379).

**Checked for abuse:**

- **Tick, catch, then remove and keep using the creature:** closed by the lock.
- **Breeding the creature before removing the task:** closed, because its children lock too and its eggs stop.
- **Emptying the team to walk without fights:** closed, because a player with an empty team cannot take a step.
- **Keeping a fight open to go on using a locked creature:** gains nothing beyond that one fight, which ends as a loss at the daily reset if it is not finished (section 2).

## 4. Each player's daily reset (`D-78`)

The group decided that every player has their own reset time instead of one midnight for everyone (`D-78`, which replaces `D-43`). It means late-night tennis is not wiped at midnight. This section is how it is built.

- **Chosen once,** when the account is created: a time of day and a time zone. The sign-up screen says clearly that it cannot be changed later.
- **Fixed afterwards.** Only Kristian can correct it by hand, for a mistake or a move to another time zone.
- **What follows it:** energy, daily tasks, same-day logging (`D-06`) and unfinished fights (section 2). Weekly tasks open again on Monday and monthly ones on the 1st, at the same reset time (#89, `docs/design/economy.md` section 3.7).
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

Eight on-screen arrows around the player: up, down, left, right and the four corners. One tile per press. Arrow keys do the same on a computer, except for the corners.

- **A corner step costs one move**, the same as a straight one.
- **A corner step is allowed only when two straight steps could make it.** So nobody slips between two blocked tiles, or round the one crossing between two regions. Passing beside a single tree or rock is fine.
- **Not in a draft or a match against another player.** Walking waits until it is over, and the screen says so ([decision](../decisions/2026-12-28-no-walking-in-a-draft-or-match.md)). An offer, or an accepted challenge whose draft has not begun, stops nobody.

### 5.2 What walking costs

**Every step costs 1 energy, and running away from a fight costs 2** (section 2). There is no separate count of paid moves.

- This is on Jasper's larger energy scale, where prices are set against 500 energy. A typical day brings less, about 195 to 425 (`docs/design/economy.md` section 1.2). The same energy still buys as many steps as before: the old scale was 100 a day, with 5 moves for each energy.
- Every reward and price in the game changed to that scale at the same moment (#372). If only some of them had, a day's energy would be worth five times too much or too little.
- Energy a player already had, or owed, was multiplied by five, and every move already paid for was given back as 1 energy.

The amounts are Justin's and live in `content/economy.json` (`D-47`).

### 5.3 Fast travel

- A player can jump to the main entrance of any map that they have **already visited** and that is in a region open to them.
- The cost **grows with distance**, counted as the fewest maps away along open borders. A map that touches only at a corner counts as one map away, because a corner step can lead there.
- It is always **cheaper than walking** the same way, or nobody would use it, and stays under one day's energy (`D-10`). Justin sets the amounts.
- The player sees the cost and confirms before travelling.
- Not allowed during an unfinished fight, or in a draft or a match against another player (section 5.1).

Being moved after a loss (section 2) or a soft lock (section 3) is not fast travel and costs nothing.

### 5.4 How often a step starts a fight (settles #35)

Decided by Kristian on 27 December. What a step costs is in section 5.2.

- **Any tile a player can walk on** can start a wild fight, apart from the exceptions in section 6.1.
- Each move has a **1 in 10** chance of starting a fight. Wild growth has a higher chance (section 6.1).
- **There are no quiet moves.** Every step is only its tile's chance, so a fight can start on the very next step after another one (#365).
- These numbers are the same on every map. Harder maps are harder because of what is in Justin's encounter tables, not because fights come more often.
- The server rolls the chance once for each move. Refreshing the page does not change it.

**What this gives, worked out from the chance, not from play.** It counts open ground only; section 6.4 has the numbers for wild growth.

| With 500 energy, more than a typical day brings (`D-59`) | Result |
|---|---|
| Moves available | 500 |
| Fights, if all of it goes on walking | About 50 |
| Fights, if half of it does | About 25 |
| Crossing one map, 15 moves | 1 or 2 fights |
| Walking from the start map to the boss | About 60 energy and 6 fights, usually between 4 and 8 |

**Watch in the first playtest:**

- **EX.** At about 100 wins for a full team, a player who spends every energy on walking could finish in about two days. If that is too fast, change the EX target (`D-65`, Justin's) or these two numbers.
- **Travel.** Every walk now brings fights, about 6 on the way to the boss. If that makes getting anywhere tiring, lower the chance first.

The encounter chance of each tile type is a world setting. In code, the chance is written once, in the shared list of tile types (section 6.1). The step cost belongs in the economy file, where Justin sets it (`D-47`).

**Checked for abuse:**

- **Refreshing or closing the app to avoid a fight:** closed, because the server rolls and remembers.
- **Running from fights to search for a rare creature:** each new search costs the running cost and the walk to the next fight, about 12 energy on average on open ground.
- **Pacing back and forth between two tiles:** allowed. It is ordinary hunting, and every move is paid for.

## 6. Tile types (settles #285)

Chosen by Kristian on 27 December, after Justin asked for tiles that shape a map. It adds to version 1, so **all four have to agree** before it merges.

The safe path was added on 28 December (#367), after the [merge review of round #359](../meetings/2026-12-27-merge-review-round-359.md).

### 6.1 The seven types

| Tile | Walk on it? | Chance of a fight on each move | Which creatures |
|---|---|---|---|
| **Open ground** | Yes | 1 in 10 | The region's land creatures |
| **Wild growth** | Yes | 1 in 5 | The same land creatures as open ground |
| **Shallow water** | Yes | 1 in 10 | Thalune, the water class |
| **Safe path** | Yes | None | None |
| **Deep water** | No | None | None |
| **Rock** | No | None | None |
| **Trees** | No | None | None |

- **Wild growth means more fights, not different creatures.** A player who wants to hunt walks through it; a player who wants to get somewhere goes round it.
- **Shallow water is where a player goes to look for Thalune.** It is only in region 1 (section 1.5). In the other two regions Thalune is met on land.
- **A safe path is a way through, not a way out.** It costs the same to walk on as any other tile. Region 1 has the most of it, as a road with gaps. Region 2 has only broken pieces, and region 3 has none.
- **The 1 in 5 is a starting number.** Kristian asked for more fights in wild growth and has not set how many more. It is one setting.
- The names are plain on purpose, so that they fit every region. A theme may change how a type looks, never what it does: in the volcano, deep water is lava, and there are no real trees or grass (section 1.5).
- A boss's tile never starts a wild fight, whatever type it is. A map's entrance can, like any other tile of its type (section 1.1).

### 6.2 Which encounter table a tile uses

Each region has two encounter tables: one for **land** (open ground and wild growth) and one for **shallow water**. A table is named after its region and its creatures: `region-1-land` and `region-1-shallow-water`, for example. The tile only points to a table. The shallow-water tables of regions 2 and 3 are not used by any tile now (section 1.5). What is inside the table is Justin's (#67), including how a table holds one class only.

**Every map is home to two classes, with skills of its own** (`docs/decisions/2027-01-01-every-map-has-its-own-creatures.md`). Three creatures in four are of those two classes. A skill turns up much more often where it is at home, and a rare skill hides on one map: 3.5 creatures in 100 have it there. The world map shows the two classes of every map in an open region, and never says that a rare skill is there.

**Rare skills open in steps, by total level.** Each region has its own steps: two in region 2 and two in the locked region (`rareSkillSteps` in `content/economy.json`). Every step opens one rare skill of each class. A part that would have carried a rare skill of a later step carries an ordinary one of the same class and part.

- **Which rare skill is in which step is fixed for the season and the same for every player.** The encounter table lists them in that order. Chance only decides which creature somebody meets and whether it carries one.
- The server checks the steps once, when the encounter appears, because the player sees the wild creatures from then on. XP gained or lost after that never changes them.
- The player is not told that a skill was changed.
- Every table must have an ordinary skill for each part of each of its classes. The server refuses a table that does not.
- Boss fights are not affected. A boss's escorts carry their rare skills at any level (`D-63`).

This does not change section 1.4. A region's theme still never decides which classes live there, and a region's favoured class stays with its modifier (`D-76`).

### 6.3 Rules every map obeys

1. Every one of the 225 tiles has a type.
2. Every entrance and the boss stand on tiles that can be walked on. Each side a player can walk in from has exactly one side entrance, on a tile where they really can walk in (section 1.1).
3. Every tile that can be walked on can be reached from that map's main entrance without leaving the map, so nobody is ever trapped.
4. Where a player can cross from one map to another, the two edges match: a tile that can be walked on always faces another one. There is at least one such place on every side a player is allowed to cross. Between two regions that is only the one crossing in the middle of the side they share (section 1.1).
5. No safe path leads all the way from the start to another region. Somewhere on every way there, at least one step can start a fight.

A move onto a tile that cannot be walked on is refused and costs nothing. So is a corner step between two such tiles (section 5.1).

### 6.4 Checked for abuse

- **Pacing in wild growth for more fights:** allowed, and every move is paid for. A fight comes about every 5 moves instead of every 10. If a player spent a whole 500 energy this way, it would be about 100 fights instead of about 50. That makes EX faster too, so Justin should include it in the economy simulation and check the EX target (`D-65`).
- **Pacing in shallow water for one class:** allowed. It is the point of the tile. It gives no more fights than open ground.
- **Avoiding fights:** a safe path has gaps, and the content check refuses a map that breaks rule 5 (section 6.3). So nobody leaves the start region without risk.
- **Longer walks:** blocked tiles make a player go round, which costs energy. The launch maps should keep the way from the start to the boss close to its straight length.

### 6.5 Where the safe paths are (#368)

- **Region 1** has a road on every map, most of it on the start map, then on the four maps beside it. It leads from the start towards the crossing into region 2, with short branches north, south and east.
- **Region 2** has loose pieces of 2 or 3 tiles, mostly on the way to the boss and to region 3. **Region 3** has none.
- **The road stops short of every map's edge.** That is where its gaps are, together with water and wild growth it does not cross. So no map can be crossed without a step that can start a fight.
- **What looks like road is road.** The middle of a crossing, where the main entrance is, is safe path as well, and a road is never drawn into a tile that can start a fight.
- **What it changes, worked out from the chances, not from play:** on the calmest way from the start to region 2, the chance of at least one fight goes from about 9 in 10 to about 6 in 10. The way is no longer than before.
