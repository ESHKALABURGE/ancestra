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
3. A bar is **full** when it reaches the full mark. The full mark is one setting: **10,000**. Speeds are around 100, so a bar takes about 100 ticks to fill, and 10% more Speed gives about 10% more turns.
4. If no bar is full, the next tick runs. If one or more are full, those creatures act, one at a time, in the order given in 1.3.
5. When a creature acts, its bar goes back to empty.
6. All bars start empty, so the first turn of a battle goes to the fastest creature.
7. A defeated creature leaves the order immediately and its bar is ignored.

Illustration only (these are not real stats; the real ones are Jason's): with a full mark of 100, a creature with Speed 25 acts every 4 ticks and a creature with Speed 20 acts every 5 ticks. Over 20 ticks the first acts 5 times and the second 4 times.

### 1.2 The guardrail: two turns in a cycle at most

A **cycle** ends each time every living creature has had a turn. The next cycle starts at once, and the count of turns starts again from zero.

**Within a cycle, no creature may take a third turn before every living creature in the battle has had one.**

Stated exactly: count the turns each living creature has taken in this cycle. A creature may take a turn only if its count is less than two. As soon as every living creature's count is one or more, the cycle is over and every count goes back to zero.

- A creature that is blocked by this rule holds its bar at exactly full. The bar does not fill any further while it waits, and the creature acts as soon as the rule allows.
- A turn that is skipped (for example by an effect that makes a creature lose its turn) counts as a turn taken.
- Only living creatures are counted. When a creature is defeated, the cycle is worked out again without it. If it was the only creature that had not yet had a turn, the cycle is over at that moment.
- A much faster creature therefore gains one extra turn in every cycle, for the whole fight, and never more than one.

Illustration only (not real stats): with Speed 100 against Speed 10, every cycle runs fast, fast, slow. After ten cycles the fast creature has had 20 turns and the slow one 10.

The count used to run over the whole battle, which let a fast creature get two turns ahead once and no further. Counting per cycle replaced that (`docs/decisions/2026-12-27-two-turn-limit-counts-per-cycle.md`, #267).

**On the screen a cycle is called a round.** The round is over after the turn that closed the cycle has been played out. Everything that ticks or runs out does so then, for everybody together (section 7.3), and the next round starts. The strip of coming turns shows the number of the round and where the next one starts.

This one rule is what stops the two classic abuses of a speed meter: one creature acting again and again, and one creature never getting to act. It applies whatever skills are used.

### 1.3 Ties

When two or more bars are full at the same time, they act in this order:

1. The creature whose bar is **further past the full mark** goes first.
2. If still tied, the creature with the **higher current Speed**.
3. If still tied, the **tie-break order**. The server draws this order once, at random, when the battle starts. It lists every creature in the battle, stays the same for the whole battle, and is shown to both sides.

The same ladder is used in wild battles and in PvP.

### 1.4 What can change the order during a fight

The battle rules support two kinds of change. Both take effect immediately, and the turn-order display updates at once.

- **Changing Speed.** An effect can raise or lower a creature's Speed. Its bar fills faster or slower from the next tick. **Speed can never be lowered to zero.** An effect can never push a creature below half of its own normal Speed (`docs/design/creatures.md` section 3.3). Without that floor a slowed creature would never act, and the guardrail in 1.2 would then hold every other creature for good.
- **Moving a bar directly.** An effect can add to a creature's bar or take away from it.

Two limits:

- **A creature cannot add to its own bar.** An effect that fills a bar must target an ally.
- **The guardrail in 1.2 always applies.**

This section says what the rules will support. Which of these effects exist as skills, and how strong they are, is not decided here. That is the menu of skill effects (#22, Justin and Jason) and the sizes are Jason's.

### 1.5 What the screen must show

The battle screen must show the upcoming turn order to both sides at all times, because players plan around it. How it looks is Jasper's.

- **Before a wild fight,** the player sees the wild creatures that stand there: how many, their class and their bodies with every part. Nothing else about them is sent: no skill, no number, no style. Exactly these creatures are fought, also after a reload.
- **A fight opens with who goes first.** Both teams arrive, a sign names the first creature and shows who comes after it, and only then does anybody move. It takes about two seconds and a press skips it. A wild fight does it in about one second once the player has seen it a few times; a boss and a match keep the whole of it. A player who comes back to a fight goes straight into it. In PvP the first turn's clock starts after it (`docs/design/pvp.md` section 1.1).
- **Every turn shows who acts, with which card and on whom,** and the other side's turns show it before the blow lands.
- **What happened is told in pictures:** one row for each turn, with who acted, the card and whom it reached. A card that is still a "?" (section 5) stays one there.

### 1.6 Checked for abuse

- **Building only fast creatures.** Speed is the strongest single stat under a meter. Two things hold it back: the guardrail caps the gain at one extra turn per cycle, and with no creature levels the gap between fast and slow comes only from class and genes. **For Jason:** the spread of Speed between classes decides how strong this is. A narrow spread keeps it a trade-off; a wide spread makes Speed the only stat that matters.
- **Chaining bar-fills or knock-backs.** Closed by the guardrail and by the rule that a creature cannot fill its own bar.
- **Stalling in PvP.** The turn timer is per turn (`D-34`), so extra turns cannot be used to run down a clock. Matches will vary in length.
- **Luck.** Only step 3 of the tie ladder is random, it is drawn once, and both sides can see it.
- **Moving first.** In fights played by the computer between two equal teams, the side that moves first wins 49 of 100 (#138). So the order does not decide a fight by itself.

### 1.7 Checked with fights played by the computer (#138)

- **The full mark was 100 and is now 10,000.** At 100 every bar was full after one or two ticks. More Speed then never gave an extra turn, and being slowed by 1% cost a creature half of its turns, as much as being slowed by 50%.
- **A bar still empties after a turn.** With the new full mark at most about 1% of a bar is lost, so nothing has to be kept.
- **The tie-break order stays the same for the whole battle,** because moving first gives no advantage.

## 2. How wild creatures choose (`D-62`, settles #23)

The server plays every wild creature. Players never have a move chosen for them (`D-16`).

**Rewritten on 29 December 2026** (`docs/decisions/2026-12-29-wild-creatures-that-think.md`, proposed). Before, a wild creature made its style's one smart choice with a certain chance, and anything at random otherwise.

### 2.1 Sharpness: how much it notices

Every encounter table and every boss entry has one number called **sharpness**, from 0 to 1. It says how well a wild creature thinks.

- A creature does not roll between a clever move and a random one. It always looks for the best move it can see. A duller one **sees less**.
- On each turn it may or may not notice each of these things. The sharper it is, the more often it does:

| What it may notice | The mistake when it does not |
|---|---|
| That it has the mana for a big skill | It stays with small skills, and its mana piles up |
| That a hit is enough to defeat somebody, or far too much | It hits a healthy one hard while another is nearly down |
| Class strength, Empower, Expose, the region and combos | It hits with the wrong class, or uses a combo skill that does nothing extra |
| What is on a creature already | It burns somebody who is burning, or stuns somebody who cannot be stunned |
| That mana can be saved | It uses the best skill it can pay for now, and never rests |
| Its friends | It does not see who is about to fall, or what would help a friend's combo |

- It may also judge a move a little too high or too low. That is much at low sharpness and nothing at 1.
- **Each region is sharper than the one before, and a boss is the sharpest.** The numbers are in `content/encounters/`:

| | Sharpness | What that looks like |
|---|---|---|
| Region 1 | 0.2 | A beginner. Mostly small skills, and it often misses what is there |
| Region 2 | 0.5 | Uses its big skills, sees most weak spots, and saves up mana half of the time |
| The locked region | 0.7 | Rarely misses anything. Saves up, and works with its friends most of the time |
| The practice boss | 0.8 | Plans its mana two turns ahead and works with its helpers |

- Justin sets sharpness, because encounter tables and bosses are his. Kristian decides where encounter tiles are; what appears on them comes from the table.
- What each sharpness notices is a table of numbers in `packages/game-rules/src/battle/wild-mind.ts`. A saved fight and a sealed boss keep the number they have: 0 is still the dullest and 1 the sharpest.

### 2.2 How a turn is chosen

On a wild creature's turn the server:

1. Sees what the creature notices this turn (2.1).
2. **Tries every move it could make,** each skill and the plain attack on every legal target, with the same rules as a real move but without luck. It weighs what each one would do: Health taken, somebody defeated, a friend healed or shielded, a turn taken away, a combo set up. Anything that would do nothing is worth nothing.
3. If it thinks about saving, adds what it could still do on its **next one or two turns** with the mana each move leaves. Resting is then one of the choices. A skill that gives mana counts for what that mana can do.
4. Takes the best.

**It knows only what a player in its place could see:** who is standing, their class, their Health and mana, what is on them, the coming turns and what has happened so far. An enemy's Attack, Defense, Speed, Luck, skills and EX are taken out before it starts to think. It takes every enemy for an ordinary creature with 100 Attack and Defense. It does know the skills of its own side.

All randomness comes from the server's seeded generator for that battle, so the same battle with the same seed and the same player choices always plays out the same way. Tests rely on this.

### 2.3 Behaviour styles

Each wild creature in an encounter table has one **style**. The style says what it **cares about most**. It still sees the other good moves, and takes one when it is clearly better.

| Style | What it cares about | Whom it would rather aim at |
|---|---|---|
| **Hunter** | Taking Health, and above all defeating somebody. Little about helping | The enemy with the least Health left |
| **Guardian** | Healing, shielding and cleaning its friends, and standing in front of them | The enemy that last hit its side |
| **Disruptor** | Stunning and slowing enemies, and making its side faster | The enemy whose turn comes next |
| **Erratic** | Something else every turn: it is one of the three above, drawn anew each time | As that one |

- A style changes only which skill and target are picked. It never gives a creature anything its genes do not.
- Nobody labels skills by hand. A creature sees what a skill does by trying it.
- More styles can be added later as data: a style is one line of numbers in `wild-mind.ts`.

### 2.4 Checked for abuse

- **Memorising the opponent to farm EX.** Every sharpness below 1 misses or misjudges something now and then, and an Erratic one keeps changing, so fights are never fully predictable. Learning a style and countering it is intended skill.
- **An enemy that knows too much.** Closed: what a player could not see is taken out before it chooses, and a test holds that.
- **Does it need a judge.** No. Every rule above is something the server can work out.
- **Is it more than V1 needs.** One picker plays every style and every region. What differs is two short tables of numbers.

**Measured** with `npm run enemies`, which plays a few thousand fights in about a minute and can be run again for any set of skills. On the first map a first creature wins as often as before. The numbers of the day it was made are in the decision.

### 2.5 A new player's first day (settles #52)

A new player starts with one creature (`D-30`) and no free energy (`D-09`). There is **no rule only for new players**: no free creatures, no capture that is certain, and no tutorial.

The first day is made gentler on the starting maps themselves:

- **Better capture odds.** Each encounter table has a capture modifier, and the starting maps' tables raise the chance of a capture. The rule belongs to the capture design (#53).
- **Fights one creature can win.** How many wild creatures a starting table sends, and how sharp they are, is set in the table like any other (sections 2.1 to 2.3) when the tables are written (#67).
- **One wild creature at a time on the first map.** On the map where everyone starts, the middle map of region 1, a wild group is always one creature, and so it is on the other eight maps of region 1. Decision: `docs/decisions/2026-12-29-how-many-wild-creatures-come.md`.

All three apply to every player on those maps, new or not. Nothing is saved per player.

**Checked for abuse.**

- **An experienced player farming the starting maps.** Allowed. A starting map gives the lowest EX value (`D-65`), and what can appear there is set in its table (#67).
- **Padding, double counting, judgement calls:** none.
- **Is it more than version 1 needs.** It adds nothing of its own. The one number it uses belongs to the capture design.

**Left out of version 1.**

| Left out | Why |
|---|---|
| Captures that always succeed for a new player | Needs a number saved per player and a special case in the roll. The capture modifier does the same job with neither. |
| A guided tutorial that hands out creatures | A screen flow of its own. |

## 3. Bosses (`D-63`, settles #97)

### 3.1 What a boss is

A boss is a **specially written group that fights by the normal battle rules**. Its exact creatures, genes, styles and sharpness are written once and kept sealed, so that none of the four knows them before the fight (section 3.5).

- A boss group is one **boss** plus **escorts**, within the usual limit of three creatures a side.
- **The boss cannot be captured** (`D-18`). It may carry skills no player can ever have, so it can be as strange or as strong as the fight needs.
- **Escorts can be captured** by the normal roll after a win (`D-19`), with the normal price for a try and the normal energy gamble.
- Version 1 builds no special boss rules (extra turns, phases, oversized health). The encounter file is shaped so a later boss can carry them without a redesign.
- Launch needs one boss, for the first locked region (`D-32`).

### 3.2 How players get boss genes

The escorts carry the rare genes. A player beats the boss group, rolls to capture an escort, then breeds its genes onto their own team.

- This uses only what already exists: battles, the capture roll, the energy gamble and breeding. No items, no new mechanic (`D-29`).
- Rare genes are ordinary player skills. The ones a boss's escorts carry are written in the sealed session (section 3.5), inside the limits Jason sets for a rare gene (#136).

### 3.3 Fighting it, and fighting it again

- The boss stands on a fixed tile. Which map that tile is on belongs to Kristian's world files and the map-to-battle hand-off (#32).
- Since the merge meeting on 27 December a **region** means a themed block of 3 by 3 maps (`D-77`). Which map holds a boss, and what its first win opens, is being redrawn by Kristian (#157). The rules in this section do not change.
- **Every attempt costs energy on entry, win or lose, including the first.** This is an exception to `D-44`, which makes ordinary wild battles free beyond the steps to reach them. The group confirmed this exception at the merge meeting (`D-81`). Justin sets the amount in `content/economy.json`, and it must be less than one day's energy (`D-10`).
- **The first win opens the locked region**, together with the total level it needs (`D-32`).
- **Until a player has beaten the boss, they can try it as often as they can pay.**
- **Once they have beaten it, they get one fight against it a day**, at the same cost. The group settled this at the merge meeting on 27 December.
  - The day is the player's own, and turns over at their reset time (`D-78`).
  - Every fight they enter counts, win, lose or run away. Turning back before pressing Fight is not entering, so it does not count.
  - The day of the first win counts as that day's fight, so the next one is the following day.
  - A player who has had the day's fight is told when the next one opens, and is refused before any energy is taken.
  - How many fights a day is one setting, `DAILY_FIGHTS_WITH_A_BEATEN_BOSS` in `convex/bossSettings.ts`.
- The boss stays on its tile after it is beaten. A repeat win gives the same EX progress as any wild win, and the same capture rolls on the escorts. There is no bonus reward.

- The awakened boss has its own rules for this (3.6).

### 3.4 Checked for abuse

- **Farming the boss all day.** Closed by the one fight a day once it is beaten. No bonus EX, so the boss is not the best place to farm EX.
- **Free retries.** Closed by charging on entry and not on a win.
- **Running away to keep the day's fight.** Closed: a fight that was entered counts, however it ends.
- **Capturing the boss itself.** Not possible; only escorts are rolled for.
- **Overpowered boss skills leaking to players.** The boss cannot be captured or bred, so its own genes never enter a player's collection. Escort genes are balanced as normal player skills.

### 3.5 Who writes a boss, and where it is kept (settles #201)

None of the four should know a boss before fighting it, Justin included. So no person writes one. For the same reason the game shows wild creatures before the fight (section 1.5), but only says that a boss is there.

**Who writes it.**

- An AI writes the boss and its escorts in one separate session, run once before launch. No AI runs inside the game.
- It works inside the **public limits** below, which are the same for every boss and say nothing about any one of them.
- Anything unusual a boss does is built from the menu of skill effects (#22). New battle code cannot be secret in the repo, so a boss never needs any.
- The escorts' rare genes are written in the same session, inside the limits Jason sets for a rare gene (#136).
- The session saves only the sealed file, and says only whether the automatic check passed.

**The public limits** (#357). The numbers are in `packages/game-rules/src/encounter/boss-limits.ts`, and the automatic check holds every sealed boss to them.

| What | Limit |
|---|---|
| Creatures | The boss and exactly two escorts |
| Strength of the whole group | 28 to 64 points |
| Styles | Any of the four in section 2.3 |
| Sharpness | 0.5 to 0.8 |
| Mana the boss gains each turn | 2 or 3. Every other creature gains 2 |
| Effects on the boss's own skills | Any from the menu in section 7.1 |
| Numbers on the boss's own skills | Never bigger than the biggest a player's skill has for the same effect |
| EX a win gives | 8 to 10: like any wild win in its region |
| Capture modifier | 0 |

How the points are counted, over all twelve genes of the group:

- A common skill is 1 point, an uncommon one 2 and a rare one 3. EX adds 1.
- One of the boss's own skills is 9 points.
- The practice boss has 57.

**The computer also has to play it.** Points alone do not say how hard a boss is, because it matters more how well the three creatures work together. So whatever writes the boss also lets the computer fight it, and keeps only a boss that passes:

- **A good team wins 25 to 42 of 100 fights.** The aim is 1 in 3, about as hard as the practice boss.
- **The good team** is a new random one for every fight: three creatures of three different classes, all four parts of each from its own class, with common and uncommon skills only and no EX.
- **How it is played.** On every turn the computer tries each move, plays a few turns on, and takes the one that leaves its side best off. It has to look ahead, or it never saves up mana. The boss group plays as it does in the game, in the boss's own region. Played this way, the practice boss is beaten about 38 times in 100.
- **At least 1,500 fights**, so that luck moves the result by only 2 or 3 in 100.
- If a boss is outside the range, change its sharpness first and then its skills, always inside the limits above.
- Like the automatic check, it says only pass or fail about a sealed boss, and never the number of wins.

**Proposed on 29 December 2026: what makes a boss worth fighting.** Learned from the practice boss, and not agreed yet (`docs/decisions/2026-12-29-a-boss-has-a-plan.md` and `docs/decisions/2026-12-29-a-boss-is-beaten-by-a-plan.md`).

- **A boss has one plan.** A few skills of its own that belong together, up to all four, and that a player can see coming, understand after one lost fight, and spoil.
- **The plan happens.** In fights played by the computer, its big moment comes about once a fight or more, and not in every one.
- **There are several answers.** No class wins less than 20 or more than 45 of 100 fights. Always aiming at the same creature first never wins more than 45. All three of the group are sometimes the first to fall.
- **The helpers have a part in it,** so the choice of whom to stop first is a real one.
- **Each helper is worth catching,** for a different kind of team: whole, with at least one rare skill of the region, and with parts that work together.
- **It has a name and one line on its tile** (`name`, up to 20 letters, and `tileLine`, up to 90). Neither tells the plan. The name is one people still know years later, like a great boss of a big online role-playing game: a proper name or a title with weight. Never a description of what it does, a pun or a joke.
- **It is about as sharp as a wild creature gets** (0.7 or 0.8). A plan needs a boss that saves up for it, so a dull one is just a list of skills. If it is too hard, make its own skills smaller first.
- **Its own skills wear a picture of their own** when it has one, or that of an ordinary skill of the same class and body part. A boss may be drawn as one whole picture instead of from parts (`picture`).
- **A combo of one of its own skills** may make a hit, heal or shield up to 200% stronger. A player's skill has at most 100%.

**Where it is kept.**

- In a **sealed file**: scrambled, so that it cannot be read by opening it. The boss of a season is sealed together with the rest of that season's world (`docs/design/season-seed.md` section 4).
- The key is kept in the server's private settings and never in the repo. The server unseals the file when a fight starts.
- The browser is never sent a skill the player has not discovered (`D-75`), so the boss cannot be read from what the screen receives either.
- The escorts are sealed with the boss.

**What "secret" means here.** Nobody can read a boss by accident. Whoever holds the server's private settings could unseal it on purpose, and whoever ran the writing session has its history on their computer and agrees not to read it. Among four relatives that is accepted.

**Checking a boss nobody has read.**

- An automatic check confirms that the sealed boss fits the public limits and the content rules. It reports pass or fail and nothing else.
- The person approving the pull request cannot read the file, and relies on that check.
- The practice world has its own practice boss, so nobody meets the real one early. It is an open file in `content/encounters/` that everyone may read, and a sealed world never uses it.
- If the real boss turns out to be broken once it has been fought, a new one is written the same way and replaces it.

**Checked for abuse.**

- **Peeking.** Possible only on purpose, for whoever holds the key or ran the session. Accepted.
- **Reading it from the browser.** Closed by `D-75`.
- **Telling the others after the first fight.** Allowed, as with any discovered skill.
- **A boss that is far too strong or too weak.** Held by the public limits and by the fights the computer plays, and replaced if it is broken.
- **Padding, double counting, judgement calls:** none. The one human step, approving the pull request, relies on the automatic check.
- **Is it more than version 1 needs.** No new game feature. It needs a small sealing tool and a check.

**What this needs from the others.**

- **Kristian:** the sealing tool, the key in the server's private settings, and unsealing when a fight starts.
- **Jasper:** how a boss looks. Art in the repo can be seen by anyone, so the look needs its own answer. A proposal is on #201.
- **Jason:** the limits for a rare gene (#136).

### 3.6 The awakened boss

Decision: `docs/decisions/2027-01-01-the-awakened-boss.md`.

- **The season's boss, once more and stronger.** It keeps its picture and gets a light round it. It has its own numbers, skills and helpers, inside the limits of 3.5, and is sealed with the rest.
- **It stands in the locked region,** so the first boss has to be beaten before anybody gets there.
- **It opens at its own total level** (`awakenedBoss` in `content/economy.json`, 65). Below it, the tile says which level it needs and the fight is refused at no cost.
- **One try a day, from the first one on,** win, lose or run away. Each costs the same energy as the first boss.
- **Every win leaves one echo** for breeding (`breeding-ex.md` section 1.8). The helpers can be caught as always.
- A boss is awakened when its file says so (`awakened`).

## 4. Leaving a fight, and the hand-off to the map (`D-67`, settles #32 with Kristian)

What happens around a fight is Kristian's and is written in `docs/design/world.md` section 2: where the player ends up after a win, a loss or running away, what running away costs, what the map sends to start a fight, and what the battle system sends back. Justin agreed to it on the pull request for #32. This section holds only the battle side.

### 4.1 Running away

- A player may run away from a **wild or boss** fight. It is chosen on the player's **own turn**, in place of a move.
- Running away gives no EX and no capture roll, and never counts as beating a boss.
- **Running away is not a loss.** The player stays on the tile they were on and pays a small energy cost. A loss sends them back to the entrance of the map. The cost, and the rule that the option is not offered when the player cannot pay it, are Kristian's and are in `docs/design/world.md` section 2.1.
- A boss entry cost already paid is not given back.
- There is no running away in PvP. Leaving a PvP match is a forfeit (#60).
- Wild creatures never run away.

### 4.2 An interrupted fight

- A wild or boss fight that is interrupted is saved and waits for the player. It resumes exactly where it stopped, with the same seed, so nothing can be re-rolled by closing the app.
- If it is still unfinished at the player's own daily reset (`D-78`) it ends as a loss.

### 4.3 What the battle system sends back

The result (`win`, `loss` or `fled`), how the fight ended, the creatures captured once the capture step is finished, and the EX progress each creature earned (`docs/design/breeding-ex.md` section 2). The exact fields are in `docs/design/world.md` section 2.3.

### 4.4 Checked for abuse

- **Running to re-roll which wild creatures appear.** Costs the running cost each time, plus the steps to find the next encounter.
- **Running from a fight that is going badly, to dodge the loss.** Allowed. It costs energy and gives nothing. It does make running cheaper than losing, so real losses will be rare; the running cost is one setting Jasper can raise if playtests show that fights have stopped being risky.
- **Closing the app to dodge a loss or re-roll a turn.** Closed: the fight waits, resumes with the same seed, and ends as a loss at the player's reset.
- **A boss loss costs twice,** the entry cost and the walk back. Accepted; it is counted when the entry cost is set (#151).

## 5. Undiscovered skills (`D-75`)

Agreed at the merge meeting on 27 December as an addition to version 1 (`D-79`). The details below are Justin's.

Every body part is a skill. Until a player has **discovered** a part, its skill card shows as a **"?"** for that player.

### 5.1 How a part is discovered

A part becomes discovered, for that player and for good, the first time either of these happens:

- **They see its move used** in any fight they are in: by a wild creature, a boss, an escort or an opponent in PvP.
- **They own a creature that has it:** the starter, a capture, an offspring or a mutation.

The EX version of a skill is discovered separately, in the same two ways.

### 5.2 What a "?" hides, and what it does not

- **Hidden:** the skill's name, its description and what it costs.
- **Still shown:** how much mana the creature has, as on every creature.
- **Still shown:** the body part itself on the creature, which slot it is in, and the creature's class. When the move is used, the player sees what it did: who was hit, the damage, and any effect that landed.
- A player's own creatures never show a "?".

### 5.3 Where it applies

- In wild fights, boss fights and PvP, including the PvP draft. An opponent's undiscovered parts are hidden from you, and yours from them.
- The moment a "?" move is used, it is discovered, and its card is shown from then on.

### 5.4 What this needs from the others

- **Kristian:** each player has a saved list of discovered parts. That is new saved data, so it goes through the shared data shapes (#33).
- **The server never sends a hidden card to the browser.** It sends "?" in its place, so the text cannot be read out of the page.
- **Jasper:** how a "?" card looks, in a fight and in the collection.
- **Nobody knows any skill from the start,** beyond those of their own first creature.

### 5.5 Checked for abuse

- **Reading hidden cards from the browser.** Closed: the server does not send them.
- **Telling each other what a skill does.** Allowed. Among four relatives, sharing what you found is part of the game.
- **Padding, double counting, judgement calls:** none. Discovery gives no XP, energy or EX, and the server decides it from what happened in a fight.

## 6. Region modifiers (`D-76`)

Agreed at the merge meeting on 27 December as an addition to version 1 (`D-79`). A region is a themed block of 3 by 3 maps (`D-77`). The details below are Justin's.

### 6.1 The rule

- A region may carry **one modifier**.
- In version 1 a modifier does one kind of thing only: it makes **one class stronger or weaker** in that region.
- It applies to **every creature of that class** fighting there: wild creatures, bosses, escorts and the player's own.
- A creature's class is its majority class (`D-21`).
- PvP has no location, so modifiers never apply in PvP.

### 6.2 What a modifier changes, and where (settles #194)

- **Damage dealt, and nothing else.** Creatures of the favoured class deal more damage in that region. A modifier never changes a stat, so Speed and turn order are the same everywhere.
- **Size.** One setting per region. The starting size is 10% more damage dealt, to be tuned after playing.
- **With other bonuses.** How it combines with the other bonuses on a hit is part of the damage formula.
- **Two regions are open at launch** (`docs/design/world.md` section 1.1), and this covers both. The locked region's modifier is decided when that region is built.
- **The starting region has none.** A new player's first creature is neither helped nor hurt by where the game begins.
- **The second region favours one class.** The class is chosen when that region's encounter table is written, and is named there (`content/encounters/`). It does not wait for a region theme. A theme never decides which classes live in a region (`docs/design/world.md` section 1.4); the modifier is the only link between the two.

### 6.3 What it must never become

- **Creature levels by another name.** A modifier never applies to wild creatures alone. Deeper regions are made harder the ways listed in `docs/design/breeding-ex.md` section 2.5.
- **A hidden rule.** The modifier is shown to the player on the region and map screens before they fight (Jasper).

### 6.4 Checked for abuse

- **Bringing a team of the favoured class.** Intended. It is the reason the rule exists.
- **Farming EX where your class is favoured.** The EX value of each encounter is set by Justin (`D-65`) and takes the modifier into account.

## 7. Skill effects (settles #22)

Every skill is built from a short menu of effects that the battle rules know how to run. Jason combines them freely. If a skill needs something that is not on the menu, open an issue labelled `owner: justin` (`D-49`).

### 7.1 The menu (14 effects)

| Group | Effect | What it does |
|---|---|---|
| Damage | **Strike** | Damages one enemy. |
| Damage | **Sweep** | Damages every enemy, each for less. |
| Damage | **Flurry** | Several small hits in a row. |
| Survival | **Heal** | Restores an ally's health at once. |
| Survival | **Shield** | Absorbs damage for a few turns. |
| Survival | **Recovery** | Restores a little health at the end of every round. |
| Lingering | **Damage over time** | Hurts a creature at the end of every round. A skill may say that it is **burn** or **poison** (section 7.3). |
| Control | **Stun** | The target loses its next turn. |
| Control | **Provoke** | For a few turns, enemies that choose a single target must choose this creature. |
| Tempo | **Speed up or down** | Raises or lowers a creature's Speed for a few turns. |
| Evasion | **Invisible** | For a turn, the creature cannot be chosen as a target. |
| Cleanup | **Cleanse** | Removes harmful effects from an ally. |
| Offence support | **Empower or expose** | A creature deals more damage, or takes more damage, for a few turns. |
| Mana | **Mana** | Gives mana to the creature using it, to a friend, or to its teammates. Nothing takes mana away. |

How long "a few turns" is, and how strong each effect is, are Jason's numbers.

### 7.2 The shape of a skill

A skill has:

- **One or two effects** from the menu. A **rare** skill may have up to four (#373).
- **What it costs:** from 0 to 10 mana. The EX version costs the same.
- **Who it targets:** one enemy, all enemies, one ally, all allies, or itself.
- **How strong it is**, and how long it lasts where that applies.
- **On some skills, a combo:** one part of the skill is stronger when something is already true. It says four things:
  - **Whose effects to look at:** the creature using the skill, or its target.
  - **Which effect must already be there:** burning, poisoned, shielded, healing each turn, faster, slower, hidden and so on.
  - **What gets stronger:** the skill's hits, its healing, or its shield. Nothing else on the skill changes.
  - **By how much,** in percent.

  The EX version has the same combo.

**Costs and the plain attack** (`docs/design/creatures.md` sections 4.2 and 4.3): every skill costs mana, and none has a waiting time. Every creature also has a plain attack on one enemy that costs nothing, so it can always move. How much mana a creature starts with and gains are settings.

**The numbers on a card** (`docs/decisions/2026-12-29-a-card-shows-what-the-creature-really-does.md`): on a creature, a card shows what that creature really does with the skill: the strength with its own Attack, against a Defense of 100, rounded, before chance and luck. While something on the creature changes that (Empower, its class effect, the region, or its own combo), the card shows the changed number with an arrow, and says what changed it and by how much. What sits on the enemy never changes the card. The rules work this out with the same functions as a real hit (`packages/game-rules/src/battle/real-numbers.ts`). A burn or poison is shown as its total, which can differ by a point or two from what it does, because each turn of it is rounded.

### 7.3 Rules the battle system applies

- **The same effect does not stack.** If an effect lands on a creature that already has it, a stronger one takes its place, and one just as strong restarts the timer. **A weaker one changes nothing,** not even the timer, and the battle says so. Different effects sit side by side. (`docs/decisions/2026-12-28-a-weak-effect-does-not-restart-a-stronger-one.md`)
- **A player sees what would be wasted.** While a skill is looked at, each creature on which a part of it would do nothing says so and why, and a skill that would do nothing at all says "No effect" on its card. After the move the same is shown on the creature. It is a warning only: the skill can be used all the same.
- **Burn and poison are two different effects.** A creature can carry one burn and one poison at most, each with its own strength and timer. A second burn meets only the burn, and a second poison only the poison. Cleanse removes both.
- **Damage over time with no label counts as the same effect as either.** Whichever lands first, the stronger one stays with its own name, and a weaker one changes nothing. On a creature that has both a burn and a poison, it meets the stronger of the two and leaves the other alone. So a creature never carries more than two.
- **Durations are counted in rounds.** The round an effect lands in counts. The number on it goes down by one at the end of every round, and at 0 it is gone.
- **Mana.** Each creature has its own, from 0 to 10.
  1. It starts a battle with 3 and gains 2 at the start of every one of its turns, also one lost to Stun or to the clock.
  2. A skill is paid for when it is used. A creature without enough mana cannot use it.
  3. **Rest** is always allowed. It ends the turn and gives 2 more. On a full bar it gives nothing.
  4. Mana above 10 is lost. Nothing takes mana from a creature except its own skills.
  5. When a skill gives mana to the whole team, it goes to the teammates and not back to the creature that paid. A creature that fights alone gets it itself.
  6. Everyone sees how much mana every creature has.
- **The start of a turn.** The creature gains its mana. A stunned creature then loses its turn. Otherwise it chooses its move.
- **The end of a round.** For every creature still standing, in this order:
  1. Damage over time. A burn and a poison each hurt, in the order they landed.
  2. Recovery. A creature defeated by step 1 is not healed.
  3. Sudden death damage, in every round after the tenth (section 7.4).
  4. Every effect timer goes down by one.
- **Stun.** A stunned creature cannot be stunned again until it has taken a real turn. A turn lost to Stun counts as a turn taken (section 1).
- **Provoke** narrows which targets a player may choose. It never chooses for them (`D-16`). Skills that hit all enemies ignore it.
- **Invisible:**
  1. A side must always have at least one creature that can be targeted. The last targetable creature on a side cannot become invisible, so it does nothing in a one-creature team.
  2. It lasts for the round the creature hides in and the next one. After that the creature must be targetable for one full round before it can be invisible again. An ally could otherwise keep hiding it.
  3. It only stops the creature being chosen. Sweep still hits it and damage over time still hurts it.
  4. Invisible and Provoke cancel each other. A creature cannot have both: when one lands on a creature, it removes the other.
  5. A skill that hides the whole team leaves the creature using it in sight. The rest of that skill still reaches everyone.
- **Combos** (section 7.2):
  1. A combo is judged on the battle as it was **before the skill was used**. A skill that burns and hits never sets off its own combo.
  2. It is judged for each creature the effect lands on. A skill on every enemy hits harder only on the ones that are already burning.
  3. When a skill on one enemy heals or shields its user, "the target" is still the enemy that was chosen.
  4. Any source counts: a friend's skill, a class's own effect, or something the creature started the battle with.
  5. On a hit, the combo is added up with the other changes (section 7.8). It never makes damage over time on the same skill stronger.
  6. A wild creature counts a combo that would work, if it notices it (section 2.1).
- **No version 1 effect moves a turn bar directly.** The speed rules allow it (section 1.4), but nothing on this menu uses it, so it need not be built for version 1.

### 7.4 Sudden death

The first ten rounds are quiet. Every round after that ends with damage to every creature at the same moment: 5% of its full Health in round 11, 10% in round 12, 15% in round 13, and so on.

- It applies in wild battles and PvP.
- No shield absorbs it.
- If the last creatures of both sides fall at the end of the same round, the side with the larger share of its full Health just before wins. If that is equal too, the side of the creature that comes first in the tie-break order wins (section 1.3).
- The screen shows from the first round when it comes, and turns red once it is there.
- The round where it starts and how fast it grows are settings. Measured over 480 fights between full teams of one class per creature, played well on both sides: a fight lasts 5 to 7 rounds in the middle, and about 5 in 100 go past round 10.
- It exists because a team built on Heal, Shield and Recovery could otherwise undo damage for ever, and a PvP match with energy wagered must be able to end.

### 7.5 The groups

The groups are for people who design skills. Wild creatures no longer read them: they try a skill to see what it does (section 2.2).

### 7.6 Checked for abuse

- **Stun-locking.** Closed by the no-repeat rule and the guardrail in section 1.2.
- **Never being targetable.** Closed by Invisible rules 1 and 2.
- **Free immunity from Invisible.** Closed by rule 3.
- **Stacking one effect many times.** Closed by the no-stacking rule.
- **Fights that never end.** Closed by sudden death.
- **Friends who keep filling each other's mana.** Closed. After its cost, a skill gives at most what Rest gives, and one friend gets at most 3 from one use. Two creatures that only feed each other stay where they are and lose the fight.
- **Defence outweighing offence.** Five effects help a team survive; Empower or expose is there so offence has a tool too. Worth watching in playtests.

### 7.7 Left out of version 1

| Left out | Why |
|---|---|
| Raising or lowering individual stats | Empower or expose covers the need without depending on the stat list. |
| Filling or knocking back a turn bar, extra turns | The most abusable effects on a speed meter. Speed up or down already makes the meter matter. |
| Removing an enemy's helpful effects, immunity to harmful effects | Cleanse and effect timers already answer control and shields; sudden death covers the rest. |
| Revive, cannot-be-damaged, survive-at-one-health | They stall fights and complicate how a battle ends. |
| Counter-attack, reflect | They act outside a creature's own turn, which is a new kind of rule. The most likely to be added later. |
| Life-steal | A two-effect skill (Strike plus Heal) already does it. |

Critical hits are not an effect. If Jason's stats include a crit chance, it is handled in the damage formula (#28).

### 7.8 How changes to a hit's damage combine

Five things can make a hit bigger or smaller today:

- **Empower** on the creature that attacks.
- **Expose** on the creature that is hit.
- **The class circle**, when one creature's class is strong against the other's. Which class beats which, and by how much, is Jason's decision: `docs/decisions/2026-12-27-class-circle.md`.
- **A class's own effect**, when it is the kind that gives more damage (section 7.9).
- **The skill's own combo**, when it makes hits stronger (section 7.3).

One hit is worked out in this order:

1. The damage formula gives the hit's damage: strength × Attack ÷ Defense (#28).
2. Every change that applies is **added together**, and the total is applied once. The changes are not multiplied one on top of another.
3. It moves by up to 10% up or down, at random.
4. A lucky hit multiplies the result, which is then rounded to a whole number. A hit always does at least 1.
5. A shield absorbs what it can, last of all.

**Example:** a 15% class advantage and a 20% Empower on the same hit give 35% more damage, not 38%.

**Adding is Jason's rule too** (#28). It is one setting, so changing to multiplying would touch no other rule.

**Damage over time** goes through the first two steps once, as it lands (without the skill's combo), and its total is shared equally between its turns. **Flurry** shares its strength equally between its hits. Heal, Shield and Recovery are points of Health. All of this is built to Jason's open pull requests 271 and 323 (#348).

### 7.9 When class effects and Thalune's healing happen in a battle (#269)

Each class has one small effect of its own that works by itself, and a Thalune heals its team when its hits take Health. What they are and how big they are is Jason's: `docs/decisions/2026-12-27-class-effects.md`, and `docs/design/creatures.md` sections 3.2 and 3.4. This section only says when they happen. Every number is a setting.

They happen at two moments, and at no other:

- **At the start of a battle,** before anybody's first turn. An effect a creature starts with is already there on the first turn, and its timer counts down from that creature's first turn.
- **After the creature's own turn in which it hit an enemy,** once its move has played out and before its timers count down. A chance is rolled once for the turn, however many hits the turn had, and the plain attack counts. Thalune's healing is not a chance: it happens every time the hits took Health, before the class's chance is rolled.

The rules:

- **A hit is a Strike, Sweep or Flurry landing on an enemy,** even when a shield absorbs all of it. Damage over time and sudden death are not hits. A turn that only helps allies sets nothing off, and neither does a lost turn or the move that ends the battle.
- **They follow the same rules as an effect from a skill** (section 7.3). No stacking, the Stun and Invisible rules, shields and timers all hold.
- **More damage from a class effect is one more damage adjustment.** Like the others, it applies to hits, and once to damage over time as it lands (section 7.8).
- **The battle says when one goes off:** which creature and which effect, then what it did, told the same way as for a skill. More damage is not told separately. It is part of the hit.
