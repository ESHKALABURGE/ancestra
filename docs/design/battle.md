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

- A creature that is blocked by this rule keeps its bar full and acts as soon as the rule allows.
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

- **Changing Speed.** An effect can raise or lower a creature's Speed. Its bar fills faster or slower from the next tick.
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

## 2. How wild creatures choose (`D-62`, settles #23)

The server plays every wild creature. Players never have a move chosen for them (`D-16`).

### 2.1 Sharpness

Every encounter table and every boss entry has one number called **sharpness**, from 0 to 1. It is the chance that a wild creature makes its smart choice on a given turn instead of a random one.

- At 0 the creature is fully random. At 1 it always makes its smart choice.
- Justin sets sharpness, because encounter tables and bosses are his (`content/encounters/`). Kristian decides where encounter tiles are; what appears on them comes from the table.
- Difficulty comes mainly from which creatures a region holds. Sharpness is a second dial for tuning after playtests.

### 2.2 How a turn is chosen

On a wild creature's turn the server:

1. Lists the skills it can legally use right now, and the legal targets for each.
2. Rolls against sharpness.
3. **If the roll fails:** picks one of those skills at random and one of its legal targets at random.
4. **If the roll passes:** makes the smart choice for that creature's behaviour style (2.3).

All randomness comes from the server's seeded generator for that battle, so the same battle with the same seed and the same player choices always plays out the same way. Tests rely on this.

### 2.3 Behaviour styles

Each wild creature in an encounter table has one **style**. The style says what "smart" means for it. Launch styles:

| Style | Its smart choice |
|---|---|
| **Hunter** | Attacks the enemy with the least health left. |
| **Guardian** | If an ally is hurt and it has a skill that helps an ally, uses it on the ally who needs it most. Otherwise attacks the enemy that last hit one of its allies. |
| **Disruptor** | Goes after the enemy whose turn is coming soonest, using a skill that slows it or knocks its bar back if it has one. |
| **Erratic** | Has no smart choice. It is always random, whatever the sharpness. |

