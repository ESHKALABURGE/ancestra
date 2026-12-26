# Breeding and EX

**Owner:** Justin. This note holds the locked design for how genes pass from parents to offspring and how EX progress is earned. Decisions are logged in `DECISIONS.md`; this file holds the detail.

Breeding limits, the energy cost, the hatch timer and releasing creatures are in section 3, which is still a draft (#56).

## 1. How genes pass from parents to offspring (`D-64`, #55)

### 1.1 The coin flip

A creature has five genes, one per body slot (`D-20`, `D-23`). For each slot, the offspring takes that slot's gene from one of its two parents, chosen 50/50.

- Slots are independent: five separate flips.
- If both parents carry the same gene in a slot, the offspring gets that gene.
- There are no hidden genes. What you can see on the two parents is everything that can come out, apart from mutation below.
- The offspring's class is worked out from its five genes. The rule for a split with no majority is Jason's (#25).

### 1.2 Mutation

After the coin flip, each slot has a small chance to mutate.

**What a mutation does.** It swaps the gene the flip chose for a different skill that is:

1. for the **same body slot**,
2. of the **same class** as the gene the flip chose,
3. of the **same tier or a lower tier**, never a higher one, and
4. **not rare**: a skill found only in particular regions (`D-28`, #136) can never appear by mutation.

If no skill fits all four, nothing happens.

**Order matters.** The flip goes first and decides the class of the slot. Mutation goes second and only changes which skill of that class it is. So when the parents carry different classes in a slot, the offspring's class for that slot is still whatever the flip chose, and mutation never changes a creature's purity.

**How often.** The chance per slot depends on the two parents' average purity, where purity is how many of a creature's five genes match its class:

- two pure parents: the lowest chance,
- two fully mixed parents: the highest chance,
- in between: in proportion.

Both ends are settings. As an illustration only: 2% per slot for pure parents, rising to 10% for fully mixed ones. Mixed lines are unpredictable; pure lines breed true.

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

### 1.6 Left out of version 1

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
- A creature with all five genes EX earns nothing more.

### 2.2 How much a win gives

Every encounter table and boss entry has an **EX value**, set by Justin in `content/encounters/`, next to its sharpness (`docs/design/battle.md` section 2).

- Harder and deeper encounters give more.
- A wild group of three gives more than a lone creature.
- A boss gives its own EX value like any other encounter, with no bonus (`D-63`).

This is what stops farming: walking costs energy, so wins per day are limited, and the best use of that energy is the harder fight.

### 2.3 How long it takes

The amount a gene needs is one setting. The starting target is **about 20 wins per gene at the home region's EX value**, so a full team of three (15 genes) takes roughly 100 wins there, and fewer in deeper regions. To be tuned after playing (#138).

### 2.4 Wild creatures and EX

- A wild creature may have EX skills. Justin sets this per encounter. It is one of the ways deeper regions are harder.
- A captured creature always arrives with **no EX**, whatever it had in the wild (`D-25`).

### 2.5 How deeper regions are harder without creature levels

For the record, since there are no levels (`D-25`), difficulty comes from what Justin sets per encounter:

| What grows | Near home | Deep regions |
|---|---|---|
| Group size (`D-17`) | One wild creature | Three |
| Sharpness (`D-62`) | Mostly random moves | Mostly smart moves |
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

## 3. Breeding limits, cost and the hatch timer (DRAFT for #56, not decided)

> **Draft, not decided.** Written overnight by Justin's AI as a starting point for #56. Justin chooses in the morning. Nothing here is final and nothing should be built on it yet.

Already fixed by the group: any two creatures can breed, it is paid for in energy, and the offspring hatches after a set time (`D-27`). Nothing may cost more than one day's energy (`D-10`). Hatch timers pause while breeding is locked (`D-68`).

### 3.1 What limits breeding: one nest

- A player has **one nest**, which holds **one egg at a time**. A new breeding can start only when the nest is empty. The number of nests is one setting.
- With the hatch time in 3.4, that is **at most one offspring a day**, however much energy a player earned.
- There is no limit on how many times one creature can breed, and the cost does not rise.
- The server still **records how many times each creature has bred**. Nothing uses the count in version 1. It is saved so that a per-creature rule can be switched on later without changing saved data.

The nest matters because there is no daily energy cap (`D-59`). On a very active day, energy alone would not limit breeding.

### 3.2 Why there is no per-creature limit

The worry raised at the merge meeting was that two creatures with the same rare part make that part unlimited. Two things take most of the weight out of it:

- **Offspring start fresh.** Any limit on a parent, whether a cap, a rising cost or a rising mutation chance, is sidestepped by breeding from its children instead. It slows a player by one hatch and does not stop them.
- **Spare copies have nowhere to go.** There is no trading in version 1 and a team is three creatures. A player gains nothing from a tenth copy of a part.

The idea from the meeting, a mutation chance that rises each time a creature breeds, is the first thing to try if playtests show a problem. It needs only the count that is already being saved.

### 3.3 The cost

- One flat energy cost, paid when the breeding starts. It is not given back.
- Justin proposes **40 energy** against the benchmark of 100 for a typical active day (`D-59`). Jasper sets the amount in `content/economy.json` (`D-47`), and it must stay under one day's energy (`D-10`).

### 3.4 The hatch timer

- **24 hours**, as one setting. The server runs it, so the egg hatches whether or not the player is online.
- **Nothing shortens it.** There are no items (`D-29`), and energy cannot be spent to speed it up.
- The timer counts only while breeding is unlocked. It pauses when breeding locks and carries on from where it stopped (`D-68`).
- The offspring's genes are worked out when the breeding starts (section 1) and shown when the egg hatches. Nothing that happens in between can change them.
- Both parents can still fight while their egg is in the nest.

### 3.5 Releasing creatures

- A player may **release** any creature they own. It is gone for good, and the player confirms first.
- Nothing is given back: no energy and no EX.
- A player cannot release their last creature, or a creature that is in a fight or a draft.
- Parts the player has discovered stay discovered (`D-75`).

### 3.6 Checked for abuse

- **Cloning two perfect creatures without limit.** Held to one offspring a day by the nest and the timer. Each slot is still a coin flip, and offspring arrive with no EX.
- **Breeding just before the daily reset to hatch sooner.** Closed: the timer is 24 real hours and does not follow the reset.
- **Releasing creatures to get the first-day captures back.** Closed (`docs/design/battle.md` section 7).
- **Releasing for a reward.** There is none.
- **Padding, double counting, judgement calls:** none. Breeding gives no XP or energy.
- **Is it more than version 1 needs.** One nest, one timer, one cost, one counter and a release button.

### 3.7 Expected to be tuned after playing

The cost, the hatch time and the number of nests.

### 3.8 Left out of version 1

| Left out | Why |
|---|---|
| A cap on how many times a creature can breed | Sidestepped by breeding from the offspring. Can be switched on later using the saved count. |
| A cost that rises each time a creature breeds | The same weakness, and it has to stay under one day's energy anyway (`D-10`). |
| A mutation chance that rises each time a creature breeds | The idea from the merge meeting. The first thing to try if playtests show a problem. |
| Spending energy to hatch sooner | It turns energy into a way to skip waiting, and removes the one-a-day limit. |
| A limit on the size of a collection | Not needed for four players. |
