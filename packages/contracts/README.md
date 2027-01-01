# Shared Data Contracts (`packages/contracts/`)

**Owner / Approver:** Kristian (`@kristiankintanar`) — everyone reads.

Agreed shared TypeScript types and automatic schema validators (Zod) for Players, Activity Logs, Tasks, Classes, Genes/Skills, Creatures (four genes, EX progress, parents), Regions, and Encounter Tables. Any change here goes in its own small pull request approved by Kristian with a heads-up to all four (`CLAUDE.md`).

| File | Shapes |
|---|---|
| `src/player.ts` | A player, and what they earned and spent on one of their days |
| `src/realLife.ts` | A task, its reward, and one tick (the activity log) |
| `src/creatures.ts` | A class, a battle skill, a gene, and one owned creature |
| `src/world.ts` | A region, a map and its tiles, the list of tile types, and a position in the world |
| `src/encounter.ts` | A fight handed from the map to the battle |
| `src/patchNotes.ts` | A patch note, and a release with its notes. The database never holds them |

**"Skill" means two things in this game**, so in code they never share a name: a `LifeSkill` is Running or Cooking, and a `CreatureSkill` is a move in battle.

**Worked out, never saved:** levels (from XP), and a creature's class, purity and stats (from its genes). A saved copy could disagree with what it came from.
