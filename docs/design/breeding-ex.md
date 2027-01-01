# Breeding and EX

**Owner:** Justin. This note holds the locked design for how genes pass from parents to offspring and how EX progress is earned. Decisions are logged in `DECISIONS.md`; this file holds the detail.

Breeding limits, nests, the hatch timer and releasing creatures are in section 3. The energy price of breeding is set in the economy file (#37).

## 1. How genes pass from parents to offspring (`D-64`, #55)

### 1.1 The coin flip

A creature has four genes, one per body slot (`D-20`, `D-23`). For each slot, the offspring takes that slot's gene from one of its two parents, chosen 50/50.

- Slots are independent: four separate flips.
- If both parents carry the same gene in a slot, the offspring gets that gene.
- There are no hidden genes. What you can see on the two parents is everything that can come out, apart from mutation below.
- The offspring's class is worked out from its four genes: three or four of one class make it that class, and two and two make a Wanderyn. Two pure parents of different classes give each class 31 times in 100 and a Wanderyn 38 times.

### 1.2 Mutation

After the coin flip, each slot has a small chance to mutate.

**What a mutation does.** It swaps the gene the flip chose for a different skill that is:

1. for the **same body slot**,
2. of the **same class** as the gene the flip chose,
3. of the **same tier or a lower tier**, never a higher one, and
4. **not rare**: a skill found only in particular regions (`D-28`, #136) can never appear by mutation.

If no skill fits all four, nothing happens.

**Order matters.** The flip goes first and decides the class of the slot. Mutation goes second and only changes which skill of that class it is. So when the parents carry different classes in a slot, the offspring's class for that slot is still whatever the flip chose, and mutation never changes a creature's purity.

**How often.** The chance per slot depends on the two parents' average purity, where purity is how many of a creature's four genes match its class:

- two pure parents: the lowest chance,
- two fully mixed parents: the highest chance,
- in between: in proportion.

Both ends are settings. As an illustration only: 2% per slot for pure parents, rising to 10% for fully mixed ones. Mixed lines are unpredictable; pure lines breed true.

The chance also rises with how many times the two parents have already bred (section 3.2).

### 1.3 What an offspring starts with

- No EX on any gene, whatever its parents had (`D-25`).
- Its two parents recorded.

### 1.4 What this needs from Jason

Jason's plan is many skills per class, in tiers. Mutation follows whatever that turns out to be:

- It only has an effect where a class has more than one skill for a slot (#45).
- It needs each skill to carry a tier, and a mark for whether it is rare (#136).

### 1.5 Checked for abuse

- **Rare skills without exploring.** Closed: mutation cannot produce a rare skill.
- **Free upgrades.** Closed: mutation never goes up a tier.
- **Breeding EX.** Closed: offspring always start with no EX.
- **Cloning two perfect creatures without limit.** Not closed here. That is #56.
- **Mutation spoiling a careful breed.** Accepted: it can swap a wanted skill for a same-or-lower one. The chance is lowest exactly when both parents are pure, which is when a player is closest to a planned result.

### 1.6 Feeding an egg

Decision: `docs/decisions/2026-12-29-feed-creatures-to-an-egg.md`.

- A player may feed up to 3 of their creatures to an egg when they start it. Those are released for good (3.6).
- For each one they choose the part it helps. All three may help the same part.
- Each fed creature gives its own skill on that part a 20% chance. The two parents share the rest equally.

| Fed with the same skill | One parent has it too | Neither parent has it |
|---|---|---|
| 0 | 50% | 0% |
| 1 | 60% | 20% |
| 2 | 70% | 40% |
| 3 | 80% | 60% |

- **Mutation still comes after this,** as in 1.2, so the real chances are a little lower. The game shows the real ones.
- **The rare roll.** With at least one fed, the player chooses one part. The chance is 2% for each fed creature, so 6% at most. A hit offers a random rare skill for that part, of any class, out of the steps this player has open ([world.md](world.md) section 6.2).
- **It is only offered.** When the egg is collected the player takes it or passes. It waits on the creature until they answer.
- Everything is rolled when the egg is started. A rare skill is never told before the egg is collected.
- A parent, a creature in the team, a locked one, or the last one that can never lock cannot be fed. Nothing can be fed during a fight or a draft.
- The child comes from the regions of its parents and of everybody who was fed (`D-68`), and carries no EX.

### 1.7 Gold parts

Decision: `docs/decisions/2027-01-01-gold-parts-in-breeding.md`.

- **A creature has at most two rare parts,** wild or bred. Only a **gold part** of an egg can hatch rare, and an egg has at most two of them.
- **A part wants gold** when a parent or a fed creature has a rare skill there, or when it is the part chosen for the rare roll (1.6).
- **With two or fewer, they are gold by themselves** and the player sees nothing new. With three or four, the player chooses two before the egg can be started. The server refuses it otherwise.
- **On a part that is not gold,** a rare skill makes way for an ordinary one of the same class and part: half of its share goes to the uncommon skill and half to the common ones. So the class of the part, and with it the class of the creature, stays what it would have been.
- Mutation comes after this, as always. The chances on the screen are the real ones.
- The rare roll can only offer a skill on a gold part, so taking it never makes a third.

### 1.8 Echoes and ultra skills

Decision: `docs/decisions/2027-01-01-the-awakened-boss.md`.

- **Every win against the awakened boss leaves one echo** (`battle.md` section 3.6). It is good for three eggs, and then it is gone. A player can have several.
- **An echo takes the place of the second parent.** It cannot fight, and it is not in the collection.
- **There are four ultra skills, one for each part.** The player can read all four from their first echo on, and picks one for each egg.
- **Each egg has a plain 50% chance to get it.** Food and the rare roll cannot be put on that part, so the chance never changes. The other half is the creature's own skill there, with the usual mutation.
- **Every other part comes from the player's own creature,** as if it were both parents. Feeding them works as always.
- **The ultra's part is always gold** (1.7), so there is room for one more rare part.
- **At most one ultra on a creature.** When both parents have one on different parts, only one of those parts can be gold.
- **An ultra belongs to no class.** So a creature with one has at most three parts of its class.
- **It is passed on like any other rare,** also to eggs without an echo.
- An egg with an echo costs the same energy, takes one of the creature's five breeds, and takes the same time to hatch.

### 1.9 Left out of version 1

| Left out | Why |
|---|---|
| Hidden genes | Triples the saved data per creature and needs its own screen. |
| A chance to take a grandparent's gene | The natural next step if the coin flip proves too plain. Needs no new saved data, since parents are recorded. |
| Mutation to a higher tier | Would weaken the reason to capture in deeper regions (`D-28`). |

## 2. EX progress (`D-65`, #57)

### 2.1 Earning points

- Only a **win against wild creatures** gives EX points (`D-25`). A loss gives nothing. PvP gives nothing.
- Every creature on the winning team earns, including one that was knocked out.
- For each of those creatures, the server picks **one gene at random** from its genes that are **not yet EX**, and adds the encounter's EX value to it.
- A gene becomes EX when its points reach the amount needed. Points beyond that are not carried over.
- A creature with all four genes EX earns nothing more.

### 2.2 How much a win gives

Every encounter table and boss entry has an **EX value**, set by Justin in `content/encounters/`, next to its sharpness (`docs/design/battle.md` section 2).

- Harder and deeper encounters give more.
- A wild group of three gives more than a lone creature.
- A boss gives its own EX value like any other encounter, with no bonus (`D-63`).

This is what stops farming: walking costs energy, so wins per day are limited, and the best use of that energy is the harder fight.

### 2.3 How long it takes

The amount a gene needs is one setting. The starting target is **about 20 wins per gene at the home region's EX value**, so a full team of three (12 genes) takes roughly 80 wins there, and fewer in deeper regions. To be tuned after playing (#138).

### 2.4 Wild creatures and EX

- A wild creature may have EX skills. Justin sets this per encounter. It is one of the ways deeper regions are harder.
- A captured creature always arrives with **no EX**, whatever it had in the wild (`D-25`).

### 2.5 How deeper regions are harder without creature levels

For the record, since there are no levels (`D-25`), difficulty comes from what Justin sets per encounter:

| What grows | Near home | Deep regions |
|---|---|---|
| Group size (`D-17`) | One wild creature | Three |
| Sharpness (`D-62`) | Beginner's mistakes | Few mistakes |
| Team building | A random mix of skills | Skills and styles that work together |
| Skills (`D-28`) | Common | Rare, found nowhere else |
| EX | None | Some or all skills EX |
| Cost of failing | A short walk back | A long walk, so a loss costs more energy |

There is a ceiling: the hardest ordinary wild fight is about as strong as a good player's best team. Bosses sit above it (`D-63`). A region may carry a modifier that makes one class stronger or weaker there (`D-76`, `docs/design/battle.md` section 6). It applies to every creature of that class, the player's included, so wild creatures still follow the same rules as yours. A boost to wild creatures alone is still left out.

### 2.6 Checked for abuse

- **Farming the easiest fight.** Closed by the per-encounter EX value.
- **Trading wins with another player.** Closed: PvP gives no EX.
- **Dragging fights out to earn more.** Closed: a win gives the same whatever happened in it.
- **Skipping the grind by capturing EX creatures.** Closed: captures arrive with no EX.
- **Wasted points.** Closed: the random pick skips genes that are already EX.

### 2.7 Left out of version 1

| Left out | Why |
|---|---|
| Choosing which gene trains | Justin chose the random pick so each win has a small surprise. |
| Points for the skills used in the fight | It rewards dragging out easy fights until every skill has been used. |
| A formula comparing team strength | With no levels there is nothing clean to compare; one value per encounter does the job. |

## 3. Breeding limits, nests and the hatch timer (settles #56)

Already fixed by the group: any two creatures can breed, paid in energy, and the offspring hatches after a set time (`D-27`). There is no daily energy cap (`D-59`). The hatch timer pauses while breeding is locked (`D-68`).

### 3.1 A creature can breed five times

- Every creature has a **breed count**. It starts at 0 and is saved for good. Each egg adds one to both parents.
- A creature that has bred **five times** cannot be a parent again. Five is a setting.
- The creature shows how many breeds it has left, for example "3 of 5 left". This is a count, not odds, so it is not hidden.
- A captured creature starts at 0, and so does every offspring.

### 3.2 Mutation rises with the breed count

This builds on section 1.2. The mutation chance per slot now has two inputs:

- the two parents' average purity, as before, and
- how many times the two parents have already bred: the more they have bred, the higher the chance.

How much each input adds is a setting. What a mutation can do is unchanged: the same class, the same tier or lower, and never a rare skill.

Before breeding, the player sees **one word** for the mutation chance: **Low, Medium or High**. Low is under 5%, Medium is from 5% to under 9%, and High is 9% or more.

Behind one button, **What could hatch** shows the rest ([proposed](../decisions/2026-12-29-breeding-shows-its-chances.md)):

- For every part, what each parent could give, as a picture with a whole percent. Something both parents have is shown once.
- For every part, how likely it is that something else comes out through a mutation: one number, with the skills the player has discovered as pictures and all others as one "?".
- How likely it is that a mutation changes at least one part of the egg.
- Which classes the egg could be, how likely each is, and between which purities it would lie.

The chances are worked out by the rules that breed the egg (`packages/game-rules/src/breeding/chances.ts`), from the two parents only. They are whole percents. Somebody who does the sums can sometimes tell how many ordinary skills a mutation chooses from, but never anything about a rare one, because a mutation never brings one.

### 3.3 Five nests

- A player has **five nests**. Each holds one egg. Five is a setting.
- A pair can be bred whenever a nest is free.
- The same creature can be a parent of several eggs at once. Each egg uses one breed from each parent.
- The offspring's genes are worked out when breeding starts, with seeded randomness, and saved with the egg. Waiting, or closing the app, changes nothing. The player sees them when the egg hatches.
- Both parents can go on fighting while an egg waits.
- A hatched egg stays in its nest until the player collects it. The nest is free again once it is collected.

### 3.4 The hatch timer: one to three days

- The timer is real hours from the moment breeding starts. It does not follow the daily reset.
- It scales with **how rare the two parents' genes are**. If all ten are of the commonest level the egg takes 24 hours. If all ten are of the rarest level it takes 72 hours. In between it is in proportion. Both ends are settings.
- It is worked out from the parents' genes, which the player can see, and not from the egg's. So the timer never gives away what is inside.
- The exact time is shown before the player pays.
- The rarity levels are Jason's (`docs/design/creatures.md` section 8): Common, Uncommon and Rare. A pair with ten uncommon genes takes 48 hours, and each rare gene in place of a common one adds almost 5 hours.
- Nothing shortens the timer. It pauses while breeding is locked (`D-68`).

**How long good breeding takes.** In a simulated season for a player with three skills (#138), five wanted ordinary parts of one class came together about a week after breeding opens. With two rare parts among them it took until about day 45, and with all five rare until about day 75. By catching alone it did not happen within 90 days. So the limits, the timer and the mutation chance stay as they are.

### 3.5 What it costs

Breeding costs energy, paid when breeding starts and not given back. The amount, and whether it is the same for every egg, is Justin's, set in the economy file together with every other energy price (#37).

### 3.6 Releasing creatures

- A player can release a creature for good. Nothing is given back.
- A player cannot release their last creature, or one that is in a fight or a draft.
- A player cannot release their last creature that can never lock, such as the starter ([world.md](world.md) section 3.6).
- Releasing a parent does not affect an egg already in a nest.

### 3.7 The family tree

- Every creature keeps its two parents for good, and a released creature stays in the tree, faded. So a line back to a first creature never breaks.
- A tree goes both ways: who a creature comes from, and who comes from it.
- **How many generations** lie between two creatures is counted along the longest line between them. If there is a shorter one too, that is said as well.
- A part is shown next to a parent when only that parent has the same one. When both parents have it, nothing is shown. When neither has it, it came by mutation and gets a spark.
- A player sees only their own creatures. Of a parent that is somebody else's, only that is said.

### 3.8 Checked for abuse

- **Cloning a perfect pair for ever.** Closed by the cap: one pair gives at most five offspring.
- **Breeding from the offspring instead.** Allowed; it is the breeding loop. Each offspring is a coin flip per slot plus mutation, not a copy, and each costs energy and time.
- **A rare gene multiplying five times in one day.** Five nests allow it. The cap, the longer timer for rare parents and the energy price hold it back, and the price is the main brake. This is noted for the economy file (#37).
- **Reading the egg from the timer.** Closed: the timer comes from the parents' visible genes.
- **Counting the same thing twice.** The cap and the rising mutation chance both weigh on heavy breeding of one creature. Accepted. If version 1 has to shrink, the rising mutation chance is the first to go.
- **Padding and judgement calls:** none. The server works out every count, chance and timer.
- **Is it more than version 1 needs.** A counter on each creature, five nests, one timer formula and one more input to the mutation chance.

### 3.9 Left out of version 1

| Left out | Why |
|---|---|
| Spending energy to hatch sooner | It would let energy skip the one wait in the game. |
| A rest period for a creature between breedings | The cap and the nests already limit it. |
| A limit on the size of a collection | Not needed among four players. |
| Getting something back for a released creature | It would turn breeding into a way to make energy. |

### 3.10 What this needs from the others

- **Jason:** the rarity level of each gene (#136), for the hatch timer.
- **Jasper:** how the nests, the breeds left and the mutation word look. The breeding price (#37) is Justin's since 28 December.
- **Kristian:** new saved data: a breed count on each creature, and each player's nests. It goes through the shared data shapes (#33).
