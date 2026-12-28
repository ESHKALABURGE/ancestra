# Game Content (`content/`)

Pure JSON data files checked automatically against schemas on every pull request (`CLAUDE.md`).

Each owner works ONLY inside their own drawer so four people and four AIs never collide:
- `content/economy.json` — **Justin** (ALL XP, energy amounts, energy costs, level curve & unlock levels — `D-47`)
- `content/skills/` — **Justin** (one JSON file per real-world skill)
- `content/quests/` — **Justin** (one-time quests)
- `content/classes/` — **Jason** (one JSON file per creature class + its skills & EX versions)
- `content/regions/` — **Kristian** (themed regions of 3x3 maps, each map 15x15 tiles, & gates)
- `content/season/` — **Justin** (a whole sealed world for a season, which nobody can read; made with `npm run boss seal-world`, see `convex/README.md`)
- `content/lore.json` — **Kristian** (the background of the island, to read; no screen shows it yet — `docs/design/world.md` 1.5)
- `content/encounters/` — **Justin** (wild encounter tables & bosses, added once Jason's classes exist)
- `content/patch-notes/` — **everyone** (what changed for players: one file per waiting note in `next/`, one file per released version; how it works is in `CONTRIBUTING.md`)
