# Breeding and EX

**Owner:** Justin. This note holds the locked design for how genes pass from parents to offspring and how EX progress is earned. Decisions are logged in `DECISIONS.md`; this file holds the detail.

Not covered here: breeding limits, the energy cost, the hatch timer and releasing creatures (#56, which waits on the economy file).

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
