# Creature Art Style, Modular Rig & Production Pipeline (`docs/design/art-rig.md`)

**Owner:** Jasper (`@AcidTCell`) — per `D-48`, only Jasper designs how the game looks. Final class silhouettes and exact 5-slot socket placements are locked together with Jason in `#26` once his six classes (`#20` / `PR #182`) settle.

---

## 1. Visual Art Style (`D-83` — Settles `#27`)

- **Approved Style:** **Classic 16-bit Retro Pixel Art** (agreed in Pitch Huddle 01).
- **Visual Target:** Nostalgic GBA / Pokémon Crater / indie-RPG pixel art with crisp `1px` dark-ink outlines, clean 2–3 tone pixel shading, bold readable silhouettes, and zero muddy airbrushed "AI slop."
- **Pixel-Perfect Rendering Rule:** Every sprite is rendered in the browser using integer zoom scaling (`2×`, `3×`, `4×`) and CSS `image-rendering: pixelated` (`image-rendering: crisp-edges`) so pixels stay razor-sharp on both laptop and phone displays.
- **Does NOT involve (Out of Scope for `#27`):** Naming or drawing Jason's 6 classes (handled together in `#26` and `#110` once `#20` settles) or world-map tiles (`#25` / Kristian).

---

## 2. Distinct Class Bodies + Per-Class Modular Pixel Rig (`D-83`)

Instead of forcing every class into one identical blob shape, **each class gets its own distinct central body silhouette**, while **each genetic skill part is still drawn once** and dynamically mounted onto every class via a **Per-Class Anchor Socket Map**:

- **Base Template First, Iterate on Jason's Classes:** We lock the rig contract and socket format now using our base template, then map the exact 6 class silhouettes once Jason's classes (`#20`) lock in `#26`.
- **Mandatory Crisp-Pixel Socket Rules (Zero Blurry "Mixels"):**
  1. **One Shared Pixel Density:** Every base body and every swappable part is authored on the exact same native pixel grid (target `96×96` native px — final canvas dimensions locked with Jason in `#26`), so a `1px` outline on a body always matches a `1px` outline on any attached part.
  2. **Integer-Only Coordinates & Rigid Pixel Transforms:** Each class defines a JSON anchor socket `{ x, y, flipX, zIndex }` per body slot using **whole integers only** (`0°`, `90°`, or horizontal flip — **never** arbitrary angles like `17°` or fractional scaling like `1.13×`, which smear pixel art into blurry mixels!).
  3. **Standardized Attachment Joints ("Bodies vary, joints don't"):** Every class silhouette varies boldly in posture and shape, while the pixel collar/joint where each of the 5 slots connects keeps a consistent pixel width and overlap cuff so any part snaps cleanly without floating gaps.
  4. **Mandatory 5-Slot Anatomy Rule (Agreed with Jason):** Every class Jason invents must physically support all 5 agreed body slots (e.g., if a slot is Hands/Gauntlets, no class can be handless).
  5. **Prominent, Unmistakable Parts Rule (Agreed in Pitch Huddle 01):** Avoid tiny unreadable slots (like small eyes/irises). All 5 part slots must be large and visually unmistakable at phone size so players immediately spot unfamiliar genes in battle!

---

## 3. Production Tool & Consistency Pipeline

How we keep 100+ modular creature parts looking like one artist drew every single pixel:

1. **Tooling:**
   - **Concept & Silhouette Exploration:** Generative visual roughs (used strictly for pose/silhouette exploration, never shipped raw).
   - **Final Pixel Art Authoring & Cleanup:** **Aseprite / LibreSprite** (or deterministic pixel-grid quantization + manual pixel cleanup) exporting transparent indexed-color **PNG** layers directly into `apps/web/public/assets/`.
2. **Master Color Palette Lock:**
   - One shared **32–48 color Ancestra Master Palette** (warm sunlit highlights + shared dark-plum/charcoal `1px` ink outline `#1E172E`, never pure `#000000` harsh black), with class-specific accent ramps so cross-bred parts from different classes harmonize naturally.
3. **Automated Consistency Gate (CI Asset Validator):**
   - Before shipping real sprites (`#110`), add a lightweight validator script in `scripts/` verifying every PNG under `apps/web/public/assets/` has:
     - Exact approved native canvas width/height,
     - Valid RGBA transparency (zero stray white/checkerboard backgrounds),
     - Zero anti-aliased semi-transparent halo pixels (`alpha` strictly `0` or `255`),
     - Valid anchor JSON entry referencing existing files.
4. **Live Sandbox Preview (`/dev/rig-lab`):**
   - Build a simple internal preview screen during `#38`/`#110` that randomizes class bodies + 5 cross-bred parts side-by-side at laptop and iPhone sizes to catch visual mismatches immediately.

---

## 4. Programmatic EX Shiny & Battle Idle Effects (`D-26`)

- **EX Gene Visual Effect (Zero Extra Drawn Assets):** Per `D-26`, EX versions of skills are rendered **programmatically in the browser** on the specific EX part layer (pixel sparkle particles + gold/prismatic outline highlight or palette-cycle gleam) so every EX gene is visibly distinct without multiplying drawing work by 2×.
- **Simple Battle Animation (`#207`, `docs/decisions/2026-12-27-simple-battle-animation.md`):**
  - **Idle Bob:** Living creatures in battle run a stepped vertical **`1px` native-grid bob** (`~600–800 ms` cycle) moving the base body and all 5 attached part layers together cleanly with zero sub-pixel blur.
  - **Hit Reaction (Flash + Shake):** Taking damage triggers a brief **white silhouette flash** (`~120 ms`) and horizontal **`2–3px` native-grid recoil shake** (`~200 ms`).
  - **Art Cost per Class:** **`0` extra drawn frames per class** — 100% browser-driven in code across all six classes + Wanderyn. Multi-frame hand-drawn breathing loops and custom attack animations stay post-V1.
