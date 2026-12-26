# Project Ancestra — Team Roadmap & Mission Control

> **Start here every time you sit down to work.**
> Find your name below, see what you can work on **today** with zero waiting, and paste your 1-line starter prompt into your AI (Claude Code or Antigravity). Everything follows [CLAUDE.md](CLAUDE.md) and [DECISIONS.md](DECISIONS.md).

---

## Our Ground Rules in 20 Seconds
- **Stay in your own folders** so four people + four AIs never overwrite each other's work.
- **Always work on a new branch** cut from the latest `develop` (`feature/<task-name>`), and open a Pull Request into `develop`. Never push straight to `main` or `develop`.
- **Everyone owns final game decisions in their area**; Kristian and Jasper do the final safety check and click Merge (`D-54`). No AI ever merges.
- **Our approved $0/month stack (`D-53`):** **React + Vite** on **Cloudflare Pages** (website + PR preview links) + **Convex Free** (database, login, live updates, and server timers). Pure game math lives in `packages/game-rules/`.

---

## Big-Picture Milestones

| # | Milestone | What we can actually open and play |
| :--- | :--- | :--- |
| **M0** | Setup & foundation | Repo structure ready, Cloudflare Pages + Convex wired up, empty app with preview links, shared data shapes agreed. |
| **M1** | Real-life habit loop | Sign in, tick daily/weekly/monthly tasks, earn XP & daily Energy, level up, see everyone's ticks in the feed. |
| **M2** | Walk the world | Move around regions on the 15x15 grid spending Energy per step; wild encounters trigger. |
| **M3** | Wild battles & capture | Fight 3v3 in Speed order picking every move and target, roll to capture (+ optional Energy gamble), view collection. |
| **M4** | Breeding & EX | Breed two creatures with a hatch timer, earn EX progress from wild wins, total-level unlocks & soft lock. |
| **M5** | Honesty *(team vote: consider moving right after M1!)* | Object with a reason, reply, withdraw, self-remove entries, notifications pane & disputed %. |
| **M6** | Live PvP | Challenge a relative live, wager Energy, play timed turns with skip/forfeit, see win/loss record. |
| **M7** | Tournament | Start a family tournament by hand and play it through. |
| **M8** | Content complete & playtest | All skills, all creature art, launch regions, first boss — play, tune, launch! |

---

## 1. Kristian — Engine, World & Infrastructure Lead (`@kristiankintanar`)

