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

The bonus is on top of what a plain creature has. It grows by the same amount with each matching part.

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

- The actual number each stat starts from, and how stats and a skill become damage (#28).
- Whether each class also has its own effect (#195).
- Whether anything besides class and purity gives one creature its own stats (#19). Until then, two creatures of the same class and purity have the same stats.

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
- **A skill belongs to one body part**, and its level is the level of that gene. Capture difficulty (#47), waiting times (#24) and the hatch timer (`docs/design/breeding-ex.md` section 3.4) all read it.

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
