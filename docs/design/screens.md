# Version 1 Screens, Devices & Navigation (`docs/design/screens.md`)

**Owner:** Jasper (`@AcidTCell`) — per `D-48`, only Jasper designs how the game looks. Kristian, Justin, and Jason build plain working screens from Jasper's shared Starter UI Kit (`apps/web/src/ui-kit/`, `#38`), and Jasper styles them in dedicated web + mobile passes.

---

## 1. Target Devices (`D-82` — Settles `#167`)

- **Version 1 must work and look finished on BOTH laptop (web) and phone (mobile).**
- **Build & QA order:** Every feature is built and verified on **laptop (web) first**, then refined and verified on **phone (mobile)** right after, tracked as separate Web and Mobile cards (`#86/#169`, `#90/#170`, `#95/#171`, `#111/#172`, `#117/#173`, `#124/#174`, `#131/#175`, `#134/#176`), culminating in the laptop playtest (`#168`) followed by the iPhone playtest (`#142`).
- **One codebase (`apps/web/`):** Responsive React layout adapts cleanly between desktop/laptop viewports (`>= 1024px`) and phone viewports (`375px–430px`) using shared components from `apps/web/src/ui-kit/`.

---

## 2. Visual Direction — MVP V1 Base Skin (`D-82` — Settles `#85`)

