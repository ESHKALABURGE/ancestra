---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#64]
title: The tournament is everyone plays everyone, then a final
summary: A tournament has two to four entrants. Each plays every other once, then the top two play a final. Matches are ordinary live matches with no energy wager, no deadline and no prize. Full rules in docs/design/pvp.md section 3.
---

## Decision

Builds on `D-36` (a tournament is started by hand, never scheduled). A tournament has two to four entrants. Each entrant plays every other entrant once, and the top two then play one final for the title. The player who opens it names one team size for every match. Matches are ordinary live matches (the same timers, draft and forfeits), with no energy wager, no deadline and no prize; the champion is recorded. Ties are broken by the match between the two tied players, then knockout difference, then a coin flip by the server. Only one tournament runs at a time, and a majority of its entrants can cancel it (with two entrants, either one can).

Full rules: `docs/design/pvp.md` section 3.

## Why

With four players a knockout bracket sends two of them home after one match. Everyone playing everyone gives each player at least three matches, and a final gives the tournament an ending. It reuses live matches as they are, so the only new parts are a list of entrants, a results table and a tie ladder.
