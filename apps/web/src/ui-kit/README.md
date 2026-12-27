# Shared Starter UI Kit & Theme (`apps/web/src/ui-kit/`)

**Owner:** Jasper (`@AcidTCell`)

Shared screen pieces (page frame, cards, buttons, badges, stat bars, creature layer display, and color tokens) that Kristian, Justin, and Jason use to build plain working screens (`D-48`). Only Jasper changes visual styling here.

Look: Artsy #3 "Daylight Shrine & Stone" base skin (`D-82`), crisp pixel-art creatures (`D-83`). Specs: `docs/design/screens.md`, `docs/design/art-rig.md`.

## How to use it

Import everything from the folder, never from single files:

```tsx
import { ThemeStyles, AppShell, PageFrame, NavBar, Card, Button, Badge, StatBar, CreatureLayers } from "../ui-kit";
```

Mount `<ThemeStyles />` once at the top of the app. The whole signed-in app sits inside `AppShell` (see `App.tsx`):

```tsx
<AppShell
  activeId={destination}              // "tasks" | "feed" | "world" | "team" | "pvp" | "notifications" | "profile"
  onNavigate={setDestination}         // menu, bell and profile chip all call this with a destination id
  status={{ energy, resetInMs, totalLevel, unreadCount, displayName }}  // from the server; any missing one shows "—"
>
  {screenFor(destination)}
</AppShell>
```

Wiring live data later means filling `status` from the server and swapping `screenFor`; the frame itself does not change. Pieces can also be used one by one:

```tsx
<PageFrame
  title="Tasks"
  status={<Badge tone="energy">Energy 40</Badge>}
  nav={<NavBar activeId="tasks" onSelect={goTo} />}
>
  <Card title="Running">
    <StatBar label="Running XP" value={xp} max={nextLevelXp} tone="xp" />
    <Button variant="primary" onClick={tick}>Tick</Button>
  </Card>
</PageFrame>
```

| Piece | What it is for |
|---|---|
| `AppShell` | The app frame: skip link, header with `StatusBar`, the menu with pixel icons (`APP_MENU`), main area. `focusMode` and `title` pass through. |
| `StatusBar` | Header strip: Energy and reset countdown, Total Level, notifications bell with unread count (99+ cap), profile chip. Shows only what it is given. |
| `PixelIcon` | 12×12 pixel icons (`tasks`, `feed`, `world`, `team`, `pvp`, `bell`, `check`) drawn at 1×, 2× or 3×. Decorative: always pair with a text label. |
| `PageFrame` | Every screen's outer frame: header, navigation, main area. `focusMode` hides the navigation (battle, PvP draft). |
| `NavBar` | The five destinations (`PRIMARY_DESTINATIONS`). Bottom dock on phone, top bar on tablet, left sidebar on laptop. |
| `Card` | A panel. Give it a `title` to make it a labelled section. Tones: `parchment`, `stone`, `highlight`. |
| `Button` | Variants: `primary`, `secondary`, `danger`, `ghost`. At least 44×44px to tap. |
| `Badge` | Small pill. Tones: `neutral`, `energy`, `level`, `success`, `danger`, `info`, `locked`, `ex`. |
| `StatBar` | XP, Energy, HP bars. Shows numbers you pass in; it never calculates game numbers. |
| `SkillLevelsPanel` | Total Level plus each skill's level and XP bar (Home & Tasks, Profile). Pass the server's `{ totalLevel, skills }`, or `undefined` while it loads. |
| `TotalLevelBadge` | Standalone Total Level pill for custom slots without `StatusBar` (`StatusBar` already renders the header Total Level pill). |
| `SkillLevelRow` | One skill's name, level and XP bar. `xpForNextLevel: null` shows it as max level. |
| `DEMO_SKILL_LEVELS` | Preview-only stand-in data for the levels pieces. Never in a live screen. |
| `TasksHome` | The Home & Tasks screen (`#87`): Today strip (Energy earned and left, reset countdown, Total Level), Daily / Weekly / Monthly / Quests tabs, tasks grouped under each skill with its level bar, a pixel tick box per task, soft-lock banner. Pass the server's `{ today, skills, tasks }` as `view` (or `undefined` while loading) and `onTick`. Remembers its own tab. |
| `TasksBoard` | Same screen with the open tab controlled by the parent (`tab`, `onTabChange`). |
| `CreatureLayers` | Stacks a class body and part images at whole-pixel socket positions, zoomed 1× to 4×. `ex: true` adds the EX gleam (`D-26`). |
| `tokens.ts` | Colours, spacing, fonts, breakpoints. The only place these values live. |

## Rules for screen builders

- Do not add colours, fonts or layout styles in screens. Use these pieces as they are; Jasper styles each screen afterwards (`D-48`).
- Need a piece that is not here? Open an issue labelled `owner: jasper` instead of making your own.
- Screens only show state and send choices. No game maths inside screens or these pieces.
