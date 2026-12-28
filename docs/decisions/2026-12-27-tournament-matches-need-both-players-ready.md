---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#331, #65]
title: A tournament match starts only when both players are ready, and a conceded one counts on the record
summary: Both players press Ready within a minute of each other before a tournament match starts, so nobody can win because the other was away. A conceded tournament match counts as a loss and a win on the ordinary record too. Both are now in docs/design/pvp.md section 3.3.
---

## Decision

1. **Both players confirm.** A tournament match starts when both of its players have pressed Ready, the second within a minute of the first. That minute is the same setting a challenge already waits for its answer. One player alone can never start a match.
2. **A conceded match counts.** Conceding a tournament match is a loss for the player who conceded and a win for the other, on their ordinary win and loss record as well as in the tournament.

The full rules are in `docs/design/pvp.md` section 3.3.

## Why

The design said a match starts "when both are online", but nothing in the game says who is online. So one player could have started a match while the other was away and won when they missed their first pick. An ordinary challenge is protected by the other player accepting it; this gives a tournament match the same protection. Conceding was already called a forfeit in the design, and every other forfeit counts on the record.
