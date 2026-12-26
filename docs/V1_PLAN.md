# Project Ancestra: V1 plan

Status: DRAFT, awaiting approval by Kristian, Justin, Jasper and Jason. The reasons behind each choice are in `DECISIONS.md`.

## 1. Core loop

Do real-life tasks -> earn XP and energy -> spend energy walking the world -> meet wild creatures -> battle, capture, breed -> build a stronger team of three -> unlock deeper regions and beat the others in PvP.

## 2. What V1 contains

**Real world (Jasper)**
- Five skills: Tennis, Golf, Running, Survival, Cooking. Each has several activities.
- Tick-box tasks in three rhythms (daily, weekly, monthly), each worth fixed XP and energy. Daily caps.
- Quests: one-time goals. Perks: Jasper's call.
- Levels 1 to 99 per skill. Total level unlocks breeding, regions and other mechanics.
- Same-day logging. The day resets at 12 midnight Philippine time for everyone.

**Honesty**
- Shared feed of every tick. Objections with a reason, replies, withdrawal. Only the logger removes an entry.
- Disputed percentage on each profile. Notifications pane.
- Soft lock when XP falls below an unlock.

**Energy**
- The only currency. Resets daily. Spent on steps, capture gambles, breeding and PvP wagers. Wild battles themselves are free.

**World (Kristian)**
- 10 by 10 grid of regions, each 15 by 15 tiles. Five or six open. At least one locked behind total level plus a boss.
- Tiles are empty or an encounter. Each step costs energy.

**Creatures (Jason)**
- Five to seven classes with stat bonuses. Speed is a stat.
- Five genes per creature, one per fixed body slot. Each gene is a skill tagged with a class.
- Class by majority, purity by share. An EX version of every skill.
- Full skill set at launch. Starter creature.

**Battles and encounters (Justin; skill effects by Jason)**
- Up to 3v3, all out, speed order. Any team size from one to three on each side. Player picks every move and target. Server plays the wild side.
- Full heal afterwards. No items. No creature levels.
- Encounter tables per region and bosses, designed once Jason's creatures exist.

**Systems (Justin)**
- Capture: dice roll after a win, optional energy gamble with hidden odds.
- Breeding: any two creatures, energy cost, hatch timer, inheritance.
- EX progress from wild wins.
- Wager rules.

**Player versus player (Justin)**
- Live matches. Turn timer, skipped turns, forfeit. Capped energy wagers. Win and loss record.
- Tournament feature, started by hand.

**Look (Jasper)**
- Layered creature art: class base body plus five part layers. EX shown as a shiny effect.
- Screens: home and tasks, feed and notifications, world map, region, battle, collection, breeding, PvP, profile.

## 3. Not in V1

Shop, crafting, town, trading, story, boss raids, items, found eggs, creature levels, any automatic battling for players, any LLM in the game, Reading and Weightlifting, scheduled seasons, extra-time requests in PvP.

## 4. Roles

| Person | Role | Owns |
|---|---|---|
| Kristian | Engine and world lead | accounts, saving, shared data, map engine, movement, world, stack, hosting. Approver. |
| Jasper | Real world and look lead | skills, tasks, quests, XP and energy numbers, level curve, UI, art. Approver. |
| Justin | Battles and systems lead | encounters, battle system (wild and PvP), live PvP, tournament, breeding, inheritance, EX, capture, wagers. Later: encounter tables and bosses. |
| Jason | Creature lead | classes, stats, slots, skills, EX versions, capture difficulty, starter. |

Justin now has the longest list: the battle system, live PvP and the tournament as well as breeding, EX and capture. These are built in milestone order, one at a time, and anyone can take a task in his area with his agreement. Kristian still approves shared data, with Jasper as second approver.

Jason is new to AI. His work is mostly design documents and data files, which is the gentlest way in: his AI helps him write and check content, and nothing he does can break the engine.

## 5. Recommended tech stack (for Kristian to approve)

| Need | Recommendation | Why |
|---|---|---|
| Language | TypeScript everywhere | One language for browser, server and game rules. |
| Web app | Next.js | Pages and server code in one project. Well known to every AI tool. |
| Database, login, live connection | Supabase | One service gives a Postgres database, email-link sign-in, and realtime channels for live PvP. Checked against current docs. |
| Hosting | Vercel | Every pull request gets its own preview link, which is how "how to try it" works. |
| Game rules | A plain TypeScript package with no web code | Battles, breeding, capture and XP can be tested on their own, and the server is the only thing that runs them. |
| Content | JSON files under `content/`, checked by a schema on every pull request | Anyone adds a skill or a task without touching code, and a typo is caught automatically. |
| Tests | Vitest, run by GitHub Actions on every pull request | A change cannot be approved while tests fail. |
| Creature art | Transparent PNG layers on one fixed canvas size | Base body plus five parts stack in the browser. |

Not checked: current free-tier limits. Four players should fit, but Kristian should confirm before creating accounts.

## 6. Milestones

