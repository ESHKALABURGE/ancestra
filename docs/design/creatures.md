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
- Skills are not designed yet, and which effects they can use is still being agreed (#22).

### 1.3 The Wanderyn, for mixed creatures

A seventh traveler walked with the First Six. They helped every one of them, but did something different each day and never kept one habit. Their descendants can do a little of everything and master none of it. The six are still called the First Six, because the seventh was never counted.

A creature that belongs to none of the six classes is a **Wanderyn**.

- **Plain, not bad.** It has plain stats: no class bonus, and nothing taken away.
- **No specialty.** It has no class effect.
- **No parts of its own.** Its five parts all come from the six classes, so there are no Wanderyn skills to design.
- **It needs its own body**, because every class has one (`D-83`). The look is open for Jasper.
- **When a creature counts as a Wanderyn** is agreed with Justin in #25.

### 1.4 Why these classes

- Six classes with skills, plus the Wanderyn, sits inside the agreed five to seven (`D-21`). Each of the six has its own job, and the Wanderyn adds a body to draw but no skills.
- Each look can be recognised from a single body part, which matters because bred creatures mix parts from different classes (`D-23`).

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
- **Not decided here:** where each part attaches and the canvas size (#26), and how many skills each class has for each part (#45).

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

Creatures have no levels (`D-25`), so stats never grow. For now they come only from a creature's class and purity (see 3.4).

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
- **Thalune's healing** goes to the most hurt creature on its team, itself included: the one with the smallest share of its health left. It is part of the class, not a skill. It counts health actually taken by a hit, so damage soaked up by a shield, damage beyond what defeats the target, and damage over time do not heal.
- **Emberoth's burn comes from its skills, not from the class.** Its bonus stays Attack. When the skills are redesigned, more of Emberoth's should burn. **Burn is hot and fast:** big damage over 2 turns. **Noctharn's poison is small and long:** less damage each turn, for more turns. The exact numbers come with the skills.
- **These are starting numbers**, to be tuned once the skills are final and people have played.

### 3.3 The lowest Speed

An effect can never push a creature below **half of its own normal Speed**. Its normal Speed includes its class bonus.

### 3.4 Not decided here

- Whether each class also has its own effect (#195).
- Whether anything besides class and purity gives one creature its own stats (#19). Until then, two creatures of the same class and purity have the same stats.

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
