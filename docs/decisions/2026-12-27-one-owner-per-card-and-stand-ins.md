---
date: 2026-12-27
owner: Justin (proposed for all four)
status: accepted
issues: [#216]
replaces: the `type: agree` card type and the meaning of "Needs first" in CLAUDE.md
title: Every card has one owner, a pull request finishes one decided card, and a card may start on a stand-in
summary: The agree card type is dropped: each card has one owner and the affected person comments on the pull request. A pull request finishes one card that is already decided or built. Needs first lists only true blockers; other prerequisites may be replaced by a named stand-in, with a follow-up card when the real input lands.
---

## Decision

Three rules, written into `CLAUDE.md`:

1. **One owner per card.** The `type: agree` card type is dropped. A card that touches someone else's area names that person as commenting on the pull request, and their comment there is the agreement.
2. **One pull request finishes one card, already decided or built.** Drafts, proposals and questions go on the card as a comment.
3. **Stand-ins.** "Needs first" lists only what truly blocks a card. Anything else is listed under "Can start before these, on a stand-in", with the stand-in named. Work merged on a stand-in leaves a comment on the card it stood in for, and when that card is settled a follow-up card is written for each such comment. A card is stuck only when a true blocker is open and no stand-in will do.

## Why

Cards that needed two people to formally say yes, or that waited on every related card, could not move, and each AI treated them as stuck. The Merging rule already asks the affected owner to comment on the pull request, so the agree card repeated it. Stand-ins let work start, and the follow-up rule makes sure a stand-in is replaced once the real answer exists.
