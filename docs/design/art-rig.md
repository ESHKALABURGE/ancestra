# Creature Art Style, Modular Rig & Production Pipeline (`docs/design/art-rig.md`)

**Owner:** Jasper (`@AcidTCell`) — per `D-48`, only Jasper designs how the game looks. Amended by [`docs/decisions/2026-12-28-cartoon-cel-shaded-creatures.md`](../decisions/2026-12-28-cartoon-cel-shaded-creatures.md) (`#523`), upgrading creature sprites from `96×96` 16-bit pixel art (`D-83`) to non-16-bit **Cartoon Cel Shading** with `512×512` varied-size class bodies and `256×256` modular genetic parts.

---

## 1. Visual Art Style (`#523`, Amends `D-83`)

- **Approved Style:** **Non-16-bit Cartoon Cel Shading** (clean hand-inked fantasy anime / illustrated RPG aesthetic inside the Daylight Shrine UI frame).
- **Linework & Shading Rules:**
  - Bold, consistent dark-plum ink outlines (`#1E172E`, never pure `#000000`).
  - Crisp **flat 2-tone cel shadows** with warm overhead sunlit highlights and clean silhouette separation.
  - Zero muddy airbrushed gradients, photorealistic noise, or crunchy low-res pixelation on creature sprites.
- **Smooth HD Browser Rendering Rule:** Every creature layer (`.anc-creature`, `.anc-creature__layer`, `.anc-creature-sprite`) renders with CSS `image-rendering: auto` and smooth sub-pixel socket coordinates so `512×512` bodies and `256×256` parts stay razor-sharp at every zoom level (`scale` `1×`–`4×` and responsive CSS transforms on laptop and phone). Small `12×12` UI icons (`PixelIcon` / `.anc-icon`) and pixel VFX canvases stay crisp pixelated accents.
- **Out of Scope:** World-map tiles (`#25` / Kristian) and class gameplay stats/skills (`docs/design/creatures.md` / Jason).

---

## 2. Distinct Varied-Size Class Bodies & Calibrated HD Socket Rig (`#523`)

Instead of forcing every class into one identical proportion, **each of the 7 classes has its own unmistakably distinct size, posture, and silhouette** inside a shared `512×512` transparent canvas, while **each genetic skill part is authored once at `256×256`** and mounted onto every class through a visually calibrated **Per-Class Socket Map** (`apps/web/src/ui-kit/creatureRegistry.ts`):

### 2.1 The Seven Varied-Size Class Silhouettes (`512×512` Base Bodies)

| Class | Element | Silhouette & Scale Profile on `512×512` Canvas |
| :--- | :--- | :--- |
| **`gravorn`** | Stone | Towering, ultra-wide boulder colossus filling nearly the full canvas height and width, with mossy granite shoulders and massive fists. |
| **`emberoth`** | Fire | Broad, muscular volcanic draconid brawler in an aggressive fighting stance with glowing magma fissures and clawed hands. |
| **`briaroth`** | Seed | Hulking gnarled ancient-timber treant bound in living emerald vines, planted in a wide rooted stance. |
| **`thalune`** | Water | Graceful, slender aquatic spirit with bioluminescent ripple markings and webbed hands/feet. |
| **`noctharn`** | Night | Tall, lean floating shadow wraith tapering into smoky tendrils with glowing violet eyes. |
| **`zephyrn`** | Wind | Compact, agile airborne sprite leaping mid-stride in turquoise-and-ivory wind markings. |
| **`wanderyn`** | Mixed | Compact, approachable warm-ochre traveler cub with rounded ears, chest chevron markings, and sturdy paws. |

### 2.2 Canvas Specs, Layer Stack & Split-Arm Mounting

- **Base Body Assets (`512×512` RGBA PNG):** `apps/web/public/assets/creatures/<class>/body.png` for all 7 classes, transparent background, facing **right** (3/4 front-right) by default with top-down overhead lighting.
- **Modular Genetic Part Assets (`256×256` RGBA PNG):**
  - `crown`: `/assets/creatures/<class>/crown/<skillId>.png`
  - `eyes`: `/assets/creatures/<class>/eyes/<skillId>.png` (eyes plus bold upper-face markings so genes stay unmistakable at phone size)
  - `mantle`: `/assets/creatures/<class>/mantle/<skillId>.png` (dramatic capes, wings, and shoulder shells rendered behind the body)
  - `tail`: `/assets/creatures/<class>/tail/<skillId>.png`
  - `arms` (split left/right gauntlets):
    - Left hand: `/assets/creatures/<class>/arms/<skillId>-left.png`
    - Right hand: `/assets/creatures/<class>/arms/<skillId>-right.png`
    - Unsplit fallback: `/assets/creatures/<class>/arms/<skillId>.png` (gracefully loaded by `CreatureSprite.tsx` if `-left.png`/`-right.png` triggers `onError`)
- **Logical `96`-Unit Layout Compatibility:** `CREATURE_NATIVE_SIZE` remains `96` (`scale` `1`–`4` produces `96px`, `192px`, `288px`, `384px` boxes) so zero screen layouts break. Each class socket stores calibrated `512px` `[cx, cy, size]` measurements converted by `k = 96 / 512 = 0.1875`:
  - `x = (cx - size / 2) * k`, `y = (cy - size / 2) * k`
  - `width = height = size * k`
  - `anchorX = cx * k`, `anchorY = cy * k`
- **Horizontal Facing Mirror (`facing="left"`):** Flipping a creature left mirrors both the sprite artwork (`scaleX(-1)`) and each sized part's horizontal placement around the `96`-unit canvas center: `mirroredX = 96 - x - width`. Full-canvas layers (`width = 96`) reduce cleanly to `-x`. Container `.anc-creature` uses `overflow: visible` so towering Gravorn/Noctharn crowns, capes, and tails never clip.

