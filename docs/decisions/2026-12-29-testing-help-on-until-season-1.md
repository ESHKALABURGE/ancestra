---
date: 2026-12-29
owner: Justin, alone. The server is Kristian's area, and Kristian has not answered yet
status: accepted
issues: [#587]
title: The live game is Season 0 for now, with the help for testing on
summary: Season 0 is the few days in which the four of us play and tune on the live game, before Season 1. "Rush hatch" and the test tools work there without anybody setting anything. They switch themselves off in the sealed world of a season, and everything reached with them goes when the database is emptied for Season 1.
---

## Decision

- **`main` is Season 0:** two or three days in which the four of us play the live game and collect what to tune.
- **Then, in this order:** the help for testing comes out, the tuning goes in, the secret world is made, the live database is emptied, and Season 1 opens.
- **"Rush hatch" and the test tools are on for everybody, on the live game too,** until Season 1. Nobody has to set anything on a server.
- **They are off by themselves in the sealed world of a season** (`convex/testingHelp.ts`), and are taken out for Season 1.
- **What was reached with them does not count.** The live database is emptied before Season 1 anyway.
- They still change only what belongs to whoever presses them.

## Why

The live game is where the four of us try things out. A switch on the server would have kept them waiting for whoever can reach it.

**Justin decided this alone,** without the other three. A no takes it back with one word in `convex/testingHelp.ts`, or at once with a setting on the server (`convex/README.md`).
