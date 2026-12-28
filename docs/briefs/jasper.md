# Brief: Jasper, real world, economy, UI and art (`@AcidTCell`)

> **Single Source of Truth (`D-57`)** for Jasper's folders and open questions. Jasper's tasks live on the board (`D-58`).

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
- Tick-box tasks for each skill in three rhythms: daily tasks award fixed XP and energy (with no daily energy cap, `D-59`); weekly tasks, monthly tasks and quests award larger XP and unlock progress only (`D-52`).
- Quests as one-time goals under `content/quests/`.
- A level curve from 1 to 99 and a table of what each total level unlocks.
- The single economy file (`content/economy.json`, `D-47`): every XP and energy amount, every energy cost, every unlock level.
- A shared starter kit of screen pieces (`apps/web/src/ui-kit/`, `D-48`) that Kristian, Justin and Jason build plain screens from.
- Every screen styled in dedicated styling passes: tasks, feed and notifications, world map, region, battle, collection, breeding, PvP, profile.
- A creature art pipeline (`apps/web/public/assets/`): one fixed canvas size, a base body per class, five part layers that stack cleanly on every class, and a shiny/animated EX effect (`D-26`). Every launch skill's part drawn.

## Already decided
D-03, D-04 (skills, and a skill needs several activities), D-05 (tick-box, no LLM), D-06 (same-day logging, reopening proposal tracked in `docs/MEETING_AGENDA.md`), D-08 to D-10 (XP, energy, daily reset, nothing costs more than a day's energy), D-23, D-24, D-26 (layered art, full content at launch, EX is a shiny effect), D-35 (you set wager caps), D-37 (tasks and quests; perks are your call), D-43, D-47, D-48, D-52 (daily tasks give XP + energy; weekly/monthly/quests give XP only), D-54 (Code Merge Approver + domain lead), D-55 (Antigravity natively reads `AGENTS.md` -> `CLAUDE.md`), D-56, D-57 & D-58 (per-owner folders, Single Source of Truth docs, tasks on GitHub Issues), D-59 (no daily energy cap; `500`-Energy typical-day benchmark at `5×` scale per `docs/decisions/2026-12-27-energy-prices-and-5x-scale.md`), D-60 (two-phase MMORPG Lv 1–99 curve in `docs/design/economy.md`).

## Ask them
1. ~~**Daily energy maximum (`MAX_DAILY_ENERGY`):** What is the most energy a player can earn in a day?~~ **Settled (`D-59`, `#12`, rescaled `5×` in `docs/decisions/2026-12-27-energy-prices-and-5x-scale.md`):** **No daily energy cap** (uncapped daily earning; `500` Energy at `5×` scale — equals `100` at `1×` — used only as a typical active-day pricing benchmark in `docs/design/economy.md`).
2. **Activities per skill:** **Running settled (`#13`, `docs/design/economy.md` §3)** as the pattern skill (Running Sessions + Mobility & Stretch). Remaining 4 skills (Tennis, Golf, Survival, Cooking) follow in `#14`, `#76`–`#78`:
   - Keep **Survival eating** vs. **Cooking** strictly separate so one meal never double-counts.
   - Include zero-equipment at-home micro-tasks for **Golf** and **Tennis** (e.g., putting drills, wall rallies) so players aren't blocked on days without course/court access.
3. **Tasks per rhythm:** **Running settled (`#13`)** (mutually exclusive daily effort tiers + 10m stretch + progressive Lv 1/10/25/50 XP-only weekly milestones + monthly milestones). Remaining 4 skills follow this template.
4. **XP and energy numbers:** **Running settled (`#13`)** (`95 XP/day` daily max + `~43–68 XP/day` averaged from weekly/monthly; lean `23` Energy/skill daily cap at 1×, `115` at 5×). Remaining 4 skills match this per-skill Energy scale.
5. ~~**Level curve pacing (Levels 1–99):** How fast should levelling feel?~~ **Settled (`D-60`, `#15`):** Two-phase MMORPG curve — fast early climb Lv 1–20 (`2,565` XP), progressive prestige climb Lv 21–99 (`101,665` XP) in `docs/design/economy.md`.
6. ~~**Total-level unlock table:** What does total level unlock, and at what levels? (Breeding and locked regions at least, aligned with Kristian and Justin.)~~ **Settled (`docs/decisions/2026-12-27-total-level-unlocks.md`, `#36`):** Calibrated for Round `#359`'s 2-3 month Season 1: Day 1 starter, Regions 1 & 2 (zero gate), battles/captures/PvP/wagers/tournaments open; Breeding at Total Level `40` (Weeks 1-2), Rare Wilds (locked even inside Region 2) at Total Level `60` (Weeks 2-3), Region 3 + Ultra-Rare skills at Total Level `100` + Region 2 Boss win (~1.5 months) (`docs/design/economy.md` §4).
7. **Quests & Perks:** What are the one-time quests, and are perks in V1 or left for later?
8. ~~**PvP wager caps (`D-35`):** Once Justin proposes wager caps, set the final per-match and per-day caps in `content/economy.json`.~~ **Settled (`docs/decisions/2026-12-27-energy-prices-and-5x-scale.md`, `#37`):** Set alongside all other Season 1 Energy prices in `content/economy.json` (`100` / match, `250` / day at `5×` scale).
9. ~~**Art direction & unified "Mr. Potato Head" creature layout (P1 — coordinate with Jason before real art starts):** What visual style, canvas size (`512x512` recommended), layer order, and shared 5-slot attachment template will all classes share so cross-bred parts stack cleanly without redrawing parts per class?~~ **Style & rig method settled (`D-83`, amended by `docs/decisions/2026-12-28-cartoon-cel-shaded-creatures.md`, `#523`, `docs/design/art-rig.md`):** Non-16-bit Cartoon Cel Shading (`#1E172E` bold dark-plum outlines + flat 2-tone shadows) with `512x512` distinct varied-size class bodies, `256x256` modular parts, split left/right arm sockets, and calibrated per-class smooth HD sockets (`image-rendering: auto`).
10. ~~**Art production pipeline:** Which tool makes the art, and how do we lock one consistent style across all parts + render EX shiny/breathing effects programmatically in the browser?~~ **Settled (`D-83`, amended by `#523`, `docs/design/art-rig.md`):** Cartoon Cel-Shaded RGBA PNG pipeline (`512x512` bodies + `256x256` modular parts with split left/right gauntlets) with shared `#1E172E` ink + class palettes, automated consistency checks, and browser-driven EX glow & simple battle animations (`#207`).

*Pre-check every task before proposing it (`CLAUDE.md` rule 4): is it a clear yes/no fact, does it have a minimum, can it be ticked twice for one activity, does it overlap another task, could someone tick it with almost no effort?*

*(Note: Question on reopening same-day logging `D-06` is a group decision and lives in [docs/MEETING_AGENDA.md](../MEETING_AGENDA.md).)*

## Your tasks

Tasks are not listed here (`D-58`). They are GitHub Issues, shown as cards on the [Project board](https://github.com/orgs/ESHKALABURGE/projects/1).

- **[Jasper's open tasks](https://github.com/ESHKALABURGE/ancestra/issues?q=is%3Aopen+label%3A%22owner%3A+jasper%22)**
- Start with one whose "Needs first" issues are all closed.