No dates. Each milestone ends with something you can open and try. Content (skills, art) is its own track that runs alongside from the start, using placeholder shapes until the real art is ready.

| # | Milestone | You can |
|---|---|---|
| M0 | Setup and agreements | Open the repo, see the rules, see an empty app on a preview link. Shared data shapes agreed. |
| M1 | Real-life loop | Sign in, tick a task, gain XP and energy, level up, see everyone's ticks in the feed. |
| M2 | Walk | Move around the world and regions, spending energy per step. Encounters trigger. |
| M3 | Wild battles | Fight 3v3 with manual turns, capture by dice roll, see your collection. |
| M4 | Breeding and EX | Breed two creatures, wait for the hatch, earn EX. Unlocks by total level, with soft lock. |
| M5 | Honesty | Object, reply, withdraw, remove your own entry, see notifications and disputed percentage. |
| M6 | Live PvP | Challenge a relative, wager energy, play a timed match, see the record. |
| M7 | Tournament | Start a tournament by hand and play it through. |
| M8 | Content complete and playtest | All skills, all art, all regions for launch, a boss. Play, tune, launch. |

## 7. First task list

These become GitHub Issues once the repo exists. "Design" tasks end in a short document and a decision in `DECISIONS.md`, not code.

**Setup (Kristian)**
1. Done: the repo `ancestra` exists under the ESHKALABURGE organization, with `main` and `develop`. Still to do: give the three collaborators write access, and protect `main` and `develop` (pull request and approval required).
2. Approve or change the tech stack in section 5.
3. Create hosting, database and login accounts. Share keys safely. Add `.env.example`.
4. Add `CLAUDE.md`, `AGENTS.md`, `DECISIONS.md`, `docs/V1_PLAN.md`, issue labels and a pull request template.
5. Scaffold the empty app with tests, the content checker and preview links.

**Shared data (Kristian reviews, everyone reads)**
6. Draft the shared data shapes: player, activity log, skill and task definitions, class, skill (gene) definition, creature (five genes, EX progress, parents), region, encounter table. Needs tasks 8, 12 and 13 first.

**Jasper**
7. Design the five skills: activities under each, tasks per rhythm, XP and energy per task, daily caps, the daily energy maximum.
8. Design the level curve and the total-level unlock table (with Justin and Kristian).
9. Design the art pipeline: canvas size, layer order, how parts attach to each class body, the EX effect. Prove it with one class and placeholder parts.
10. Sketch the main screens.
11. Decide on perks, and whether "yesterday" logging should be allowed.

**Jason**
12. Design the classes: how many, the stat list, each class's bonus, where a single creature's own stats come from, and what happens on a 2-2-1 tie (with Justin).
13. Name the five body slots and define what a skill can do (damage, effects, cooldowns) and how EX improves it. Decide how many skills a creature can use in battle.
14. Write the full skill list, one class at a time, starting with one class as the pattern.
15. Decide the starter creature and where capture difficulty attaches now there are no species.

**Justin**
16. Design breeding: how five genes pass from two parents, hidden genes or not, mutation, energy cost, hatch time, limits, the unlock level.
17. Design EX progress, scaled so farming weak encounters is not the best route.
18. Design the capture roll and energy gamble, and propose wager caps to Jasper.
19. Write the battle formula with Jason: damage, speed ties, turn order.
19a. Design how the wild side chooses its moves, and live PvP at a technical level with Kristian: timer length, skips before forfeit, reconnection.
19b. Blocked until Jason's skill list exists: encounter tables per region and the first boss.

**Kristian, design**
20. Design the world: the open regions, the locked region, step cost, encounter rate, the gate and boss.
21. Design soft lock.

**First build tasks (after M0)**
22. Sign in and create a player save.
23. Tick a task; the server awards XP and energy; daily reset.
24. Skill and total level display.
25. The shared feed.

## 8. Open items

Needs the group:
- **Merging.** The brief said each person has final say on their area and all four are equal. The latest answer makes Kristian and Jasper the only approvers. This plan reads that as: Justin and Jason still decide their areas, Kristian or Jasper press the button. Confirm.

Needs an owner (already in the task list): tie-breaks, individual stats, hidden genes, capture difficulty without species, perks, the daily energy maximum.

To check: which rules file Antigravity reads; current free-tier limits.

## 9. Risks

1. **Content volume.** Five to seven classes with tens of skills each means well over a hundred skills, each with an EX version and a part drawing that must fit every class body. This is the largest job in V1 and it sits with Jason and Jasper. The engine does not wait for it.
2. **Live PvP.** The hardest engineering piece. Scheduled late so everything else is solid first.
3. **Justin's load.** He owns the battle system, live PvP, the tournament, breeding, EX and capture. Mitigated by building them in milestone order and by others taking tasks in his area.
4. **Four AIs in one repo.** Mitigated by small pull requests, content in separate files per owner, and shared data changed only in its own pull request.
5. **Daily reset plus one creature at the start** makes the first days slow. Watch this in playtest.
