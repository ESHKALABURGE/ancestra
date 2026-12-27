# Creature Art Style, Modular Rig & Production Pipeline (`docs/design/art-rig.md`)

**Owner:** Jasper (`@AcidTCell`) — per `D-48`, only Jasper designs how the game looks. Canvas size, layer order and 5-slot socket contract are locked in section 2.1 (`#26`); exact per-class silhouettes and socket coordinates for Jason's six classes + Wanderyn (`#17`, `docs/design/creatures.md`) are authored in `#110`.

---

## 1. Visual Art Style (`D-83` — Settles `#27`)

- **Approved Style:** **Classic 16-bit Retro Pixel Art** (agreed in Pitch Huddle 01).
- **Visual Target:** Nostalgic GBA / Pokémon Crater / indie-RPG pixel art with crisp `1px` dark-ink outlines, clean 2–3 tone pixel shading, bold readable silhouettes, and zero muddy airbrushed "AI slop."
- **Pixel-Perfect Rendering Rule:** Every sprite is rendered in the browser using integer zoom scaling (`2×`, `3×`, `4×`) and CSS `image-rendering: pixelated` (`image-rendering: crisp-edges`) so pixels stay razor-sharp on both laptop and phone displays.
- **Does NOT involve (Out of Scope for `#27`):** Naming or drawing Jason's six classes + Wanderyn (named in `#17`; sprites and per-class sockets drawn in `#110`) or world-map tiles (`#25` / Kristian).

---

## 2. Distinct Class Bodies + Per-Class Modular Pixel Rig (`D-83`)

Instead of forcing every class into one identical blob shape, **each class gets its own distinct central body silhouette**, while **each genetic skill part is still drawn once** and dynamically mounted onto every class via a **Per-Class Anchor Socket Map**:

- **Base Contract Locked (`#26`), Per-Class Art in `#110`:** Section 2.1 locks the `96×96` canvas, 6-layer draw order, and 5-slot socket contract across all six classes + Wanderyn (`#17`, `docs/design/creatures.md`); exact pixel coordinates per class are filled in when drawing sprites (`#110`).
- **Mandatory Crisp-Pixel Socket Rules (Zero Blurry "Mixels"):**
  1. **Locked Native Canvas (`#26`):** **`96×96` pixels** for every class base body and every swappable part layer (with `1px` dark-ink outlines so every body and part shares identical pixel density).
  2. **Overhead Lighting & Horizontal Flip Only (`#26`):** Every asset uses **top-down overhead lighting** and faces **right** by default. Only **horizontal mirroring (`flipX`)** is allowed for left/right battle facing — **no `90°` rotations** and **no arbitrary angles/fractional scaling**, keeping shadows natural and pixels 100% crisp.
  3. **Standardized Attachment Joints ("Bodies vary, joints don't"):** Every class silhouette varies boldly in posture and shape, while the pixel collar/joint where each of the 5 slots connects keeps a consistent pixel width and overlap cuff so any part snaps cleanly without floating gaps.
  4. **Mandatory 5-Slot Anatomy Rule (Agreed with Jason):** Every class Jason invents must physically support all 5 agreed body slots (e.g., if a slot is Hands/Gauntlets, no class can be handless).
  5. **Prominent, Unmistakable Parts Rule (Agreed in Pitch Huddle 01):** Avoid tiny unreadable slots (like small eyes/irises). All 5 part slots must be large and visually unmistakable at phone size so players immediately spot unfamiliar genes in battle!

### 2.1 Locked Layer Order & Five-Part Socket Zones (Settles `#26`)

Decision log: `docs/decisions/2026-12-27-creature-canvas-and-rig.md`. Matches Jason's five locked body parts (`Crown`, `Eyes`, `Arms`, `Mantle`, `Tail`) in `docs/design/creatures.md` §2.

| Draw Order | Layer (`zIndex`) | Asset Key(s) Rendered Here | Default `96×96` Anchor Band (`x, y` integer px from top-left) |
| :---: | :---: | :--- | :--- |
| **1** | Ground Shadow (`0`) | `shadow` — soft pixel ellipse under feet | Centered `x: 48, y: 84` |
| **2** | Back Parts (`10`) | `tail` (rear) and optional `mantleBack` (wings/capes behind body) | `tail`: `x: 16–30, y: 54–72` · `mantle`: `x: 24–42, y: 34–54` |
| **3** | Class Base Body (`20`) | `body` — distinct per-class central silhouette (`D-83`, `#17`) | Core body centered `x: 24–72, y: 24–82` |
| **4** | Mid / Front Parts (`30`) | Optional `mantleFront` (collar/shoulder shell), then single near-side `arms` layer (**`arms` drawn on top of `mantleFront`** where they overlap) | `mantle`: `x: 34–56, y: 36–52` · `arms`: `x: 54–74, y: 48–66` |
| **5** | Head & Face Parts (`40`) | `eyes` (eyes + bold upper-face markings, `20×16 px` zone) and `crown` (horns/crests/ears) | `eyes`: `x: 48–68, y: 30–46` · `crown`: `x: 40–62, y: 12–28` |
| **6** | EX Overlay (`50`) | Programmatic EX gleam / sparkle on EX-unlocked parts (`D-26`) | Matches each EX part's drawn bounds |

- **Canvas & Anchor Convention:** Every base body and part PNG is exported on a transparent `96×96` canvas. Each part's JSON declares its own pixel pivot `(pivotX, pivotY)` inside its PNG, and each class defines whole-integer `{ x, y, flipX }` socket coordinates on the `96×96` body canvas where that pivot snaps (with renderer clamping to integer pixels; assets stay within safe margins so shifted parts never clip off-canvas).
- **Mantle Back/Front Layer Contract:** Every `Mantle` skill part may ship up to two PNG layers — `mantleBack` (`z = 10`) and/or `mantleFront` (`z = 30`) — both anchored to the class's single `mantle` `{ x, y, flipX }` socket. `Arms` renders as one near-side foreground layer (`z = 30`) for V1 simplicity, and is always drawn **on top of `mantleFront`** wherever they overlap.
- **Eyes phone-readability rule (`D-83`):** Confirms Jason's locked definition of `Eyes` (eyes **plus bold markings across the upper face**) fits cleanly inside the `20×16 px` (`x: 48–68, y: 30–46`) upper-face zone on `96×96` and stays unmistakable at phone size.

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
