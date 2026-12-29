# Creature design (`docs/design/creatures.md`)

**Owner:** Jason. This note holds the locked design of the creatures. Each section names the decision and the card that settled it. Sections are added as cards are settled; anything not here is not decided yet.

## 1. The classes (`docs/decisions/2026-12-27-creature-classes.md`, settles #17)

### 1.1 The idea that ties them together: the First Six

Long ago the world was empty and grey. Six ordinary travelers each did **one small thing every day**, and over many years that brought the world to life. Almost every creature descends from one of them, and each of their classes carries on its ancestor's habit.

It is the same idea as the game itself: small things done every day add up. The story is background for names and looks only. It adds no story mode, which stays out of version 1.

The story and names are original (`D-42`). They are not based on the folklore of any real place.

### 1.2 The six classes

Each name belongs to both the ancestor and the class.

| Class | Element | What the ancestor did every day | Look | Role in a fight |
|---|---|---|---|---|
| **Emberoth** | Fire | Kept a fire burning so nobody froze | Dark, coal-like skin with glowing cracks that brighten when it is angry | Hits hard and burns its enemies |
| **Gravorn** | Stone | Stacked stones into shelter | A body of balanced, stacked stones | Protects its friends by drawing attacks to itself |
| **Thalune** | Water | Carried water to others | Smooth, clear and calm, with ripples | Heals |
| **Zephyrn** | Wind | Ran messages between the travelers | Slim, with ribbon-like fins | Very fast, with many quick hits |
| **Noctharn** | Night | Kept watch in the dark | Shadowy, with pale eyes and a hint of venom | Hides, poisons and lands lucky hits |
| **Briaroth** | Seed | Planted seeds | Vines, bark and thorns | Traps enemies: slows them or costs them a turn |

