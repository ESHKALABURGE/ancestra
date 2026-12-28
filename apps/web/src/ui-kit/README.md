# Shared Daylight Shrine UI Kit & VFX (`apps/web/src/ui-kit/`)

**Owner:** Jasper (`@AcidTCell`)

Shared screen pieces (page frame, carved timber nav, parchment cards, tactile buttons, badges, stat bars, creature rig & avatar, 6-element battle VFX engine, mystery skill cards, region modifier banners, modals, form inputs, and color tokens) that all screens share (`D-48`). Only Jasper changes visual styling here.

Look: Artsy #3 **"Daylight Shrine"** (`D-82`) with non-16-bit **Cartoon Cel-Shaded creatures** (`#523`, amending `D-83`). Specs: `docs/design/screens.md`, `docs/design/art-rig.md`.

## How to use it

Import everything from the folder, never from single files:

```tsx
import {
  ThemeStyles,
  AppShell,
  PageFrame,
  NavBar,
  Card,
  Button,
  Badge,
  ClassBadge,
  StatBar,
  CreatureLayers,
  CreatureSprite,
  CreatureAvatar,
  SkillVfx,
  MysterySkillCard,
  RegionModifierBanner,
  RpgModal,
  HowToPlayGuide,
  RpgInput,
  RpgSelect,
  RpgTextarea,
} from "../ui-kit";
```

Mount `<ThemeStyles />` once at the top of the app. Native `input`, `select`, `textarea`, `fieldset`, and `legend` elements inside `.anc-frame`, `.anc-app`, or `.anc-page` automatically receive Daylight Shrine parchment styling.

A picture or a song of `public/assets` is always called by its own name, such as `/assets/ui/hero-shrine.png`, and goes through `picture()` where it reaches the page (`src`, `href` or `url(...)`): `<img src={picture(name)} />`. On the published site that gives the small copy, which a browser keeps.

