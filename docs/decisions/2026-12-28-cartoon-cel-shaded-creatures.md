---
date: 2026-12-28
owner: Jasper
status: accepted
issues: [#523]
replaces: D-83 (classic 16-bit pixel art style and integer-only unscaled socket rule); docs/decisions/2026-12-27-creature-canvas-and-rig.md (the 96x96 canvas, layer stack order, and integer socket contract)
title: Upgrade creature art style to non-16-bit Cartoon Cel Shading with distinct varied-size class silhouettes
summary: Upgrades creature sprites from 96x96 16-bit pixel art (D-83) to crisp non-16-bit Cartoon Cel Shading with bold #1E172E dark-plum outlines, flat 2-tone shadows, 512x512 varied-size class bodies, 256x256 modular parts with split left/right arm gauntlets, and smooth calibrated per-class sockets rendered with image-rendering auto. Full spec in docs/design/art-rig.md.
---

## Decision

Creature art in Project Ancestra moves from crunchy `96x96` 16-bit pixel art (`D-83` and `2026-12-27-creature-canvas-and-rig.md`) to crisp, non-16-bit **Cartoon Cel Shading** (full spec in [docs/design/art-rig.md](../design/art-rig.md)):

1. **Cartoon Cel-Shaded Visual Language:** Bold `#1E172E` dark-plum ink outlines, flat 2-tone cel shadows, clean sunlit highlights, and zero muddy airbrushed gradients.
2. **Dramatically Varied-Size `512x512` Base Bodies:** All 7 classes (`gravorn`, `emberoth`, `briaroth`, `thalune`, `noctharn`, `zephyrn`, and `wanderyn`) ship as transparent `512x512` RGBA PNG base bodies with unmistakable height, bulk, and silhouette contrast, from the towering boulder colossus `gravorn` down to the compact `zephyrn` and `wanderyn`.
3. **`256x256` Modular Genetic Parts + Split Left/Right Arms:** Each genetic skill part is authored as a transparent `256x256` RGBA PNG (`Crown`, `Eyes`, `Arms`, `Mantle`, `Tail`). Arm gauntlets split into `-left.png` and `-right.png` layers mounted onto dedicated per-class `armLeft` (`z = 31`) and `armRight` (`z = 32`) hand sockets, with graceful fallback to unsplit `<skillId>.png` assets. Mantles render behind the class body (`mantleBack`, `z = 14`) so capes and wings frame every class cleanly.
4. **Calibrated Smooth HD Socket Rig (`image-rendering: auto`):** The compositor preserves the logical `96`-unit coordinate space (`CREATURE_NATIVE_SIZE = 96`, scales `1` to `4`) for full layout compatibility across every screen, converts visually verified `512px` per-class `[cx, cy, size]` anchor boxes (`k = 96 / 512 = 0.1875`) into smooth `(x, y, width, height)` bounds with exact left-facing mirror symmetry, and renders `.anc-creature__layer` with CSS `image-rendering: auto` (keeping UI pixel icons crisp).
5. **Unchanged Commitments:** Original art only (`D-42`), 5 fixed genetic body slots (`D-23`, [docs/design/creatures.md](../design/creatures.md)), programmatic browser EX gleam/sparkle (`D-26`), and zero-extra-frame battle idle/hit/attack animations (`2026-12-27-simple-battle-animation.md`).

## Why

At `96x96` pixel resolution, fine genetic traits (especially Eyes markings, Crown crests, and left/right Arm gauntlets) lost readability on phones and flattened the dramatic scale difference between a towering Gravorn golem and an agile Zephyrn or compact Wanderyn. Upgrading creature sprites to `512x512` Cartoon Cel Shading with calibrated per-class socket sizing and split left/right gauntlets makes every cross-bred creature pop immediately in Battle, Starter Reveal, Collection, Breeding, and PvP without breaking any screen layout or requiring redraws per class.
