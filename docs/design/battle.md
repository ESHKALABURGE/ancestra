# Battle design (`docs/design/battle.md`)

**Owner:** Justin. This note holds the locked design of the battle system. Each section names the decision and the card that settled it. Sections are added as cards are settled; anything not here is not decided yet.

Already fixed by the group: battles are up to 3v3 with every creature out, turn order is by speed, and the player picks every move and target (`D-15`, `D-16`, `D-45`).

## 1. Speed and turn order (`D-61`, settles #21)

### 1.1 What speed does: a speed meter

Every creature in a battle has a **turn bar**. Bars fill over time at a rate set by each creature's Speed. When a bar is full, that creature takes a turn and its bar empties.

A faster creature fills its bar sooner, so over a long fight it acts more often than a slow one. Speed therefore sets both who goes first and how often a creature acts.

How the rules run it:

1. The battle moves forward in equal **ticks**. No player sees ticks; they are how the server counts.
2. Each tick, every living creature's bar goes up by its current Speed.
3. A bar is **full** when it reaches the full mark. The full mark is one setting.
4. If no bar is full, the next tick runs. If one or more are full, those creatures act, one at a time, in the order given in 1.3.
5. When a creature acts, its bar goes back to empty.
6. All bars start empty, so the first turn of a battle goes to the fastest creature.
7. A defeated creature leaves the order immediately and its bar is ignored.

Illustration only (these are not real stats; the real ones are Jason's): with a full mark of 100, a creature with Speed 25 acts every 4 ticks and a creature with Speed 20 acts every 5 ticks. Over 20 ticks the first acts 5 times and the second 4 times.

### 1.2 The guardrail: nobody laps twice

**No creature may take a third turn before every living creature in the battle has had one.**

Stated exactly: count the turns each living creature has taken in this battle. A creature may take a turn only if its count is less than the lowest count among living creatures plus two.

- A creature that is blocked by this rule holds its bar at exactly full. The bar does not fill any further while it waits, and the creature acts as soon as the rule allows.
- A turn that is skipped (for example by an effect that makes a creature lose its turn) counts as a turn taken.
- Only living creatures are counted. When a creature is defeated, the lowest count is worked out again without it.

This one rule is what stops the two classic abuses of a speed meter: one creature acting again and again, and one creature never getting to act. It applies whatever skills are used.

### 1.3 Ties

When two or more bars are full at the same time, they act in this order:

1. The creature whose bar is **further past the full mark** goes first.
2. If still tied, the creature with the **higher current Speed**.
3. If still tied, the **tie-break order**. The server draws this order once, at random, when the battle starts. It lists every creature in the battle, stays the same for the whole battle, and is shown to both sides.

The same ladder is used in wild battles and in PvP.

### 1.4 What can change the order during a fight

The battle rules support two kinds of change. Both take effect immediately, and the turn-order display updates at once.

- **Changing Speed.** An effect can raise or lower a creature's Speed. Its bar fills faster or slower from the next tick. **Speed can never be lowered to zero.** There is a lowest allowed Speed above zero; Jason sets the number with the rest of the stats (#18). Without it a slowed creature would never act, and the guardrail in 1.2 would then hold every other creature for good.
- **Moving a bar directly.** An effect can add to a creature's bar or take away from it.

Two limits:

- **A creature cannot add to its own bar.** An effect that fills a bar must target an ally.
- **The guardrail in 1.2 always applies.**

This section says what the rules will support. Which of these effects exist as skills, and how strong they are, is not decided here. That is the menu of skill effects (#22, Justin and Jason) and the sizes are Jason's.

### 1.5 What the screen must show

The battle screen must show the upcoming turn order to both sides at all times, because players plan around it. How it looks is Jasper's.

### 1.6 Checked for abuse

- **Building only fast creatures.** Speed is the strongest single stat under a meter. Two things hold it back: the guardrail caps the gain at one extra turn per cycle, and with no creature levels the gap between fast and slow comes only from class and genes. **For Jason:** the spread of Speed between classes decides how strong this is. A narrow spread keeps it a trade-off; a wide spread makes Speed the only stat that matters.
- **Chaining bar-fills or knock-backs.** Closed by the guardrail and by the rule that a creature cannot fill its own bar.
- **Stalling in PvP.** The turn timer is per turn (`D-34`), so extra turns cannot be used to run down a clock. Matches will vary in length.
- **Luck.** Only step 3 of the tie ladder is random, it is drawn once, and both sides can see it.

### 1.7 Expected to be tuned after playing

- Whether a bar should keep what it had past the full mark after acting, instead of emptying.
- Whether the tie-break order should alternate each time it is used, if holding it for a whole PvP match feels unfair.
- The full mark setting.
