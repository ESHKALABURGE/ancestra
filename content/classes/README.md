# Creature Classes & Skills (`content/classes/`)

**Owner:** Jason

One JSON file per creature class containing its theme, stat bonus, four fixed body slots, skills, and EX versions (`D-20`–`D-26`, `D-49`). Design one class completely first as the pattern, then add remaining classes one pull request at a time.

**The pattern is [`emberoth.json`](emberoth.json).** Copy its layout for the other five classes. `npm run validate:content` checks every file here against the shared shape in `packages/contracts/src/creatures.ts`.

## How to read a class file

| Field | What it means |
|---|---|
| `bonus` | What the class bonus adds at each step, in percent: once at 3 matching parts, twice at 4, three times at 5 (`docs/design/creatures.md` section 3.2). The names are `attack`, `defense`, `speed`, `health`, `luck` (added to the chance of a lucky hit) and `teamHealing` (the share of its damage that Thalune heals). |
| `part` | The body part. `crown`, `arms`, `mantle` or `tail`. Each class has four skills for each part: two common, one uncommon and one rare. |
| `tier` | 1 is common, 2 is uncommon, 3 is rare. |
| `rare` | True when the skill is found only in particular regions (`D-28`). For now every tier 3 skill is marked. Card #136 makes the final choice. |
| `cost` | How much mana the skill costs, from 0 to 10. The EX version costs the same. The content check asks for it on every skill. |
| `target` | Who the skill is used on. The EX version always has the same target. |
| `description`, `exDescription` | What the skill does, and what EX adds, in plain words. They hold no numbers, so they can never disagree with the data. |
| `originStory` | Where the skill comes from: one or two short sentences about the ancestor. The rules are in `docs/design/creatures.md` section 1.6. It is optional in the shared shape. No screen shows it yet (#501). |
| `effects`, `exEffects` | One or two effects from the menu (`docs/design/battle.md` section 7). A rare skill may have up to four. `exEffects` is the whole EX skill, not only the part that is added. |
| `strongerIf` | A combo, on the few skills that have one. See below. |

## Who an effect lands on

A skill has one `target`, but some skills attack an enemy and also help the creature that uses them.

- **A harmful effect** lands on the target.
- **A helpful effect on a skill that targets enemies** lands on the creature using the skill. Smoke Cloak hits an enemy and hides its user.
- **On any other skill**, every effect lands on the target.

So one skill never both attacks an enemy and helps a different friend.

Harmful effects are Strike, Sweep, Flurry, Damage over time, Stun, Speed down and Expose. The others are helpful, including Provoke, which makes enemies attack the creature that has it.

**Two effects on a skill for the whole team leave its user out:** Invisible and Mana. They go to the teammates. A creature that fights alone still gets the mana itself.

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
| Damage over time | The same, shared equally between its rounds. |
| Heal, Shield | Points of Health given or soaked up. |
| Recovery | Points of Health in total, shared equally between its rounds. |
| Speed, Empower, Expose | Percent. 25 means 25% more, or 25% less for Speed down. |
| Mana | Points of mana for each creature that gets it. |

`turns` counts rounds (`docs/design/battle.md` 1.2), and the round an effect lands in counts. So a Shield, a Provoke, a change of Speed, an Empower or an Expose needs 2 to still be there in the next round. Damage over time and Recovery work once at the end of each of their rounds.

## Mana

The rules of the battle are in `docs/design/battle.md` section 7.3. A creature starts with 3 mana, gains 2 on each of its turns and holds at most 10. So it has 5 on its first turn, and about 2 to spend on every turn after that. Resting gives 2 more, but costs the turn.

**What a class does with its mana is what makes it play differently.** Give each class one style, and let its skills serve it:

| Class | Its style |
|---|---|
| Emberoth | Spends early. A cheap fire, then a hit on what burns. |
| Thalune | Feeds the team with mana and healing. |
| Gravorn | Saves behind a shield, then lands one heavy blow. |
| Zephyrn | Lives on cheap, quick moves. |
| Noctharn | Poisons cheaply, hides while it saves, then strikes. |
| Briaroth | Slows the enemy, which then has fewer turns and less mana. |

**What a skill costs:**

| It does | Cost |
|---|---|
| Very little, or gives mana and little else | 0 |
| One light thing, or a hit that is strong only after another skill | 1 |
| One ordinary thing | 2 or 3 |
| Two good things, a strong hit, or something for a whole team | 4 or 5 |
| Stuns, or hits every enemy hard | 1 or 2 more than it would cost without that |
| A blow worth saving for | 6 to 8 |

- **Every body part needs a cheap skill among its common ones,** and every class one or two that cost nothing, so a new creature has a good first turn.
- **Every class needs something worth saving for,** a skill that costs 5 or more on several of its parts. Otherwise nobody ever rests.
- **A fast creature has more turns, so also more mana.** Keep the hits of a fast class smaller, and do not give it more mana skills than the others.

**Skills that give mana.** The content check holds every skill to the first two:

- **After its cost, a skill gives at most 2,** as much as Rest. For the team, count both teammates.
- **At most 3 to one friend** from one use, and 4 to each teammate.
- **Nothing takes mana from an enemy.**
- **Give it a second effect.** Moving mana around is hardly worth a turn by itself. In test fights a skill that only fed the team was the best move 2 or 3 times in 100. With some healing it was the best move about 1 time in 6.
- **One to three such skills in a class** are enough, and up to five in the class that feeds the team.

## What a skill is worth

Count points to see whether a skill fits its cost. **A skill is worth 10 points, and 5 more for each mana it costs.**

| Effect | Points |
|---|---|
| Strike, Sweep, Flurry | Its strength |
| Damage over time, Heal | 0.9 for each strength |
| Shield, Recovery | 0.8 for each strength |
| Expose | 0.7 for each percent |
| Speed up or down | 0.55 for each percent |
| Empower | 0.5 for each percent |
| Mana | 5 for each mana given |
| Stun | 20 |
| Invisible | 15 |
| Provoke | 8 |
| Cleanse | 6 |

- **A skill that only attacks costs 1 more than its points say.** That is every skill with nothing but Strike, Sweep, Flurry or Damage over time, unless it costs 0 (`docs/decisions/2026-12-29-attack-skills-cost-one-more.md`).
- **On all enemies or the whole team, count it 2.2 times.**
- **A combo counts for 40% of its bonus,** because it does not always work. A hit of 15 that can be twice as strong is worth 21.
- **A common skill** is within 10 points of what it costs, **an uncommon** 0 to 20 points above it, and **a rare** 15 to 45 points above it. So a rarer skill is better, but a common one with the right plan is still worth its place.
- The points only find skills that are far off. Fights played by the computer decide.

## Rules for designing a skill

- **No two skills do the same thing**, across all the classes. The same effect on a different target counts as different: Pebble Coat shields its user, and Dew Veil shields a friend.
- **EX is the same skill with one extension** (#24). Nothing the normal skill does gets weaker or goes away.
- **EX is slightly stronger.** In test fights it should win about 2 more fights in 100, and never more than about 4.
- **A rare skill does something special.** It has up to four effects, usually reaches a whole team, and costs 4 mana or more. It should change how its class plays, not only have bigger numbers.
- **It still does not win alone.** In test fights three against three, a common or uncommon skill sits near 49 wins in 100 and a rare near 55.
