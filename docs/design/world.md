# World design (`docs/design/world.md`)

**Owner:** Kristian. This note holds the locked design of the world and movement. Each section names the decision and the card that settled it. Anything not here, or marked open, is not decided yet.

Already fixed by the group: a 10 by 10 grid of regions, each 15 by 15 tiles, with others unlocked by total level plus a boss (`D-31`, `D-32`).

## 1. Launch regions (`D-66`, from #29)

### 1.1 Layout

Six regions are open at launch, in a compact loop in the middle of the world. The first locked region touches the start.

```text
        col 4   col 5   col 6
row 5     3       4       5
row 6     2       1       6
row 7     .       L       .

1 = start, then harder in order up to 6
L = first locked region
```

Columns count from the left and rows from the top, both from 1 to 10. Every other region is closed at launch.

- **Order:** regions get harder from 1 to 6.
- **Open borders:** 1-2, 2-3, 3-4, 4-5, 5-6 and 6-1. The border between 1 and 4 is closed, so the path reads as a loop.
- **The locked region** is entered only from region 1.
- **Room to grow:** the loop sits mid-map, so later regions can be added in any direction.

### 1.2 The gate

The locked region opens when a player has **both**:

1. beaten the boss, which stands on a fixed tile in **region 6**, one region from the start; and
2. reached **total level 50**.

Total level 50 is Kristian's proposal. The final number is agreed with Jasper and Justin in #36 and lives in the economy file (`D-47`).

### 1.3 Why this shape

Walking costs energy, so long paths and backtracking hurt. A loop keeps every region close to home, and putting the locked region beside the start shows every player the goal on day one.

### 1.4 Open: names and themes

The theme is **not decided**. These are the choices. Creatures named here only set a mood; Jason designs the creatures and Jasper decides how regions look.

| Region | A. Philippine-inspired | B. Classic nature | C. Ancestor themed |
|---|---|---|---|
| 1 (start) | Home Barrio: village and fields | Green Meadow: grassland | Hearth Village: the first home |
| 2 | Rice Terraces: stepped green hills | Quiet Woods: light forest | Elder Grove: ancient trees |
| 3 | Bamboo Forest: dense and misty | River Valley: water and reeds | Whispering Marsh: fog and lights |
| 4 | Limestone Caves: dark tunnels | Stone Hills: rocky ground | Bone Hills: remains of old giants |
| 5 | Mangrove Coast: roots and tide pools | Dry Canyon: desert | Sunken Shrine: flooded ruins |
| 6 (boss) | Storm Ridge: windy cliffs | Frost Peak: snow | Guardian Steps: mountain stairs |
| Locked | Sleeping Volcano | Ember Crater | First Tomb |

**How each could feel:**

- **A. Philippine-inspired:** nipa huts and dirt paths at home, glowing pools in the caves, lightning on the ridge, and a smoking volcano visible from the start. Personal to the group.
- **B. Classic nature:** flowers and tall grass, bridges over the river, red rock, ice, then lava. Familiar and simple to draw.
- **C. Ancestor themed:** a bonfire where the ancestors settled, floating lights in the marsh, paths through giant skeletons, and a stairway watched by statues. Mysterious, and closest to the game's name.

A mix is also possible.

## 2. Map and battle hand-off (`D-67`, from #32)

**Needs Justin's yes.** This is Kristian's half of a shared decision; `docs/design/battle.md` should point here once Justin agrees.

### 2.1 What the player experiences

- **Win:** they stay on the tile where the fight started.
- **Lose:** they return to the entrance of the region they are in. They keep everything they own, and creatures heal fully as usual (`D-29`).
- **Run away:** allowed at any time in a wild or boss fight, and treated exactly like a loss.
- **Interrupted** (app closed or signal lost): the fight is saved and waits. The player must finish it before walking again. If it is still unfinished at the daily reset (12 midnight Philippine time, `D-43`), it counts as a loss.

Each region has one fixed **entrance** tile, set in its region file.

### 2.2 What the map sends

