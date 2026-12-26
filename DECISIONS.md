# Decision log

Status: DRAFT, awaiting approval by all four. Every entry below was decided by the group in the planning interview that ended 2026-12-26, unless marked otherwise.

Add new decisions at the bottom. Never edit an old entry; add a new one that replaces it and say which.

| # | Decision | Why |
|---|---|---|
| D-01 | Purpose: motivate real-life activity, ending in tournaments between the four of us. Practising building with AI is a by-product. | Original vision still applies. |
| D-02 | Four builders, one repo, each with their own AI. No deadline; we reach what we reach. V1 must be achievable. | Everyone has other commitments. |
| D-03 | V1 real-life skills: Tennis, Golf, Running, Survival (hydration, sleeping, eating), Cooking. Reading and Weightlifting are designed for and added later. | Priorities set by the group. |
| D-04 | A skill has activities under it. Nothing with only one way to earn XP is a skill. | "Drink water" alone is not a skill. |
| D-05 | Logging is tick-box in the web app: you did the task or you did not. No LLM. | Cannot be padded, needs no judge, no extra cost. |
| D-06 | Same-day logging only. Jasper prefers allowing yesterday; built as one setting so it can change. | Keeps daily energy honest. |
| D-07 | The day resets at 4 am in each player's time zone. (Claude's call, open to objection.) | Late-night play after evening sport still counts as the same day. |
| D-08 | XP levels up a skill. Total level unlocks mechanics and regions. | RuneScape-style progression. |
| D-09 | Energy is the only currency. It resets every day, use it or lose it. No free energy. | Ties play to that day's real activity. |
| D-10 | Energy pays for moving, capture gambles, breeding and PvP wagers. Nothing may cost more than one day's energy. | Consequence of daily reset. |
| D-11 | Honesty system: shared feed; any other player can object with a reason; the logger can reply; the objector can withdraw; only the logger can remove an entry. | Keeps the four equal, no admin. |
| D-12 | Each profile shows the percentage of that player's tasks that were disputed (open objection, or removed after one). Cosmetic only. | Social pressure without penalties. |
| D-13 | A notifications pane in the main screen shows new objections and replies on login. | So disputes are seen and answered. |
| D-14 | Soft lock: if removing a task drops a player below an unlock, nothing already made is undone, but the mechanic is disabled until XP is back over the line. Kristian owns the edge cases. | Cannot break a save; closes the fake-task loophole. |
| D-15 | Battles are 3v3 with all creatures out. Turn order is by speed. On each of their creatures' turns the player picks the move and the target. | Summoners War style, with free targeting. |
| D-16 | No automatic move or target selection for players anywhere. The server plays the wild side only. | Group's explicit instruction. |
| D-17 | Wild encounters are groups of one to three, set per region. | Early areas quick, deep areas hard. |
| D-18 | Bosses may exist as wild encounters that cannot be captured. Boss raids stay out of V1. | Needed for region gates. |
| D-19 | Capture: after a win, each capturable creature gets a dice roll against its capture difficulty. The player may spend extra energy to improve the odds; the numbers are hidden. No capture items. | Gacha feel, less to build. |
| D-20 | No species. A creature is a class plus five genes. Each gene is one skill. | Axie-style, chosen by the group. |
| D-21 | Jason designs five to seven classes, each with its own stat bonus. Speed is one of the stats. Each class has tens of skills. | Creature owner's area. |
| D-22 | A creature's class is the class most of its five skills belong to; that sets its stat bonus. Purity is the share (5 of 5 is 100%). | Group's design. |
| D-23 | Looks: the class's base body plus one visible part per gene. So the five genes are five fixed body slots. | Consequence of visible parts. |
| D-24 | All skills and all part art are complete at launch, not added gradually. | Group chose full content over an early launch. |
| D-25 | Creatures have no levels. Every skill has an EX version, slightly stronger. All creatures start non-EX. Wins against wild creatures move genes toward EX. Justin designs the mechanic. | Bounded power, something to earn from wild fights. |
| D-26 | EX art is a shiny or animated version of the same drawing. | No doubling of art. |
| D-27 | Breeding: any two creatures, paid in energy, hatching after a set time. No found eggs. Justin designs inheritance. | Axie-style. |
| D-28 | Deeper regions hold wild creatures with skills not found elsewhere. Capturing and breeding them is the route to an edge in PvP. | The long-term game. |
| D-29 | Full heal after every fight. No items in V1. | Simplest; energy already limits play. |
| D-30 | A new player starts with one creature and catches the rest. | Group's choice. |
| D-31 | World: 10 by 10 grid of regions, each 15 by 15 walkable tiles. Five or six open at launch. Others unlock by total level plus a boss. Kristian designs it. | Group's starting shape. |
| D-32 | V1 includes at least one locked region with its boss. (Claude's assumption, open to objection.) | So the unlock mechanic is tested before launch. |
| D-33 | PvP is live: both players online, taking turns. | Group's choice over saved-team battles. |
| D-34 | PvP turn timer. Time out skips that creature's turn. Repeated skips or a long disconnect forfeits. Extra-time requests come after V1. | Forgives a dropped signal, prevents stalling. |
| D-35 | PvP has no entry cost. Both players agree an energy wager; winner takes it. Capped per match and per day; winnings expire at reset. Jasper sets the caps. | Keeps the gamble, stops energy funnelling. |
| D-36 | A tournament feature is built in V1 and started by hand when the group chooses. Not scheduled. | Serves D-01 without a calendar. |
| D-37 | Real-world structure is tasks (daily, weekly, monthly) and quests. Perks are Jasper's call. | Owner's workstream. |
| D-38 | Merging: approval from Kristian or Jasper. Shared data needs Kristian. Work in Justin's or Jason's area needs that owner's agreement first. Nobody merges their own work. No AI merges. | Group's answer; see open item in the plan. |
| D-39 | Tools: everyone uses Claude Code. Jasper also uses Antigravity and sometimes Codex. Rules live in CLAUDE.md with AGENTS.md pointing to it. | One set of rules. |
| D-40 | Kristian creates the repo on his personal GitHub and holds the hosting, database and login accounts. | He approves the stack. |
| D-41 | Working title: Project Ancestra. | Group's choice. |
| D-42 | Everything original. No assets or names from other games. | Brief. |
| D-43 | Replaces D-07. The day resets at 12 midnight Philippine time for every player. | Group's choice. One reset for everyone, no per-player time zones. |
| D-44 | A wild battle costs no energy beyond the steps that led to it. | Group's choice. |
| D-45 | Battles work with any team size from one to three on each side, in PvP and against wild creatures (1v1, 1v2, 1v3, 2v3 and so on). | A new player starts with one creature. |
| D-46 | Roles changed. Kristian: map engine and movement (plus accounts, saving, shared data, stack, hosting). Justin: encounters and the whole battle system, against wild creatures and other players, including live PvP and the tournament, on top of breeding, EX, capture and wagers. Jason: creatures only for now; bosses and encounter tables are removed from his list and wait until the creatures exist, then sit with Justin. | Encounters and bosses depend on the creatures being designed first. |
| D-47 | One economy file. Every amount of XP and energy earned, every energy cost and every unlock level lives in a single data file. Jasper owns it; Kristian and Justin propose their costs into it. | Income and costs were split across three people and would not add up. |
| D-48 | Only Jasper designs how the game looks. Every other owner builds the rules and saved data for their system, plus a plain working screen made from Jasper's shared pieces. Jasper then styles that screen in a separate pass. Game rules live in separate files from screens. | Stops four people's AIs each inventing a look, and stops two people editing one screen at once. |
| D-49 | Jason designs classes and skills freely, within the agreed shape (five genes, class tag, body slot, EX version). The systems adapt to his designs. A skill needing something the battle system cannot do yet becomes a build task for Justin. | Group's choice: give the creature designer room. |
| D-50 | The repo is `ancestra` under the ESHKALABURGE organization (replaces the "personal GitHub" part of D-40). Branch workflow is Kristian's, from `CONTRIBUTING.md`: `main` for stable releases, `develop` for integration, task branches named `feature/<task-name>` or `fix/<task-name>` cut from `develop`, pull requests into `develop`. | Kristian set this up; it is his area. |
| D-51 | The name is spelled Ancestra. | Earlier files said "ansestra". |
| D-52 | Daily tasks award XP and energy (capped at one day's maximum energy). Weekly tasks, monthly tasks and quests award larger XP and unlock progress only (zero energy). Replaces the wording in `docs/V1_PLAN.md` §2 that weekly and monthly tasks award energy. (Decided 2026-12-26 by Jasper; agreed by group.) | Keeps D-09 and D-10 consistent: daily energy stays cleanly bounded and cannot be wasted or hoarded across days. |
| D-53 | Approved tech stack (replaces the draft stack in `docs/V1_PLAN.md` §5): React + TypeScript (Vite) hosted on Cloudflare Pages for the web app and PR previews; Convex (Free plan) for the database, login, live updates and server timers. Pure game rules remain in framework-free TypeScript (`packages/game-rules/`) and game content in JSON (`content/`). (Decided 2026-12-26 by Kristian; agreed by all four.) | Stays $0/month with zero free-tier traps: Cloudflare Pages supports GitHub organization repos natively (unlike Vercel Hobby), and Convex never pauses for inactivity (unlike Supabase Free), gives free isolated PR preview databases, and includes built-in server timers for live PvP turns, egg hatching and midnight resets. |
| D-54 | Merging vs. domain ownership confirmed (clarifies D-38 and settles `docs/V1_PLAN.md` §8). Each of the four leads keeps final domain sign-off on gameplay and design decisions in their own area. Kristian and Jasper act as Code Merge Approvers who check safety, tests and repo rules before clicking Merge (with Kristian always required on shared data). (Confirmed 2026-12-26 by all four.) | Keeps all four equal on design while giving two technical safety-checkers for merging PRs. |
| D-55 | Antigravity rules discovery confirmed (settles `docs/briefs/jasper.md` Q12 and `docs/V1_PLAN.md` §8). Antigravity natively discovers root `AGENTS.md`, which points to `CLAUDE.md`. (Verified 2026-12-26 by Jasper.) | No extra rules file needed; one source of truth in `CLAUDE.md`. |
| D-56 | Collision-proof folder layout and per-owner onboarding (`ROADMAP.md` + `docs/OPEN_QUESTIONS.md`). Each owner gets dedicated subfolders under `content/`, `packages/`, `apps/web/` and `convex/`, with per-person roadmaps in `ROADMAP.md` and owner-routed open design questions in `docs/OPEN_QUESTIONS.md`. (Agreed 2026-12-26 by all four.) | Lets four builders and four AIs work in parallel without overwriting each other's files, and ensures every person's AI immediately knows their exact tasks and open decisions. |
| D-57 | Replaces the onboarding-file layout in D-56 (keeps the per-owner folders). Single Source of Truth ("One fact, one home") documentation model: each owner's folders, tasks, starter prompt and open questions live ONLY in `docs/briefs/<owner>.md`; group-wide decisions waiting for a team meeting live ONLY in `docs/MEETING_AGENDA.md`; `ROADMAP.md` and `README.md` are thin link-only signposts; `docs/OPEN_QUESTIONS.md` is removed; `docs/V1_PLAN.md` §7 links to the four briefs instead of repeating task lists; and `CLAUDE.md` enforces a mandatory stale-reference check before every pull request. (Decided 2026-12-26 by all four.) | Stops four AIs from duplicating instructions across multiple files or leaving stale references behind when decisions change. |
| D-58 | Replaces the task part of D-57 (keeps "one fact, one home" and everything else in it). Tasks live ONLY in GitHub Issues, shown on one GitHub Project board with the columns To do, In motion, Stuck, Shipped. Each issue has a plain-English title, a type (Decide, Agree, Group vote, Build, Create, Playtest), an owner, a milestone (M0 to M8), a "done when" line and the issues it needs first. Finishing every issue, ending with the final playtest, is the definition of a playable V1. The briefs keep each owner's folders, starter prompt and open questions and link to that owner's issues; the task checklists in the briefs are removed. (Agreed 2026-12-26 by all four.) | One visual place where all four see what is in motion, stuck and shipped, and a task format every AI can read and write the same way. |
