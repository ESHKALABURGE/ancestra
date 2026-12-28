# Creature Classes & Skills (`content/classes/`)

**Owner:** Jason

One JSON file per creature class containing its theme, stat bonus, five fixed body slots, skills, and EX versions (`D-20`–`D-26`, `D-49`). Design one class completely first as the pattern, then add remaining classes one pull request at a time.

**The pattern is [`emberoth.json`](emberoth.json).** Copy its layout for the other five classes. `npm run validate:content` checks every file here against the shared shape in `packages/contracts/src/creatures.ts`.

## How to read a class file

| Field | What it means |
|---|---|
| `bonus` | What the class bonus adds at each step, in percent: once at 3 matching parts, twice at 4, three times at 5 (`docs/design/creatures.md` section 3.2). The names are `attack`, `defense`, `speed`, `health`, `luck` (added to the chance of a lucky hit) and `teamHealing` (the share of its damage that Thalune heals). |
| `part` | The body part. Each class has five skills for each of the five parts. |
| `tier` | 1 is common, 2 is uncommon, 3 is rare. |
| `rare` | True when the skill is found only in particular regions (`D-28`). For now every tier 3 skill is marked. Card #136 makes the final choice. |
| `target` | Who the skill is used on. The EX version always has the same target. |
| `description`, `exDescription` | What the skill does, and what EX adds, in plain words. They hold no numbers, so they can never disagree with the data. |
| `originStory` | Where the skill comes from: one or two short sentences about the ancestor. The rules are in `docs/design/creatures.md` section 1.6. The shared shape does not know this field yet, so no screen shows it yet. |
| `effects`, `exEffects` | One or two effects from the menu (`docs/design/battle.md` section 7). A rare skill may have up to four. `exEffects` is the whole EX skill, not only the part that is added. |
| `strongerIf` | A combo, on the few skills that have one. See below. |

Waiting times are not in the file. They follow from the tier and the effects (#24).

## Who an effect lands on

A skill has one `target`, but some skills attack an enemy and also help the creature that uses them.

- **A harmful effect** lands on the target.
- **A helpful effect on a skill that targets enemies** lands on the creature using the skill. Smoke Cloak hits an enemy and hides its user.
- **On any other skill**, every effect lands on the target.

So one skill never both attacks an enemy and helps a different friend.

Harmful effects are Strike, Sweep, Flurry, Damage over time, Stun, Speed down and Expose. The others are helpful, including Provoke, which makes enemies attack the creature that has it.

## Combos: `strongerIf`

`"strongerIf": { "who": "target", "has": "burn", "makes": "hit", "byPercent": 50 }` means: if the target is already burning, the hit is 50% stronger.

| Field | What it can be |
|---|---|
| `who` | `self` (the creature using the skill) or `target`. |
| `has` | `burn`, `poison`, `shield`, `recovery`, `speedUp`, `speedDown`, `empower`, `expose`, `stun`, `provoke` or `invisible`. |
| `makes` | `hit` (Strike, Sweep, Flurry), `heal` (Heal, Recovery) or `shield`. The skill must have one, in both versions. |
| `byPercent` | A whole number from 1 to 100. |

- The skill's other effects stay the same, and the EX version has the same combo.
- It looks at what was there before the skill was used. The full rules are in `docs/design/battle.md` section 7.3.
- Say the combo in `description`, so a player can plan for it.

## Burn and poison

Damage over time may say `"kind": "burn"` or `"kind": "poison"`. A creature can have one of each at the same time, and a combo can look for either. Emberoth's are all burn and Noctharn's are all poison. Briaroth's thorns say neither.

## What `strength` means

| Effect | Strength |
|---|---|
| Strike, Sweep | The strength in the damage formula (#28), where an ordinary skill is 30. |
| Flurry | The same, shared equally between its hits. |
| Damage over time | The same, shared equally between its turns. |
| Heal, Shield | Points of Health given or soaked up. |
| Recovery | Points of Health in total, shared equally between its turns. |
| Speed, Empower, Expose | Percent. 25 means 25% more, or 25% less for Speed down. |

`turns` counts the turns of the creature that has the effect. When a creature puts an effect on itself, the turn it does so does not count.

## Rules for designing a skill

- **No two skills do the same thing**, across all the classes. The same effect on a different target counts as different: Spark Trail speeds up its user, and Comet Tail speeds up a friend.
- **EX is the same skill with one extension** (#24). Nothing the normal skill does gets weaker or goes away.
- **EX is slightly stronger.** In test fights it should win about 2 more fights in 100, and never more than about 4.
- **A rare skill does something special.** It has up to four effects, usually reaches a whole team, and waits 4 turns. It should feel different, not only have bigger numbers.
- **It still does not win alone.** In test fights a common skill sits near 48 wins in 100, an uncommon near 50 and a rare near 53.