| Field | Meaning |
|---|---|
| `encounterId` | One id for this fight, so it can never be started or paid out twice |
| `playerId` | Who is fighting |
| `regionId`, `tile` | Where it started |
| `kind` | `wild` or `boss` |
| `encounterRef` | Which encounter table or which boss to use |
| `team` | The player's one to three creatures (`D-45`) |

The battle side picks the actual wild creatures from the table, using its own seeded randomness.

**Bosses:** if the boss has an entry cost (pull request #150), the player sees it and confirms first. The server charges it once, before the fight starts. Resuming an interrupted fight never charges again.

### 2.3 What the battle sends back

| Field | Meaning |
|---|---|
| `encounterId` | The same id |
| `result` | `win`, `loss` or `fled` |
| `endedBy` | `played` or `reset`, so the player can be told why a fight was lost |
| `captured` | Creatures captured, after the capture step is finished |
| `exProgress` | EX progress earned by each creature |

The map uses `result` to place the player. For a boss win, it also records the win for the region gate.

The server handles both messages. The browser never reports a result.

### 2.4 Checked for abuse

- **Closing the app to dodge a loss:** the fight waits, then counts as a loss.
- **Running away to hunt for rare creatures:** costs the walk back from the entrance.
- **Losing on purpose for a free trip to the entrance:** possible, and close to harmless because it gives no reward.

### 2.5 To watch when playing

A fight interrupted shortly before midnight has very little time to be resumed. If that feels unfair, add a short grace period.

## 3. Soft lock (`D-68`, from #31)

If removing a task drops a player below an unlock, nothing already made is undone, but the feature switches off until the XP is earned back (`D-14`).

### 3.1 What switches off

| Unlock lost | Switched off | Still works |
|---|---|---|
| A region | Entering it or travelling to it | Every other open region; the boss win still counts |
| Breeding | Starting a new breeding; hatch timers pause | Creatures already hatched; paused eggs continue once breeding is unlocked again |

Any other unlock added in #36 follows the same rule: it cannot be started or used until the level is back, and nothing already owned is lost.

### 3.2 Standing in a region that locks

The player is moved to the entrance of the **closest region they are still allowed in**, at no energy cost, and keeps everything. If they are in a fight, it finishes first.

Closest means the fewest regions away along open borders. If two are equally close, the easier one is used.

### 3.3 Removing a task after spending its energy

- Unspent energy from the task is removed straight away.
- Any part already spent is **owed**, and comes off the energy the player earns next.
- Exactly: owed energy is what the player spent that day minus what they still earned that day after the removal, never below zero.
- Energy owed stays until it is paid, so skipping a day does not clear it.

### 3.4 Open: a penalty

Kristian would like a penalty when a player is moved out of a region this way, agreed as part of the objection system. `D-12` says disputes are cosmetic only, so this needs all four. It is on the [meeting agenda](../MEETING_AGENDA.md), and there is no penalty until it is agreed.

### 3.5 Checked for abuse

- **Tick, spend, then remove for free energy:** closed by owed energy.
- **Staying in a locked region by never leaving:** closed by the move.
- **Honest mistakes:** removing a wrong tick costs only what that tick gave.

## 4. Moving around on a phone (`D-69`, settles #30)

| Extra | Version 1 |
|---|---|
| Add to the phone's home screen | **No.** Later; players use the browser for now |
| Tap a tile to walk there, with a cost preview | **No.** Walking uses arrow buttons |
| Travel between unlocked regions | **Yes, for energy** |

### 4.1 Walking

On-screen up, down, left and right buttons, one tile per press. Arrow keys do the same on a computer.

### 4.2 Fast travel

- A player can jump to the entrance of any region that is unlocked and that they have already walked to.
- It costs a small amount of energy that **grows with distance**, counted as the fewest regions away along open borders. At launch the furthest open region is three away.
- The player sees the cost and confirms before travelling.
- It should cost less than walking the same way, or nobody would use it. Jasper sets the amounts in the economy file (`D-47`), under one day's energy (`D-10`).
- Not allowed during an unfinished fight.

Being moved after a loss (section 2) or a soft lock (section 3) is not fast travel and costs nothing.
