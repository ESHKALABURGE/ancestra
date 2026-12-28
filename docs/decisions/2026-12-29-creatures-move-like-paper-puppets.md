---
date: 2026-12-29
owner: Justin
status: proposed
issues: [#507]
replaces: 2026-12-27-simple-battle-animation.md (only the 1px bob and the part that keeps attack movements out of version 1), once Jasper agrees
title: Creatures move with their own arms, tail and cloak, without any new drawing
summary: Creatures breathe, sway, strike, flinch, fall and cheer by moving the pieces that are already painted, like a paper puppet. No picture is added or changed. It goes further than the small bob and shake of 2026-12-27-simple-battle-animation, so it waits for Jasper, whose decision that is.
---

## Decision

- **A creature moves by moving its painted pieces.** Body, head, arms, mantle and tail each turn around their own point. There are still 0 extra drawn frames for each class.
- **The part and the kind of effect choose the movement**, never the name of a skill. A new part or skill moves by itself.
- **The fight does not get longer.** The body strikes at the moment the effect does. Only the end of a fight waits 1 second, so the winners can be seen, and a press skips that.
- **Whoever wants less motion gets none.** Then a creature only lights up for a moment.

This goes further than `2026-12-27-simple-battle-animation.md`, which kept special attack movements out of version 1 because of the drawing work. If Jasper agrees, that part of it is replaced.

Full rules: `docs/design/art-rig.md` section 4.

## Why

The reason to wait was the cost in drawings. That cost is now zero, and a creature that strikes with its own arm makes a fight easier to follow.
