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

Instead of forcing every class into one identical proportion, **each of the 7 classes has its own unmistakably distinct size, posture, and silhouette** inside a shared `512×512` transparent canvas, while **each genetic skill part is authored once at `256×256`** and mounted onto every class through **measurements of each body and each picture** (`apps/web/src/ui-kit/creatureFit.ts`, section 2.3):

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
- **Logical `96`-Unit Layout Compatibility:** `CREATURE_NATIVE_SIZE` remains `96` (`scale` `1`–`4` produces `96px`, `192px`, `288px`, `384px` boxes) so zero screen layouts break. The measurements in section 2.3 are in pixels of the `512` picture, and `96 / 512 = 0.1875` turns them into units. `CREATURE_SOCKETS` gives the place of each slot on each body, worked out from the same measurements.
- **Horizontal Facing Mirror (`facing="left"`):** Flipping a creature left mirrors both the sprite artwork (`scaleX(-1)`) and each sized part's horizontal placement around the `96`-unit canvas center: `mirroredX = 96 - x - width`. A part that is turned is turned the other way. Full-canvas layers (`width = 96`) reduce cleanly to `-x`. Container `.anc-creature` uses `overflow: visible` so towering Gravorn/Noctharn crowns, capes, and tails never clip.

| Draw Order | Layer (`zIndex`) | Asset Key(s) Rendered Here | Role |
| :---: | :---: | :--- | :--- |
| **1** | Ground Shadow (`0`) | `shadow` — soft ground ellipse under feet | Anchors creature on arena / pedestal |
| **2** | Rear Tail (`10`) | `tail` | Rear tail emerging behind body |
| **3** | Back Mantle (`14`) | `mantle` (primary cel-shaded cape/wings; legacy `-back.png` at `12` if requested) | Frames every class's shoulders cleanly behind the body |
| **4** | Back of a Crown (`18`) | `crownBack` (the same `crown` picture) | The far side of a ring, the far horn, or a whole halo, behind the head |
| **5** | Class Base Body (`20`) | `body` (`512×512` PNG) | Distinct varied-size class silhouette |
| **6** | Front of a Mantle (`30`) | `mantleFront` (the same `mantle` picture) | The front of a scarf, over the chest and below the arms |
| **7** | Split Arms (`31` / `32`) | `armLeft` (`-left.png` at `31`) & `armRight` (`-right.png` at `32`; unsplit fallback at `31`) | Dual gauntlets/claws mounted cleanly on both hands |
| **8** | Plain Skin (`39`) | `eyesSkin` (a small piece of the same `body` picture) | Covers the painted eyes. Hidden until the eye part has loaded |
| **9** | Face & Head (`40` / `41`) | `eyes` and `eyesFar` (`40`), `crown` (`41`) | Upper-face markings and head crests/horns |
| **10** | EX Overlay (`50`) | Programmatic EX gleam + sparkle on EX-unlocked layers (`D-26`) | Highlights individual EX genes without extra art |

### 2.3 How a part finds its place

All the numbers are in one file, `apps/web/src/ui-kit/creatureFit.ts`, in two tables. The pictures are never changed.

- **`BODY_FIT`: one entry for each body.** Where its eyes, brow, top of the head, horns, neck, back, hands and rump are, in the pixels of the 512 picture. A body with the head turned to the side, such as Emberoth, has only the near eye.
- **`PART_FIT`: one line for each part picture.** Where that picture has the same thing, in the pixels of the 256 picture.

The game puts the one on the other. Nobody writes down "this crown on that body".

| Part | What is lined up | What else happens |
| :--- | :--- | :--- |
| **Eyes** | The left eye of the picture goes on the near eye of the body, and the right one on the far eye. | The picture is drawn in two halves, and the far half is narrower, because the head is turned. A little plain skin, copied from the same body picture, covers the painted eyes. |
| **Crown** | The front edge of a band goes on the brow. A halo, ears or leaves go on the top of the head. Two horns go each to their own root. | The back of a ring and the far horn are drawn behind the head. A picture that looks to the left is mirrored. |
| **Arms** | The hand of the glove goes on the hand, and the glove turns to follow the forearm. | A fist painted upwards is turned round, so that it hangs down. |
| **Mantle** | A cloak goes on the neck. Wings and shells go on the back. | It is behind the body. The front of a scarf comes over the chest. |
| **Tail** | The root goes inside the body, so that its cut end is hidden. | |

**A new part picture** needs one line in `PART_FIT`, and then it fits all seven bodies. Open the picture, read the pixels, and add the line under its file name:

- **Eyes:** the middle of the left eye, and its width from corner to corner.
- **Crown:** `on` says where it goes. `at` is the point of the picture that lands there. `head` is how wide a head it is painted for: a bigger number makes the crown smaller. `behind` is a line from left to right: what is on that side of it goes behind the head.
- **Arms:** a point in the middle of the cuff, a point in the middle of the hand, and the width of the glove, all on the left picture.
- **Mantle:** the middle of the collar, or the point between the wings, and how wide the shoulders are.
- **Tail:** the middle of the root.

**A picture without a line still works.** It gets the usual measurements, so paint it in the usual place (256 x 256):