- **Look** is a starting point for Jasper, who designs all art (`D-48`).
- **Role** is what most of a class's skills lean towards. A class may have a few skills that do something else.
- Skills are designed one class at a time, in `content/classes/`. Emberoth is the first (#46), and the other five follow its pattern (#49).

### 1.3 The Wanderyn, for mixed creatures

A seventh traveler walked with the First Six. They helped every one of them, but did something different each day and never kept one habit. Their descendants can do a little of everything and master none of it. The six are still called the First Six, because the seventh was never counted.

A creature that belongs to none of the six classes is a **Wanderyn**. Its five parts decide (`docs/decisions/2026-12-27-when-a-creature-is-a-wanderyn.md`, settles #25):

| Most parts from one class | What the creature is | Example |
|---|---|---|
| 3, 4 or 5 | That class | 3 Emberoth, 1 Thalune, 1 Gravorn is an **Emberoth** |
| 2 or fewer | A **Wanderyn** | 2 Emberoth, 2 Thalune, 1 Gravorn is a **Wanderyn** |

Two classes can never both have three of five parts, so there are no ties to break.

- **Plain, not bad.** It has plain stats: no class bonus, and nothing taken away.
- **No specialty.** It has no class effect.
- **No parts of its own.** Its five parts all come from the six classes, so there are no Wanderyn skills to design.
- **It needs its own body**, because every class has one (`D-83`). The look is open for Jasper.

### 1.4 Why these classes

- Six classes with skills, plus the Wanderyn, sits inside the agreed five to seven (`D-21`). Each of the six has its own job, and the Wanderyn adds a body to draw but no skills.
- Each look can be recognised from a single body part, which matters because bred creatures mix parts from different classes (`D-23`).

### 1.5 Which class beats which (`docs/decisions/2026-12-27-class-circle.md`, settles #181)

Each class is strong against one class and weak against one other. Together the six make a circle:

**Thalune → Emberoth → Briaroth → Gravorn → Zephyrn → Noctharn → back to Thalune**

| Strong class | Weak class | Why |
|---|---|---|
| Thalune (water) | Emberoth (fire) | Water puts out flames |
| Emberoth (fire) | Briaroth (seed) | Fire burns plants |
| Briaroth (seed) | Gravorn (stone) | Roots crack rock |
| Gravorn (stone) | Zephyrn (wind) | A wall stops wind |
| Zephyrn (wind) | Noctharn (night) | Wind blows the poison away |
| Noctharn (night) | Thalune (water) | Poison spoils water |

**The advantage works both ways:**

- The strong class deals **15% more** damage to the weak class.
- The weak class deals **13% less** damage to the strong class.

**Example:** a hit that normally does 100 damage does 115 when Thalune hits Emberoth, and 87 when Emberoth hits Thalune.

- **It uses the class of the two creatures**, the one attacking and the one being hit. The class of the skill does not matter: a Thalune using an Emberoth skill still attacks as a Thalune.
- **Any other pair of classes has no advantage**, and neither does a class against itself.
- **A Wanderyn is never strong or weak** against anyone.
- **It changes damage only**, and it is the same in wild fights and against other players.
- **15% and 13% are starting numbers**, to be tuned after playing (#138). How they join the rest of the damage sum is part of the damage formula (#28).

### 1.6 The story behind each class and each skill (#488)

Each class file in `content/classes/` holds a short story of the ancestor in `theme`, and one origin for each of its 25 skills in `originStory`. An origin is one or two short sentences about a small moment in the ancestor's life. It is flavor only: `description` says what the skill does, and the origin never has to be read to play.

**Each family of skills is a stage of the habit**, from its first day to its greatest:

| Class | First day | | | | Legend (rare) |
|---|---|---|---|---|---|
| Emberoth | Spark | Ember | Flame | Furnace | Sun |
| Gravorn | Pebble | Slate | Boulder | Cliff | Mountain |
| Thalune | Dew | Stream | River | Tide | Ocean |
| Zephyrn | Breath | Breeze | Gust | Gale | Storm |
| Noctharn | Dusk | Shadow | Midnight | Venom | Eclipse |
| Briaroth | Seed | Sprout | Vine | Bramble | Elderwood |

**Rare skills lean towards legend.** Many of them tell how the habit brought part of the world to life, such as the first sunrise or the first sea, and those often begin with "They say", because nobody is sure.

Rules for writing one:

- Small and daily, never an epic battle. No other named people, no quests and no numbers.
- It fits the skill: a skill that helps a friend comes from a moment of helping a friend.
- The travelers are "they", because nobody knows more about them than their habit.
- It is not taken from the folklore of any real place (`D-42`).

The Wanderyn has no skills of its own, so it has no origins, only a class story: "Mixed. The seventh traveler helped all of the First Six and did something different every day, so nobody ever thought to count them. Their descendants still belong everywhere: they can do a little of everything and master none of it."

## 2. The five body parts (`docs/decisions/2026-12-27-five-body-parts.md`, settles #20)

Every creature has the same five body parts, whatever its class. Each part is one gene and one skill (`D-23`).

| Part | What it covers | What its skills lean towards |
|---|---|---|
| **Crown** | Horns, crests, ears or anything else on top of the head | Getting in the enemy's way |
| **Eyes** | The eyes together with the markings around them, across the upper face | Healing and boosting |
| **Arms** | Arms, claws or fists | Attacking |
| **Mantle** | What sits on the back and shoulders: a cloak, shell or wings | Protecting |
| **Tail** | The tail | Speed and tricks |

- **They can all be seen from the side.** That is how creatures stand in battle. An earlier idea, a Heart on the chest, was dropped because the chest is hidden from that angle.
- **Eyes are never just the eyes.** `docs/design/art-rig.md` rules out tiny parts such as small eyes, so this part always includes bold face markings big enough to recognise on a phone.
- **A part belongs to its class but fits everyone.** Bred creatures mix parts, so a part keeps the same look and the same skill on any class's body. Every class therefore has all five parts.
- **The leanings are a guide, not a limit.** They give each part its own job. A class may have a few skills that do something else, and which effects skills can use is still being agreed (#22).
- **Not decided here:** where each part attaches and the canvas size (#26).

### 2.1 How many skills each class has (`docs/decisions/2026-12-27-skills-per-class.md`, settles #45)

**Each class launches with 5 skills for each body part, which is 25 skills per class.** It is the same for all six classes and all five parts. A Wanderyn has none of its own (see 1.3).

| | For one part | For one class | For all six classes |
|---|---|---|---|
| **Skills** | 5 | 25 | 150 |
| **Part drawings**, one for each skill | 5 | 25 | 150 |
| **EX versions**, one for each skill | 5 | 25 | 150 |

- **EX versions need no extra drawings.** The glow is added by the app (`D-26`, `docs/design/art-rig.md`).
- **The class bodies are extra:** one for each class and one for the Wanderyn (`D-83`).
- **Any part can come from any class.** That is 30 choices for each part and about 24 million possible creatures, before EX.
- **Not decided here:** which skills are common and which are rare (#136).

## 3. Stats and class bonuses (`docs/decisions/2026-12-27-creature-stats.md`, settles #18)

### 3.1 The five stats

Every creature has the same five stats.

| Stat | What it does |
|---|---|
| **Health** | How much damage a creature can take before it is defeated |
| **Attack** | How hard its hits land |
| **Defense** | Makes every hit it takes smaller |
| **Speed** | How fast its turn bar fills (`docs/design/battle.md` section 1) |
| **Luck** | How often its hits are lucky |

**A lucky hit does one and a half times its normal damage.** A creature with no Luck bonus lands one on 1 hit in 10.

Creatures have no levels (`D-25`), so stats never grow. They come only from a creature's class and purity (see 3.5).

### 3.2 Each class has one bonus

The bonus is on top of the numbers its class starts from (section 6.1). It grows by the same amount with each matching part.

| Class | Bonus | 3 of 5 parts | 4 of 5 parts | 5 of 5 parts |
|---|---|---|---|---|
| **Emberoth** | Attack | +10% | +20% | +30% |
| **Gravorn** | Defense | +3.5% | +7% | +10.5% |
| **Thalune** | Heals its team when it deals damage | 6% of the damage | 12% of the damage | 18% of the damage |
| **Zephyrn** | Speed | +4% | +8% | +12% |
| **Noctharn** | Luck: its chance of a lucky hit | 25% | 40% | 55% |
| **Briaroth** | Health | +10% | +20% | +30% |
| **Wanderyn** | None | - | - | - |

- **The sizes differ on purpose.** A little Defense or Speed is worth more than the same amount of Attack or Health.
- **Thalune's healing** goes to the most hurt creature on its team, itself included: the one with the smallest share of its health left. It is part of the class, not a skill. It counts health actually taken by a hit, so damage soaked up by a shield, damage beyond what defeats the target, and damage over time do not heal. The amount is rounded to the nearest whole number, so a very small hit heals nothing.
- **Emberoth's burn comes from its skills, not from the class.** Its bonus stays Attack. When the skills are redesigned, more of Emberoth's should burn. **Burn is hot and fast:** big damage over 2 turns. **Noctharn's poison is small and long:** less damage each turn, for more turns. The exact numbers come with the skills.
- **These are starting numbers**, to be tuned once the skills are final and people have played.

### 3.3 The lowest Speed

An effect can never push a creature below **half of its own normal Speed**. Its normal Speed includes its class bonus.

### 3.4 Each class also has one built-in effect (`docs/decisions/2026-12-27-class-effects.md`, settles #195)

On top of its bonus, each of the six classes has one small effect that works by itself. The player never has to press anything.

| Class | Effect | What it does | Kind |
|---|---|---|---|
| **Emberoth** | **Flare Up** | While it is below half of its Health, it deals 20% more damage | 1 |
| **Gravorn** | **Standing Stones** | Starts each battle with a Shield worth 11% of its full Health, for 3 of its turns | 3 |
| **Thalune** | **Clear Water** | When it hits, 20% chance to Cleanse one creature on its team, itself included | 2 |
| **Zephyrn** | **Tailwind** | Starts each battle with 15% more Speed, for 3 of its turns | 3 |
| **Noctharn** | **Venom Touch** | When it hits, 40% chance to add a small poison that lasts 4 turns. In total it is worth a little under half of an ordinary attack | 2 |
| **Briaroth** | **Snagging Vines** | When it hits, 50% chance to slow the target by 20%, for 2 turns | 2 |
| **Wanderyn** | None | Stays plain (section 1.3) | - |

**Only three kinds are allowed.** A class effect must be one of these, and must use the effects menu (`docs/design/battle.md` section 7.1):

1. **More damage while something is true of the creature itself**, such as low Health.
2. **A chance to add one effect from the menu when it hits.**
3. **Starting each battle with one effect from the menu on itself.**

Nothing may happen outside the creature's own turn, apart from the start of the battle, and nothing may happen when it is knocked out.

**The rules:**

- **It belongs to the creature's class**, not to its skills or parts. A creature that counts as a class has that class's effect.
- **It is the same size with 3, 4 or 5 matching parts.** Only the class bonus grows.
- **A chance is rolled once per turn**, on a turn when the creature hits an enemy, including with the plain attack. Sweep and Flurry do not roll more often. After a Sweep, one of the enemies it hit is picked at random.
- **Clear Water** goes to the most hurt creature on the team that has something to remove. If nobody does, nothing happens.
- **Normal effect rules apply** (`docs/design/battle.md` section 7.3). The same effect does not stack: the stronger one stays.
- **Venom Touch's poison has a strength of 12** over its 4 turns together, against 30 for an ordinary attack.
- **Damage over time is not a hit**, so it never sets off a chance.
- **These are starting numbers**, to be tuned after playing (#138).

### 3.5 Where one creature's stats come from (`docs/decisions/2026-12-27-where-creature-stats-come-from.md`, settles #19)

**A creature's stats come only from its class and how many of its parts match that class.** Nothing else changes them.

- **Each class has its own starting Health and Attack**, and every creature of that class starts from them. The numbers are part of the damage formula (#28). The class bonus from 3.2 goes on top. A Wanderyn has starting numbers too but gets no bonus, so every Wanderyn has the same stats.
- **Parts that do not match add no stats.** They still bring their own skill.
- **Nothing is random.** Being caught or bred never makes a creature's stats a little higher or lower.
- **Two creatures of the same class and purity therefore have the same stats.** What makes them different is their five parts and the skills those parts bring.

| Example | Attack |
|---|---|
| Emberoth with 3 Emberoth parts and 2 Gravorn parts | Emberoth's starting Attack +10% |
| Emberoth with 3 Emberoth parts and 2 Zephyrn parts | Emberoth's starting Attack +10%, the same |
| Emberoth with 4 Emberoth parts and 1 Gravorn part | Emberoth's starting Attack +20% |

The Gravorn parts above add no Defense. Skills can still raise or lower a stat for a while during a battle.

## 4. EX skills and what a skill costs (`docs/decisions/2026-12-27-ex-extension-and-skill-waiting-times.md`, settles #24)

### 4.1 What EX does to a skill

Every skill has an EX version (`D-25`). It is **the same skill with one extension**, chosen for that skill when it is designed.

- **Never a new skill.** An EX skill still does everything the normal one does, for the same purpose.
- **Slightly stronger.** An extension is a bonus, not a replacement for a rarer skill.
- **Examples of an extension:** a burn that lasts one more turn, a bigger shield, or a small second effect on a skill that has only one.
- **It still fits the menu of effects** in `docs/design/battle.md` section 7: one or two effects, or up to four on a rare skill. An idea that needs more than the menu can do becomes an issue for Justin (`D-49`).

How EX is earned is in `docs/design/breeding-ex.md` section 2.

### 4.2 What a skill costs (`docs/decisions/2026-12-28-battles-run-on-mana.md`)

A creature can use all five of its skills in a battle, as long as it has the mana. No skill has a waiting time.

| Skill | Costs about |
|---|---|
| Common | 0 to 6 |
| Uncommon | 2 to 7 |
| Rare | 4 to 8 |

- **The cost follows what the skill does,** not only its level. Stunning an enemy costs more, and a skill that gives mana costs little. How to choose it is in `content/classes/README.md`.
- **A skill that only attacks costs 1 more** than its strength alone would ask, so a skill that does something else is worth its place (`docs/decisions/2026-12-29-attack-skills-cost-one-more.md`).
- **Every class has a few skills that cost 0 or 1,** so a new creature has something worth doing on its first turn.
- **An EX skill costs the same** as the normal one.
- How mana is gained and spent is in `docs/design/battle.md` section 7.3.

### 4.3 The plain attack

Every creature has a small attack on one enemy that costs nothing, so it is never left with nothing to do.

- It is called **"Plain attack"** on the screen.
- It is weaker than any attack skill with a cost: a **strength of 10**. It gives no mana.
- It does not come from a body part, so it is not a gene, cannot be bred and has no EX version.

### 4.4 Not decided here

- The extension each skill gets. Those are designed with the skills, starting with the first class (#46).
- Exact strengths of the skills. They depend on the damage formula (#28). The costs are starting numbers too, to be tuned after playing.

## 5. How hard a wild creature is to capture (`docs/decisions/2026-12-27-capture-difficulty-levels.md`, settles #47)

**The more rare parts a wild creature has, the harder it is to capture.** Count how many of its five parts have a rare skill:

| Rare parts | Capture level |
|---|---|
| 0 | **Easy** |
| 1 | **Normal** |
| 2 | **Hard** |
| 3, 4 or 5 | **Very hard** |

**Example:** a wild creature with a rare Crown and a rare Tail has 2 rare parts, so it is Hard. Its other three parts make no difference.

- **Nothing else changes the level.** Class, purity and EX do not count, and neither does the region. A Wanderyn is counted the same way as any other creature.
- **Boss escorts use the same rule.** A boss itself can never be captured (`D-63`).
- **Players never see the level.** They see one word for their chance (`docs/design/capture.md`).
- **Which skills are rare** is in section 8.
- **Not decided here:** the chance for each level, which Justin sets (`docs/design/capture.md` section 2).

## 6. How a hit becomes damage (`docs/decisions/2026-12-27-damage-formula.md`, settles #28)

### 6.1 The number each stat starts from

| Class | Health | Attack | Defense | Speed | Luck |
|---|---|---|---|---|---|
| **Emberoth** | 75 | 105 | 100 | 100 | 10 |
| **Gravorn** | 90 | 90 | 100 | 100 | 10 |
| **Thalune** | 80 | 105 | 100 | 100 | 10 |
| **Zephyrn** | 70 | 105 | 100 | 100 | 10 |
| **Noctharn** | 75 | 110 | 100 | 100 | 10 |
| **Briaroth** | 90 | 95 | 100 | 100 | 10 |
| **Wanderyn** | 80 | 100 | 100 | 100 | 10 |

- **Tough classes hit softer, and hard hitters fall sooner.** Only Health and Attack differ between classes.
- **The class bonus (section 3.2) goes on top.** An Emberoth with 4 matching parts has 105 Attack plus 20%, which is 126.
- **Luck is the chance of a lucky hit, out of 100.** Noctharn's bonus replaces the 10 with the chance in section 3.2.

### 6.2 The steps for one hit

1. **Start:** the skill's strength × the attacker's Attack ÷ the defender's Defense. Twice the Defense means half the damage.
2. **Bonuses:** add up every "more damage" and "less damage" percentage on this hit, then apply the total once. These are Empower and Expose, a class being strong or weak against the other (#181), a region modifier (`docs/design/battle.md` section 6), and any other effect that says "more damage".
3. **A little chance:** the damage moves by up to 10% up or down, at random.
4. **Lucky hit:** if the hit is lucky, the damage is multiplied by one and a half.
5. **Round** to the nearest whole number. A hit always does at least 1.
6. **Shield:** a Shield on the defender soaks up the damage first. What is left comes off its Health.

**An ordinary skill has a strength of 30.** Between two creatures with 100 Attack and 100 Defense it does 27 to 33 damage.

### 6.3 Worked example

An **Emberoth with 4 matching parts** uses a skill of strength 30 on a **Briaroth with 3 matching parts**. Emberoth has 126 Attack. Briaroth has 100 Defense, and 90 Health plus 10%, which is 99.

| Step | Sum | Result |
|---|---|---|
| Start | 30 × 126 ÷ 100 | 37.8 |
| Bonuses | Emberoth is strong against Briaroth: +15% | 43.47 |
| A little chance | 10% down to 10% up | 39.1 to 47.8 |
| Round | | **39 to 48** |
| If it is lucky | × 1.5 before rounding | **59 to 72** |

Say this hit is not lucky and lands in the middle, for **43**. Briaroth drops from 99 Health to 56. If it had a Shield of 20, the Shield would soak up 20 and Briaroth would lose only 23.

**With one more bonus:** if Emberoth is also Empowered by 20%, the bonuses add up to 35%, and the middle of the range is 51.

**The other way round:** the same Briaroth (95 Attack) uses a skill of strength 30 on that Emberoth. 30 × 95 ÷ 100 is 28.5. Briaroth is weak against Emberoth, so 13% less makes 24.8, and the hit does 22 to 27.

### 6.4 Skills that hit more than once, or over time

- **Flurry:** the skill's strength is shared equally between its hits. Each hit goes through every step on its own, with its own chance to be lucky.
- **Sweep:** each target goes through every step on its own.
- **Damage over time (burn, poison):** steps 1 and 2 are worked out once, when the effect lands. The total is shared equally between its turns, and each turn's share is rounded and is at least 1. It has no random part and is never lucky, and it does not change if stats or bonuses change later. A Shield soaks it up like any other damage.
- **Heal, Shield and Recovery** are not damage and do not use these steps.

### 6.5 Not decided here

- The strength of each skill and of any other attack. They come with the skills (#46).
- **All the numbers in this section are starting numbers**, to be tuned after playing (#138).

## 7. The starter creature (`docs/decisions/2026-12-27-starter-creature.md`, settles #48)

**A new player picks one of the six classes and gets one random creature of that class.** They catch or breed every other creature (`D-30`).

- **All five parts match the class they picked**, so a starter is always 5 of 5 and has the full class bonus (section 3.2).
- **Every part has a common skill.** Each part has two common skills to draw from, and each is equally likely.
- **A Wanderyn cannot be picked.** It never has three matching parts (section 1.3).
- **No starter has an EX skill** (`D-25`).
- **It happens once.** The player sees the creature after picking, and cannot pick or draw again.

### 7.1 The parts a starter can have

| Class | Crown | Eyes | Arms | Mantle | Tail |
|---|---|---|---|---|---|
| **Emberoth** | Spark Tuft or Ember Circlet | Spark Glance or Ember Gaze | Fiery Fists or Ember Claws | Smoke Cloak or Ash Coat | Spark Trail or Ember Lash |
| **Thalune** | Dew Drops or Stream Fins | Dew Eyes or Stream Gaze | Dew Ribbons or Stream Darts | Dew Veil or Stream Cloak | Dew Trail or Stream Tail |
| **Gravorn** | Pebble Ring or Slate Visor | Pebble Gaze or Slate Stare | Pebble Knuckles or Slate Blades | Pebble Coat or Slate Plates | Pebble Rattle or Slate Tail |
| **Zephyrn** | Breath Plume or Breeze Feathers | Breath Gaze or Breeze Eyes | Breath Fins or Breeze Blades | Breath Wisps or Breeze Scarf | Breath Ribbon or Breeze Streamer |
| **Noctharn** | Dusk Ears or Shadow Horns | Dusk Gaze or Shadow Stare | Dusk Claws or Shadow Needles | Dusk Cloak or Shadow Shroud | Dusk Tail or Shadow Trail |
| **Briaroth** | Seed Cap or Sprout Leaves | Seed Eyes or Sprout Gaze | Seed Slingers or Sprout Fists | Seed Husk or Sprout Cloak | Seed Rattle or Sprout Tail |

That is 32 possible starters for each class, 192 in all. Skill names and what they do are in `content/classes/` (#46, #49). If the common skills change, the rule above still holds and this table follows them.

**Example:** a player picks Emberoth and draws Spark Tuft, Ember Gaze, Fiery Fists, Ash Coat and Ember Lash. Another player who picks Emberoth may get Ember Circlet in place of Spark Tuft.

### 7.2 The classes are not equally strong alone

In test fights of one starter against one common wild creature, Emberoth won most often and Zephyrn least. In a team of three the classes are close. The starting maps therefore need fights that every starter can win (`docs/design/battle.md` section 2.5, #67).

### 7.3 Not decided here

- How the class choice looks (Jasper), and how the creature is given to a new account (#104).
- Which wild creatures the starting maps hold (#67).

## 8. Rarity levels (`docs/decisions/2026-12-27-rarity-levels.md`, settles #136)

**Every skill has one of three levels: Common, Uncommon or Rare.** Only the 30 skills of the Rare level carry the rare mark (`D-28`).

| Level | Number in the files | For one part of one class | In all | Rare mark | Can appear by mutation |
|---|---|---|---|---|---|
| **Common** | 1 | 2 | 60 | No | Yes |
| **Uncommon** | 2 | 2 | 60 | No | Yes |
| **Rare** | 3 | 1 | 30 | **Yes** | Never (`D-64`) |

- **The level is also the rare mark.** A skill is rare exactly when its level is Rare, so the two can never disagree.
- **"Ultra-rare" is not a fourth level.** Wherever a note says ultra-rare, such as the rare sightings in #36 and #67, it means these 30 skills.
- **A boss's escorts take their rare genes from this list** (`D-63`). The escorts never carry a rare gene that is not on it.
- **An EX skill keeps the level of its normal version.**
- **A skill belongs to one body part**, and its level is the level of that gene. Capture difficulty (#47) and the hatch timer (`docs/design/breeding-ex.md` section 3.4) all read it.

### 8.1 The level of every skill

| Class | Part | Common | Uncommon | Rare |
|---|---|---|---|---|
| **Emberoth** | Crown | Spark Tuft, Ember Circlet | Flame Crest, Furnace Horns | **Sunfire Halo** |
| **Emberoth** | Eyes | Spark Glance, Ember Gaze | Burning Stare, Furnace Glare | **Eyes of the Sun** |
| **Emberoth** | Arms | Fiery Fists, Ember Claws | Flame Whip, Furnace Hammers | **Sunforged Blades** |
| **Emberoth** | Mantle | Smoke Cloak, Ash Coat | Flame Cape, Furnace Shell | **Sunrise Wings** |
| **Emberoth** | Tail | Spark Trail, Ember Lash | Comet Tail, Furnace Flail | **Sunstreak** |
| **Thalune** | Crown | Dew Drops, Stream Fins | River Crest, Tide Crown | **Ocean Halo** |
| **Thalune** | Eyes | Dew Eyes, Stream Gaze | River Stare, Tide Gaze | **Ocean Eyes** |
| **Thalune** | Arms | Dew Ribbons, Stream Darts | River Lash, Tide Crushers | **Ocean Hands** |
| **Thalune** | Mantle | Dew Veil, Stream Cloak | River Robe, Tide Shell | **Ocean Mantle** |
| **Thalune** | Tail | Dew Trail, Stream Tail | River Bend, Tide Tail | **Ocean Swell** |
| **Gravorn** | Crown | Pebble Ring, Slate Visor | Boulder Brow, Cliff Horns | **Mountain Crown** |
| **Gravorn** | Eyes | Pebble Gaze, Slate Stare | Boulder Stare, Cliff Glare | **Mountain Gaze** |
| **Gravorn** | Arms | Pebble Knuckles, Slate Blades | Boulder Fists, Cliff Breakers | **Mountain Hammers** |
| **Gravorn** | Mantle | Pebble Coat, Slate Plates | Boulder Shell, Cliff Wall | **Mountain Back** |
| **Gravorn** | Tail | Pebble Rattle, Slate Tail | Boulder Flail, Cliff Sweeper | **Mountain Quake** |
| **Zephyrn** | Crown | Breath Plume, Breeze Feathers | Gust Crest, Gale Horns | **Storm Crown** |
| **Zephyrn** | Eyes | Breath Gaze, Breeze Eyes | Gust Glare, Gale Stare | **Storm Gaze** |
| **Zephyrn** | Arms | Breath Fins, Breeze Blades | Gust Slicers, Gale Scythes | **Storm Talons** |
| **Zephyrn** | Mantle | Breath Wisps, Breeze Scarf | Gust Wings, Gale Cloak | **Storm Wings** |
| **Zephyrn** | Tail | Breath Ribbon, Breeze Streamer | Gust Tail, Gale Whirl | **Storm Spiral** |
| **Noctharn** | Crown | Dusk Ears, Shadow Horns | Midnight Plume, Venom Crest | **Eclipse Crown** |
| **Noctharn** | Eyes | Dusk Gaze, Shadow Stare | Midnight Gaze, Venom Glare | **Eclipse Eyes** |
| **Noctharn** | Arms | Dusk Claws, Shadow Needles | Midnight Blades, Venom Claws | **Eclipse Scythes** |
| **Noctharn** | Mantle | Dusk Cloak, Shadow Shroud | Midnight Cape, Venom Shawl | **Eclipse Veil** |
| **Noctharn** | Tail | Dusk Tail, Shadow Trail | Midnight Lash, Venom Barb | **Eclipse Tail** |
| **Briaroth** | Crown | Seed Cap, Sprout Leaves | Vine Crown, Bramble Horns | **Elderwood Antlers** |
| **Briaroth** | Eyes | Seed Eyes, Sprout Gaze | Vine Stare, Bramble Glare | **Elderwood Gaze** |
| **Briaroth** | Arms | Seed Slingers, Sprout Fists | Vine Snares, Bramble Grips | **Elderwood Roots** |
| **Briaroth** | Mantle | Seed Husk, Sprout Cloak | Vine Drape, Bramble Coat | **Elderwood Bark** |
| **Briaroth** | Tail | Seed Rattle, Sprout Tail | Vine Tail, Bramble Tail | **Elderwood Tail** |

What each skill does is in `content/classes/` (#46, #49).

### 8.2 Not decided here

- **Where each level appears**, and how often. That is a setting on each map's encounter table (#67).
- The total level a player needs before a rare skill can show up in a sighting (#36).
