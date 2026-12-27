# Game Content (`content/`)

Pure JSON data files checked automatically against schemas on every pull request (`CLAUDE.md`).

Each owner works ONLY inside their own drawer so four people and four AIs never collide:
- `content/economy.json` — **Jasper** (ALL XP, energy amounts, energy costs, level curve & unlock levels — `D-47`)
- `content/skills/` — **Jasper** (one JSON file per real-world skill)
- `content/quests/` — **Jasper** (one-time quests)
- `content/classes/` — **Jason** (one JSON file per creature class + its skills & EX versions)
- `content/starter.json` — **Jason** (the five skills of every new player's first creature, `D-30`)
- `content/regions/` — **Kristian** (themed regions of 3x3 maps, each map 15x15 tiles, & gates)
- `content/encounters/` — **Justin** (wild encounter tables & bosses, added once Jason's classes exist)