| Draw Order | Layer (`zIndex`) | Asset Key(s) Rendered Here | Role |
| :---: | :---: | :--- | :--- |
| **1** | Ground Shadow (`0`) | `shadow` — soft ground ellipse under feet | Anchors creature on arena / pedestal |
| **2** | Rear Tail (`10`) | `tail` | Rear tail emerging behind body |
| **3** | Back Mantle (`14`) | `mantle` (primary cel-shaded cape/wings; legacy `-back.png` at `12` if requested) | Frames every class's shoulders cleanly behind the body |
| **4** | Class Base Body (`20`) | `body` (`512×512` PNG) | Distinct varied-size class silhouette |
| **5** | Optional Front Mantle (`30`) | `mantleFront` (reserved slot for front collars/badges) | Sits below arms (`30 < 31`) |
| **6** | Split Arms (`31` / `32`) | `armLeft` (`-left.png` at `31`) & `armRight` (`-right.png` at `32`; unsplit fallback at `31`) | Dual gauntlets/claws mounted cleanly on both hands |
| **7** | Face & Head (`40` / `41`) | `eyes` (`40`) and `crown` (`41`) | Upper-face markings and head crests/horns |
| **8** | EX Overlay (`50`) | Programmatic EX gleam + sparkle on EX-unlocked layers (`D-26`) | Highlights individual EX genes without extra art |

### 2.3 Visually Verified `512px` Calibrated Socket Table (`[cx, cy, size]`)

| Class | `crown` | `eyes` | `mantle` | `armLeft` | `armRight` | `tail` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`gravorn`** | `[274, 38, 152]` | `[290, 94, 98]` | `[256, 144, 500]` | `[100, 342, 150]` | `[422, 340, 150]` | `[78, 334, 215]` |
| **`emberoth`** | `[306, 74, 132]` | `[324, 114, 76]` | `[236, 188, 350]` | `[120, 270, 126]` | `[406, 282, 126]` | `[126, 332, 215]` |
| **`briaroth`** | `[282, 126, 136]` | `[298, 176, 94]` | `[256, 250, 440]` | `[120, 362, 130]` | `[394, 356, 130]` | `[104, 352, 200]` |
| **`thalune`** | `[258, 108, 116]` | `[268, 142, 76]` | `[252, 210, 255]` | `[196, 304, 88]` | `[314, 300, 88]` | `[182, 318, 195]` |
| **`noctharn`** | `[262, 42, 114]` | `[268, 78, 76]` | `[252, 156, 265]` | `[200, 266, 86]` | `[312, 266, 86]` | `[182, 298, 195]` |
| **`zephyrn`** | `[264, 126, 106]` | `[276, 166, 72]` | `[246, 222, 245]` | `[176, 294, 80]` | `[336, 286, 80]` | `[176, 302, 185]` |
| **`wanderyn`** | `[268, 184, 118]` | `[286, 232, 94]` | `[248, 302, 240]` | `[176, 376, 84]` | `[328, 364, 84]` | `[164, 390, 175]` |

---

## 3. Production Pipeline & Consistency Gate

How we keep all 7 class bodies and 150+ modular creature parts looking like one unified cartoon cel-shaded studio produced them:

1. **Master Palette & Outline Lock:**
   - Shared dark-plum outline (`#1E172E`) across all bodies and parts, paired with each class's warm sunlit ramp (`CLASS_META` in `apps/web/src/ui-kit/creatureRegistry.ts`) so cross-bred parts from different classes harmonize cleanly.
2. **Clean Alpha Cutout & Split-Gauntlet Pipeline:**
   - Every base body exports as a clean transparent `512×512` 8-bit RGBA PNG with zero stray background matte or halo fringes.
   - Every modular part exports as a clean transparent `256×256` 8-bit RGBA PNG; every Arm skill additionally exports `-left.png` and `-right.png` single-hand gauntlets centered for direct mounting onto `armLeft` and `armRight`.
3. **Automated Consistency Checks:**
   - Asset validators check exact PNG dimensions (`512×512` bodies, `256×256` parts), valid RGBA transparency, and naming conventions across `apps/web/public/assets/creatures/`.
   - Unit tests (`CreatureLayers.test.tsx`, `CreatureSprite.test.tsx`, `tokens.test.ts`) verify calibrated socket bounds, layer z-ordering, left/right arm paths, fallback behavior, left-facing mirroring, and `image-rendering: auto` rendering.

---

## 4. Programmatic EX Shiny & Battle Idle Effects (`D-26`)

- **EX Gene Visual Effect (Zero Extra Drawn Assets):** Per `D-26`, EX versions of skills are rendered **programmatically in the browser** on the specific EX part layer (golden silhouette drop-shadow gleam + sparkle overlay at `z = 50`) so every EX gene is visibly distinct without multiplying drawing work by 2×.
- **Simple Battle Animation (`#207`, [`docs/decisions/2026-12-27-simple-battle-animation.md`](../decisions/2026-12-27-simple-battle-animation.md)):**
  - **Idle Bob:** Living creatures in battle run a subtle vertical bob moving the base body and all attached part layers together cleanly.
  - **Hit Reaction (Flash + Shake):** Taking damage triggers a brief bright flash and horizontal recoil shake.
  - **Art Cost per Class:** **`0` extra drawn frames per class** — 100% browser-driven in code across all six classes + Wanderyn. Multi-frame hand-drawn breathing loops and custom attack animations stay post-V1.
