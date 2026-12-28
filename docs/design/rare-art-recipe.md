# Season 1 Sealed Rare-Art Generation Recipe (`docs/design/rare-art-recipe.md`)

**Owner:** Jasper (`@AcidTCell`, per `D-48`). Settles GitHub Issue `#525` (superseding `#517`).
**Governed by:** [Season 1 Seed Design (`docs/design/season-seed.md`)](season-seed.md) (§2.3, §4, §5) and [Creature Design (`docs/design/creatures.md`)](creatures.md) (§1.6, §2, §8).

This document is the complete, deterministic, self-contained production recipe for generating, post-processing, validating, and sealing the **60 secret Season 1 rare art assets** inside an isolated blind AI session before launch (matching the dual-asset contract synchronized with PR `#512`):

- **30 rare creature body parts** (1 rare skill per slot across all 6 First Six classes x 5 body slots: `crown`, `eyes`, `arms`, `mantle`, `tail`), exported at `256x256` RGBA transparent Cartoon Cel-Shaded PNG (same logical slot layout as `apps/web/public/assets/creatures/<class>/<slot>/<skill-id>.png`, stored privately in sealed server storage).
- **12 split arm gauntlet PNGs** (`-left.png` and `-right.png` for each of the 6 rare `arms` skills), exported at `256x256` RGBA PNG so every rare arm pair fits every body silhouette from towering Gravorn down to compact Zephyrn and Wanderyn.
- **30 rare skill-card illustrations** (1 full-bleed `280x210` 4:3 painterly illustrated fantasy painting per rare skill, matching the exact style and resolution already merged in `apps/web/public/assets/skill-cards/<class>/<skill-id>.png`, stored privately in sealed server storage).
- **Total sealed storage files:** `72` PNGs (`30` canonical parts + `12` split arm layers + `30` skill-card illustrations).

> **Note on style evolution:** `D-83` and [Art Rig (`docs/design/art-rig.md`)](art-rig.md) documented the original `96x96` 16-bit practice-world creature rig. Season 1 rare art standardizes on **Cartoon Cel Shading** for modular creature parts (`512x512` class base bodies, `256x256` modular parts + split `-left`/`-right` gauntlets) paired with **full-bleed painterly illustrated fantasy art** (`280x210`) for skill cards (matching the merged practice-world skill cards such as `emberoth/ember-circlet.png` and `thalune/dew-drops.png`), while keeping the exact 5-slot anatomy, overhead lighting, horizontal-flip-only facing, z-order stack, and programmatic EX shimmer (`D-26`).

---

## 0. Image Generation Tool Choice & Cost Budget

Per `#517` / `#525`, Jasper selects the image generation engine for the sealed Season 1 run:

| Setting | Choice | Notes |
|---|---|---|
| **Primary model** | **Gemini Image Generation (`gemini-2.5-flash-image` / Nano Banana tier)** | Strong adherence to flat 2-tone cel shading on `#FFFFFF` cutouts for body parts AND rich luminous painterly fantasy art for `280x210` skill cards at low per-image latency and cost. |
| **Fallback model** | **OpenAI `gpt-image-1` (`medium` or `high` quality)** | Used only if the primary API is unavailable during the sealed session; accepts the exact same prompt templates and post-processing pipeline. |
| **Expected calls** | `60` base generations + `~20%` automated QA retries (`~72 to 90` calls total; hard cap `3` retries per asset = `240` max calls) | Split `-left.png` / `-right.png` arm gauntlets are extracted deterministically from the single paired `arms` generation (zero extra image calls). |
| **Estimated cost** | **`~$2.50 to $4.00 USD`** per full Season 1 run (hard ceiling `< $10.00 USD` at max retries) | Paid once when generating the final Season 1 seed after `#507` settles the limits. |

---

## 1. Approved Visual Style Specs

Season 1 rare skills produce two distinct, intentionally harmonized visual formats:

### 1.1 Creature Body Parts (`256x256` RGBA): Cartoon Cel Shading

Every rare creature body part MUST belong unmistakably to Ancestra's sunlit **Daylight Shrine & Stone** cartoon cel-shaded creature rig (`D-82`):

1. **Non-16-bit Cartoon Cel Shading:** Clean, modern 2D hand-inked animation look (crisp vector-like contours, expressive geometric silhouettes, bold readability on both desktop and phone).
2. **Uniform Dark-Plum Ink Outlines (`#1E172E`):**
   - Every outer contour and major interior crease uses `#1E172E` dark-plum ink (never harsh pure `#000000` black, never outline-less).
   - Target line weight: `3-4 px` at `256x256` part scale (`5-7 px` on `512x512` class base bodies), with clean tapers at flame tips, water crests, feather barbs, or crystal points.
3. **Crisp Flat 2-Tone Cel Shading:**
   - Exactly **two** primary tonal steps per surface: a sunlit base fill and a single hard-edged shadow band, plus small razor-sharp specular/luminous highlight chips where rare energy glows.
   - Lighting direction: consistent **overhead top-left Daylight Shrine sunlight** so any cross-bred part matches every class body.
4. **Default Facing:**
   - Every body part faces **right** (`3/4` right-facing side profile) to match battle stance.
   - Left-facing creatures mirror solely via horizontal `flipX` (no arbitrary rotation or `90`-degree turns).

### 1.2 Skill Card Illustrations (`280x210` Full-Bleed 4:3): Painterly Illustrated Fantasy Art

