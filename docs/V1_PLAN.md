# Project Ancestra: V1 plan

Status: DRAFT, awaiting approval by Kristian, Justin, Jasper and Jason. The reasons behind each choice are in `DECISIONS.md`.

## 1. Core loop

Do real-life tasks -> earn XP and energy -> spend energy walking the world -> meet wild creatures -> battle, capture, breed -> build a stronger team of three -> unlock deeper regions and beat the others in PvP.

## 2. What V1 contains

**Real life (Justin)**
- Six skills: Tennis, Golf, Running, Survival, Cooking, Strength. Each has several activities. Built this way; Strength and the rebuilt tasks are proposed and the group has not agreed yet (`docs/decisions/2026-12-28-six-skills-and-three-month-goals.md`).
- Tick-box tasks in three rhythms (daily, weekly, monthly). Daily tasks award fixed XP and energy (there is no overall daily cap, `D-59`); weekly and monthly tasks and quests award larger XP and unlock progress only (zero energy, `D-52`).
- Quests: 30 one-time real-life firsts, five for each skill, XP only. The last one of each skill is its goal for the season. No perks in V1 (Justin, 28 December).
- Levels 1 to 99 per skill. Total level unlocks breeding, regions and other mechanics.
- Same-day logging. Each player's day resets at their own reset time, chosen once at sign-up (`D-78`).

**Honesty**
- Shared feed of every tick. Objections with a reason, replies, withdrawal. Only the logger removes an entry.
- Disputed percentage on each profile. Notifications pane.
- Soft lock when XP falls below an unlock.

**Energy**
- The only currency. Resets daily. Spent on steps, tries to catch, breeding and PvP wagers. Wild battles themselves are free.

**World (Kristian)**
- A universe of 9 by 9 maps, in nine themed regions of 3 by 3 maps, each map 15 by 15 tiles (`D-77`). Some maps open at launch. At least one area locked behind total level plus a boss.
- Seven tile types: some block the way, a safe path never starts an encounter, and any other tile a player can walk on can ([docs/design/world.md](design/world.md) section 6). Each step costs energy.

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
- Capture: dice roll after a win. Every try costs energy, and more energy can improve the hidden odds.
- Breeding: any two creatures, energy cost, hatch timer, inheritance.
- EX progress from wild wins.
- Wager rules.

**Player versus player (Justin)**
- Live matches. Turn timer, skipped turns, forfeit. Capped energy wagers. Win and loss record.
- Tournament feature, started by hand.

**Look (Jasper)**
- Layered creature art: class base body plus five part layers. EX shown as a shiny effect.
- Screens: home (the first page), tasks, feed and notifications, world map, region, battle, collection, breeding, PvP, profile.

## 3. Not in V1

Shop, crafting, town, trading, story, boss raids, items, found eggs, creature levels, any automatic battling for players, any LLM in the game, Reading, scheduled seasons (Season 1 is only the name of the first real world), extra-time requests in PvP.

## 4. Roles

| Person | Role | Owns |
|---|---|---|
| Kristian | Engine and world lead | accounts, saving, shared data, map engine, movement, world, stack, hosting. Approver. |
| Jasper | Look and feel lead | every screen on laptop and phone, UI, art. Approver. |
| Justin | Real life, battles and systems lead | real-life skills, tasks, quests, XP and energy numbers, energy costs, unlock levels, level curve, encounters, battle system (wild and PvP), live PvP, tournament, breeding, inheritance, EX, capture, wagers. Later: encounter tables and bosses. |
| Jason | Creature lead | classes, stats, slots, skills, EX versions, capture difficulty, starter. |

Justin now has the longest list: the real-life side since 28 December (`docs/decisions/2026-12-28-real-life-side-moves-to-justin.md`), and the battle system, live PvP and the tournament as well as breeding, EX and capture. These are built in milestone order, one at a time, and anyone can take a task in his area with his agreement. Kristian still approves shared data, with Jasper as second approver.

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

Free-tier limits verified 2026-12-26: Cloudflare Pages + Convex Free comfortably cover four players at $0/month with native GitHub organization support, no inactivity pauses, isolated preview databases and built-in server timers.

## 6. Milestones

No deadlines (`D-02`). The only date is the target for the opening, in `docs/SEASON_1_READY.md`. Each milestone ends with something you can open and try. Content (skills, art) is its own track that runs alongside from the start, using placeholder shapes until the real art is ready.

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
| M8 | Content complete and playtest | All skills, all art, all regions for launch, a boss. Tune, generate the seed, open, then small patches. |

## 7. Where tasks live (`D-58`)

Tasks are GitHub Issues, shown as cards on the [Project board](https://github.com/orgs/ESHKALABURGE/projects/1). Each has an owner, a type, a milestone, a "done when" line and what it needs first. They are not repeated here or in the briefs. See [all open tasks](https://github.com/ESHKALABURGE/ancestra/issues).

After M0 finishes, the first shared build tasks (M1) are: sign-in and saved player -> tick a task with server XP/energy & daily reset -> skill and total level display -> shared feed.

## 8. Open items

Resolved 2026-12-26:
- **Merging (`D-54`):** All four leads hold final domain sign-off in their own area; Kristian and Jasper act as Code Merge Approvers.
- **Antigravity rules file (`D-55`):** Antigravity natively discovers root `AGENTS.md` -> `CLAUDE.md`.
- **Tech stack & free-tier limits (`D-53`):** Approved — React + Vite on Cloudflare Pages + Convex Free ($0/month).

Where open items live now (`D-57`):
- **Owner-specific questions:** inside each person's brief under `docs/briefs/`.
- **Group-wide decisions for our next meeting:** [docs/MEETING_AGENDA.md](MEETING_AGENDA.md).

## 9. Risks

1. **Content volume.** Five to seven classes with tens of skills each means well over a hundred skills, each with an EX version and a part drawing that must fit every class body. This is the largest job in V1 and it sits with Jason and Jasper. The engine does not wait for it.
2. **Live PvP.** The hardest engineering piece. Scheduled late so everything else is solid first.
3. **Justin's load.** He owns the battle system, live PvP, the tournament, breeding, EX and capture. Mitigated by building them in milestone order and by others taking tasks in his area.
4. **Four AIs in one repo.** Mitigated by small pull requests, content in separate files per owner, and shared data changed only in its own pull request.
5. **Daily reset plus one creature at the start** makes the first days slow. Watch this in playtest.
