# Pure Game Rules (`packages/game-rules/`)

**Primary Owner:** Justin (`@justincimafranca10`) for battles, capture, breeding, EX & wagers; Jasper for XP/energy calculation; Kristian for movement/soft-lock rules.

100% pure, deterministic TypeScript game math with **zero web UI code and zero database code** (`CLAUDE.md`, `D-53`). Everything here is unit-tested with Vitest and imported authoritatively by the Convex server so the browser can never fake results and our game rules stay completely vendor-independent.