- **Approved MVP V1 Aesthetic:** **Artsy Option #3 ("Daylight Shrine & Stone")** — warm sunlit parchment/stone panels, crisp dark-ink borders, tactile pressable buttons, and bespoke retro/fantasy RPG iconography.
- **Two looks:** every screen comes in **cream** (parchment, as above) and in **dark** (dark brown leather with the same wood, metal and gold). Until a player chooses, a phone is dark and anything wider than the tablet breakpoint is cream. **Look** in Profile changes it at once. The choice is kept on the device, not in the database. Skill cards, fights, the map and gold buttons are the same in both. Which colour role to use is in the [UI-kit README](../../apps/web/src/ui-kit/README.md#dark-and-cream).
- **Four lights:** morning (from 5), day (from 9), evening (from 17) and night (from 20) fall over the map, over the painting behind a page and behind a wild fight. The hour is the server's time in the player's own time zone. It is only light: no rule asks for it, and it never falls on a panel, a card or a creature. Underground there is one steady light, and the PvP arena looks the same to both players. The code is `apps/web/src/screens/dayLight.ts`.
- **Lore Adaptation Rule (Agreed in Pitch Huddle 01):** This look serves as our **MVP V1 base skin** so engineering and UI-kit work (`#38`, `#86`, `#169`) start immediately without waiting. Once Jason and Jasper lock the final world lore, colors, frame ornaments, and icon motifs iterate cleanly via theme tokens in `apps/web/src/ui-kit/`.
- **Does NOT involve (Out of Scope for `#85`):** Final world lore naming, creature art layers (`#27`/`#26`), or final economy payout numbers (`#37`).

---

## 3. Navigation Shell (5 Primary Destinations)

The game opens on **Home**: the team in its place, what was ticked today, and the **Explore** button that leads into the world. Without energy for a single step that button says **Earn energy** and leads to the tasks, and so does the notice on the map. Every other page has a house button at the top left that leads back to it.

From there players move through **5 primary destinations** (plus top-right quick badges for **Profile** and **Notifications**):

| # | Destination | Primary Purpose |
| :---: | :--- | :--- |
| **1** | **Tasks** | Tick off daily/weekly/monthly real-world tasks, track XP & Energy earned today, view Quests |
| **2** | **Feed** | Shared honesty activity feed (`D-11`), open objections/replies, notifications inbox (`D-13`) |
| **3** | **World** | Overworld region selector, active 2D tile map, arrow movement, paid fast travel, boss tile entry |
| **4** | **Team** | Creature collection, active 1–3 creature battle team picker, gene/EX viewer, breeding (`D-20`) |
| **5** | **PvP** | Live 1v1–3v3 PvP challenges, energy wager haggling, draft lobby, and 4-player Tournament bracket |

### How Players Move Between Screens
- **On Laptop (Web — Primary Build & QA View):**
  - Persistent **left sidebar** (or sleek top navigation bar at medium widths) showing the 5 primary destinations (**Tasks, Feed, World, Team, PvP**), with a compact top header bar displaying:
    - Current **Daily Energy** balance + countdown to the player's personal daily reset time,
    - **Total Level** pill,
    - **Notifications bell** (with unread objection/reply badge -> opens Notifications drawer/view),
    - **Profile chip** (opens Profile screen showing skill levels & cosmetic Disputed % per `D-12`).
- **On Phone (Mobile — Touch-First View):**
  - Persistent **5-tab bottom dock** (`Tasks · Feed · World · Team · PvP`, with **World** centered as the signature adventure button; minimum `44×44px` tap targets).
  - Compact top status strip with **Daily Energy**, **Notifications bell**, and **Profile avatar**.
  - **Focus Mode (Active Battle / Live PvP Draft):** Bottom navigation hides during an active battle so full thumb space goes to creature sprites, turn-order strip, skill buttons, and target selection.

---

## 4. Complete V1 Screen Inventory (What Lives on Each Screen)

| Screen | Owner (Plain -> Styled) | Core Elements Required on Screen | How You Get There |
| :--- | :--- | :--- | :--- |
| **1. Sign-In & Account Setup** | Kristian -> Jasper | Login/signup, display name, one-time **personal daily reset time / timezone** selection at account creation. | Direct URL when logged out. |
| **2. Home & Tasks** | Jasper (`#87`, `#89`, `#90`/`#170`) | Today's Energy earned & remaining balance; personal daily reset countdown; 6 real-life skills (Running, Tennis, Golf, Survival, Cooking, and Strength, which is still proposed: `docs/decisions/2026-12-28-six-skills-and-three-month-goals.md`) with daily/weekly/monthly tick-box tasks (`D-05`, `D-52`); skill Lv 1–99 progress bars (`D-60`) & Total Level; One-time Quests tab (`D-37`); soft-lock warning banner if removing a task drops below an unlock (`D-14`); the **skill map**, on which every player can also look at the levels, XP and reached places of the others (never at what they logged), and on which covered paths stand for skills that do not exist yet: one fewer for each skill that is added. | **Home** is the first screen and the house button at the top left; **Tasks** is in the primary nav, and behind the medals on Home. |
| **3. Shared Feed & Notifications** | Kristian/Jasper (`#122`, `#90`/`#170`) | Chronological feed of all four players' ticked tasks (`D-11`); button to **Object** with reason, logger **Reply**, objector **Withdraw**, logger **Remove entry** (shows Energy rollback/owed warning if spent); dedicated **Notifications** tab/pane highlighting unread objections & replies on login (`D-13`). One shelf of round buttons chooses the player, the real-life skill, only entries with a photo, and the order; the server does the choosing, and older days load on the way down. An entry holds up to two photos. The cup opens **Family records**: who holds the most of ten things, never who has least. | Primary nav **Feed** or top-bar **Notifications bell**. |
| **4. World Map (Region Selector)** | Kristian -> Jasper (`#95`/`#171`) | 3-layer hierarchy view (*Universe -> Region -> 9-Map 3×3 grid*); shows unlocked vs. locked regions, region theme/modifier badge, level requirement / boss gate progress, and **Paid Fast Travel** jump button to any already-visited map (displaying exact Energy cost before confirming). | Primary nav **World** -> *Regions* toggle or map exit. |
| **5. Active Region / Tile Map** | Kristian -> Jasper (`#95`/`#171`) | 2D tile grid viewport centered on the player (readable camera window on phone; wider view on laptop); **arrow keys / WASD on laptop**, **on-screen D-pad on phone**; live Energy balance + step cost indicator; boss tile challenge button (shows Energy entry cost before entering); quick button back to World Map or Fast Travel. | Primary nav **World** (opens directly into current map). |
| **6. Battle & Capture** | Justin -> Jasper (`#111`/`#172`) | 1v1 up to 3v3 side-by-side Cartoon Cel-Shaded creature arena (`512x512` class bodies + `256x256` modular parts, `#523`; `D-15`, `D-45`) with subtle battle idle animation; **always-visible live upcoming Turn Order bar** (updates immediately on Speed buffs/debuffs per `D-61`); player's active creature's **5 skill buttons** (manual move + manual target selection every turn, `D-16`); **`?` indicator on opponent skills** the player has not yet discovered; **Run Away** button (displays extra Energy cost to stay on tile vs. losing and returning to entrance); post-win **Capture Roll modal** (option to spend extra Energy to boost hidden odds, `D-19`, plus EX gene XP gain notification). | Triggered automatically by wild encounter, Boss tile challenge, or Live PvP match start. |
| **7. Collection & Team Builder** | Justin -> Jasper (`#111`/`#172`) | Filterable roster of all owned creatures (class, purity %, 5 genes/skills, rarity tier, EX progress/badge); drag/tap **Active Team selector (1–3 slots)**; tap any creature for full **Creature Detail drawer** (layered Cartoon Cel-Shaded creature sprite with `512x512` class body + `256x256` modular parts, `#523`; class bonus, all 5 genes & EX descriptions). **Skills** shows each skill once, in its normal or its EX version, with how many of your creatures have it. | Primary nav **Team** (default sub-tab: *Roster & Team*). |
| **8. Breeding Lab** | Justin -> Jasper (`#117`/`#173`) | Pick 2 parent creatures; live **50/50 gene inheritance preview** + mutation chance notice (`D-64`, noting increased mutation risk on repeated breeds) + exact Energy cost + egg hatch timer display; locked cleanly with required Total Level message if not yet unlocked (`D-14`). | Primary nav **Team** -> *Breeding* sub-tab. |
| **9. Live PvP Lobby & Draft** | Justin -> Jasper (`#131`/`#175`) | List of online/all 3 friends; **Challenge modal** (team size 1v1–3v3 + **Energy wager haggling** counter-offer flow until both accept); live **Draft screen** with 30-second turn timer (`D-72`/`D-73`); launches straight into Battle screen once draft locks. | Primary nav **PvP** (default sub-tab: *Challenges*). |
| **10. Tournament** | Justin -> Jasper (`#134`/`#176`) | 4-player bracket / round-robin standings, next scheduled match button, past match results, and trophy/winner banner. | Primary nav **PvP** -> *Tournament* sub-tab. |
| **11. Profile** | Jasper (`#123`, `#124`/`#174`) | Player display name, Total Level, all 6 skill levels & XP progress, **cosmetic Disputed %** (`D-12`), lifetime win/capture stats, personal daily reset time (read-only after signup), the **Look** switch (dark or cream, for this device), a button to the **Family records**, and Sign Out button. | Top-bar **Profile chip/avatar** (accessible from every screen). |

### Fights on a Phone

- Creatures of every class are about equally tall, so no small one is lost. A laptop keeps the sizes of the story.
- A boss stands in front, bottom right, with its two helpers behind it, side by side and the same size.
- A card has one dot for a skill on one creature and three for a skill on all: red for enemies, green for its own side. A laptop shows them too.
- A phone on its side asks to be turned upright.

### Moments Over the Screens

A win, a catch, a creature that gets away, an egg that hatches, a level, something that opens, a skill that turns EX, a new skill, a boss beaten for the first time, a match and a tournament each get a moment (`apps/web/src/screens/moments/`).

- **Small** (a discovery, a level): a sign at the top for a second or so. It takes no taps.
- **Medium** (a win, a try to catch, a match) and **big** (hatching, EX, a boss, what opens, the tournament): over the whole screen. A tap ends it, and with it the others of the same fight that still wait. What opens is told after it anyway, and goes with a tap of its own.
- They come one at a time. During a fight only small ones are shown, the others wait for its end.
- Each kind is long the first three times in a browser, then short. A second one of its kind in the same line is short too. An ordinary win is then only light over the result.
- Everything a moment is about is on the page behind it too. Somebody who wants no motion sees one still picture.
