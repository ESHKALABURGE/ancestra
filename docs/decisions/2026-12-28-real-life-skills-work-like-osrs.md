---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#14, #76, #77, #78, #79, #80, #81, #82, #83]
replaces: 2026-12-27-running-skill-template.md
title: Real-life skills work like the ones in Old School RuneScape
summary: Everyone starts at level 1, and every skill opens more, harder and better paid tasks as its level rises. Easy tasks never go away. One tick counts for each activity a day, and different activities add up. Harder tasks pay more XP and, to start with, the same energy.
---

## Decision

- **Every skill is a ladder of tasks.** Each task opens at a level of that skill, pays its own XP and never closes again. A half marathon, a marathon or a tournament is only ever extra.
- **Everyone starts at level 1.** Fitter players go faster, but nobody starts ahead.
- **One tick counts for each activity a day, and the biggest one counts.** 5 km replaces 1 km. Different activities add up, such as serve training and a match, if they were two separate things.
- **You did it or you did not.** No scores and nothing to count beyond the one plain fact in the task.
- **Harder tasks pay more XP and the same energy.** A full day pays 115 energy in every skill. The equal energy is a starting value, and easy to change until the season starts.
- **Weekly and monthly tasks count days** and pay XP only (`D-52`): 3 to 6 days a week, 12 and 18 days a month. Any task of that skill counts for a day.
- **It works for everyone:** night shifts, no court nearby, living alone, fasting, injuries. Nothing is about weight or calories.

The five skills with their tasks, the rules and the balance check are in `docs/design/economy.md` section 3. The tasks are in `content/skills/` and the amounts in `content/economy.json`. The level curve and the levels that open breeding, rare creatures and region 3 do not change.

## Why

In the Running pattern the daily tasks were the same at level 1 and at level 60. Now a new task opens about every week for the first six weeks and more, which gives a reason to level a skill, and a beginner and a marathon runner can both play. The trade-off is more tasks to write and to balance, and a very fit player ticks easy tasks for the first weeks.
