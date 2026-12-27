---
date: 2026-12-27
owner: Jasper
status: accepted
issues: [#26]
title: 96x96 shared creature pixel canvas, top-down lighting, 6-layer stack and 5-slot socket contract
summary: Locks a 96x96 native pixel canvas for every creature body and modular part, top-down overhead lighting with horizontal flip only (no 90-degree turns), a strict 6-layer stacking order (including Mantle's optional back/front split), and standardized integer anchor socket zones for all five body parts across every distinct class silhouette. Full spec in docs/design/art-rig.md section 2.
---

## Decision

Every creature body and swappable genetic part shares one exact pixel rig contract (`docs/design/art-rig.md` section 2):

1. **Native canvas size:** **`96×96` pixels** for every class base body and every modular part PNG (scaled strictly by integer zoom `1×`–`4×` with `image-rendering: pixelated`).
2. **Lighting & facing:** **Top-down overhead lighting** with **horizontal flip (`flipX`) only** — no 90° rotations or arbitrary angles, so mirroring Player vs. Enemy creatures never breaks shadows or creates blurry mixels.
3. **Strict 6-layer stacking order (back to front):**
   1. Ground shadow (`z = 0`)
   2. Back parts — `Tail` (`z = 10`) & optional `mantleBack` (`z = 10`, wings/capes behind the body)
   3. Class Base Body silhouette (`z = 20`)
   4. Mid/Front parts — optional `mantleFront` (`z = 30`, shoulder collar/shell in front of body), then near-side `Arms` (`z = 30`, always drawn **on top of `mantleFront`** where they overlap)
   5. Upper-face & head parts — `Eyes` (eyes + bold upper-face markings, `~20×16 px`) & `Crown` (`z = 40`)
   6. Programmatic EX sparkle/gleam overlay (`z = 50`, `D-26`)
4. **Five-part socket contract (matching Jason's locked five parts in `docs/design/creatures.md` §2):** Each class defines whole-integer `{ x, y, flipX }` anchor coordinates on the `96×96` grid for `crown`, `eyes`, `arms`, `mantle`, and `tail`. Every Mantle skill part may ship up to two transparent `96×96` PNG layers (`mantleBack` at `z = 10` and/or `mantleFront` at `z = 30`), both anchored to the class's single `mantle` `{ x, y, flipX }` socket so the renderer and asset validator (`#110`) know the exact file and draw order unambiguously.

## Why

`96×96` hits the exact GBA-inspired sweet spot: large enough that all five genetic parts (including bold upper-face Eyes markings) stay unmistakable at phone size, without tripling sprite drawing workload like `128×128`. Explicitly defining Mantle's back/front layer split and integer anchor points removes all ambiguity for both artists and the renderer (`#110`).
