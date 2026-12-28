# Feature Screens (`apps/web/src/screens/`)

**Shared Folder (`D-48`):**
- Feature owners (Kristian, Justin, Jason) build **plain working screens** using Jasper's shared pieces from `apps/web/src/ui-kit/` — displaying state and sending player choices only (never putting game math inside screens!).
- After a feature PR merges, open an issue labelled `owner: jasper` for **Jasper** to style the screen in a clean separate pass.

**Pages load when they are needed.** Each page in the menu is a piece of code of its own: `SCREENS` in `Game.tsx` names them, and `apps/web/src/loading/` fetches the likely next ones early, tries again when the internet is gone, and opens a new version of the site at a calm moment. So the first page (`HomeScreen.tsx`) imports nothing from another page: what two pages share goes in a small file of its own.
