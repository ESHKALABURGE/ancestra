# Creature design (`docs/design/creatures.md`)

**Owner:** Jason. This note holds the locked design of the creatures. Each section names the decision and the card that settled it. Sections are added as cards are settled; anything not here is not decided yet.

## 1. The six classes (`D-74`, settles #17)

### 1.1 The idea that ties them together: the First Six

Long ago the world was empty and grey. Six ordinary travelers each did **one small thing every day**, and over many years that brought the world to life. Every creature descends from one of them, and each class carries on its ancestor's habit.

It is the same idea as the game itself: small things done every day add up. The story is background for names and looks only. It adds no story mode, which stays out of version 1.

The story and names are original (`D-42`). They are not based on the folklore of any real place.

### 1.2 The classes

Each name belongs to both the ancestor and the class.

| Class | Element | What the ancestor did every day | Look | Role in a fight |
|---|---|---|---|---|
| **Emberoth** | Fire | Kept a fire burning so nobody froze | Dark, coal-like skin with glowing cracks that brighten when it is angry | Builds up its heat, then lands one big hit |
| **Gravorn** | Stone | Stacked stones into shelter | A body of balanced, stacked stones | Protects its friends by drawing attacks to itself |
| **Thalune** | Water | Carried water to others | Smooth, clear and calm, with ripples | Heals |
| **Zephyrn** | Wind | Ran messages between the travelers | Slim, with ribbon-like fins | Very fast, with many quick hits |
| **Noctharn** | Night | Kept watch in the dark | Shadowy, with pale eyes and a hint of venom | Hides, strikes and poisons |
| **Briaroth** | Seed | Planted seeds | Vines, bark and thorns | Traps enemies: slows them or costs them a turn |

- **Look** is a starting point for Jasper, who designs all art (`D-48`).
- **Role** is what most of a class's skills lean towards. A class may have a few skills that do something else.
- Skills are not designed yet, and which effects they can use is still being agreed (#22).

### 1.3 Why these six

- Six sits inside the agreed five to seven (`D-21`). It gives each class its own job without adding a seventh set of skills and art.
- Each look can be recognised from a single body part, which matters because bred creatures mix parts from different classes (`D-23`).

## 2. Strengths and weaknesses between classes (PROPOSAL, waiting for Justin, #181)

> **Not decided.** Jason wants this, but it is a new battle rule, so it needs Justin's yes. Nothing should be built on it until then.

### 2.1 Who beats whom

Each class is strong against one class and weak against one class. The six form a circle:

**Thalune → Emberoth → Briaroth → Gravorn → Zephyrn → Noctharn → back to Thalune**

| Stronger | Weaker | Why |
|---|---|---|
| Thalune (water) | Emberoth (fire) | Puts out flames |
| Emberoth (fire) | Briaroth (seed) | Burns plants |
| Briaroth (seed) | Gravorn (stone) | Roots crack rock |
| Gravorn (stone) | Zephyrn (wind) | A wall stops wind |
| Zephyrn (wind) | Noctharn (night) | Blows the poison away |
| Noctharn (night) | Thalune (water) | Poison spoils water |

### 2.2 How strong it should feel

Jason chose **medium**. The goals, for two equally good players with creatures of a single class, one-on-one:

- The stronger class wins about **7 in 10**.
- Where neither class has the advantage, about **5 in 10** each.
- In a team fight, bringing the advantage gives a small but real edge.

These are goals, not numbers. The size of the bonus is agreed with the damage formula (#28) and tuned after playing (#138).

### 2.3 What a rough test showed

A throwaway battle simulation, using guessed rules, stats and skills, suggested:

- **A small bonus goes a long way one-on-one.** With 15% more damage one way and about 13% less the other, the stronger class won 80% to 100% of the time. That is above the goal.
- **It hardly showed in three-on-three.** Swapping in one creature with the advantage still won only about half the fights on average.

Treat this as a warning to test early, not as evidence for any particular number. Bred creatures with mixed parts were not tested.

### 2.4 Questions for Justin

1. Are you happy to add strengths and weaknesses to the battle rules?
2. Should it depend on the attacking creature's class, or on the class of the skill being used? The test used the creature's class.
3. What should happen to a creature with no majority class (#25)?

## 3. The five body parts (`D-84`, settles #20)

Every creature has the same five body parts, whatever its class. Each part is one gene and one skill (`D-23`).

| Part | What it covers | What its skills lean towards |
|---|---|---|
| **Crown** | Horns, crests, ears or anything else on top of the head | Getting in the enemy's way |
| **Eyes** | The eyes together with the markings around them, across the upper face | Healing and boosting |
| **Arms** | Arms, claws or fists | Attacking |
| **Mantle** | What sits on the back and shoulders: a cloak, shell or wings | Protecting |
| **Tail** | The tail | Speed and tricks |

- **They can all be seen from the side.** That is how creatures stand in battle. An earlier idea, a Heart on the chest, was dropped because the chest is hidden from that angle.
- **Eyes are never just the eyes.** `docs/design/art-rig.md` rules out tiny parts such as small eyes, so this part always includes bold face markings big enough to recognise on a phone. If Jasper finds it still reads too small, the part comes back to Jason.
- **A part belongs to its class but fits everyone.** Bred creatures mix parts, so a part keeps the same look and the same skill on any class's body. Every class therefore has all five parts.
- **The leanings are a guide, not a limit.** They give each part its own job. A class may have a few skills that do something else, and which effects skills can use is still being agreed (#22).
- **Not decided here:** where each part attaches and the canvas size (#26), and how many skills each class has for each part (#45).