- If a style's smart choice is not possible on a turn (no such skill, no such target), the creature falls back to the Hunter choice.
- A style changes only which skill and target are picked. It never gives a creature anything its genes do not.
- The styles above assume skills can be told apart as "hurts an enemy", "helps an ally" and "changes turn order". That labelling is part of the menu of skill effects (#22, Justin and Jason).
- More styles can be added later as data.

### 2.4 Checked for abuse

- **Memorising the opponent to farm EX.** Sharpness below 1 and the Erratic style keep fights from being fully predictable. Learning a style and countering it is intended skill.
- **Does it need a judge.** No. Every rule above is something the server can work out.
- **Is it more than V1 needs.** A style is a different target preference on the same picker, so the cost over one fixed behaviour is small.

## 3. Bosses (`D-63`, settles #97)

### 3.1 What a boss is

A boss is a **hand-made group that fights by the normal battle rules**. Justin writes its exact creatures, genes, styles and sharpness in the encounter file.

- A boss group is one **boss** plus **escorts**, within the usual limit of three creatures a side.
- **The boss cannot be captured** (`D-18`). It may carry skills no player can ever have, so it can be as strange or as strong as the fight needs.
- **Escorts can be captured** by the normal roll after a win (`D-19`), with the normal energy gamble.
- Version 1 builds no special boss rules (extra turns, phases, oversized health). The encounter file is shaped so a later boss can carry them without a redesign.
- Launch needs one boss, for the first locked region (`D-32`).

### 3.2 How players get boss genes

The escorts carry the rare genes. A player beats the boss group, rolls to capture an escort, then breeds its genes onto their own team.

- This uses only what already exists: battles, the capture roll, the energy gamble and breeding. No items, no new mechanic (`D-29`).
- Rare genes are ordinary player skills. Jason designs them, and which ones are rare and where they appear is agreed in #136.

### 3.3 Fighting it, and fighting it again

- The boss stands on a fixed tile in its region. That tile is part of the region file (Kristian) and the map-to-battle hand-off (#32).
- **Every attempt costs energy on entry, win or lose, including the first.** This is an exception to `D-44`, which makes ordinary wild battles free beyond the steps to reach them. Justin proposes the amount, Jasper sets it in `content/economy.json`, and it must be less than one day's energy (`D-10`).
- **The first win opens the locked region**, together with the total level it needs (`D-32`).
- After that the boss stays on its tile and can be fought again at the same cost. A repeat win gives the same EX progress as any wild win, and the same capture rolls on the escorts. There is no bonus reward.

### 3.4 Checked for abuse

- **Farming the boss all day.** Limited by the entry cost and the daily energy reset. No bonus EX, so the boss is not the best place to farm EX.
- **Free retries.** Closed by charging on entry and not on a win.
- **Capturing the boss itself.** Not possible; only escorts are rolled for.
- **Overpowered boss skills leaking to players.** The boss cannot be captured or bred, so its own genes never enter a player's collection. Escort genes are balanced as normal player skills.

## 4. Menu of skill effects (PROPOSAL, waiting for Jason, #22)

> **Not decided.** This is Justin's proposal. It becomes a decision only when Jason says yes on #22. Jason: add, cut or change anything. Nothing is built on this until you agree.

Every skill is built from a short menu of effects that the battle rules know how to run. Jason combines them freely. If a skill needs something that is not on the menu, open an issue labelled `owner: justin` (`D-49`).

### 4.1 The menu (13 effects)

| Group | Effect | What it does |
|---|---|---|
| Damage | **Strike** | Damages one enemy. |
| Damage | **Sweep** | Damages every enemy, each for less. |
| Damage | **Flurry** | Several small hits in a row. |
| Survival | **Heal** | Restores an ally's health at once. |
| Survival | **Shield** | Absorbs damage for a few turns. |
| Survival | **Recovery** | Restores a little health at the start of each of the creature's turns. |
| Lingering | **Damage over time** | Hurts a creature at the start of each of its turns (poison, burn and the like). |
| Control | **Stun** | The target loses its next turn. |
| Control | **Provoke** | For a few turns, enemies that choose a single target must choose this creature. |
| Tempo | **Speed up or down** | Raises or lowers a creature's Speed for a few turns. |
| Evasion | **Invisible** | For a turn, the creature cannot be chosen as a target. |
| Cleanup | **Cleanse** | Removes harmful effects from an ally. |
| Offence support | **Empower or expose** | A creature deals more damage, or takes more damage, for a few turns. |

How long "a few turns" is, and how strong each effect is, are Jason's numbers. As an illustration only, Empower might be one and a half times damage.

### 4.2 The shape of a skill

A skill has:

- **One or two effects** from the menu.
- **Who it targets:** one enemy, all enemies, one ally, all allies, or itself.
- **How strong it is**, and how long it lasts where that applies.

### 4.3 Cooldowns (a suggestion for Jason's #24)

Justin suggests that skills have cooldowns, and that any skill with Invisible always has a cooldown longer than one turn. Whether skills have cooldowns at all is Jason's decision in #24.

### 4.4 Rules the battle system applies

- **The same effect does not stack.** If an effect lands on a creature that already has it, the stronger one stays and its timer restarts. Different effects sit side by side.
- **Durations are counted in the affected creature's own turns.**
- **Stun.** A stunned creature cannot be stunned again until it has taken a real turn. A turn lost to Stun counts as a turn taken (section 1.2).
- **Provoke** narrows which targets a player may choose. It never chooses for them (`D-16`). Skills that hit all enemies ignore it.
- **Invisible:**
  1. A side must always have at least one creature that can be targeted. The last targetable creature on a side cannot become invisible, so it does nothing in a one-creature team.
  2. A creature must be targetable for one full turn of its own before it can be invisible again. This holds whatever the cooldowns are, because an ally could otherwise keep hiding it.
  3. It only stops the creature being chosen. Sweep still hits it and damage over time still hurts it.
  4. Invisible and Provoke cancel each other. A creature cannot have both.
- **No launch effect moves a turn bar directly.** Section 1.4 allows it, but nothing on this menu uses it, so it need not be built for version 1.

### 4.5 Sudden death

After a set number of turns in one battle, every creature takes damage at the start of each of its turns, and that damage keeps growing until one side falls.

- It applies in wild battles and PvP.
- The turn count where it starts and how fast it grows are settings, to be tuned after playing.
- It exists because a team built on Heal, Shield and Recovery could otherwise undo damage forever, and a PvP match with energy wagered must be able to end.

### 4.6 The groups are also labels

The wild creature styles (section 2.3) read the group of each effect: a Guardian looks for Survival effects, a Disruptor for Tempo and Control. Nobody labels skills by hand.

### 4.7 Left out of version 1, on purpose

| Left out | Why |
|---|---|
| Raising or lowering individual stats | Empower or expose covers the need without depending on the stat list. |
| Filling or knocking back a turn bar, extra turns | The most abusable effects on a speed meter. Speed up or down already makes the meter matter. |
| Removing an enemy's helpful effects, immunity to harmful effects | Cleanse and effect timers already answer control and shields; sudden death covers the rest. |
| Revive, cannot-be-damaged, survive-at-one-health | They stall fights and complicate how a battle ends. |
| Counter-attack, reflect | They act outside a creature's own turn, which is a new kind of rule. The most likely to be added later. |
| Life-steal | A two-effect skill (Strike plus Heal) already does it. |

Critical hits are not an effect. If Jason's stats include a crit chance, it is handled in the damage formula (#28).

### 4.8 Checked for abuse

- **Stun-locking.** Closed by the no-repeat rule and the guardrail in 1.2.
- **Never being targetable.** Closed by Invisible rules 1 and 2.
- **Free immunity from Invisible.** Closed by rule 3.
- **Stacking one effect many times.** Closed by the no-stacking rule.
- **Fights that never end.** Closed by sudden death.
- **Defence outweighing offence.** Five effects help a team survive; Empower or expose is there so offence has a tool too. Worth watching in playtests.

### 4.9 Questions for Jason

1. Is anything missing that a skill you have in mind would need?
2. Is there anything here you would never use and would cut?
3. Are you happy for skills to have cooldowns (your #24)?
4. Will your stats include a crit chance? That shapes the damage formula we agree in #28.
