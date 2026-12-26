# Project Ancestra: V1 plan

Status: DRAFT, awaiting approval by Kristian, Justin, Jasper and Jason. The reasons behind each choice are in `DECISIONS.md`.

## 1. Core loop

Do real-life tasks -> earn XP and energy -> spend energy walking the world -> meet wild creatures -> battle, capture, breed -> build a stronger team of three -> unlock deeper regions and beat the others in PvP.

## 2. What V1 contains

**Real world (Jasper)**
- Five skills: Tennis, Golf, Running, Survival, Cooking. Each has several activities.
- Tick-box tasks in three rhythms (daily, weekly, monthly). Daily tasks award fixed XP and energy (with daily caps); weekly and monthly tasks and quests award larger XP and unlock progress only (zero energy, `D-52`).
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

## 5. Approved tech stack (`D-53`)

| Need | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere | One language for browser, server and game rules. |
| Web app | React + Vite (TypeScript) | Lightweight, fast browser app ideal for a login-gated game (no heavy server-side page rendering needed). |
| Hosting & previews | Cloudflare Pages | $0/month forever, supports GitHub organization repos (`ESHKALABURGE`) natively, and gives every pull request its own preview link. |
| Database, login, live updates & timers | Convex (Free plan) | One TypeScript backend gives saved data, Google/email sign-in, automatic live updates, free isolated preview databases, zero inactivity pauses, and built-in server timers for live PvP turns, egg hatching and midnight resets. |
| Game rules | Plain TypeScript package (`packages/game-rules/`) with no web or database code | Battles, breeding, capture and XP can be tested on their own, stay vendor-independent, and run authoritatively on the server. |
| Content | JSON files under `content/` (split per owner), checked by a schema on every pull request | Anyone adds a skill or task without touching code, zero merge conflicts across owners, and typos are caught automatically. |
| Tests | Vitest, run by GitHub Actions on every pull request | A change cannot be approved while tests fail. |
| Creature art | Transparent PNG layers on one fixed canvas size (`apps/web/public/assets/`) | Base body plus five parts stack in the browser. |

Free-tier limits verified 2026-12-26: Cloudflare Pages + Convex Free comfortably cover four players at $0/month without Vercel's GitHub-organization paywall or Supabase's 7-day inactivity pause.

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

Resolved 2026-12-26:
- **Merging (`D-54`):** Confirmed — all four leads hold final domain sign-off in their own area; Kristian and Jasper act as Code Merge Approvers who check safety before clicking Merge.
- **Antigravity rules file (`D-55`):** Confirmed — Antigravity natively discovers root `AGENTS.md` -> `CLAUDE.md`.
- **Tech stack & free-tier limits (`D-53`):** Approved — React + Vite on Cloudflare Pages + Convex Free ($0/month).

Remaining owner-scoped questions and P1/P2/P3 suggestions live in [ROADMAP.md](../ROADMAP.md) and [docs/OPEN_QUESTIONS.md](OPEN_QUESTIONS.md), routed cleanly to each owner so everyone decides their own area.

## 9. Risks

1. **Content volume.** Five to seven classes with tens of skills each means well over a hundred skills, each with an EX version and a part drawing that must fit every class body. This is the largest job in V1 and it sits with Jason and Jasper. The engine does not wait for it.
2. **Live PvP.** The hardest engineering piece. Scheduled late so everything else is solid first.
3. **Justin's load.** He owns the battle system, live PvP, the tournament, breeding, EX and capture. Mitigated by building them in milestone order and by others taking tasks in his area.
4. **Four AIs in one repo.** Mitigated by small pull requests, content in separate files per owner, and shared data changed only in its own pull request.
5. **Daily reset plus one creature at the start** makes the first days slow. Watch this in playtest.
