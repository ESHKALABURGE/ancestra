---
date: 2026-12-28
owner: Kristian
status: accepted
issues: [#376]
title: A player is online while the game is open and on screen, and away 75 seconds after their last signal
summary: The browser tells the server every 30 seconds that the game is on screen. After 75 seconds without a signal a player counts as away, and cannot be challenged. The server checks it again when a challenge is sent or accepted. Both numbers are settings.
---

## Decision

1. **Online means the game is open and on screen.** The browser signals every 30 seconds. A player whose last signal is 75 seconds old counts as away.
2. **Only an online player can be challenged** (`D-33`). The server checks when a challenge is sent and again when it is accepted, by its own clock. A tournament match is reached by the same check.
3. **It never ends a draft or a match.** Those keep their own timers (`D-34`).

The full rules are in `docs/design/online.md`. The two numbers are starting values, chosen by Kristian's AI, in `convex/presenceSettings.ts`.

## Why

The design says only an online player can be challenged, but the game could not tell, so everybody counted as online. A signal every 30 seconds notices somebody leaving within about a minute and stays far inside the free database plan. Waiting for two missed signals keeps a player on a weak connection from looking away.