- **Final say on:** Tech stack, accounts & hosting, saving, shared data shapes, map engine, movement, world & regions. *(Also Code Merge Approver.)*
- **Your folders:** `packages/contracts/`, `content/regions/`, `convex/`, `scripts/`, root workspace config
- **Your docs:** [docs/briefs/kristian.md](docs/briefs/kristian.md) | [docs/OPEN_QUESTIONS.md#for-kristian](docs/OPEN_QUESTIONS.md#for-kristian-engine-world--infrastructure)

**Copy-paste prompt to start your AI:**
> `I am Kristian. Pull latest develop, read CLAUDE.md, ROADMAP.md, DECISIONS.md, docs/briefs/kristian.md, and my section in docs/OPEN_QUESTIONS.md. Then walk me through my next unblocked step one question at a time.`

### Your Step-by-Step Roadmap
**Right Now — Can Start Today (P0 Foundation):**
- [ ] **GitHub repo check:** Finish flipping `ESHKALABURGE/ancestra` to **Public** (still showed Private on 2026-12-26), turn on branch protection locks for `main` and `develop`, and invite **Jason's GitHub username** with Write access.
- [ ] **Create free $0/month accounts (`D-53`):** Set up **Cloudflare Pages** (connected directly to `ESHKALABURGE/ancestra` for automatic PR preview links) and **Convex Free** (invite Jasper, Justin, and Jason — free plan includes up to 6 members!). Update `.env.example` with secret names only.
- [ ] **Scaffold the starter app:** Initialize the Vite + React + TypeScript web app (`apps/web/`), Convex backend (`convex/`), Vitest test runner, and a GitHub Action that runs tests on every PR.

**Next (P1 — Once Jasper & Jason post their first design notes):**
- [ ] **Draft Shared Data Shapes (`packages/contracts/`):** Define agreed shapes for Player, Activity Log, Task, Class, Creature (5 genes, EX progress, parents), and Region in one small PR for everyone to read.
- [ ] **Build M1 Foundation:** Sign-in (Google / email link via Convex Auth) + saved player record.
- [ ] **Design World & Map (`docs/design/world.md`):** Open regions, locked region + boss gate, step cost (proposed into Jasper's economy file), encounter rate, and handshake with Justin's battle system.

**Later (P2 — Iterate cleanly after M1 works):**
- [ ] Build the 10x10 world of 15x15 regions + movement + encounter triggers (M2).
- [ ] Design & implement Soft Lock edge cases (including what happens if someone's avatar is standing in a newly locked region).
- [ ] Mobile-friendly map polish (phone home-screen install, tap-to-walk, free fast-travel between unlocked region entrances).
- [ ] PM housekeeping (custom GitHub labels from `CLAUDE.md`, fix `"Ansestra"` repo description typo).

---

## 2. Jasper — Real World, Economy, UI & Art Lead (`@AcidTCell`)

- **Final say on:** 5 real-life skills, activities, tasks, quests, perks, single Economy file (`D-47`), Lv 1–99 curve & unlocks, shared UI kit (`D-48`), all screen styling, and all creature art. *(Also Code Merge Approver.)*
- **Your folders:** `content/economy.json`, `content/skills/`, `content/quests/`, `apps/web/src/ui-kit/`, `apps/web/public/assets/`
- **Your docs:** [docs/briefs/jasper.md](docs/briefs/jasper.md) | [docs/OPEN_QUESTIONS.md#for-jasper](docs/OPEN_QUESTIONS.md#for-jasper-real-world-economy-ui--art)

**Copy-paste prompt to start your AI:**
> `I am Jasper. Pull latest develop, read CLAUDE.md, ROADMAP.md, DECISIONS.md, docs/briefs/jasper.md, and my section in docs/OPEN_QUESTIONS.md. Then walk me through my next unblocked step one question at a time.`

### Your Step-by-Step Roadmap
**Right Now — Can Start Today (Zero Blockers!):**
- [x] **Energy Split Locked (`D-52`):** Daily tasks = XP + Energy; Weekly/Monthly tasks & Quests = big XP only (0 Energy).
- [x] **Antigravity Rules Verified (`D-55`):** Root `AGENTS.md` -> `CLAUDE.md` works natively.
- [ ] **Set the Daily Energy Maximum (`P1`):** Lock `MAX_DAILY_ENERGY` (e.g., `100` Energy/day) so Kristian and Justin can price steps, capture gambles, breeding, and PvP wagers against it.
- [ ] **Design One Pattern Skill End-to-End (`P1`):** Design **Running** first (activities, daily/weekly/monthly tick-box tasks, XP/Energy, anti-padding check) as the template for all 5 skills.
- [ ] **Design the Remaining 4 Skills + Quests (`P1`):** Tennis, Golf, Survival, and Cooking (keeping Cooking vs. Survival eating strictly non-overlapping, and adding at-home practice drills for Golf/Tennis), plus Lv 1–99 curve & unlock table (`docs/design/economy.md` + `content/economy.json` + `content/skills/*.json`).

**Next (P1 — Parallel Art & UI Tracks):**
- [ ] **Ship the 6-Piece Starter UI Kit (`apps/web/src/ui-kit/`, `D-48`):** Once Kristian scaffolds `apps/web/`, build ~6 clean starter pieces (page frame, card, button, badge, progress bar, creature box) so Kristian, Justin, and Jason can build plain screens without waiting on final styling.
- [ ] **Align Creature Body Blueprint with Jason (`P1`):** Agree on one shared "Mr. Potato Head" creature body layout (fixed spots for all 5 body parts across every class) before drawing real art, then prove the pipeline on 1 class body + placeholder parts + shiny EX effect.

**Later (P2/P3):**
- [ ] Style every screen across M1–M7 in clean dedicated styling passes (`D-48`).
- [ ] Draw / generate all creature base bodies and part layers (`apps/web/public/assets/`).
- [ ] Optional group vote (`P3`): Reopen `D-06` with a noon next-morning XP-only grace window.

---

## 3. Justin — Battles, Systems, PvP & Tournament Lead (`@justincimafranca10`)

- **Final say on:** Encounters, wild & PvP battle system, live PvP, tournament, breeding & inheritance, EX progress, capture roll & Energy gamble, wager rules (and later: encounter tables & bosses once Jason's creatures exist).
- **Your folders:** `packages/game-rules/`, `content/encounters/`, plus plain feature screens under `apps/web/src/screens/`
- **Your docs:** [docs/briefs/justin.md](docs/briefs/justin.md) | [docs/OPEN_QUESTIONS.md#for-justin](docs/OPEN_QUESTIONS.md#for-justin-battles-systems-pvp--tournament)

**Copy-paste prompt to start your AI:**
> `I am Justin. Pull latest develop, read CLAUDE.md, ROADMAP.md, DECISIONS.md, docs/briefs/justin.md, and my section in docs/OPEN_QUESTIONS.md. Then walk me through my next unblocked step one question at a time.`

### Your Step-by-Step Roadmap
**Right Now — Can Start Today (Use Placeholder Creatures — Don't Wait on Jason!):**
- [ ] **Lock Core Battle Math (`P1`, `docs/design/battle.md`):** Decide the damage formula, how Speed works (full Summoners War speed-bar lapping vs. 1 turn per round sorted by Speed), speed tie-breaks, and how the server picks wild creature moves.
- [ ] **Agree on 10–12 Skill "LEGO Blocks" with Jason (`P1`):** Agree on a short menu of reusable battle effects (damage, heal, shield, poison/burn, stun, speed shift, stat buff/debuff, etc.) so your battle engine handles all of Jason's skills cleanly.
- [ ] **Build Pure Battle Engine + Tests (`packages/game-rules/`):** Build 1v1 up to 3v3 battle logic with placeholder creatures and automated Vitest tests (no UI or database required yet!).

**Next (P1/P2 — Systems Design & Handshakes):**
- [ ] **Agree Map-to-Battle Handshake with Kristian:** What the map hands to battle when an encounter starts, and what battle returns when it ends.
- [ ] **Design Capture Roll & Energy Gamble (`docs/design/capture.md`):** Capture difficulty -> dice threshold, Energy gamble curve (propose costs into Jasper's `content/economy.json`), and whether to show friendly hints (`Low / Fair / High`) + bad-luck protection.
- [ ] **Design Breeding & EX Progress (`docs/design/breeding-ex.md`):** Gene inheritance across 5 slots, hidden genes or not, mutation, breeding limits/costs, hatch timer (runs natively on Convex timers!), and EX scaling so farming weak zones isn't optimal.
- [ ] **Propose PvP Wager Caps to Jasper & Design Live PvP / Tournament Rules:** Turn timer length (recommended 15–20s), skip/disconnect forfeit rules, tournament format.

**Waiting on Jason's Creature List (Later — M8):**
- [ ] Author region encounter tables and the first region boss (`content/encounters/`).

---

## 4. Jason — Creatures & Skills Lead

- **Final say on:** Classes, stats, the five fixed body slots, every skill and its EX version, capture difficulty rule, and the starter creature.
- **Your folders:** `content/classes/` and design notes under `docs/design/`
- **Your docs:** [docs/briefs/jason.md](docs/briefs/jason.md) | [docs/OPEN_QUESTIONS.md#for-jason](docs/OPEN_QUESTIONS.md#for-jason-creatures--skills)
- *Note for Jason's AI: Jason is new to working with AI. Go slowly, explain every step in plain everyday English (no dev jargon), and walk him through reading a pull request.*

**Copy-paste prompt to start your AI:**
> `I am Jason, and I'm new to working with AI—please explain things simply without technical jargon. Pull latest develop, read CLAUDE.md, ROADMAP.md, DECISIONS.md, docs/briefs/jason.md, and my section in docs/OPEN_QUESTIONS.md. Walk me through Step 1 one question at a time.`

### Your Step-by-Step Roadmap
**Right Now — Can Start Today (Pure Game Design — Zero Code Needed!):**
- [ ] **Design the Core Creature Framework (`P1`, `docs/design/creatures.md`):** Answer Questions 1–5 from your brief — how many classes (5–7), each class's theme & stat bonus, full stat list (including Speed), where individual creature stats come from, and the names of the 5 fixed body slots.
- [ ] **Agree on One Shared "Mr. Potato Head" Body Layout with Jasper (`P1`):** Confirm all classes share the same 5 body-part attachment spots (differing by colors, textures, markings, and vibe) so every body part fits cleanly onto every cross-bred creature.
- [ ] **Agree on 10–12 Skill "LEGO Blocks" with Justin (`P1`):** Pick the core list of battle effects (damage, heal, shield, stun, burn/poison, speed boost, etc.) you want to mix and match when creating skills.

**Next (P1/P3 — One Class at a Time):**
- [ ] **Decide Tie-Break, Starter Creature & Capture Difficulty:** Agree with Justin on what happens on a `2-2-1` or `1-1-1-1-1` class tie, pick the starter creature every new player gets, and set the rule for capture difficulty.
- [ ] **Design Class #1 End-to-End as the Pattern (`content/classes/`):** Write every skill and its EX version for ONE class first (decide whether V1 aims for ~10 skills per class = ~50 total + 50 EX, or more). Open one small PR to verify the format.
- [ ] **Fill In Remaining Classes:** One class at a time, one clean pull request per class!
