# Real-World Skills (`content/skills/`)

**Owner:** Justin (`@justincimafranca10`)

One JSON file per real-world skill (`running.json`, `tennis.json`, `golf.json`, `survival.json`, `cooking.json`, `strength.json` — and later `reading.json`). All numeric XP and energy values reference or live inside the single economy file (`content/economy.json`, `D-47`).

**How a file works** (the rules are in `docs/design/economy.md` section 3, the shape in `packages/contracts/src/realLife.ts`):
- `opensAtLevel` is the level in that skill that opens the task: 1, 5, 10, 15 and so on. Every activity needs one task at level 1.
- Daily tasks with the same `activity` share one tick a day, so spell it the same on all of them.
- An activity can split into branches side by side, such as a full body workout and one muscle group. `branch` says which one a task is in. Each has its own steps, and they share the one tick a day.
- `perWeek` says on how many days of a week a branch can count, such as 1 for a race. Every task of the branch says the same number.
- `throughTheDay` is for a daily task that is done bit by bit, such as 8 glasses of water. `times` says how many, from 2 to 8, and `one` and `many` are the words for it ("glass", "glasses"). The player taps each one, and the task logs itself with the last.
- Weekly and monthly tasks have `days`: how many days of that week or month need a daily task of the skill. With `counts`, a list of ids, only those daily tasks count.
- What a task pays is in `content/economy.json`, under `taskRewards`, by the task's `id`. Do not change an `id` once it is live.