| Piece | What it is for |
|---|---|
| `AppShell` | Signed-in app frame: skip link, carved-timber header with `StatusBar`, 5-destination menu with pixel icons (`APP_MENU`), main area. `focusMode` hides navigation during battle/draft. On phone the header and dock stay on screen and only the main area scrolls; World (`FEATURED_DESTINATION`) is the raised centre button. |
| `StatusBar` | Header HUD strip: Energy and reset countdown, Total Level, compact `SoundToggleButton`, How to Play `?` / `Guide` button, notifications bell with unread count (`99+` cap), profile chip. On phone: compact single-line strip showing Energy, countdown, Total Level (`Lv`), sound toggle, `?` guide button, bell, and avatar. |
| `PixelIcon` | Crisp 12×12 pixel icons (`tasks`, `feed`, `world`, `team`, `pvp`, `energy`, `bell`, all 6 classes + `wanderyn`, 5 body parts, `mystery`, `sparkle`, `region`, `close`) at 1×, 2×, or 3×. |
| `PageFrame` | Every screen's outer frame: header, navigation, main area. |
| `NavBar` | The five destinations (`PRIMARY_DESTINATIONS`). Timber bottom dock on phone, top bar on tablet, left sidebar on laptop. An item with `featured: true` becomes the raised centre button on phone. |
| `Card` | Parchment / stone / gilded highlight panel. Give it a `title` to make it a labelled section. |
| `Button` | Chunky tactile 16-bit buttons (`primary`, `secondary`, `danger`, `ghost`). At least 44×44px tap target. |
| `Badge` | Small pill (`neutral`, `energy`, `level`, `success`, `danger`, `info`, `locked`, `ex`). |
| `ClassBadge` | Elemental pill badges for the First Six (`emberoth`, `gravorn`, `thalune`, `zephyrn`, `noctharn`, `briaroth`) + `wanderyn`, with matching 12×12 pixel emblems & WCAG AA lore colors. |
| `StatBar` | Pixel-notched XP, Energy, HP progress bars. Display-only. |
| `SkillLevelsPanel` | Total Level plus each real-life skill's level and XP bar (`TotalLevelBadge`, `SkillLevelRow`, `DEMO_SKILL_LEVELS`). |
| `ProfilePanel` / `DisputedPanel` | Profile screen body (`#123`, screens.md §4 screen 11): timber name plaque, cosmetic Disputed % with its count and "for show" note (`D-12`, honesty.md §2; no percentage, never 0%, when nothing is counted), lifetime wins / losses / captures, read-only daily reset time, skill levels, and Sign out on your own profile only. `DEMO_PROFILE` is preview-only stand-in data. |
| `CreatureLayers` | Low-level compositor stacking HD cel-shaded layers with smooth calibrated coordinates, `animate` (`"idle" \| "hit" \| "attack" \| "none"`), `facing`, and EX gleam + sparkle overlay (`D-26`, `#523`). |
| `CreatureSprite` | High-level 96-unit logical layered creature sprite resolving `512×512` cel-shaded class bodies and `256×256` parts (including split `armLeft`/`armRight` gauntlets with unsplit fallback and `mantleBack` behind body) each at the place `creatureFit.ts` works out for it (`#39`, `#207`, `#523`). |
| `CreatureAvatar` | Compact framed shrine portrait badge wrapping `CreatureSprite` (`sm`, `md`, `lg`, `active`, `defeated`, `hasEx`). |
| `SkillVfx` | Clean, smooth Cartoon Cel-Shaded SVG + CSS battle impact overlay keyed strictly to the 13 generic battle effects in `docs/design/battle.md` section 7.1 (`resolvePrimaryBattleEffect`), with subtle class accent tinting on damage effects and `rare`/`ex` flare (`#537`, `#207`). |
| `SkillCard` / `MysteryBattleCard` | Collectible 16-bit Daylight Shrine skill card with full root-class elemental skins, top-right `ClassEmblemIcon` medallions, scannable `SkillMetricIcon` badge trays (`metrics` + `targetLabel`), Rare crest, EX golden double-border shimmer, pixel art window (`skillCardArtSrc`), 3D pointer-tracking micro-tilt, dynamic specular foil glint, pure-CSS sibling hand fan-spread, press-squish, audio hooks (`onCardHover`, `onCardPress`, `registerSkillCardAudioHooks`), `prefers-reduced-motion` accessibility, and mystic `?` mode (`#39`, `#467`, `#481`). |
| `MysterySkillCard` | Iconic 16-bit dark-plum & gilded `"?"` card for undiscovered skills in Battle, PvP Draft, and Collection (`#196`, `D-75`). |
| `RegionModifierBanner` | Ornate Daylight Shrine plaque announcing active region class modifiers (`#196`, `D-76`). |
| `NotificationsPane` / `NotificationsDrawer` | Objections, replies and challenges, newest first, unread highlighted, "Mark all read" (`#122`, `D-13`). The drawer slides from the right on laptop and up from the bottom on phone. Shows only what the server sends: which items are unread is the server's. What is given as `children` stays in sight under the list. |
| `ChallengeAlert` | "You have been challenged" banner pinned over any screen (top right on laptop, above the dock on phone, or above the buttons a page has there). Counts the last minute in seconds and is read out once. |
| `CallAlert` | What `ChallengeAlert` is made of, for anything in PvP that waits for the player: an offer, a pick, a turn. `small` is one button that stays in sight. Mounted once in `Game.tsx` by `screens/ChallengeCall.tsx`. |
| `ErrorPage` / `ErrorPageView` | Full-screen cracked-shrine error page (`#510`). `audience="testing"` shows a short `reason` and a **Copy details** button (copies `details`, falls back to `reason`; if the clipboard refuses, the details appear in a box to copy by hand). `audience="player"` only says something went wrong and we'll get back to them, and never shows the reason. Optional `onReload`; `includeThemeStyles` when the error is caught above `<ThemeStyles />`. Catching the error and picking the audience is Kristian's side. |
| `RpgModal` | Carved-timber & parchment accessible modal dialog (`role="dialog"`, Escape & backdrop dismissal). |
| `HowToPlayGuide` | Zero-scroll Daylight Shrine "Traveler's Field Guide" modal with 3 beginner tabs (`Your day`, `Fights`, `Creatures`), a picture and one short line for each tip, ARIA dialog/tab semantics, Escape/backdrop close, and Class Advantage Circle (`#526`). |
| `RpgInput` / `RpgSelect` / `RpgTextarea` / `RpgField` | Recessed parchment form controls with labels, hints, and `role="alert"` error messaging. |
| `audio/` (`SoundToggleButton`, `ancestraAudio`, `playCardHover`, `playCardSelect`, `useAmbientScene`, `playTurnStart`, `playTargetLock`, `playCountdownTick`, `playBattleOutcome`, `playCapturePulse`) | Zero-dependency procedural Web Audio synthesizer with warm lowpass + limiter bus, persistent `localStorage` mute/volume/ambient state, pentatonic card hover foley, 7 elemental class select signatures + EX shimmer, mystery `?` inspect chime, toggleable biome & PvP Colosseum ambient beds, and PvE/PvP turn/target/timer/outcome/capture cues (`#480`). |
| `audio/` (`playMove`, `playHurt`, `playFall`, `playFightSound`, `playMoment`) | The sounds of a fight and of the big moments, made by code (`synth.ts`) and played on the same bus, so mute and volume count. `skillSound.ts` builds the sound of a skill from its class, its body part, what it does and its id: a new skill has one without anybody adding it. `vfxHitTimes` says when each hit lands. |
| `creatureRegistry.ts` | `CREATURE_Z_ORDER`, `CREATURE_SOCKETS`, `CLASS_META`, `PART_SLOT_META`, `buildCreatureLayers`, and asset path resolvers. |
| `creatureFit.ts` | Where a part goes on a body: the measurements of each body (`BODY_FIT`) and of each part picture (`PART_FIT`), and `fitPart`, which brings them together. A new part picture gets one line here ([art-rig.md §2.3](../../../../docs/design/art-rig.md)). |
| `looks.ts` / `look.ts` | The two looks, cream parchment and dark leather: the colour roles and their values in each, and which one this browser shows (see "Dark and cream" below). |
| `tokens.ts` | Colours, spacing, fonts (`Cinzel`, `Silkscreen`, `Nunito`), breakpoints, and CSS custom property generator. |