Every rare skill-card illustration MUST match the **full-bleed painterly illustrated fantasy card style** already merged across all 150 skills in `apps/web/public/assets/skill-cards/` (reference benchmarks: [`emberoth/ember-circlet.png`](../../apps/web/public/assets/skill-cards/emberoth/ember-circlet.png), [`thalune/dew-drops.png`](../../apps/web/public/assets/skill-cards/thalune/dew-drops.png), [`emberoth/sunfire-halo.png`](../../apps/web/public/assets/skill-cards/emberoth/sunfire-halo.png), and [`thalune/ocean-mantle.png`](../../apps/web/public/assets/skill-cards/thalune/ocean-mantle.png)):

1. **Full-Bleed Illustrated Fantasy Scene (NOT Pixel Art):** Rich, luminous painted fantasy iconography filling all `280x210` pixels edge-to-edge with zero transparency holes, zero white borders, and zero baked-in UI frames.
2. **Centered Iconic Focal Motif:** Showcases the skill's signature artifact, body-part relic, or elemental surge cleanly centered inside an atmospheric elemental backdrop (deep shadowed vignette or dramatic horizon) so the card pops immediately inside `SkillCard.tsx` at dock, inspector, and mobile sizes.
3. **Class-Root Palette & Luminous Glow:** Anchored in the skill's root class colors (Section 1.4) with dramatic rim light, swirling energy arcs, sparkles/embers/waves, and clear figure-ground contrast (`luminance stddev >= 16`).

### 1.3 Hard Visual Exclusions (Automatic Reject on Both Parts and Cards)

Reject and regenerate any asset containing:
- **ZERO pixel art:** no 16-bit pixel grids, no blocky stair-stepping, no Bayer/checkerboard dithering, no CRT scanlines.
- **ZERO glossy 3D CGI on body parts:** body parts must stay strictly crisp 2D flat 2-tone cel shading with `#1E172E` ink (zero soft airbrushed gradients or muddy photorealistic 3D renders).
- **ZERO text or UI chrome:** no letters, numerals, signatures, logos, watermarks, rarity badges, or baked-in card borders.
- **ZERO external IP (`D-42`):** 100% original Ancestra creature and relic anatomy.
- **ZERO baked EX sparkle overlays (`D-26`):** EX golden sheen and shimmer are rendered programmatically by the browser so non-EX and EX states stay visually distinct.

### 1.4 Canonical Class Root Color Palettes

Synced from [`apps/web/src/ui-kit/tokens.ts`](../../apps/web/src/ui-kit/tokens.ts) and [`apps/web/src/ui-kit/creatureRegistry.ts`](../../apps/web/src/ui-kit/creatureRegistry.ts):

| Class | Element | Legend Motif (`creatures.md` §1.6) | Primary / Mid | Highlight | Deep Shadow | Signature Rare Accent | Prestige Secondary Material |
|---|---|---|---|---|---|---|---|
| **Emberoth** | Fire | **Sun** | `#B5402F` / `#4A3133` | `#E06D44` | `#2E1E24` | `#F2B33D` / `#FFE17D` | Obsidian volcanic plate + solar gold |
| **Gravorn** | Stone | **Mountain** | `#6B6253` / `#9B907E` | `#D8CFC0` | `#4B4339` | `#E8C36A` / `#F2B33D` | Carved monolith granite + gilded relic veins |
| **Thalune** | Water | **Ocean** | `#286C8A` / `#3B88A8` | `#7ED8E4` | `#255873` | `#D9FAFF` / `#FFE17D` | Iridescent sea pearl + abyssal sanctuary coral |
| **Zephyrn** | Wind | **Storm** | `#2A7B78` / `#4EA6A0` | `#B2F0E8` | `#2A6B69` | `#FFF3B0` / `#F2B33D` | Ivory wind-ceramic + golden gale lightning |
| **Noctharn** | Night | **Eclipse** | `#5D3E8F` / `#533A7B` | `#9E7BD6` | `#2D1E47` | `#88E58F` / `#E9D9FF` | Moon-silver crescent + luminous jade venom |
| **Briaroth** | Seed | **Elderwood** | `#3A7430` / `#49843B` | `#86C85A` | `#2E5626` | `#F2C75C` / `#FFE17D` | Ancient heartwood bark + sunlit amber blossom |

Shared universal tokens: Ink `#1E172E`, Daylight Parchment `#F6E7C1`, Sunlit Gold `#F2B33D`, Bright Rare Highlight `#FFE17D`.

---

## 2. Exact Canvas, File Format & Socket Cuff Specifications

### 2.1 Asset Format Matrix

| Asset Type | Dimensions | Format | Background | Safe Framing & Size Cap | Generated in Season 1? |
|---|---|---|---|---|---|
| **Class Base Body** (QA composite reference) | `512x512` | 8-bit non-interlaced RGBA PNG | Transparent (`alpha = 0`) | Grounded at `bottomY = 476`, `targetFrac = 0.78`, `<= 600 KB` | No (public static asset) |
| **Rare Body Part** (`crown`, `eyes`, `arms`, `mantle`, `tail`) | `256x256` | 8-bit non-interlaced RGBA PNG | Transparent (`alpha = 0`) | Centered `targetFrac = 0.84` (`>= 20 px` clear margin), `<= 600 KB` | **Yes (30 parts)** |
| **Split Rare Arm Gauntlets** (`arms` only: `-left.png`, `-right.png`) | `256x256` each | 8-bit non-interlaced RGBA PNG | Transparent (`alpha = 0`) | Isolated via split-valley crop, centered `targetFrac = 0.84`, `<= 600 KB` | **Yes (12 split PNGs)** |
| **Rare Skill Card Illustration** (`--type card`) | `280x210` (4:3) | 8-bit non-interlaced RGB or RGBA PNG | Full-bleed opaque scene (`0` transparency holes) | No baked border/text; matches `apps/web/public/assets/skill-cards/`, `<= 200 KB` | **Yes (30 paintings)** |

