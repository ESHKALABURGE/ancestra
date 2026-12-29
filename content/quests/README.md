# Quests (`content/quests/`)

**Owner:** Justin (`@justincimafranca10`)

One file for each real-life skill, with its quests: real-life firsts that can be done once ever. The rules and the whole list are in `docs/design/economy.md` section 3.8.

- A quest has an `id`, its `lifeSkillId`, a `label`, `whatCounts` (the least that is enough, in plain words for the player) and `opensAtLevel`.
- What a quest pays is in `content/economy.json`, under `questRewards`, by the quest's `id`. It is XP only (`D-52`). Do not change an `id` once it is live, and never use the `id` of a task.
- The first quest of each skill opens at level 2, so it is something to reach on the first day or two. A quest that opens later pays more. The goal is left out of that.
- One quest of each skill has `"goal": true`: what the skill is built towards. It pays the most and may open earlier than a quest that pays less.
- Every quest except the goal and the golf birdie has to work without a court or a course nearby, on a small budget, for somebody who lives alone, on night shifts and in a wheelchair.
- `npm run validate:content` checks the shape, the ids and the rewards.
