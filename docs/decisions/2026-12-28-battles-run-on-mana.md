---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#22, #24, #373]
replaces: 2026-12-27-ex-extension-and-skill-waiting-times.md (only the waiting times), 2026-12-28-rare-skills-and-combos.md (only the 4-turn wait and the number and size of the combos) and 2026-12-27-menu-of-skill-effects.md (only the number of effects)
title: Battles run on mana, and no skill waits any more
summary: Every creature has its own mana, from 0 to 10. It starts with 3 and gains 2 on each of its turns. Every skill costs mana, from 0 to 10, and no skill has a waiting time. Resting ends the turn and gives 2 more. A 14th effect, Mana, gives mana to the creature itself or to its friends, and nothing takes mana away. All 150 skills were redesigned around it.
---

## Decision

- **Each creature has its own mana,** from 0 to 10. It starts a battle with 3 and gains 2 at the start of every one of its turns, also a turn it loses.
- **Every skill has a cost,** from 0 to 10, and the card always shows it. An EX skill costs the same. **Waiting times are gone.**
- **The plain attack costs nothing** and is weaker than before, 10 instead of 15.
- **Rest** is a move that is always allowed. It ends the turn and gives 2 more mana. A turn that runs out of time gives the normal 2 only.
- **A 14th effect, Mana,** gives mana to the creature using it, to a friend, or to its teammates. Nothing takes mana away. No skill may give more than Rest does, once its cost is counted.
- **Everyone sees everyone's mana.** The cost of a skill that is still a "?" stays hidden.
- **Wild creatures and bosses use the same mana.** A boss may gain 3 a turn instead of 2.
- **All 150 skills are redesigned.** Each class spends its mana in its own way. The pictures, the body parts, the levels and the names stay.

Full rules: `docs/design/battle.md` sections 7.1 to 7.3, `docs/design/creatures.md` sections 4.2 and 4.3, and `content/classes/README.md` for whoever designs a skill.

## Why

A creature can always use all five of its skills, so the strongest one was used again and again. With mana, every turn asks a question: a cheap move now, or save up for the big one. A cost also says more about a skill than a wait that only followed its rarity. The price is one more bar to watch on each creature, and skills that have to be balanced against their cost. Every number is a starting number, to be tuned after playing.
