# Brief: Jasper, real world, economy, UI and art (`@AcidTCell`)

> **Single Source of Truth (`D-57`)** for Jasper's folders, open questions, and tasks.

## Your folders
- `content/economy.json` (ALL XP, energy amounts, energy costs, level curve & unlock levels — `D-47`)
- `content/skills/` (one JSON file per real-life skill)
- `content/quests/` (one-time milestone quests)
- `apps/web/src/ui-kit/` (shared starter UI pieces & theme — `D-48`)
- `apps/web/public/assets/` (creature art layers & visual assets)

## Copy-paste prompt to start your AI
> `I am Jasper. Pull latest develop, read CLAUDE.md, DECISIONS.md, docs/V1_PLAN.md, docs/MEETING_AGENDA.md, and docs/briefs/jasper.md. Walk me through my next unblocked task one question at a time.`

## Finished looks like
- Five skills (Tennis, Golf, Running, Survival, Cooking), each with several activities, as data files under `content/skills/`.
- Tick-box tasks for each skill in three rhythms: daily tasks award fixed XP and energy (with daily caps); weekly tasks, monthly tasks and quests award larger XP and unlock progress only (`D-52`).
- Quests as one-time goals under `content/quests/`.
- A level curve from 1 to 99 and a table of what each total level unlocks.
- The single economy file (`content/economy.json`, `D-47`): every XP and energy amount, every energy cost, every unlock level.
- A shared starter kit of screen pieces (`apps/web/src/ui-kit/`, `D-48`) that Kristian, Justin and Jason build plain screens from.
- Every screen styled in dedicated styling passes: tasks, feed and notifications, world map, region, battle, collection, breeding, PvP, profile.
- A creature art pipeline (`apps/web/public/assets/`): one fixed canvas size, a base body per class, five part layers that stack cleanly on every class, and a shiny/animated EX effect (`D-26`). Every launch skill's part drawn.

## Already decided
D-03, D-04 (skills, and a skill needs several activities), D-05 (tick-box, no LLM), D-06 (same-day logging, reopening proposal tracked in `docs/MEETING_AGENDA.md`), D-08 to D-10 (XP, energy, daily reset, nothing costs more than a day's energy), D-23, D-24, D-26 (layered art, full content at launch, EX is a shiny effect), D-35 (you set wager caps), D-37 (tasks and quests; perks are your call), D-43, D-47, D-48, D-52 (daily tasks give XP + energy; weekly/monthly/quests give XP only), D-54 (Code Merge Approver + domain lead), D-55 (Antigravity natively reads `AGENTS.md` -> `CLAUDE.md`), D-56 & D-57 (per-owner folders and Single Source of Truth docs).

## Ask them
1. **Daily energy maximum (`MAX_DAILY_ENERGY`):** What is the most energy a player can earn in a day? Every cost in the game (steps, capture gambles, breeding, PvP wagers) is set against this number. *(Recommendation: `100` energy/day so every cost reads intuitively like a percentage.)*
2. **Activities per skill:** For each of the 5 skills (Tennis, Golf, Running, Survival, Cooking), what are the activities under it? At least two each.
   - Keep **Survival eating** vs. **Cooking** strictly separate so one meal never double-counts.
   - Include zero-equipment at-home micro-tasks for **Golf** and **Tennis** (e.g., putting drills, wall rallies) so players aren't blocked on days without course/court access.
3. **Tasks per rhythm:** For each activity, what are the tick-box tasks (daily, weekly, monthly)?
4. **XP and energy numbers:** How much XP (and daily energy for daily tasks) does each task give, and what are the daily caps?
5. **Level curve pacing (Levels 1–99):** How fast should levelling feel? *(Recommendation: snappy early Levels 1–20 for fast momentum, transitioning into a long-tail prestige climb for Levels 21–99.)*
6. **Total-level unlock table:** What does total level unlock, and at what levels? (Breeding and locked regions at least — align with Kristian and Justin.)
7. **Quests & Perks:** What are the one-time quests, and are perks in V1 or left for later?
8. **PvP wager caps (`D-35`):** Once Justin proposes wager caps, set the final per-match and per-day caps in `content/economy.json`.
9. **Art direction & unified "Mr. Potato Head" creature layout (P1 — coordinate with Jason before real art starts):** What visual style, canvas size (`512x512` recommended), layer order, and shared 5-slot attachment template will all classes share so cross-bred parts stack cleanly without redrawing parts per class?
10. **Art production pipeline:** Which tool makes the art, and how do we lock one consistent style across all parts + render EX shiny/breathing effects programmatically in the browser?

*Pre-check every task before proposing it (`CLAUDE.md` rule 4): is it a clear yes/no fact, does it have a minimum, can it be ticked twice for one activity, does it overlap another task, could someone tick it with almost no effort?*

*(Note: Question on reopening same-day logging `D-06` is a group decision and lives in [docs/MEETING_AGENDA.md](../MEETING_AGENDA.md).)*

## First tasks
**Right Now — P1 (Can Start Today, Zero Blockers):**
- [x] Lock daily-only energy rule (`D-52`) and confirm Antigravity reads `AGENTS.md` (`D-55`).
- [ ] Set the daily energy maximum (`MAX_DAILY_ENERGY`) and design **Running** end-to-end as the pattern skill (`docs/design/economy.md`).
- [ ] Design the remaining 4 skills (Tennis, Golf, Survival, Cooking), quests, Lv 1–99 curve & unlock table -> author `content/economy.json` and `content/skills/*.json`.

**Next — P1 (Parallel UI & Art Tracks):**
- [ ] Once Kristian scaffolds `apps/web/`, ship a minimal **6-piece Starter UI Kit** (`PageShell`, `Card`, `Button`, `Badge`, `StatBar`, `CreatureCanvas` in `apps/web/src/ui-kit/`) so Kristian, Justin and Jason are never blocked building plain screens.
- [ ] Align the unified `512x512` creature body layout with Jason and prove the art pipeline + procedural EX shiny effect on one class body with placeholder parts (`docs/design/art-rig.md`).

**Later — P2:**
- [ ] Style every feature screen across M1–M7 in dedicated styling passes (`D-48`) and produce all launch creature assets (`apps/web/public/assets/`).
