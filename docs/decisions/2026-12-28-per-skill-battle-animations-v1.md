---
date: 2026-12-28
owner: All four (group vote)
status: accepted
issues: [#565, #566]
replaces: 2026-12-27-simple-battle-animation.md (only the part keeping bespoke attack animations and particle spell effects out of V1)
title: Per-skill battle animations (#565) are approved on the Season 1 Ready list (v1)
summary: Group vote #566 passed unanimously 4/4 Yes (Jasper, Justin, Jason, Kristian). Card #565 is on the Season 1 Ready list (v1): every one of the 120 common skills gets its own animation matching its class, body part and story, and each of the 30 rare slots gets a grand animation without writing any rare skill name or id into browser code.
---

## Decision

Group vote `#566` passed unanimously **4/4 Yes** (Jasper, Justin, Jason and Kristian all voted Yes on 28 December 2026).

Card `#565` ("Give every skill its own battle animation that matches its class, body part and story") is approved for the Season 1 Ready list (`v1`, Opening) in `docs/SEASON_1_READY.md`:

- Each of the 120 common skills has its own 60fps canvas battle animation tuned to its root class, body part, name and origin story.
- Each of the 30 rare body-part slots (one per root class and body part, keyed strictly as `rare:<class>:<part>`) has its own grand animation, with zero rare skill names or IDs written anywhere in browser code so the sealed Season 1 world works identically.
- Both PvE and live PvP arenas show clear cast choreography: the attacker lunges forward, the target flashes and recoils (or lifts on a heal/buff), the arena shakes subtly on impact, and floating damage, heal, shield and status numbers pop up directly from server battle events.
- Reduced motion is respected cleanly, and zero game rules or server calculations change.

## Why

Fights are the heart of Project Ancestra. Shared generic animations made distinct class skills look too similar and failed to show which creature hit which target. Adding `#565` to the Opening list improves battle readability and feel for Season 1 launch without changing any battle rules or blocking the Season 1 seed (`docs/design/season-seed.md` section 5).
