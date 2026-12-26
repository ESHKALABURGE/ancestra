# Convex Backend (`convex/`)

**Owner:** Kristian (`@kristiankintanar`)

Authoritative server code powered by **Convex Free** (`D-53`):
- Database schema & player saves
- Sign-in / authentication (Convex Auth)
- Server-only game mutations importing `packages/game-rules/` (XP, energy, battles, capture rolls, breeding, wagers)
- Automatic real-time updates across players
- Scheduled server timers (`ctx.scheduler.runAfter`) for live PvP turn timeouts (`D-34`), breeding hatch timers (`D-27`), and each player's own daily reset (`D-78`).
