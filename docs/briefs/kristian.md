# Brief: Kristian, engine and world

## Finished looks like
- A private repo with protected `main`, the rules files, labels and a pull request template.
- An empty app that runs locally, runs tests on every pull request and gives each pull request a preview link.
- Hosting, database and login accounts, with keys shared safely and `.env.example` listing names only.
- Agreed shared data shapes: player, activity log, task definition, class, skill, creature (five genes, EX progress, parents), region.
- Sign-in and a saved player.
- A 10 by 10 world of 15 by 15 regions the player walks with up, down, left, right. Each step costs energy and can trigger an encounter. Five or six regions open, at least one locked behind total level plus a boss.
- Soft lock working for every unlock.
- A small agreed handshake with Justin's battle system: the map says an encounter started and with what; the battle system says how it ended.

## Already decided
D-09, D-10 (energy, daily reset), D-14 (soft lock), D-31, D-32 (world shape), D-40 (he holds the accounts), D-43 (midnight Philippine reset), D-44 (battles cost nothing beyond steps), D-46 (roles), D-47 (one economy file), D-48 (plain screens, Jasper styles).

## Ask them
1. Do you approve the stack in `docs/V1_PLAN.md` section 5 (TypeScript, Next.js, Supabase, Vercel)? If not, what instead?
2. Private or public repo? GitHub enforces branch protection and code owners on private repos only on a paid plan (check current pricing). Public is free; keys never go in the repo either way.
3. Approval rule to enforce: each owner approves their own area through a code owners file, or only Kristian and Jasper approve? (The group has not settled this.)
4. How will keys be shared with the other three?
5. Which five or six regions are open at launch, and where is the first locked one?
6. How often does a step trigger an encounter, and does it vary by region?
7. Soft lock: exactly which actions are disabled when a player drops below each unlock?
8. What does the handshake with the battle system contain?

## First tasks
1. Give the three collaborators write access (they currently have read only) and protect `main` and `develop`. Fix the repo description, which says "Ansestra".
2. Answer questions 1 to 4.
3. Scaffold the empty app with tests, the content checker and preview links.
4. Draft the shared data shapes in one small pull request and tell the group.