### 2.2 Canonical Layer Stack & Socket Cuff Rules

Every rare body part must attach cleanly onto **all 7 class body silhouettes**, spanning towering bulky **Gravorn** (`~48%` body fill) and broad **Emberoth** / **Briaroth** down to sleek **Thalune**, crouched **Noctharn**, and slim compact **Zephyrn** (`~7.6%` body fill) and **Wanderyn**.

Canonical z-order (`apps/web/src/ui-kit/creatureRegistry.ts`):
`shadow (0) < tail (10) < mantleBack (12) < body (20) < mantleFront (30) < arms (31) < eyes (40) < crown (41) < ex (50)`.

| Slot | Layer(s) | Attachment Cuff & Geometry Rule | Cross-Class Fit Guarantee |
|---|---|---|---|
| **`crown`** | `crown (41)` | Include a grounded **brow band, circlet saddle, or root base collar** centered along the bottom edge of the silhouette (`bottom 15-25%` of bbox) with horns, crest, antlers, or halo rising upward and slightly back-left. | Flat-arched base collar grips wide flat skulls (Gravorn, Briaroth) and narrow crested heads (Zephyrn, Noctharn) without floating above the scalp. |
| **`eyes`** | `eyes (40)` | **Never tiny standalone eyeballs.** Must be **bold paired eyes plus sculptural upper-face war-paint, rune mask, brow ridges, or glowing facial crests** spanning `65-80%` of the cropped horizontal width, aligned horizontally for a `3/4` right-facing head (right eye slightly narrower in perspective). | Stays unmistakable at mobile portrait scale (`D-83`) and wraps cleanly over both broad stone brows and slim wind/shadow faces. |
| **`arms`** | `arms (31)` (`-left` & `-right`) | Generated as a **cleanly separated symmetrical pair** (far/left gauntlet on the left half, near/right gauntlet on the right half, with a crisp empty white gap down the center `38-62%` band). Each gauntlet has a solid **forearm/wrist cuff** angled inward toward the shoulder socket and an iconic weapon/claw/fist tip facing forward-right. Split automatically into `<id>-left.png` and `<id>-right.png`. | Separate left and right PNGs anchor independently to each class's exact far-arm and near-arm shoulder coordinates, eliminating stretched-across-chest gaps on wide Gravorn or clipped shoulders on slim Zephyrn/Wanderyn. |
| **`mantle`** | `mantleBack (12)` / `mantleFront (30)` | Draw a bold **back-and-shoulder silhouette** (twin wings, layered cloak, royal shell, floating rune arc) anchored around an upper-center **shoulder saddle curve**. Never rely on torso skin inside the collar opening; keep the central chest seam clean so `arms (31)` layer cleanly in front. | Wide shoulder saddle seats naturally behind broad Gravorn/Emberoth backs and frames narrow Zephyrn/Wanderyn shoulders dramatically without hiding the head or eyes. |
| **`tail`** | `tail (10)` | Thick, tapered **tail root cuff** anchored at the right/lower-right attachment end (connecting smoothly into the creature's lower hip behind `body (20)`), sweeping dramatically **leftward and upward** into an iconic rear silhouette. | Anchoring the root cuff at the right end of the tail graphic lets the body layer overlap the seam cleanly on every stance (upright Gravorn, lunging Emberoth, floating Zephyrn, crouched Noctharn). |

---

## 3. "Grander Than Ordinary" Rare Uplift Checklist

Per [Season 1 Seed (`docs/design/season-seed.md`)](season-seed.md) §2.3, a rare skill's body part and card painting must look **clearly grander than any Common or Uncommon skill** so encountering one in the wild is an unmistakable moment.

Every rare body part AND every rare skill card must satisfy **at least 4 of the 6 uplift criteria below**, while keeping 100% style cohesion with common/uncommon assets:

1. **Multi-Tiered Relic Silhouette:** Uses layered, sculptural geometry (double-ringed halo, stepped mountain spire crown, branching elderwood antlers, articulated eclipse scythes, twin radiant wings) rather than a single plain horn, cuff, or ribbon.
2. **Luminous Focal Core:** Incorporates a high-contrast radiant energy core or sunlit accent (`#FFE17D`, `#F2B33D`, `#D9FAFF`, `#88E58F`) bounded cleanly by `#1E172E` cel ink on body parts or dramatic atmospheric backlighting on skill cards.
3. **Orbiting Sacred Motes or Runic Filigree:** Adds `2-4` crisp orbiting embers, pearls, pebbles, storm sparks, or carved shrine runes tightly framed around the focal form (kept well inside the safe margin on parts so nothing touches the outer `2 px` border).
4. **Commanding Silhouette Span:** Targets a fuller, more regal visual presence (`20%-55%` opaque fill inside `256x256` for rare parts vs `10%-25%` for typical common parts), while staying safely within validator fill bounds (`6%-86%`) and zero border clipping.
5. **Prestige Secondary Material:** Combines the class's signature element with its paired prestige material from Section 1.4 (e.g., obsidian + solar gold, granite + gilded veins, pearl + abyssal coral, wind-ceramic + lightning gold, moon-silver + jade crystal, heartwood + sunlit amber).
6. **Mythic Legend Drama (Skill Cards):** The `280x210` rare skill card painting stages an awe-inspiring elemental phenomenon echoing the class's Legend stage (`Sun`, `Mountain`, `Ocean`, `Storm`, `Eclipse`, `Elderwood`), using epic horizon/backdrop drama, luminous magic rings, and unmistakable foreground-background contrast (like `emberoth/sunfire-halo.png` and `thalune/ocean-mantle.png`).

**Style Cohesion Guardrail:** Grander NEVER means breaking art-world cohesion. A rare body part mounted on a mixed creature alongside 4 common parts must look like a royal artifact drawn by the **exact same cartoon cel-shading artist** (`#1E172E` ink + flat 2-tone shading), and a rare skill card in a battle hand must sit naturally beside merged common/uncommon `280x210` fantasy skill cards.

---

## 4. Deterministic Prompt Templates & Background Extraction Pipeline

### 4.1 Shared Body-Part Style Anchor Block (Prepend Verbatim to Every Part Prompt)

```text
STYLE ANCHOR: Original 2D cartoon cel-shaded fantasy RPG game art for "Project Ancestra"
(Daylight Shrine sunlit aesthetic). Bold uniform dark-plum ink outlines (#1E172E), crisp
flat 2-tone cel shading (one sunlit base color, one clean hard-edged shadow band, sharp
luminous highlight chips), overhead top-left warm sunlight, vibrant clean silhouettes.
STRICT EXCLUSIONS: NO pixel art, NO 16-bit sprites, NO dithering, NO 3D CGI render,
NO glossy airbrush gradients, NO photorealism, NO text, NO letters, NO numbers, NO watermarks,
NO borders or UI frames, NO existing game IP.
```

### 4.2 Body Part Prompt Templates (`256x256` Cutout Source on Pure `#FFFFFF`)

Replace bracketed variables from the sealed Season 1 skill spec and Section 1.4 class palette table. Every body part prompt requests an isolated asset centered on a **100% solid pure white (`#FFFFFF`) studio background with zero drop shadow, zero floor, and zero creature body**.

#### Template A: `crown` (Headpiece / Horns / Halo / Antlers)
```text
{PART_STYLE_ANCHOR}
SUBJECT: Isolated RARE creature CROWN body part for a {CLASS_NAME} ({CLASS_ELEMENT}) monster,
representing the legendary skill "{SKILL_NAME}" ({SKILL_VISUAL_BRIEF}).
LEGENDARY RARE UPLIFT: Mythic {LEGEND_MOTIF}-tier regal silhouette featuring {PRESTIGE_MATERIAL},
layered sculptural crest/halo geometry, crisp cel-shaded luminous accents ({PALETTE_ACCENT}),
and 2-4 crisp orbiting elemental motes.
ANATOMY & SOCKET: Facing 3/4 right. Include a sturdy curved brow band or base collar at bottom-center
so it mounts cleanly onto any monster skull without floating. Show ONLY the crown part, NO head,
NO face, NO body.
PALETTE: Primary {PALETTE_PRIMARY}, highlight {PALETTE_HIGHLIGHT}, shadow {PALETTE_SHADOW},
rare glow {PALETTE_ACCENT}, outlines strictly #1E172E.
FRAMING: Centered with generous white margin on all four sides on a flat solid #FFFFFF pure white
background. Zero floor shadow, zero background scenery.
```

#### Template B: `eyes` (Bold Eyes + Upper-Face Mask / Markings)
```text
{PART_STYLE_ANCHOR}
SUBJECT: Isolated RARE creature EYES and bold upper-face markings for a {CLASS_NAME}
({CLASS_ELEMENT}) monster, representing the legendary skill "{SKILL_NAME}" ({SKILL_VISUAL_BRIEF}).
LEGENDARY RARE UPLIFT: Mythic {LEGEND_MOTIF}-tier luminous gaze with sculpted ceremonial brow
markings, glowing cel-shaded irises ({PALETTE_ACCENT}), {PRESTIGE_MATERIAL} mask accents,
and sweeping temple flare markings that read clearly at small phone sizes.
ANATOMY & SOCKET: Horizontal paired eyes + bold upper-face mask angled 3/4 facing right
(right eye slightly narrower in perspective). Must NOT be tiny plain dots; span a bold,
cohesive upper-face mask silhouette. Show ONLY the eyes and upper-face markings, NO head outline,
NO mouth, NO body.
PALETTE: Primary {PALETTE_PRIMARY}, highlight {PALETTE_HIGHLIGHT}, shadow {PALETTE_SHADOW},
rare glow {PALETTE_ACCENT}, outlines strictly #1E172E.
FRAMING: Centered horizontally with generous white margin on all sides on a flat solid #FFFFFF
pure white background. Zero shadow, zero scenery.
```

#### Template C: `arms` (Symmetrical Separated Pair for Automated `-left` / `-right` Split)
```text
{PART_STYLE_ANCHOR}
SUBJECT: Isolated RARE creature ARMS / GAUNTLETS pair for a {CLASS_NAME} ({CLASS_ELEMENT}) monster,
representing the legendary skill "{SKILL_NAME}" ({SKILL_VISUAL_BRIEF}).
LEGENDARY RARE UPLIFT: Mythic {LEGEND_MOTIF}-tier armored gauntlets/claws/blades crafted from
{PRESTIGE_MATERIAL} with ornate knuckle/blade silhouettes, cel-shaded energy cores ({PALETTE_ACCENT}),
and crisp rune detailing.
ANATOMY & SOCKET (CRITICAL FOR SPLIT): Draw TWO clearly separated matching gauntlets side-by-side
(left/far gauntlet on the left half, right/near gauntlet on the right half) with a WIDE CLEAN PURE
WHITE VERTICAL GAP between them down the center (touching NOTHING across the center gap).
Each gauntlet has a thick rounded forearm/wrist socket cuff and dynamic claws/weapons angled forward-right.
Show ONLY the two disconnected gauntlets/forearms, NO torso, NO shoulders, NO connecting beam.
PALETTE: Primary {PALETTE_PRIMARY}, highlight {PALETTE_HIGHLIGHT}, shadow {PALETTE_SHADOW},
rare glow {PALETTE_ACCENT}, outlines strictly #1E172E.
FRAMING: Centered with generous white margin on all four sides on a flat solid #FFFFFF pure white
background. Zero floor shadow, zero background scenery.
```

#### Template D: `mantle` (Back Wings / Cloak / Armored Shell / Aura Collar)
```text
{PART_STYLE_ANCHOR}
SUBJECT: Isolated RARE creature MANTLE (back/shoulder armor, wings, or ceremonial cloak) for a
{CLASS_NAME} ({CLASS_ELEMENT}) monster, representing the legendary skill "{SKILL_NAME}"
({SKILL_VISUAL_BRIEF}).
LEGENDARY RARE UPLIFT: Mythic {LEGEND_MOTIF}-tier grand silhouette using {PRESTIGE_MATERIAL},
sweeping layered plumage/plates/drapes, luminous cel-shaded core vents ({PALETTE_ACCENT}),
and 2-4 tightly framed floating shards or sparks.
ANATOMY & SOCKET: Facing 3/4 right. Sculpt a sturdy upper-center shoulder saddle curve so the
mantle anchors cleanly behind any creature's shoulders and upper back. Keep the silhouette bold
and self-contained with NO creature torso, NO head, NO arms.
PALETTE: Primary {PALETTE_PRIMARY}, highlight {PALETTE_HIGHLIGHT}, shadow {PALETTE_SHADOW},
rare glow {PALETTE_ACCENT}, outlines strictly #1E172E.
FRAMING: Centered with generous white margin on all four sides on a flat solid #FFFFFF pure white
background. Zero floor shadow, zero background scenery.
```

#### Template E: `tail` (Rear Tail Silhouette)
```text
{PART_STYLE_ANCHOR}
SUBJECT: Isolated RARE creature TAIL body part for a {CLASS_NAME} ({CLASS_ELEMENT}) monster,
representing the legendary skill "{SKILL_NAME}" ({SKILL_VISUAL_BRIEF}).
LEGENDARY RARE UPLIFT: Mythic {LEGEND_MOTIF}-tier dramatic tail crafted with {PRESTIGE_MATERIAL},
ornate sweeping spire/fin/flail tip, crisp cel-shaded luminous accents ({PALETTE_ACCENT}),
and 2-3 trailing cel sparks kept inside the frame.
ANATOMY & SOCKET: The thick rounded attachment root cuff sits at the right/lower-right edge
(where it connects behind a right-facing creature's hip) and the tail sweeps dramatically leftward
and upward in a dynamic S-curve. Show ONLY the tail, NO creature body or legs.
PALETTE: Primary {PALETTE_PRIMARY}, highlight {PALETTE_HIGHLIGHT}, shadow {PALETTE_SHADOW},
rare glow {PALETTE_ACCENT}, outlines strictly #1E172E.
FRAMING: Centered with generous white margin on all four sides on a flat solid #FFFFFF pure white
background. Zero floor shadow, zero background scenery.
```

### 4.3 Rare Skill Card Illustration Prompt Template (`280x210` Full-Bleed Painterly Fantasy 4:3)

Matches the exact visual language of `apps/web/public/assets/skill-cards/` (`emberoth/ember-circlet.png`, `thalune/dew-drops.png`, `emberoth/sunfire-halo.png`, `thalune/ocean-mantle.png`):

```text
CARD STYLE ANCHOR: Original painterly fantasy TCG skill-card illustration for "Project Ancestra"
(matching lush luminous 2D painted fantasy card art, NOT pixel art). Rich hand-painted brushwork,
dramatic elemental lighting, radiant rim glow, swirling energy ribbons and embers/sparkles/mist,
crisp focal silhouettes against a deep atmospheric elemental backdrop.
STRICT EXCLUSIONS: NO pixel art, NO 16-bit grid, NO text, NO letters, NO numbers, NO watermarks,
NO card frame, NO borders, NO emblem badges, NO white margins, NO existing game IP.

SUBJECT: Full-bleed horizontal 4:3 (280x210 target) fantasy skill-card painting depicting the
legendary RARE {CLASS_NAME} ({CLASS_ELEMENT}) skill "{SKILL_NAME}" ({PART_SLOT} relic/ability):
{SKILL_EFFECT_IMAGERY}.
MYTHIC RARE UPLIFT: Epic {LEGEND_MOTIF}-tier spectacle featuring {PRESTIGE_MATERIAL}, radiant
celestial/elemental energy surges, dramatic light rays, and awe-inspiring scale clearly grander
than ordinary skill cards.
MOOD & LORE TONE: {SKILL_ORIGIN_MOOD}.
PALETTE: Anchored in {CLASS_NAME} root colors (primary {PALETTE_PRIMARY}, highlight {PALETTE_HIGHLIGHT},
deep atmospheric shadow {PALETTE_SHADOW}, luminous rare glow {PALETTE_ACCENT}).
STRICT FRAMING: Edge-to-edge full-bleed 4:3 illustration with centered focal relic/phenomenon,
100% opaque pixels (zero transparency), high figure-ground contrast.
```

### 4.4 Deterministic Background Extraction & Post-Processing Pipeline

Raw body-part generations arrive on a pure `#FFFFFF` studio background and pass through this exact deterministic pipeline (matching Ancestra's verified cel-sprite processor):

1. **Outer-Border-Seeded 4-Connected BFS Flood-Fill (Preserves Interior Pure White):**
   - Seed a breadth-first queue from every pixel on the 4 canvas edges (`x = 0`, `x = w - 1`, `y = 0`, `y = h - 1`) that satisfies `min(R, G, B) >= 232` and `max(R, G, B) - min(R, G, B) <= 22`.
   - Expand across 4-connected neighbors matching the same neutral-white predicate.
   - Because flood-fill starts strictly on the outer perimeter, **interior pure-white pearls, eye specular glints, ivory horns, and sunlit highlights enclosed by `#1E172E` ink outlines remain 100% opaque and intact**.
2. **2-Pass Outer-Adjacent Neutral Speck Cleanup:**
   - Run two morphological frontier passes over pixels touching the background mask (`pass 0`: `min(R,G,B) >= 215`; `pass 1`: `min(R,G,B) >= 196`, both with channel spread `<= 26`) to erase faint off-white compression specks hugging the exterior contour.
3. **1px Anti-Aliased Fringe Decontamination (Zero White Halo):**
   - Set all background-mask pixels to `(0, 0, 0, 0)`.
   - For any remaining foreground pixel directly 4-adjacent to transparent background whose perceptual luminance `lum = (299*R + 587*G + 114*B) / 1000 > 150` and chroma spread `< 35`:
     - Feather alpha: `a = clamp(round((255 - lum) * 2.2), 0, 255)`.
     - Re-tint color smoothly toward Ancestra dark-plum ink **`#1E172E` (`RGB 30, 23, 46`)** so anti-aliased edges blend seamlessly onto dark battle arenas and parchment UI cards with zero bright white halo.
4. **Alpha Bounding-Box Crop & High-Quality Centered Resample (`256x256`):**
   - Compute tight bounding box over all pixels with `alpha > 24`.
   - Scale proportionally with high-quality resampling (Lanczos / CoreGraphics `.high`) into `targetFrac = 0.84` of `256x256` centered horizontally and vertically, guaranteeing a clean `>= 20 px` transparent perimeter on all 4 edges.
5. **Split-Valley Arm Gauntlet Segmentation (`arms` slot only):**
   - Across the horizontal middle band (`38%` to `62%` of the cropped bounding-box width), count opaque pixels (`alpha > 24`) per vertical column and select the minimum-occupancy split column `bestX`.
   - Verify `minColOpaque === 0` (or clean gap; if connected across center, fail and regenerate!).
   - Crop `[minX .. bestX - 1]` and `[bestX .. maxX]` independently, resample each centered at `targetFrac = 0.84` onto `256x256` transparent RGBA PNG, and save as `<opaqueId>-left.png` and `<opaqueId>-right.png` alongside the paired `<opaqueId>.png`.
6. **Skill Card Framing (`280x210`):**
   - Skip background flood-fill. Center-crop the raw card painting to exact `4:3` aspect ratio, resample cleanly with Lanczos/bicubic downsampling to `280x210`, and export as 8-bit non-interlaced full-bleed RGB PNG (`0` alpha channel / `0` transparency holes, `<= 200 KB`).

---

## 5. Automated QA Gate (`scripts/validate-creature-art.mjs`)

Every processed rare PNG (both `256x256` creature body parts AND `280x210` skill-card illustrations) MUST pass [`scripts/validate-creature-art.mjs`](../../scripts/validate-creature-art.mjs) (zero external npm dependencies; pure Node.js PNG signature, chunk CRC32, IHDR, zlib-inflate, scanline-unfilter, and RGBA pixel scanner).

### 5.1 CLI Usage

```bash
# Validate a single body part (256x256 RGBA cel sprite)
node scripts/validate-creature-art.mjs <path-to-part.png> --type part

# Validate a class base body (512x512 RGBA cel sprite)
node scripts/validate-creature-art.mjs <path-to-body.png> --type body

# Validate a rare skill-card illustration (280x210 full-bleed 4:3, <= 200 KB)
node scripts/validate-creature-art.mjs <path-to-card.png> --type card

# Validate a directory of mixed bodies (512x512) and parts (256x256)
node scripts/validate-creature-art.mjs <dir> --type sprite --json

# Sealed-session blind mode: prints ONLY "PASS" or "FAIL (<check-ids>)"
node scripts/validate-creature-art.mjs <path-to-part.png> --type part --sealed
node scripts/validate-creature-art.mjs <path-to-card.png> --type card --sealed
```

### 5.2 Automated Pass/Fail Thresholds

| Check ID | Applies To (`--type`) | Requirement | Failure Caught |
|---|---|---|---|
| `file-size` | All | `0 < bytes <= 600 KB` (`sprite`/`body`/`part`), `<= 200 KB` (`card`); configurable via `--max-kb` | Bloated uncompressed exports or empty files |
| `png-valid` | All | Valid 8-byte PNG signature, chunk CRC32, IHDR/IDAT/IEND, non-interlaced, zlib inflate | Corrupt PNGs, misnamed JPEGs, Adam7 interlacing |
| `dimensions` | All | Exact match: `512x512` (`body`), `256x256` (`part`), `512x512` or `256x256` (`sprite`), `280x210` (`card`), or `--size WxH` | Wrong resolution or legacy `96x96` pixel sprite |
| `alpha-channel` | `sprite`, `body`, `part` | True alpha channel (`colorType 6`, `4`, or `3` + `tRNS`) | Opaque RGB PNGs with unremoved white boxes |
| `border-transparency` | `sprite`, `body`, `part` | `>= 96%` of outer `2 px` perimeter has `alpha < 16` | Unremoved backgrounds or cropped silhouettes touching edges |
| `silhouette-fill` | `sprite`, `body`, `part` | `6% <= opaqueFill <= 86%` (`alpha >= 16`) | Blank transparent canvases or solid filled blocks |
| `dark-ink` | `sprite`, `body`, `part` | `>= 48` pixels and `>= 0.5%` of foreground (`alpha >= 128`) have luminance `<= 100` | Missing `#1E172E` cel outlines or washed-out airbrush blobs |
| `card-opacity` | `card` | Full-bleed RGB/RGBA with `0` transparency holes (every pixel `alpha === 255`) | Cutout sprites or alpha holes leaked into card art |
| `card-variance` | `card` | Luminance standard deviation `>= 16` | Blank, flat, or single-color card frames |

---

## 6. Sealed-Session Execution & Zero-Leak Protocol

Aligns strictly with [Season 1 Seed (`docs/design/season-seed.md`)](season-seed.md) §4 and [Battle Boss Sealing (`docs/design/battle.md`)](battle.md) §3.5:

1. **Pre-Condition Gate:** Never run the real Season 1 rare-art generation until all four owners settle the limits in `#507` and the throwaway practice rehearsal (Step 6 in `docs/design/season-seed.md` §7) completes cleanly.
2. **Offline Isolated Session:** Run all Season 1 seed + rare-art generation in **one separate AI session** outside the live app (no AI ever runs inside the game per `D-05` / `CLAUDE.md`). Write all temporary raw and post-processed PNGs strictly to an ephemeral directory **outside** the git repository so no rare image can ever be staged or committed into `apps/web/public/assets/`.
3. **Opaque Non-Telling Filenames & Storage Keys:** Assign every rare asset a random opaque storage identifier (e.g., `r-part-<uuid>.png`, `r-part-<uuid>-left.png`, `r-part-<uuid>-right.png`, `r-card-<uuid>.png`) mapped ONLY inside the encrypted Season 1 seed payload. File names and Convex storage IDs must reveal zero information about the skill name, class, or effect.
4. **Generate -> Post-Process -> Dual QA Loop (Up to 3 Retries per Asset):**
   - Generate the raw image using the exact Section 4 prompt template for that body part (`4.2`) or skill card (`4.3`).
   - Run Section 4.4 post-processing (background removal + centered `256x256` crop + split-valley segmentation for `arms`, OR `4:3` `280x210` full-bleed resample for skill cards).
   - Run **Automated Technical QA:** `node scripts/validate-creature-art.mjs <file> --type <part|card> --sealed`.
   - Run **In-Session Blind Visual Rubric QA** (performed solely by the sealed AI without emitting imagery or descriptions):
     - For body parts: confirm Cartoon Cel Shading (`#1E172E` uniform ink, flat 2-tone cel shading, zero pixel art, zero 3D airbrush, zero text/watermarks), and composite onto both **Gravorn** (`512x512`) and **Zephyrn** (`512x512`) reference bodies in memory to confirm clean socket fit and zero floating gap or face obscuration.
     - For skill cards: confirm lush painterly fantasy card cohesion matching `apps/web/public/assets/skill-cards/`, full-bleed framing, zero baked borders/text/pixel art, and unmistakable visual match with the body part and skill mechanics.
     - Confirm `>= 4/6` items on the Section 3 **Grander Than Ordinary** Rare Uplift checklist.
   - **Retry policy:** If either gate fails, retry generation up to **3 times**, appending ONLY the specific failure code(s) (e.g., `border-transparency`, `dark-ink`, `arms-split-overlap`, `card-opacity`, `card-variance`, `text-detected`, `rare-uplift-weak`) as corrective constraints. If an asset still fails after 3 retries, abort the run cleanly, wipe temporary files, and output `FAIL (<opaque-slot-index>: <check-id>)`.
5. **Zero-Leak Console Contract:**
   - The sealed session prints **ONLY** `"PASS"` (when all 72 PNGs pass and upload cleanly) or `"FAIL (<check>)"`.
   - Never print skill names, visual descriptions, prompts, thumbnails, base64 image blobs, or preview links to teammates or pull requests. Nobody reads the sealed session's conversation history.
6. **Private Convex Storage Upload, Per-Player Access Control & Scrubbing:**
   - Upload all `72` validated rare PNGs directly from the sealed session into **private Convex file storage** (never public static files, never predictable Convex public file links).
   - Serve rare images strictly through an authenticated Convex HTTP/action endpoint that verifies visibility on every request (`docs/design/season-seed.md` §2.3 & §4):
     - **Body part PNGs (`256x256` + `-left`/`-right`):** delivered only when a creature carrying that gene is currently visible to the player (wild encounter, PvP match/draft, or owned creature).
     - **Skill card PNGs (`280x210`):** delivered only after the player has discovered that skill (`D-75`).
   - Confirm daily Convex backups include private stored files (`#382`).
   - Delete all temporary local raw/processed PNGs immediately after upload and hash verification succeed.

---

## 7. Verified Throwaway Rehearsal Proof

To prove both the **Cartoon Cel-Shaded body-part pipeline** (`256x256` RGBA + split `-left`/`-right` gauntlets) AND the **full-bleed painterly skill-card pipeline** (`280x210`, `<= 200 KB`, zero transparency holes) work end-to-end **without committing any throwaway art or leaking any Season 1 asset**, we executed verified rehearsal checks against `scripts/validate-creature-art.mjs` plus automated Vitest unit tests (`scripts/validate-creature-art.test.ts`).

### 7.1 Real Cel-Shaded Body-Part Throwaway Rehearsal (`--type sprite` / `--type part`)

- **Full throwaway cel-shaded sprite directory (kept outside repo):** `PASS: 217/217 PNG file(s) validated.` (all 7 class bodies at `512x512`, all 150 modular parts at `256x256`, and all 60 split `-left.png` / `-right.png` arm gauntlets at `256x256`, `0` failures).
- **Representative verified rehearsal metrics across all 6 classes, all 5 slots, split arms, and extreme body sizes:**

| Rehearsal Sample (Outside Repo) | `--type` | Dimensions | File Size | 2px Border Trans. | Opaque Fill | Dark-Ink Ratio | Result |
|---|---|---|---|---|---|---|---|
| `emberoth/crown/sunfire-halo.png` | `part` | `256x256` | `58.99 KB` | `100%` | `25.86%` | `11.85%` | `PASS` |
| `emberoth/eyes/eyes-of-the-sun.png` | `part` | `256x256` | `52.09 KB` | `100%` | `21.31%` | `5.45%` | `PASS` |
| `zephyrn/arms/storm-talons-left.png` | `part` | `256x256` | `42.41 KB` | `100%` | `17.74%` | `24.26%` | `PASS` |
| `zephyrn/arms/storm-talons-right.png` | `part` | `256x256` | `42.71 KB` | `100%` | `17.86%` | `23.83%` | `PASS` |
| `thalune/mantle/ocean-mantle.png` | `part` | `256x256` | `81.66 KB` | `100%` | `43.08%` | `38.12%` | `PASS` |
| `noctharn/tail/eclipse-tail.png` | `part` | `256x256` | `49.55 KB` | `100%` | `26.75%` | `80.78%` | `PASS` |
| `gravorn/crown/mountain-crown.png` | `part` | `256x256` | `74.56 KB` | `100%` | `41.76%` | `30.90%` | `PASS` |
| `briaroth/crown/elderwood-antlers.png` | `part` | `256x256` | `42.33 KB` | `100%` | `16.41%` | `49.14%` | `PASS` |
| `gravorn/body.png` (largest body) | `body` | `512x512` | `309.38 KB` | `100%` | `48.45%` | `39.41%` | `PASS` |
| `zephyrn/body.png` (slimmest body) | `body` | `512x512` | `67.43 KB` | `100%` | `7.63%` | `17.55%` | `PASS` |

### 7.2 Painterly Skill-Card Rehearsal (`--type card` against `apps/web/public/assets/skill-cards/`)

- **Full merged skill-card set (`151` PNGs across all 6 classes + `common/plain-attack.png`):** `PASS: 151/151 PNG file(s) validated.` (`280x210`, `0` transparency holes, max size `122.09 KB <= 200 KB`, min luminance stddev `22.92 >= 16`).
- **Benchmark samples verified:** `emberoth/ember-circlet.png`, `thalune/dew-drops.png`, `emberoth/sunfire-halo.png`, and `thalune/ocean-mantle.png` all pass `--type card` and `--type card --sealed` (`PASS`, exit `0`).

### 7.3 Zero-Leak `--sealed` CLI Proof & Vitest Negative Controls (`scripts/validate-creature-art.test.ts`)

- Running `node scripts/validate-creature-art.mjs <asset> --type part --sealed` and `--type card --sealed` prints literally `PASS` (exit `0`, zero paths or skill names echoed); running against an invalid opaque white-box PNG prints literally `FAIL (alpha-channel, border-transparency, silhouette-fill)` (exit `1`, zero filenames leaked).
- `scripts/validate-creature-art.test.ts` runs automatically in `npm run test` and verifies:
  - Positive synthetic controls: `256x256` cel-shaded part, `512x512` cel-shaded body, `280x210` painterly full-bleed skill card, custom `--size` override, and merged repo `280x210` skill-card reference assets.
  - Negative controls: opaque RGB solid white box (`alpha-channel`, `border-transparency`, `silhouette-fill`), RGBA unremoved white background (`border-transparency`, `silhouette-fill`), blank transparent canvas (`silhouette-fill`, `dark-ink`), overfilled solid block `> 86%` (`silhouette-fill`), wrong dimensions (`dimensions`), missing `#1E172E` dark-ink outlines (`dark-ink`), card transparency holes (`card-opacity`), flat blank card (`card-variance`), oversized file (`file-size`), corrupted/non-PNG signature (`png-valid`), and `--sealed` zero-leak CLI enforcement.
  - Optional env-gated rehearsal suite (`ANCESTRA_REHEARSAL_ASSET` / `ANCESTRA_REHEARSAL_DIR`) allowing local rehearsal runs against external cel-shaded throwaway directories without ever adding throwaway assets to git.
