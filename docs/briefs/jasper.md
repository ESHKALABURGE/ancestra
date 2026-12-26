# Brief: Jasper, real world and look

## Finished looks like
- Five skills (Tennis, Golf, Running, Survival, Cooking), each with several activities, as data files.
- Tick-box tasks for each skill in three rhythms (daily, weekly, monthly), each with fixed XP and energy, and daily caps.
- Quests as one-time goals.
- A level curve from 1 to 99 and a table of what each total level unlocks.
- The single economy file: every XP and energy amount, every energy cost, every unlock level.
- A shared kit of screen pieces (buttons, cards, creature display, colours) that the other three build plain screens from.
- Every screen styled: tasks, feed and notifications, world map, region, battle, collection, breeding, PvP, profile.
- A creature art pipeline: one canvas size, a base body per class, five part layers that stack, an EX effect. Every skill's part drawn.

## Already decided
D-03, D-04 (skills, and a skill needs several activities), D-05 (tick-box, no LLM), D-06 (same-day logging, his preference for "yesterday" noted), D-08 to D-10 (XP, energy, daily reset, nothing costs more than a day's energy), D-23, D-24, D-26 (layered art, full content at launch, EX is a shiny effect), D-35 (he sets wager caps), D-37 (tasks and quests; perks are his call), D-43, D-47, D-48, D-52 (daily tasks give XP + energy; weekly/monthly/quests give XP only), D-55 (Antigravity natively reads `AGENTS.md` -> `CLAUDE.md`).

## Ask them
1. For each skill, what are the activities under it? At least two each.
2. For each activity, what are the tick-box tasks, and which rhythm is each?
3. What is the most energy a player can earn in a day? Every cost in the game is set against this number.
4. How much XP and energy does each task give?
5. How fast should levelling be? For example, how long should level 50 and level 99 take someone active.
6. What does total level unlock, and at what levels? Breeding and locked regions at least.
7. What are the quests?
8. Perks: in V1 or not?
9. Do you want to reopen same-day logging (D-06) with the group?
10. Art: what style, what canvas size, and how do parts attach to different class bodies?
11. Which tool makes the art, and how is one consistent style kept across more than a hundred parts?
12. ~~Which rules file does Antigravity read, so it follows `CLAUDE.md`?~~ **Settled (`D-55`):** Antigravity natively discovers root `AGENTS.md`, which points to `CLAUDE.md`.

Check every task before proposing it: is it a fact (done or not done), does it have a minimum, can it be ticked twice for one activity, does it overlap another task, could someone tick it with almost no effort.

## First tasks
1. Design one skill end to end as the pattern (suggest Running: the easiest to measure).
2. Set the daily energy maximum and draft the economy file.
3. Build the shared kit of screen pieces.
4. Prove the art pipeline with one class body and placeholder parts.
