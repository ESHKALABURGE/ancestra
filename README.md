# Project Ancestra

A family-built real-life habit RPG by **Kristian, Jasper, Justin, and Jason** (`ESHKALABURGE`).

Tick off real-life habits (Tennis, Golf, Running, Survival, Cooking) -> earn XP and daily Energy -> explore a 2D world -> battle, capture, and breed 5-gene creatures -> challenge each other in live 3v3 PvP and tournaments.

## Start Here (Every Solo Session)

1. Pull the latest `develop` branch.
2. Open **[ROADMAP.md](ROADMAP.md)** and jump straight to **your own section** (Kristian, Jasper, Justin, or Jason).
3. Copy your 1-line starter prompt into your AI (Claude Code or Antigravity) — it will automatically read the rules, your brief, and your open questions and guide you one step at a time.

## Who Owns Which Folders ("Separate Drawers")

| Folder | Owner | What goes inside |
| :--- | :--- | :--- |
| `content/skills/`, `content/quests/`, `content/economy.json` | **Jasper** | 5 real-life skills, quests, and all XP/energy/unlock numbers (`D-47`) |
| `apps/web/src/ui-kit/`, `apps/web/public/assets/` | **Jasper** | Shared starter screen pieces, visual theme (`D-48`), and creature art layers |
| `content/classes/` | **Jason** | Creature classes, body slots, skills, and EX versions |
| `packages/game-rules/`, `content/encounters/` | **Justin** | Pure TypeScript battle, capture, breeding, EX & wager rules; encounter tables & bosses |
| `packages/contracts/`, `content/regions/`, `convex/` | **Kristian** | Agreed shared data shapes, world regions, database, login, live updates & timers |
| `apps/web/src/screens/` | **Shared** | Everyone builds plain working screens from `ui-kit/`; Jasper styles them afterwards (`D-48`) |
| `docs/design/` | **All Four** | Locked design notes per area before coding |

## Key Project Docs

- **[ROADMAP.md](ROADMAP.md)** — Mission Control: individual roadmaps, folders, checklists, and AI starter prompts for all four owners.
- **[docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md)** — Owner-routed P1/P2/P3 open decisions (plain English at the top, technical notes at the bottom).
- **[docs/V1_PLAN.md](docs/V1_PLAN.md)** — Full V1 game scope, approved $0/month tech stack (`D-53`), and milestones.
- **[DECISIONS.md](DECISIONS.md)** — Append-only record of everything we've locked (`D-01` onward).
- **[CLAUDE.md](CLAUDE.md)** & **[AGENTS.md](AGENTS.md)** — Rules every AI follows in this repo.
- **[docs/briefs/](docs/briefs/)** — Individual owner briefs (`kristian.md`, `jasper.md`, `justin.md`, `jason.md`).
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Branch (`feature/<task-name>` from `develop`) and pull-request rules.
