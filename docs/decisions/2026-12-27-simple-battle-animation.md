---
date: 2026-12-27
owner: Jasper
status: accepted
issues: [#207]
replaces: D-83 (only the 2-4 frame battle idle animation part)
title: Simple code-only battle motion (1px idle bob + white hit flash and recoil shake, 0 extra art frames)
summary: Version 1 creatures animate in battle using a gentle 1-pixel code-driven idle bob plus a crisp white hit flash (~120 ms) and horizontal recoil shake (~200 ms) when taking damage. 100% programmatic in browser code with zero extra drawn frames per class. Full spec in docs/design/art-rig.md section 4.
---

## Decision

Version 1 creatures move during battles using **Option A — 100% code-driven battle motion (zero extra drawn sprites per class)**:

1. **Gentle Idle Bob:** Each living creature gently shifts vertically by **`1` native pixel** on a stepped rhythm (`~600–800 ms` cycle, body + all 5 attached part layers moving together as one integer-snapped unit) so battles feel alive instead of static.
2. **Hit Reaction (Flash + Recoil Shake):** When a creature takes damage, the browser renders a crisp **white silhouette flash** (`~120 ms`) plus a brief **horizontal `2–3` native-pixel recoil shake** (`~200 ms`).
3. **Art cost per class:** **`0` extra drawn frames** across all six classes + Wanderyn (each body and part is still drawn once).

Multi-frame hand-drawn breathing loops, bespoke attack animations and particle spell effects remain out of V1 scope and can be layered in post-launch. Full details: `docs/design/art-rig.md` section 4.

## Why

Gives battles immediate kinetic punch and clear damage feedback right at launch without multiplying sprite-drawing work 3–4× across seven distinct class bodies and 100+ modular parts.