## Dark and cream

Every screen comes in two looks. A phone starts in the dark one and anything wider in the cream one, until somebody chooses in Profile. The choice stays on the device (`localStorage`, `ancestra.look`), never on the server.

A stylesheet says what a colour is for, never which one it is. The roles are in `looks.ts`, as `--anc-<role>`:

- **Panel:** use the class `anc-pn`, `anc-card` or `anc-sheet`. For a surface of your own: `background: var(--anc-grain), var(--anc-paper)` with `background-blend-mode: var(--anc-grain-mix)`, so the grain shows on leather too.
- **Words on it:** `text`, `heading`, `quiet`; `link` for small words to press. On something raised or chosen, set `--anc-quiet: var(--anc-quiet-raised)`.
- **On a panel:** `field` for a quiet area, `input` to type in, `plate` with `plate-edge` to press, `chosen`, `done`, `raised`, `sunk` for an empty place, `line` between things.
- **Meaning:** `good`, `bad`, `alarm` for numbers and refusals, `bolt` for energy, `win` and `award` for gold.
- **What stays the same in both looks uses the tokens:** wood, gold buttons, skill cards, fights, the map and the round cream buttons in the top bar.

`looks.test.tsx` checks that words can be read on their surface in both looks (4.5:1, signs and large numbers 3:1). Add a new pair there.

## Rules for screen builders

- Import shared pieces from `../ui-kit` only.
- Screens only show server state and send choices. No game maths inside screens or UI-kit pieces.