| Part | The usual place |
| :--- | :--- |
| Eyes | Left eye in the middle at `73, 138`, 68 wide. The right eye is its mirror image. |
| Crown | A closed band, straight from the front, lower edge at `128, 190`, for a head 160 wide. |
| Arms | Left picture, hanging down: cuff at `128, 62`, hand at `128, 178`, 100 wide. The right picture is its mirror image. |
| Mantle | Middle of the collar at `128, 60`, for shoulders 150 wide. |
| Tail | Root on the right at `222, 122`. |

A ring that shows its back, loose horns, wings or a tilted crown needs a line of its own to look right.

**Look at it on all seven bodies**, together with eyes, and facing both ways, before it goes in. The face in the round pictures of Team and Collection is centred by `FACES` in `apps/web/src/screens/CreatureLook.tsx`.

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
   - Unit tests (`creatureFit.test.tsx`, `CreatureLayers.test.tsx`, `CreatureSprite.test.tsx`, `tokens.test.ts`) verify that every part picture is measured, where each part lands, layer z-ordering, left/right arm paths, fallback behavior, left-facing mirroring, and `image-rendering: auto` rendering.

---

## 4. EX Shine and Movement (`D-26`)

- **EX Gene Visual Effect (Zero Extra Drawn Assets):** Per `D-26`, EX versions of skills are rendered **programmatically in the browser** on the specific EX part layer (golden silhouette drop-shadow gleam + sparkle overlay at `z = 50`) so every EX gene is visibly distinct without multiplying drawing work by 2×.
- **The paper puppet:** a creature moves by moving its painted pieces, like a paper puppet. No extra picture is drawn and no picture is changed. This goes further than the first plan ([`docs/decisions/2026-12-27-simple-battle-animation.md`](../decisions/2026-12-27-simple-battle-animation.md): one small bob and a shake). Decision: [`docs/decisions/2026-12-29-creatures-move-like-paper-puppets.md`](../decisions/2026-12-29-creatures-move-like-paper-puppets.md). One word in `movement.ts` takes it back. The code is in `apps/web/src/ui-kit/puppet/`.

  | File | What is in it |
  | --- | --- |
  | `bodyJoints.ts` | Per body: where the arms and the head turn, which piece of the painting they are, and its nature (heavy, floating, tense) |
  | `bones.ts` | Which picture hangs on which bone, and in what order |
  | `idle.ts` | Standing still: breathing, swaying, blinking, floating |
  | `moves.ts` | Every pose and act: attacks, helping skills, being hit, resting, falling, winning |
  | `movement.ts` | The one switch: limbs that move by themselves, which is the rule, or a creature in one piece |
  | `Puppet.tsx` | Draws the bones and plays the acts |
  | `screens/fightMoves.ts` | Turns what happens in a fight into an act for each creature |

  - **Bones:** the body, head, left arm, right arm, mantle and tail turn around their own point. The crown and the eyes sit on the head. A glove sits on the painted arm, so the two always turn together.
  - **The body stays one picture.** The browser shows it four times, each time cut to one piece (trunk, head, two arms). Around a shoulder both pieces show the same round spot, so there is no gap when an arm turns.
  - **Where:** in fights everything plays. Home, Team and the other pages only have standing still. Small round portraits do not move.
  - **Which way:** on a laptop the teams face each other left and right. On a phone they stand in rows, one above the other, so there the body goes up, down or across to whoever it hits, and whoever is hit is pushed away from it. `useFightAnchors` in `screens/FightStage.tsx` measures this on the stage, and tells the painted effects who is a foe. Never work out a side from left and right.
  - **When:** the body hits at `impactMs` of the skill effect, the moment the number and the shake come. The turn never waits for the body, so a fight takes as long as before. Only quick blows may swing back a little (up to 0.22 seconds) after their turn is over. Only the end of a fight waits 1 second (`screens/lastLook.ts`), so the last fall and the jump of the winners can be seen. A press skips it.
  - **Only `transform`, `scale`, `rotate`, `translate` and `opacity` move.** Light is a filter in three places: the flash of a hit, the grey of a beaten creature, and the short highlight for reduced motion. Standing still is a script animation and not CSS, because React listens to every round of a CSS animation and the page would wake up all the time.
  - **Off screen** nothing moves. With **reduced motion** nothing moves either: whoever acts or is hit only lights up for a moment.

- **How a new part gets its movement:** by itself. The slot decides the bone and the kind of effect decides the act, never the name of the skill. Check three things:
  1. *Arms* need two files, `-left.png` and `-right.png`. One picture for both arms lies flat and does not turn.
  2. *A mantle that hangs on the back and not on the neck* (wings, a shell) needs its place in `creatureFit.ts`, as for standing still. It turns around that place.
  3. *Eyes that cover more than the eyes* (a mask, a visor, a glow) get `mask: true` in `creatureFit.ts`. They do not blink, because a mask that is squeezed looks broken.

- **How a new body gets its joints:** add it to `BODY_JOINTS` and `NATURES` in `bodyJoints.ts`, in the points of the 512 picture. `pin` is where a limb turns, `cut` is the outline of its piece, and `round` is the spot around the pin that both pieces show. Then look at it with the arms at their furthest (`within` in `moves.ts` has the limits). If something is doubled or missing, make the outline tighter or lower `reach`.
