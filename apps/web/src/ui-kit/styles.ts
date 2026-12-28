// One stylesheet for the whole kit, built from tokens.ts. Mounted once by <ThemeStyles />.
// Aesthetic: Artsy Option #3 "Daylight Shrine — Sunlit 16-Bit Pixel RPG" (D-82, D-83).
// Class names all start with `anc-` so they never collide with screen code.
import { breakpoints, cssVariables } from "./tokens";

const rootVars = Object.entries(cssVariables())
  .map(([k, v]) => `  ${k}: ${v};`)
  .join("\n");

const ink = "var(--anc-color-ink)";

/** Widest phone viewport: just under the tablet breakpoint (screens.md §1: phones are 375–430px). */
export const PHONE_MAX_WIDTH = `${breakpoints.tablet - 0.02}px`;

/** Visually hidden but still read by screen readers. */
const srOnly = "position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;";

/** Full-arena AAA battle VFX choreography, fighter lunge/recoil, screen shake, and floating RPG combat numbers (#565). */
export const vfxChoreographyCss = `
.anc-vfx {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  max-width: none !important;
  max-height: none !important;
  min-height: 0 !important;
  pointer-events: none !important;
  overflow: visible !important;
}
.anc-vfx-canvas {
  display: block;
  image-rendering: auto;
}
.anc-b-arena__vfx,
.anc-pm-arena__vfx {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 22;
  overflow: visible;
}

/* Attacker forward lunge toward opposing side (1.65x cinematic pace) */
.anc-b-figure--casting.anc-b-figure--player .anc-b-figure__sprite-wrap,
.anc-pm-figure--casting.anc-pm-figure--yours .anc-pm-figure__sprite-wrap {
  animation: anc-cast-lunge-right 1480ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.anc-b-figure--casting.anc-b-figure--wild .anc-b-figure__sprite-wrap,
.anc-pm-figure--casting.anc-pm-figure--theirs .anc-pm-figure__sprite-wrap {
  animation: anc-cast-lunge-left 1480ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

/* Target hit-stop flash + recoil knockback */
.anc-b-figure--hit-impact.anc-b-figure--wild .anc-b-figure__sprite-wrap,
.anc-pm-figure--hit-impact.anc-pm-figure--theirs .anc-pm-figure__sprite-wrap {
  animation: anc-hit-recoil-right 920ms cubic-bezier(0.18, 0.9, 0.3, 1) var(--anc-hit-delay, 260ms) both;
}
.anc-b-figure--hit-impact.anc-b-figure--player .anc-b-figure__sprite-wrap,
.anc-pm-figure--hit-impact.anc-pm-figure--yours .anc-pm-figure__sprite-wrap {
  animation: anc-hit-recoil-left 920ms cubic-bezier(0.18, 0.9, 0.3, 1) var(--anc-hit-delay, 260ms) both;
}

/* Ally heal / buff gentle lift glow */
.anc-b-figure--buff-impact .anc-b-figure__sprite-wrap,
.anc-pm-figure--buff-impact .anc-pm-figure__sprite-wrap {
  animation: anc-buff-lift 1150ms cubic-bezier(0.22, 1, 0.36, 1) var(--anc-hit-delay, 180ms) both;
}

/* Subtle arena impact shake */
.anc-b-arena--shake-light,
.anc-pm-arena--shake-light {
  animation: anc-arena-shake-light 320ms ease-out var(--anc-hit-delay, 260ms) 1;
}
.anc-b-arena--shake-medium,
.anc-pm-arena--shake-medium {
  animation: anc-arena-shake-med 420ms ease-out var(--anc-hit-delay, 260ms) 1;
}
.anc-b-arena--shake-heavy,
.anc-pm-arena--shake-heavy {
  animation: anc-arena-shake-heavy 520ms ease-out var(--anc-hit-delay, 280ms) 1;
}

/* Floating RPG combat numbers anchored above struck/healed fighter */
.anc-float-pop {
  position: absolute;
  left: 50%;
  top: 6px;
  z-index: 30;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border: 2.5px solid #1E172E;
  border-radius: 8px;
  font-family: var(--anc-font-heading, "Nunito", sans-serif);
  font-size: 1.05rem;
  font-weight: 900;
  letter-spacing: -0.02em;
  white-space: nowrap;
  box-shadow: 0 3px 0 #1E172E, 0 6px 14px rgba(18, 12, 28, 0.48);
  animation: anc-float-pop 1450ms cubic-bezier(0.18, 0.94, 0.32, 1) var(--anc-hit-delay, 260ms) both;
}
.anc-float-pop--damage {
  background: linear-gradient(180deg, #FF7852 0%, #D93829 100%);
  color: #FFFDF7;
  text-shadow: 0 2px 0 #1E172E;
}
.anc-float-pop--heal {
  background: linear-gradient(180deg, #6CE88B 0%, #2E9E4F 100%);
  color: #FFFDF7;
  text-shadow: 0 2px 0 #1E172E;
}
.anc-float-pop--shield {
  background: linear-gradient(180deg, #74D8FF 0%, #2778B8 100%);
  color: #FFFDF7;
  text-shadow: 0 2px 0 #1E172E;
}
.anc-float-pop--status {
  background: linear-gradient(180deg, #FFE680 0%, #E09C28 100%);
  color: #1E172E;
  font-size: 0.82rem;
}

@keyframes anc-cast-lunge-right {
  0% { transform: translate(0, 0) scale(1); filter: drop-shadow(0 5px 4px rgba(18, 12, 28, 0.42)); }
  16% { transform: translate(-12px, 3px) scale(0.96, 1.04); filter: drop-shadow(0 0 12px rgba(255, 226, 125, 0.85)); }
  36% { transform: translate(34px, -10px) scale(1.08, 0.96); filter: drop-shadow(0 0 18px rgba(255, 232, 150, 0.95)); }
  64% { transform: translate(18px, -3px) scale(1.02); }
  100% { transform: translate(0, 0) scale(1); filter: drop-shadow(0 5px 4px rgba(18, 12, 28, 0.42)); }
}
@keyframes anc-cast-lunge-left {
  0% { transform: translate(0, 0) scale(1); filter: drop-shadow(0 5px 4px rgba(18, 12, 28, 0.42)); }
  16% { transform: translate(12px, 3px) scale(0.96, 1.04); filter: drop-shadow(0 0 12px rgba(255, 226, 125, 0.85)); }
  36% { transform: translate(-34px, -10px) scale(1.08, 0.96); filter: drop-shadow(0 0 18px rgba(255, 232, 150, 0.95)); }
  64% { transform: translate(-18px, -3px) scale(1.02); }
  100% { transform: translate(0, 0) scale(1); filter: drop-shadow(0 5px 4px rgba(18, 12, 28, 0.42)); }
}
@keyframes anc-hit-recoil-right {
  0% { transform: translate(0, 0) scale(1); filter: brightness(1); }
  14% { transform: translate(18px, -6px) scale(0.92, 1.08); filter: brightness(2.4) saturate(0.2); }
  32% { transform: translate(-8px, 2px) scale(1.04, 0.96); filter: brightness(1.4) drop-shadow(0 0 10px rgba(255, 92, 58, 0.8)); }
  54% { transform: translate(8px, -2px) scale(0.98); filter: brightness(1.1); }
  76% { transform: translate(-3px, 0) scale(1); filter: brightness(1); }
  100% { transform: translate(0, 0) scale(1); filter: brightness(1); }
}
@keyframes anc-hit-recoil-left {
  0% { transform: translate(0, 0) scale(1); filter: brightness(1); }
  14% { transform: translate(-18px, -6px) scale(0.92, 1.08); filter: brightness(2.4) saturate(0.2); }
  32% { transform: translate(8px, 2px) scale(1.04, 0.96); filter: brightness(1.4) drop-shadow(0 0 10px rgba(255, 92, 58, 0.8)); }
  54% { transform: translate(-8px, -2px) scale(0.98); filter: brightness(1.1); }
  76% { transform: translate(3px, 0) scale(1); filter: brightness(1); }
  100% { transform: translate(0, 0) scale(1); filter: brightness(1); }
}
@keyframes anc-buff-lift {
  0% { transform: translateY(0) scale(1); filter: brightness(1); }
  32% { transform: translateY(-10px) scale(1.06); filter: brightness(1.35) drop-shadow(0 0 16px rgba(120, 240, 175, 0.9)); }
  70% { transform: translateY(-4px) scale(1.02); filter: brightness(1.12); }
  100% { transform: translateY(0) scale(1); filter: brightness(1); }
}
@keyframes anc-arena-shake-light {
  0%, 100% { transform: translate(0, 0); }
  25% { transform: translate(-3px, 2px); }
  55% { transform: translate(3px, -2px); }
  80% { transform: translate(-1px, 1px); }
}
@keyframes anc-arena-shake-med {
  0%, 100% { transform: translate(0, 0); }
  20% { transform: translate(-6px, 3px); }
  45% { transform: translate(6px, -4px); }
  70% { transform: translate(-4px, 2px); }
  88% { transform: translate(2px, -1px); }
}
@keyframes anc-arena-shake-heavy {
  0%, 100% { transform: translate(0, 0); }
  16% { transform: translate(-10px, 5px); }
  34% { transform: translate(10px, -6px); }
  54% { transform: translate(-7px, 4px); }
  74% { transform: translate(5px, -3px); }
  90% { transform: translate(-2px, 1px); }
}
@keyframes anc-float-pop {
  0% { opacity: 0; transform: translate(-50%, 14px) scale(0.55); }
  18% { opacity: 1; transform: translate(-50%, -12px) scale(1.18); }
  36% { opacity: 1; transform: translate(-50%, -18px) scale(1); }
  76% { opacity: 1; transform: translate(-50%, -32px) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -48px) scale(0.92); }
}
@media (prefers-reduced-motion: reduce) {
  .anc-b-figure--casting .anc-b-figure__sprite-wrap,
  .anc-pm-figure--casting .anc-pm-figure__sprite-wrap,
  .anc-b-figure--hit-impact .anc-b-figure__sprite-wrap,
  .anc-pm-figure--hit-impact .anc-pm-figure__sprite-wrap,
  .anc-b-figure--buff-impact .anc-b-figure__sprite-wrap,
  .anc-pm-figure--buff-impact .anc-pm-figure__sprite-wrap,
  .anc-b-arena--shake-light,
  .anc-b-arena--shake-medium,
  .anc-b-arena--shake-heavy,
  .anc-pm-arena--shake-light,
  .anc-pm-arena--shake-medium,
  .anc-pm-arena--shake-heavy,
  .anc-float-pop {
    animation: none !important;
  }
}
`;

export const kitCss = `
:root {
${rootVars}
}

html, body {
  margin: 0;
  padding: 0;
  background-color: var(--anc-color-stone);
  color: ${ink};
  font-family: var(--anc-font-body);
  -webkit-font-smoothing: antialiased;
}

/* ==========================================================================
   Daylight Shrine App Frame & Courtyard Canvas
   ========================================================================== */
.anc-frame {
  box-sizing: border-box;
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto 1fr auto;
  grid-template-areas: "header" "main" "nav";
  background-color: var(--anc-color-stone);
  background-image:
    linear-gradient(90deg, rgba(107, 98, 83, 0.07) 2px, transparent 2px),
    linear-gradient(180deg, rgba(107, 98, 83, 0.07) 2px, transparent 2px),
    radial-gradient(circle at 18% 12%, rgba(251, 243, 222, 0.55) 0%, transparent 48%),
    linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 32%, var(--anc-color-stone-tile) 100%);
  background-size: 48px 48px, 48px 48px, 100% 100%, 100% 100%;
  color: ${ink};
  font-family: var(--anc-font-body);
  line-height: 1.45;
}
.anc-frame *, .anc-frame *::before, .anc-frame *::after { box-sizing: border-box; }

.anc-frame__header {
  grid-area: header;
  position: relative;
  z-index: 5;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 18%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-parchment-light);
  border-bottom: 2px solid ${ink};
  box-shadow:
    inset 0 2px 0 rgba(255, 225, 125, 0.28),
    inset 0 -3px 0 var(--anc-color-sunlight),
    0 3px 0 var(--anc-color-stone-shadow);
}
.anc-frame__title {
  margin: 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--anc-font-heading);
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--anc-color-parchment-light);
  text-shadow: 0 2px 0 ${ink}, 1px 0 0 ${ink}, -1px 0 0 ${ink};
}
.anc-frame__status { display: flex; align-items: center; gap: var(--anc-space-xs); flex-wrap: wrap; min-width: 0; }
.anc-frame__main {
  grid-area: main;
  min-width: 0;
  padding: var(--anc-space-md);
  padding-bottom: calc(var(--anc-space-md) + env(safe-area-inset-bottom, 0px));
}
.anc-frame__nav {
  grid-area: nav;
  z-index: 4;
  min-width: 0;
  position: sticky;
  bottom: 0;
}
.anc-frame__nav-inner { min-width: 0; }
.anc-sidebar-controls, .anc-sidebar-expand { display: none; }
.anc-frame--focus { grid-template-rows: auto 1fr; grid-template-areas: "header" "main"; }

/* ==========================================================================
   Carved Timber & Gilded Shrine Navigation (Bottom Dock -> Top Bar -> Sidebar)
   ========================================================================== */
.anc-nav {
  display: flex;
  justify-content: space-around;
  gap: var(--anc-space-xs);
  padding: var(--anc-space-xs) var(--anc-space-xs) calc(var(--anc-space-xs) + env(safe-area-inset-bottom, 0px));
  background: linear-gradient(180deg, var(--anc-color-timber) 0%, var(--anc-color-timber-dark) 100%);
  border-top: 2px solid ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-sunlight);
  margin: 0;
  list-style: none;
}
.anc-nav__item { flex: 1 1 0; display: flex; }
.anc-nav__button {
  flex: 1;
  min-height: var(--anc-tap);
  min-width: var(--anc-tap);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: var(--anc-space-xs);
  border: 2px solid rgba(30, 23, 46, 0.45);
  border-radius: var(--anc-radius-sm);
  background: rgba(30, 23, 46, 0.22);
  color: var(--anc-color-parchment-light);
  font-family: var(--anc-font-pixel);
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-shadow: 0 1px 0 ${ink};
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform 60ms steps(1), background-color 60ms steps(1), box-shadow 60ms steps(1);
}
.anc-nav__button[aria-current="page"] {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 65%, var(--anc-color-sunlight-deep) 100%);
  color: ${ink};
  border-color: ${ink};
  text-shadow: none;
  box-shadow:
    inset 0 2px 0 var(--anc-color-parchment-light),
    inset 0 -2px 0 var(--anc-color-gold-border),
    0 2px 0 ${ink};
}
.anc-nav__button:active { transform: translateY(1px); }
.anc-nav__button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-nav__icon { display: inline-flex; width: 24px; height: 24px; align-items: center; justify-content: center; }

@media (min-width: ${breakpoints.tablet}px) {
  .anc-frame { grid-template-rows: auto auto 1fr; grid-template-areas: "header" "nav" "main"; }
  .anc-frame--focus { grid-template-rows: auto 1fr; grid-template-areas: "header" "main"; }
  .anc-frame__nav { position: static; }
  .anc-nav {
    position: static;
    justify-content: flex-start;
    gap: var(--anc-space-sm);
    border-top: 0;
    border-bottom: 2px solid ${ink};
    box-shadow: inset 0 2px 0 rgba(255, 225, 125, 0.16), 0 3px 0 var(--anc-color-stone-shadow);
    padding: var(--anc-space-xs) var(--anc-space-md);
  }
  .anc-nav__item { flex: 0 0 auto; }
  .anc-nav__button {
    flex-direction: row;
    gap: var(--anc-space-xs);
    font-size: 0.8rem;
    padding: var(--anc-space-xs) var(--anc-space-md);
  }
  .anc-frame__main { padding: var(--anc-space-lg); }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-frame {
    grid-template-columns: 220px minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    grid-template-areas: "header header" "nav main";
  }
  .anc-frame--focus,
  .anc-frame--sidebar-collapsed {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "header" "main";
  }
  .anc-frame--sidebar-collapsed .anc-frame__nav { display: none; }
  .anc-frame__nav {
    background: linear-gradient(180deg, var(--anc-color-timber) 0%, var(--anc-color-timber-dark) 100%);
    border-right: 2px solid ${ink};
    box-shadow:
      inset -3px 0 0 var(--anc-color-sunlight-deep),
      3px 0 0 rgba(107, 98, 83, 0.35);
    align-self: stretch;
  }
  .anc-frame__nav-inner {
    position: sticky;
    top: 0;
  }
  .anc-sidebar-controls {
    display: flex;
    padding: var(--anc-space-sm) var(--anc-space-sm) 0;
  }
  .anc-sidebar-toggle {
    width: 100%;
    min-height: 36px;
    display: inline-flex;
    align-items: center;
    gap: var(--anc-space-xs);
    padding: 6px var(--anc-space-sm);
    border: 2px solid rgba(242, 179, 61, 0.45);
    border-radius: var(--anc-radius-sm);
    background: rgba(30, 23, 46, 0.28);
    color: var(--anc-color-parchment-light);
    font-family: var(--anc-font-pixel);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.03em;
    text-shadow: 0 1px 0 ${ink};
    cursor: pointer;
    transition: transform 60ms steps(1), background-color 60ms steps(1), border-color 60ms steps(1);
  }
  .anc-sidebar-toggle__glyph {
    font-size: 0.9rem;
    line-height: 1;
    color: var(--anc-color-gold-bright);
  }
  .anc-sidebar-toggle__label {
    flex: 1;
    text-align: left;
  }
  .anc-sidebar-toggle__key {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 20px;
    padding: 0 4px;
    border: 1px solid rgba(255, 225, 125, 0.5);
    border-radius: 3px;
    background: rgba(30, 23, 46, 0.48);
    color: var(--anc-color-gold-bright);
    font-family: var(--anc-font-numeric);
    font-size: 0.68rem;
    font-weight: 800;
    line-height: 1;
  }
  .anc-sidebar-toggle:active,
  .anc-sidebar-expand:active { transform: translateY(1px); }
  .anc-sidebar-toggle:focus-visible,
  .anc-sidebar-expand:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
  .anc-sidebar-expand {
    display: inline-flex;
    align-items: center;
    gap: var(--anc-space-xs);
    grid-area: main;
    align-self: start;
    justify-self: start;
    position: sticky;
    top: var(--anc-space-sm);
    margin: var(--anc-space-sm);
    z-index: 25;
    min-height: 36px;
    padding: 6px var(--anc-space-sm);
    border: 2px solid ${ink};
    border-radius: var(--anc-radius-sm);
    background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 45%, var(--anc-color-timber-dark) 100%);
    color: var(--anc-color-parchment-light);
    font-family: var(--anc-font-pixel);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.03em;
    text-shadow: 0 1px 0 ${ink};
    box-shadow:
      inset 0 2px 0 rgba(255, 225, 125, 0.28),
      inset 0 -2px 0 var(--anc-color-sunlight-deep),
      0 3px 0 rgba(30, 23, 46, 0.45);
    cursor: pointer;
    transition: transform 60ms steps(1), background-color 60ms steps(1), box-shadow 60ms steps(1);
  }
  .anc-nav {
    position: static;
    flex-direction: column;
    justify-content: flex-start;
    gap: var(--anc-space-sm);
    background: transparent;
    border-bottom: 0;
    border-right: 0;
    box-shadow: none;
    padding: var(--anc-space-md) var(--anc-space-sm);
  }
  .anc-nav__button {
    justify-content: flex-start;
    font-size: 0.85rem;
    padding: var(--anc-space-sm) var(--anc-space-md);
  }
  .anc-frame__main { padding: var(--anc-space-xl); }
  .anc-frame--sidebar-collapsed:not(.anc-frame--full-bleed) .anc-frame__main {
    padding-top: calc(var(--anc-space-xl) + 40px);
  }
}

.anc-frame--full-bleed .anc-frame__main {
  padding: 0;
  max-width: none;
  width: 100%;
}

.anc-frame__main:focus { outline: none; }
.anc-skip {
  position: absolute;
  left: var(--anc-space-sm);
  top: -200px;
  z-index: 50;
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: var(--anc-color-sunlight);
  color: ${ink};
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow: 0 3px 0 ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.8rem;
  font-weight: 700;
  text-decoration: none;
}
.anc-skip:focus { top: var(--anc-space-sm); outline: 3px solid var(--anc-color-sky); outline-offset: 2px; }

.anc-icon { display: block; flex: none; image-rendering: pixelated; }

/* ==========================================================================
   Shrine HUD Status Bar
   ========================================================================== */
.anc-status { display: flex; align-items: center; gap: var(--anc-space-sm); flex-wrap: wrap; justify-content: flex-end; }
.anc-status__energy { display: inline-flex; align-items: center; gap: var(--anc-space-xs); }
.anc-status__num { font-family: var(--anc-font-numeric); font-variant-numeric: tabular-nums; font-weight: 800; }
.anc-status__reset {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment);
  color: ${ink};
  font-size: 0.78rem;
  font-weight: 700;
  white-space: nowrap;
  box-shadow: inset 0 1px 0 var(--anc-color-parchment-light);
}
.anc-chip__name { display: none; }

.anc-iconbtn, .anc-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--anc-tap);
  min-width: var(--anc-tap);
  border: 2px solid ${ink};
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 ${ink};
  font: inherit;
  font-weight: 800;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform 60ms steps(1), box-shadow 60ms steps(1);
}
.anc-iconbtn { padding: 0; border-radius: var(--anc-radius-sm); }
.anc-chip { gap: var(--anc-space-xs); padding: 2px; border-radius: 999px; }
.anc-iconbtn:active, .anc-chip:active { transform: translateY(2px); box-shadow: none; }
.anc-iconbtn:focus-visible, .anc-chip:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-iconbtn[aria-current="page"], .anc-chip[aria-current="page"] {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
}
.anc-iconbtn__count {
  position: absolute;
  top: -8px;
  right: -8px;
  min-width: 22px;
  padding: 0 4px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-ember);
  color: var(--anc-color-white);
  font-family: var(--anc-font-pixel);
  font-size: 0.65rem;
  line-height: 18px;
  text-align: center;
  box-shadow: 0 2px 0 ${ink};
}
.anc-chip__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 2px solid ${ink};
  border-radius: 999px;
  background: linear-gradient(180deg, var(--anc-color-plum) 0%, var(--anc-color-mystery-edge) 100%);
  color: var(--anc-color-white);
  font-family: var(--anc-font-heading);
  font-weight: 800;
}

/* Daylight Shrine Procedural Web Audio Toggle (#480) */
.anc-sound-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  min-width: var(--anc-tap);
  padding: 6px 10px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-md);
  font-family: var(--anc-font-body);
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform 60ms steps(1), box-shadow 60ms steps(1), filter 80ms ease;
}
.anc-sound-toggle--compact {
  min-height: 36px;
  min-width: 36px;
  padding: 5px 8px;
  font-size: 0.75rem;
}
.anc-sound-toggle--on {
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.72), inset 0 -2px 0 var(--anc-color-sunlight), 0 2px 0 ${ink};
}
.anc-sound-toggle--muted {
  background: var(--anc-color-stone);
  color: var(--anc-color-ink-soft);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.3), 0 2px 0 var(--anc-color-stone-shadow);
}
.anc-sound-toggle:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: none;
}
.anc-sound-toggle:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}
.anc-status__sound {
  min-height: var(--anc-tap);
  min-width: var(--anc-tap);
  padding: 0 8px;
  border-radius: var(--anc-radius-sm);
}
.anc-status__sound .anc-sound-toggle__label {
  display: none;
}
@media (pointer: coarse) {
  .anc-sound-toggle,
  .anc-sound-toggle--compact {
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
  }
}

@media (hover: hover) {
  .anc-nav__button:not([aria-current="page"]):hover {
    background: var(--anc-color-timber-light);
    border-color: var(--anc-color-sunlight);
    color: var(--anc-color-white);
  }
  .anc-sidebar-toggle:hover {
    background: var(--anc-color-timber-light);
    border-color: var(--anc-color-gold-bright);
    color: var(--anc-color-white);
  }
  .anc-sidebar-expand:hover {
    background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 100%);
    border-color: var(--anc-color-gold-bright);
    color: var(--anc-color-white);
  }
  .anc-iconbtn:not([aria-current="page"]):hover,
  .anc-chip:not([aria-current="page"]):hover {
    background: var(--anc-color-parchment-light);
    border-color: ${ink};
  }
  .anc-sound-toggle--on:hover {
    background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
    border-color: ${ink};
  }
  .anc-sound-toggle--muted:hover {
    background: var(--anc-color-parchment);
    color: ${ink};
  }
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-chip__name { display: inline; }
  .anc-status__sound { padding: 0 10px; }
  .anc-status__sound .anc-sound-toggle__label { display: inline; }
  .anc-chip { padding-right: var(--anc-space-md); }
}

/*
 * Phone (screens.md §3, #169): the frame fills the screen, header and dock stay put and only the
 * main area scrolls. The header stays on one compact line with Energy, Total Level ("Lv N"),
 * sound toggle, guide button, bell and avatar. World is the raised centre button.
 */
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-frame { height: 100vh; height: 100dvh; }
  .anc-frame__header {
    flex-wrap: nowrap;
    gap: var(--anc-space-xs);
    padding: var(--anc-space-xs) var(--anc-space-sm);
  }
  .anc-frame__main {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-bottom: calc(var(--anc-space-md) + var(--anc-tap) / 2);
  }
  .anc-frame--focus .anc-frame__main { padding-bottom: calc(var(--anc-space-md) + env(safe-area-inset-bottom, 0px)); }
  .anc-frame--full-bleed .anc-frame__main { padding: 0; }
  .anc-frame__nav { position: relative; z-index: 4; }
  .anc-frame__title { font-size: 0.95rem; }
  .anc-frame__status { flex: none; }
  .anc-status { flex-wrap: nowrap; gap: 3px; }
  .anc-status__energy { flex-direction: column; align-items: center; gap: 1px; line-height: 1; }
  .anc-status .anc-badge { padding: 2px 5px; font-size: 0.72rem; gap: 3px; }
  .anc-status__reset {
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    color: var(--anc-color-parchment-light);
    font-size: 0.65rem;
    line-height: 1.05;
  }
  .anc-status__sound { padding: 0; }
  .anc-status .anc-status__guide {
    padding: 0;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-status .anc-status__label { ${srOnly} }

  .anc-nav { align-items: flex-end; }
  .anc-nav__button--featured { background: transparent; border-color: transparent; }
  .anc-nav__button--featured .anc-nav__icon {
    width: var(--anc-tap);
    height: var(--anc-tap);
    margin-top: calc(var(--anc-tap) / -2);
    border: 2px solid ${ink};
    border-radius: 999px;
    background: var(--anc-color-sunlight);
    color: ${ink};
    box-shadow: 0 3px 0 ${ink};
  }
  .anc-nav__button--featured:active .anc-nav__icon { transform: translateY(2px); box-shadow: 0 1px 0 ${ink}; }
  .anc-nav__button--featured[aria-current="page"] {
    background: transparent;
    border-color: transparent;
    box-shadow: none;
    color: var(--anc-color-gold-bright);
    text-shadow: 0 1px 0 ${ink};
  }
  .anc-nav__button--featured[aria-current="page"] .anc-nav__icon { background: ${ink}; color: var(--anc-color-sunlight); }
}

/* ==========================================================================
   Parchment & Carved Stone Panels (Card)
   ========================================================================== */
.anc-card {
  position: relative;
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -2px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
  padding: var(--anc-space-md);
}
.anc-card + .anc-card { margin-top: var(--anc-space-md); }
.anc-card--stone {
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.55),
    inset 0 -2px 0 var(--anc-color-stone-dark),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-card--highlight {
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 35%, var(--anc-color-parchment) 100%);
  border-color: var(--anc-color-gold-border);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 4px 0 var(--anc-color-gold-border);
}
.anc-card__title {
  margin: 0 0 var(--anc-space-md);
  padding-bottom: var(--anc-space-xs);
  border-bottom: 2px solid var(--anc-color-parchment-deep);
  font-family: var(--anc-font-heading);
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: ${ink};
}
.anc-card--stone .anc-card__title { border-bottom-color: var(--anc-color-stone-dark); }
.anc-card--highlight .anc-card__title { border-bottom-color: var(--anc-color-sunlight); }

/* ==========================================================================
   Chunky Tactile 16-Bit RPG Buttons
   ========================================================================== */
.anc-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--anc-space-xs);
  min-height: var(--anc-tap);
  min-width: var(--anc-tap);
  padding: var(--anc-space-sm) var(--anc-space-lg);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.6),
    inset 0 -3px 0 rgba(30, 23, 46, 0.16),
    0 3px 0 ${ink};
  font-family: var(--anc-font-body);
  font-size: 0.95rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  color: ${ink};
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment-deep) 100%);
  cursor: pointer;
  transition: transform 60ms steps(1), box-shadow 60ms steps(1), filter 60ms steps(1);
}
@media (hover: hover) {
  .anc-button:hover:not(:disabled) { filter: brightness(1.05); }
}
.anc-button:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: inset 0 2px 0 rgba(30, 23, 46, 0.14), 0 1px 0 ${ink};
}
.anc-button:focus-visible { outline: 3px solid var(--anc-color-sky); outline-offset: 2px; }
.anc-button:disabled { cursor: not-allowed; opacity: 0.55; box-shadow: none; }
.anc-button--primary {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 65%, var(--anc-color-sunlight-deep) 100%);
  color: ${ink};
}
.anc-button--danger {
  background: linear-gradient(180deg, #CF523E 0%, var(--anc-color-ember) 75%, #8C2B1E 100%);
  color: var(--anc-color-white);
  text-shadow: 0 1px 0 ${ink};
}
.anc-button--ghost {
  background: transparent;
  box-shadow: none;
  border-color: transparent;
}
@media (hover: hover) {
  .anc-button--ghost:hover:not(:disabled) {
    background: var(--anc-color-parchment-deep);
    border-color: ${ink};
  }
}
.anc-button--small { min-height: 34px; padding: var(--anc-space-xs) var(--anc-space-md); font-size: 0.85rem; }
.anc-button--full { width: 100%; }
@media (pointer: coarse) { .anc-button--small { min-height: var(--anc-tap); } }

/* ==========================================================================
   Global Daylight Shrine RPG Form Inputs (Auto-styled inside .anc-frame / .anc-app / .anc-page)
   ========================================================================== */
.anc-frame input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),
.anc-frame select,
.anc-frame textarea,
.anc-app input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),
.anc-app select,
.anc-app textarea,
.anc-page input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),
.anc-page select,
.anc-page textarea,
.anc-input,
.anc-select,
.anc-textarea {
  box-sizing: border-box;
  min-height: var(--anc-tap);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: ${ink};
  font-family: var(--anc-font-body);
  font-size: 0.95rem;
  font-weight: 600;
  box-shadow:
    inset 0 2px 0 rgba(30, 23, 46, 0.14),
    0 2px 0 rgba(255, 255, 255, 0.45);
  max-width: 100%;
}
.anc-frame textarea,
.anc-app textarea,
.anc-page textarea,
.anc-textarea {
  min-height: 92px;
  resize: vertical;
  width: 100%;
}
.anc-frame input:not([type="checkbox"]):not([type="radio"]):focus,
.anc-frame select:focus,
.anc-frame textarea:focus,
.anc-app input:not([type="checkbox"]):not([type="radio"]):focus,
.anc-app select:focus,
.anc-app textarea:focus,
.anc-page input:not([type="checkbox"]):not([type="radio"]):focus,
.anc-page select:focus,
.anc-page textarea:focus,
.anc-input:focus,
.anc-select:focus,
.anc-textarea:focus {
  outline: none;
  border-color: var(--anc-color-gold-border);
  background: var(--anc-color-white);
  box-shadow:
    inset 0 2px 0 rgba(30, 23, 46, 0.1),
    0 0 0 3px var(--anc-color-sunlight);
}
.anc-frame input[type="checkbox"],
.anc-frame input[type="radio"],
.anc-app input[type="checkbox"],
.anc-app input[type="radio"],
.anc-page input[type="checkbox"],
.anc-page input[type="radio"] {
  width: 20px;
  height: 20px;
  vertical-align: middle;
  accent-color: var(--anc-color-timber);
  cursor: pointer;
}
.anc-frame fieldset,
.anc-app fieldset,
.anc-page fieldset {
  margin: var(--anc-space-md) 0;
  padding: var(--anc-space-md);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.65);
}
.anc-frame legend,
.anc-app legend,
.anc-page legend {
  padding: 2px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-deep);
  font-family: var(--anc-font-heading);
  font-weight: 800;
  font-size: 0.95rem;
}
.anc-frame label,
.anc-app label,
.anc-page label {
  font-weight: 700;
  color: ${ink};
}
.anc-frame [role="alert"],
.anc-app [role="alert"],
.anc-page [role="alert"] {
  color: var(--anc-color-ember);
  font-weight: 700;
}

.anc-field { display: grid; gap: var(--anc-space-xs); }
.anc-field + .anc-field { margin-top: var(--anc-space-md); }
.anc-field__label { font-family: var(--anc-font-heading); font-size: 0.92rem; font-weight: 800; color: ${ink}; }
.anc-field__hint { margin: 0; font-size: 0.82rem; color: var(--anc-color-ink-soft); }
.anc-field__error { margin: 0; font-size: 0.84rem; font-weight: 700; color: var(--anc-color-ember); }
.anc-input--error { border-color: var(--anc-color-ember); box-shadow: 0 0 0 2px rgba(181, 64, 47, 0.25); }

/* ==========================================================================
   Badges & Elemental Class Pills
   ========================================================================== */
.anc-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  font-size: 0.78rem;
  font-weight: 800;
  line-height: 1.25;
  white-space: nowrap;
  background: var(--anc-color-parchment-light);
  color: ${ink};
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 1px 0 ${ink};
}
.anc-badge--energy { background: var(--anc-color-sunlight); color: ${ink}; }
.anc-badge--level { background: var(--anc-color-plum); color: var(--anc-color-white); }
.anc-badge--success { background: var(--anc-color-moss); color: var(--anc-color-white); }
.anc-badge--danger { background: var(--anc-color-ember); color: var(--anc-color-white); }
.anc-badge--info { background: var(--anc-color-sky); color: var(--anc-color-white); }
.anc-badge--locked { background: var(--anc-color-stone-shadow); color: var(--anc-color-white); }
.anc-badge--ex {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-ex-gleam) 100%);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.7rem;
}

.anc-class-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  font-family: var(--anc-font-pixel);
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  color: var(--anc-color-white);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.28), 0 2px 0 ${ink};
}
.anc-class-badge--sm { padding: 2px 6px; font-size: 0.65rem; }
.anc-class-badge__element { opacity: 0.92; font-family: var(--anc-font-body); font-weight: 700; }
.anc-class-badge--emberoth { background: var(--anc-color-class-emberoth); }
.anc-class-badge--gravorn { background: var(--anc-color-class-gravorn); }
.anc-class-badge--thalune { background: var(--anc-color-class-thalune); }
.anc-class-badge--zephyrn { background: var(--anc-color-class-zephyrn); }
.anc-class-badge--noctharn { background: var(--anc-color-class-noctharn); }
.anc-class-badge--briaroth { background: var(--anc-color-class-briaroth); }
.anc-class-badge--wanderyn { background: var(--anc-color-class-wanderyn); }

/* ==========================================================================
   16-Bit Pixel-Notched Stat Bars
   ========================================================================== */
.anc-stat { display: grid; gap: 4px; }
.anc-stat__head { display: flex; justify-content: space-between; gap: var(--anc-space-sm); font-size: 0.85rem; font-weight: 800; }
.anc-stat__numbers { font-family: var(--anc-font-numeric); font-variant-numeric: tabular-nums; }
.anc-stat__track {
  height: 16px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-deep);
  box-shadow: inset 0 2px 0 rgba(30, 23, 46, 0.22);
  overflow: hidden;
}
.anc-stat__fill {
  height: 100%;
  background-color: var(--anc-stat-color, var(--anc-color-stone-dark));
  background-image:
    linear-gradient(180deg, rgba(255, 255, 255, 0.35) 0 4px, transparent 4px 100%),
    repeating-linear-gradient(90deg, transparent 0 6px, rgba(30, 23, 46, 0.2) 6px 8px);
  transition: width 160ms steps(6);
}
.anc-stat--energy { --anc-stat-color: var(--anc-color-sunlight); }
.anc-stat--xp { --anc-stat-color: var(--anc-color-plum); }
.anc-stat--health { --anc-stat-color: var(--anc-color-moss); }
.anc-stat--danger { --anc-stat-color: var(--anc-color-ember); }

.anc-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

/* ==========================================================================
   Skill Levels Panel
   ========================================================================== */
.anc-total-level__value { font-family: var(--anc-font-numeric); }

.anc-skills__total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  margin-bottom: var(--anc-space-md);
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow: inset 0 2px 0 var(--anc-color-gold-bright), 0 3px 0 var(--anc-color-sunlight-deep);
}
.anc-skills__total-label { font-family: var(--anc-font-heading); font-weight: 800; font-size: 1rem; }
.anc-skills__total-value { font-family: var(--anc-font-pixel); font-weight: 700; font-size: 1.35rem; line-height: 1; }
.anc-skills__note { margin: 0; font-size: 0.9rem; color: var(--anc-color-ink-soft); }
.anc-skills__list {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}
.anc-skill {
  display: grid;
  gap: var(--anc-space-xs);
  padding: var(--anc-space-sm);
  background: var(--anc-color-parchment-light);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 var(--anc-color-parchment-deep);
}
.anc-skill--max {
  border-color: var(--anc-color-gold-border);
  box-shadow: inset 0 0 0 1px var(--anc-color-sunlight), 0 2px 0 var(--anc-color-sunlight-deep);
}
.anc-skill__head { display: flex; align-items: center; justify-content: space-between; gap: var(--anc-space-sm); min-width: 0; }
.anc-skill__name { font-family: var(--anc-font-heading); font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.anc-skill__badges { display: inline-flex; gap: var(--anc-space-xs); flex-shrink: 0; }
@media (min-width: ${breakpoints.tablet}px) {
  .anc-skills__list { grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
}
@media (min-width: ${breakpoints.laptop}px) {
  .anc-skills__list { grid-template-columns: repeat(5, minmax(0, 1fr)); }
}

/* ==========================================================================
   Profile (#123): name plaque, cosmetic Disputed % (D-12), lifetime record, reset time
   ========================================================================== */
.anc-profile { display: grid; gap: var(--anc-space-md); min-width: 0; }
.anc-profile > .anc-card { margin-top: 0; }
.anc-profile__head {
  display: flex;
  align-items: center;
  gap: var(--anc-space-md);
  padding: var(--anc-space-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 100%);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.22), inset 0 -3px 0 var(--anc-color-timber-dark), 0 4px 0 var(--anc-color-stone-shadow);
  min-width: 0;
}
.anc-profile__avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border: 2px solid ${ink};
  border-radius: 999px;
  background: linear-gradient(180deg, var(--anc-color-plum) 0%, var(--anc-color-mystery-edge) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.28), 0 0 0 2px var(--anc-color-gold-bright);
  color: var(--anc-color-white);
  font-family: var(--anc-font-heading);
  font-size: 1.5rem;
  font-weight: 800;
}
.anc-profile__who { display: grid; gap: var(--anc-space-xs); min-width: 0; }
.anc-profile__name {
  margin: 0;
  padding: 2px var(--anc-space-sm);
  justify-self: start;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: var(--anc-color-parchment-light);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  font-family: var(--anc-font-heading);
  font-size: 1.25rem;
  font-weight: 800;
  color: ${ink};
}
.anc-profile__badges { display: inline-flex; flex-wrap: wrap; gap: var(--anc-space-xs); }
.anc-profile__grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--anc-space-md); }
.anc-profile__grid > .anc-card { margin-top: 0; }
.anc-profile__card-title { display: inline-flex; align-items: center; gap: var(--anc-space-sm); }
.anc-profile__card-title .anc-icon { image-rendering: pixelated; image-rendering: crisp-edges; }
.anc-profile__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--anc-space-sm);
  margin: 0;
}
.anc-profile__stat {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: var(--anc-space-sm) var(--anc-space-xs);
  background: var(--anc-color-parchment-light);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 var(--anc-color-parchment-deep);
}
.anc-profile__stat dt { font-size: 0.78rem; font-weight: 800; color: var(--anc-color-ink-soft); }
.anc-profile__stat dd { margin: 0; font-family: var(--anc-font-pixel); font-size: 1.25rem; line-height: 1.1; }
.anc-profile__reset-time { margin: 0 0 var(--anc-space-xs); font-family: var(--anc-font-pixel); font-size: 1.1rem; overflow-wrap: anywhere; }
.anc-profile__hint { margin: 0; font-size: 0.85rem; color: var(--anc-color-ink-soft); }
.anc-profile__actions { display: flex; justify-content: flex-end; }

.anc-disputed__value {
  margin: 0 0 var(--anc-space-sm);
  font-family: var(--anc-font-pixel);
  font-size: 2.25rem;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.anc-disputed--empty .anc-disputed__value { color: var(--anc-color-ink-soft); }
.anc-disputed__bar { margin-bottom: var(--anc-space-sm); }
.anc-disputed__detail { margin: 0 0 var(--anc-space-sm); font-size: 0.9rem; }
.anc-disputed__note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-xs);
  margin: 0;
  font-size: 0.82rem;
  color: var(--anc-color-ink-soft);
}
@media (min-width: ${breakpoints.tablet}px) {
  .anc-profile__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .anc-profile__grid > .anc-disputed { grid-row: span 2; }
}
@media (min-width: ${breakpoints.laptop}px) {
  .anc-profile__grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .anc-profile__grid > .anc-disputed { grid-row: auto; }
}

/* ==========================================================================
   Creature Rig Compositor, Animations (#207), EX Gleam (D-26) & Avatar
   ========================================================================== */
.anc-creature {
  position: relative;
  display: inline-block;
  overflow: visible;
  image-rendering: auto;
}
.anc-creature--empty { border: 2px dashed var(--anc-color-stone-dark); border-radius: var(--anc-radius-sm); }
.anc-creature__layer {
  position: absolute;
  display: block;
  max-width: none;
  image-rendering: auto;
  pointer-events: none;
  user-select: none;
}
.anc-creature__layer--flip { transform: scaleX(-1); }
.anc-creature__layer--hidden { opacity: 0; visibility: hidden; }
.anc-creature__layer--ex { animation: anc-ex-gleam 1.1s steps(4) infinite; }

.anc-creature__sparkle {
  position: absolute;
  pointer-events: none;
  user-select: none;
}
.anc-creature__sparkle::before,
.anc-creature__sparkle::after {
  content: "";
  position: absolute;
  width: 4px;
  height: 4px;
  background: var(--anc-color-ex-gleam);
  box-shadow:
    4px 0 0 var(--anc-color-white),
    -4px 0 0 var(--anc-color-white),
    0 4px 0 var(--anc-color-white),
    0 -4px 0 var(--anc-color-white);
  animation: anc-ex-sparkle-pop 1.1s steps(4) infinite;
}
.anc-creature__sparkle::before { top: 22%; left: 26%; }
.anc-creature__sparkle::after { top: 44%; right: 22%; animation-delay: 0.55s; }

.anc-creature-sprite {
  position: relative;
  display: inline-block;
  flex-shrink: 0;
  image-rendering: auto;
}
.anc-creature-sprite__anim {
  position: relative;
  width: 100%;
  height: 100%;
}
.anc-creature-sprite__shadow {
  position: absolute;
  left: 20%;
  right: 20%;
  bottom: 4%;
  height: 10%;
  border-radius: 50%;
  background: rgba(30, 23, 46, 0.28);
  pointer-events: none;
  z-index: 0;
}
.anc-creature-sprite__fallback {
  position: absolute;
  inset: 0;
  display: block;
  pointer-events: none;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
.anc-creature-sprite__layers {
  position: relative;
  z-index: 1;
}

.anc-creature--anim-idle { animation: anc-creature-idle 0.9s steps(2, end) infinite; }
.anc-creature--anim-hit { animation: anc-creature-hit 200ms steps(4, end) 1; }
.anc-creature--anim-attack { animation: anc-creature-attack-right 240ms steps(3, end) 1; }
.anc-creature--anim-attack.anc-creature--facing-left { animation-name: anc-creature-attack-left; }

@keyframes anc-creature-idle {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-2px); }
}
@keyframes anc-creature-hit {
  0% { transform: translateX(0); filter: brightness(2.4) saturate(0.2); }
  30% { transform: translateX(-6px); filter: brightness(2.4) saturate(0.2); }
  60% { transform: translateX(5px); filter: brightness(1.3); }
  85% { transform: translateX(-2px); filter: none; }
  100% { transform: translateX(0); filter: none; }
}
@keyframes anc-creature-attack-right {
  0% { transform: translateX(0); }
  45% { transform: translateX(14px); }
  100% { transform: translateX(0); }
}
@keyframes anc-creature-attack-left {
  0% { transform: translateX(0); }
  45% { transform: translateX(-14px); }
  100% { transform: translateX(0); }
}
@keyframes anc-ex-gleam {
  0%, 100% {
    filter:
      drop-shadow(1px 0 0 var(--anc-color-ex-gleam))
      drop-shadow(-1px 0 0 var(--anc-color-ex-gleam))
      drop-shadow(0 -1px 0 var(--anc-color-gold-bright));
  }
  50% {
    filter:
      drop-shadow(1px 0 0 var(--anc-color-white))
      drop-shadow(-1px 0 0 var(--anc-color-white))
      drop-shadow(0 -1px 0 var(--anc-color-ex-gleam))
      brightness(1.18);
  }
}
@keyframes anc-ex-sparkle-pop {
  0% { transform: scale(0.5); opacity: 0; }
  35% { transform: scale(1); opacity: 1; }
  75% { transform: scale(1); opacity: 0.85; }
  100% { transform: scale(0.5); opacity: 0; }
}

.anc-creature-avatar {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment-deep) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 ${ink};
  overflow: hidden;
  flex: none;
}
.anc-creature-avatar--sm { width: 48px; height: 48px; }
.anc-creature-avatar--md { width: 68px; height: 68px; }
.anc-creature-avatar--lg { width: 108px; height: 108px; }
.anc-creature-avatar__stage {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}
.anc-creature-avatar--sm .anc-creature-avatar__sprite { transform: scale(0.5); transform-origin: center; }
.anc-creature-avatar--md .anc-creature-avatar__sprite { transform: scale(0.7); transform-origin: center; }
.anc-creature-avatar--lg .anc-creature-avatar__sprite { transform: scale(0.56); transform-origin: center; }
.anc-creature-avatar--emberoth { background: var(--anc-color-class-emberoth-soft); border-color: var(--anc-color-class-emberoth); }
.anc-creature-avatar--gravorn { background: var(--anc-color-class-gravorn-soft); border-color: var(--anc-color-class-gravorn); }
.anc-creature-avatar--thalune { background: var(--anc-color-class-thalune-soft); border-color: var(--anc-color-class-thalune); }
.anc-creature-avatar--zephyrn { background: var(--anc-color-class-zephyrn-soft); border-color: var(--anc-color-class-zephyrn); }
.anc-creature-avatar--noctharn { background: var(--anc-color-class-noctharn-soft); border-color: var(--anc-color-class-noctharn); }
.anc-creature-avatar--briaroth { background: var(--anc-color-class-briaroth-soft); border-color: var(--anc-color-class-briaroth); }
.anc-creature-avatar--wanderyn { background: var(--anc-color-class-wanderyn-soft); border-color: var(--anc-color-class-wanderyn); }
.anc-creature-avatar--active {
  border-color: var(--anc-color-gold-border);
  box-shadow: 0 0 0 2px var(--anc-color-sunlight), 0 3px 0 ${ink};
}
.anc-creature-avatar--defeated { filter: grayscale(0.85) opacity(0.65); }
.anc-creature-avatar__ex {
  position: absolute;
  top: 2px;
  right: 2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  border: 1px solid ${ink};
  border-radius: 2px;
  background: var(--anc-color-ex-gleam);
  color: ${ink};
}

/* ==========================================================================
   Clean Smooth Cartoon Cel-Shaded 13-Effect Battle VFX Overlay (#537, #207)
   ========================================================================== */
.anc-vfx {
  position: relative;
  width: 100%;
  min-height: 96px;
  pointer-events: none;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  image-rendering: auto;
}
.anc-vfx__svg {
  position: relative;
  z-index: 2;
  display: block;
  width: min(74%, 340px);
  max-height: 215px;
  height: auto;
  overflow: visible;
  image-rendering: auto;
  filter: drop-shadow(0 4px 10px rgba(30, 23, 46, 0.24));
}
.anc-vfx__piece {
  transform-box: fill-box;
  transform-origin: center;
}
.anc-vfx__delay-1 {
  animation-delay: 95ms;
}
.anc-vfx__delay-2 {
  animation-delay: 190ms;
}
.anc-vfx__anim-slash {
  animation: anc-vfx-slash 900ms cubic-bezier(0.18, 0.9, 0.32, 1) both;
}
.anc-vfx__anim-pop {
  animation: anc-vfx-pop 860ms cubic-bezier(0.22, 1, 0.36, 1) 45ms both;
}
.anc-vfx__anim-sweep {
  animation: anc-vfx-sweep 920ms cubic-bezier(0.2, 0.9, 0.3, 1) both;
}
.anc-vfx__anim-flurry {
  animation: anc-vfx-flurry 620ms cubic-bezier(0.18, 0.9, 0.32, 1) both;
}
.anc-vfx__anim-flurry--1 {
  animation-delay: 0ms;
}
.anc-vfx__anim-flurry--2 {
  animation-delay: 150ms;
}
.anc-vfx__anim-flurry--3 {
  animation-delay: 300ms;
}
.anc-vfx__anim-rise {
  animation: anc-vfx-rise 920ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.anc-vfx__anim-ring {
  animation: anc-vfx-ring 920ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.anc-vfx__anim-shield {
  animation: anc-vfx-shield 920ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.anc-vfx__anim-pulse {
  animation: anc-vfx-pulse 900ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.anc-vfx__anim-orbit {
  animation: anc-vfx-orbit 900ms cubic-bezier(0.25, 0.9, 0.35, 1) both;
}
.anc-vfx__anim-dash {
  animation: anc-vfx-dash 880ms cubic-bezier(0.2, 0.9, 0.32, 1) both;
}
.anc-vfx__anim-drop {
  animation: anc-vfx-drop 880ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.anc-vfx__anim-veil {
  animation: anc-vfx-veil 900ms ease-out both;
}
.anc-vfx__anim-bloom {
  animation: anc-vfx-bloom 920ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.anc-vfx__anim-expose {
  animation: anc-vfx-expose 900ms cubic-bezier(0.2, 0.92, 0.32, 1) both;
}
.anc-vfx__anim-sparkle {
  animation: anc-vfx-sparkle 920ms ease-out both;
}
.anc-vfx__burst {
  position: absolute;
  inset: 0;
  z-index: 1;
  opacity: 0;
  animation: anc-vfx-flash 880ms ease-out 1 both;
}
.anc-vfx--emberoth .anc-vfx__burst { background: radial-gradient(circle, rgba(242, 179, 61, 0.24), transparent 58%); }
.anc-vfx--gravorn .anc-vfx__burst { background: radial-gradient(circle, rgba(207, 198, 180, 0.26), transparent 58%); }
.anc-vfx--thalune .anc-vfx__burst { background: radial-gradient(circle, rgba(95, 211, 223, 0.24), transparent 58%); }
.anc-vfx--zephyrn .anc-vfx__burst { background: radial-gradient(circle, rgba(166, 240, 236, 0.24), transparent 58%); }
.anc-vfx--noctharn .anc-vfx__burst { background: radial-gradient(circle, rgba(155, 107, 226, 0.24), transparent 58%); }
.anc-vfx--briaroth .anc-vfx__burst { background: radial-gradient(circle, rgba(135, 209, 88, 0.24), transparent 58%); }
.anc-vfx--effect-heal .anc-vfx__burst,
.anc-vfx--effect-recovery .anc-vfx__burst { background: radial-gradient(circle, rgba(92, 224, 138, 0.24), transparent 58%); }
.anc-vfx--effect-shield .anc-vfx__burst { background: radial-gradient(circle, rgba(91, 192, 248, 0.24), transparent 58%); }
.anc-vfx--kind-burn .anc-vfx__burst { background: radial-gradient(circle, rgba(240, 100, 41, 0.24), transparent 58%); }
.anc-vfx--kind-poison .anc-vfx__burst { background: radial-gradient(circle, rgba(155, 93, 229, 0.24), transparent 58%); }
.anc-vfx--effect-stun .anc-vfx__burst,
.anc-vfx--effect-cleanse .anc-vfx__burst,
.anc-vfx--kind-empower .anc-vfx__burst { background: radial-gradient(circle, rgba(255, 225, 125, 0.26), transparent 58%); }
.anc-vfx--effect-provoke .anc-vfx__burst,
.anc-vfx--kind-expose .anc-vfx__burst { background: radial-gradient(circle, rgba(232, 83, 66, 0.24), transparent 58%); }
.anc-vfx--kind-speedUp .anc-vfx__burst { background: radial-gradient(circle, rgba(94, 224, 240, 0.24), transparent 58%); }
.anc-vfx--kind-speedDown .anc-vfx__burst { background: radial-gradient(circle, rgba(108, 131, 168, 0.24), transparent 58%); }
.anc-vfx--effect-invisible .anc-vfx__burst { background: radial-gradient(circle, rgba(220, 214, 252, 0.26), transparent 58%); }
.anc-vfx__banner {
  position: absolute;
  top: var(--anc-space-xs);
  left: 50%;
  z-index: 3;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
  box-shadow: 0 3px 0 ${ink};
  animation: anc-vfx-banner-pop 960ms cubic-bezier(0.22, 1, 0.36, 1) 1 both;
}
.anc-vfx--ex .anc-vfx__banner {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-ex-gleam) 100%);
  border-color: var(--anc-color-gold-border);
}
.anc-vfx__banner-ex {
  padding: 1px 4px;
  border: 1px solid ${ink};
  border-radius: 2px;
  background: var(--anc-color-white);
  font-size: 0.65rem;
}
@keyframes anc-vfx-flash {
  0% { opacity: 0; }
  30% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes anc-vfx-banner-pop {
  0% { opacity: 0; transform: translate(-50%, 6px) scale(0.96); }
  22% { opacity: 1; transform: translate(-50%, 0) scale(1); }
  82% { opacity: 1; transform: translate(-50%, 0) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -4px) scale(0.98); }
}
@keyframes anc-vfx-slash {
  0% { opacity: 0; transform: translate(-22px, 16px) scale(0.68); }
  24% { opacity: 1; transform: translate(0, 0) scale(1.06); }
  74% { opacity: 1; transform: translate(4px, -3px) scale(1); }
  100% { opacity: 0; transform: translate(10px, -8px) scale(0.96); }
}
@keyframes anc-vfx-pop {
  0% { opacity: 0; transform: scale(0.45) rotate(-14deg); }
  30% { opacity: 1; transform: scale(1.12) rotate(0deg); }
  72% { opacity: 0.95; transform: scale(1) rotate(6deg); }
  100% { opacity: 0; transform: scale(0.84) rotate(12deg); }
}
@keyframes anc-vfx-sweep {
  0% { opacity: 0; transform: translateX(-34px) scale(0.82); }
  28% { opacity: 1; transform: translateX(0) scale(1.04); }
  75% { opacity: 0.96; transform: translateX(12px) scale(1); }
  100% { opacity: 0; transform: translateX(26px) scale(0.96); }
}
@keyframes anc-vfx-flurry {
  0% { opacity: 0; transform: scale(0.55); }
  30% { opacity: 1; transform: scale(1.08); }
  75% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.9); }
}
@keyframes anc-vfx-rise {
  0% { opacity: 0; transform: translateY(16px) scale(0.84); }
  28% { opacity: 1; transform: translateY(0) scale(1.04); }
  76% { opacity: 1; transform: translateY(-10px) scale(1); }
  100% { opacity: 0; transform: translateY(-20px) scale(0.94); }
}
@keyframes anc-vfx-ring {
  0% { opacity: 0; transform: scale(0.68); }
  32% { opacity: 0.95; transform: scale(1.02); }
  100% { opacity: 0; transform: scale(1.18); }
}
@keyframes anc-vfx-shield {
  0% { opacity: 0; transform: scale(0.72); }
  30% { opacity: 1; transform: scale(1.05); }
  78% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(1.06); }
}
@keyframes anc-vfx-pulse {
  0% { opacity: 0; transform: scale(0.72); }
  26% { opacity: 1; transform: scale(1.1); }
  54% { opacity: 1; transform: scale(0.96); }
  78% { opacity: 1; transform: scale(1.04); }
  100% { opacity: 0; transform: scale(1.12); }
}
@keyframes anc-vfx-orbit {
  0% { opacity: 0; transform: scale(0.74) rotate(-20deg); }
  28% { opacity: 1; transform: scale(1.04) rotate(0deg); }
  80% { opacity: 1; transform: scale(1) rotate(14deg); }
  100% { opacity: 0; transform: scale(0.92) rotate(24deg); }
}
@keyframes anc-vfx-dash {
  0% { opacity: 0; transform: translateX(-24px) scale(0.86); }
  30% { opacity: 1; transform: translateX(0) scale(1.04); }
  76% { opacity: 1; transform: translateX(12px) scale(1); }
  100% { opacity: 0; transform: translateX(24px) scale(0.95); }
}
@keyframes anc-vfx-drop {
  0% { opacity: 0; transform: translateY(-16px) scale(0.9); }
  30% { opacity: 1; transform: translateY(0) scale(1.02); }
  78% { opacity: 1; transform: translateY(10px) scale(1); }
  100% { opacity: 0; transform: translateY(18px) scale(0.95); }
}
@keyframes anc-vfx-veil {
  0% { opacity: 0; transform: scale(0.84); }
  32% { opacity: 0.94; transform: scale(1.02); }
  74% { opacity: 0.82; transform: scale(1.08); }
  100% { opacity: 0; transform: scale(1.16); }
}
@keyframes anc-vfx-bloom {
  0% { opacity: 0; transform: scale(0.62) rotate(-12deg); }
  34% { opacity: 1; transform: scale(1.06) rotate(4deg); }
  78% { opacity: 0.96; transform: scale(1.02) rotate(10deg); }
  100% { opacity: 0; transform: scale(1.14) rotate(16deg); }
}
@keyframes anc-vfx-expose {
  0% { opacity: 0; transform: scale(0.76); }
  26% { opacity: 1; transform: scale(1.08); }
  58% { opacity: 1; transform: scale(0.98); }
  82% { opacity: 1; transform: scale(1.02); }
  100% { opacity: 0; transform: scale(0.94); }
}
@keyframes anc-vfx-sparkle {
  0% { opacity: 0; transform: scale(0.65); }
  35% { opacity: 1; transform: scale(1.08); }
  80% { opacity: 0.95; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.86); }
}

/* ==========================================================================
   Mystery Skill "?" Card (#196, D-75)
   ========================================================================== */
.anc-mystery-card {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-xs);
  min-width: 112px;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid var(--anc-color-sunlight);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-mystery-edge) 0%, var(--anc-color-mystery-bg) 100%);
  color: var(--anc-color-parchment-light);
  box-shadow:
    inset 0 0 0 2px ${ink},
    0 3px 0 ${ink};
  overflow: hidden;
}
.anc-mystery-card--compact {
  flex-direction: row;
  min-width: 0;
  padding: var(--anc-space-xs) var(--anc-space-sm);
  gap: var(--anc-space-sm);
}
.anc-mystery-card--ex {
  border-color: var(--anc-color-ex-gleam);
  box-shadow:
    inset 0 0 0 2px ${ink},
    0 0 0 1px var(--anc-color-gold-bright),
    0 3px 0 ${ink};
}
.anc-mystery-card__shimmer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(115deg, transparent 30%, rgba(255, 216, 77, 0.14) 50%, transparent 70%);
  animation: anc-mystery-shimmer 2.8s steps(8) infinite;
}
.anc-mystery-card__slot {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  color: var(--anc-color-gold-bright);
}
.anc-mystery-card__ex {
  padding: 1px 4px;
  border-radius: 2px;
  background: var(--anc-color-ex-gleam);
  color: ${ink};
  font-size: 0.6rem;
}
.anc-mystery-card__seal {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 2px solid var(--anc-color-sunlight);
  border-radius: var(--anc-radius-sm);
  background: ${ink};
  box-shadow: inset 0 2px 0 rgba(255, 216, 77, 0.25);
}
.anc-mystery-card--compact .anc-mystery-card__seal { width: 24px; height: 24px; }
.anc-mystery-card__q {
  font-family: var(--anc-font-pixel);
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1;
  color: var(--anc-color-ex-gleam);
}
.anc-mystery-card--compact .anc-mystery-card__q { font-size: 0.9rem; }
.anc-mystery-card__caption {
  position: relative;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--anc-color-parchment);
  letter-spacing: 0.02em;
}
@keyframes anc-mystery-shimmer {
  0% { transform: translateX(-120%); }
  100% { transform: translateX(120%); }
}

/* ==========================================================================
   Region Modifier Shrine Banner (#196, D-76)
   ========================================================================== */
.anc-region-banner {
  display: flex;
  align-items: center;
  gap: var(--anc-space-md);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  color: ${ink};
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 4px 0 0 var(--anc-color-sunlight),
    0 3px 0 var(--anc-color-stone-shadow);
}
.anc-region-banner--debuff {
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 4px 0 0 var(--anc-color-ember),
    0 3px 0 var(--anc-color-stone-shadow);
}
.anc-region-banner--compact { gap: var(--anc-space-sm); padding: var(--anc-space-xs) var(--anc-space-sm); }
.anc-region-banner__emblem {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-timber);
  color: var(--anc-color-white);
  box-shadow: 0 2px 0 ${ink};
}
.anc-region-banner--compact .anc-region-banner__emblem { width: 28px; height: 28px; }
.anc-region-banner--emberoth .anc-region-banner__emblem { background: var(--anc-color-class-emberoth); }
.anc-region-banner--gravorn .anc-region-banner__emblem { background: var(--anc-color-class-gravorn); }
.anc-region-banner--thalune .anc-region-banner__emblem { background: var(--anc-color-class-thalune); }
.anc-region-banner--zephyrn .anc-region-banner__emblem { background: var(--anc-color-class-zephyrn); }
.anc-region-banner--noctharn .anc-region-banner__emblem { background: var(--anc-color-class-noctharn); }
.anc-region-banner--briaroth .anc-region-banner__emblem { background: var(--anc-color-class-briaroth); }
.anc-region-banner--wanderyn .anc-region-banner__emblem { background: var(--anc-color-class-wanderyn); }
.anc-region-banner__body { min-width: 0; flex: 1; }
.anc-region-banner__top { display: flex; align-items: center; gap: var(--anc-space-xs); flex-wrap: wrap; }
.anc-region-banner__tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--anc-font-pixel);
  font-size: 0.65rem;
  color: var(--anc-color-ink-soft);
  text-transform: uppercase;
}
.anc-region-banner__delta {
  padding: 1px 6px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  font-weight: 700;
}
.anc-region-banner__delta--buff { background: var(--anc-color-moss); color: var(--anc-color-white); }
.anc-region-banner__delta--debuff { background: var(--anc-color-ember); color: var(--anc-color-white); }
.anc-region-banner__headline {
  margin: 2px 0 0;
  font-family: var(--anc-font-heading);
  font-size: 0.98rem;
  font-weight: 800;
  color: ${ink};
}
.anc-region-banner--compact .anc-region-banner__headline { font-size: 0.86rem; }
.anc-region-banner__note { margin: 2px 0 0; font-size: 0.8rem; color: var(--anc-color-ink-soft); }

/* ==========================================================================
   Error Page: cracked shrine tablet (#510)
   ========================================================================== */
.anc-error-page {
  box-sizing: border-box;
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--anc-space-lg) var(--anc-space-md);
  background:
    radial-gradient(ellipse at 50% 0%, rgba(255, 225, 125, 0.45) 0%, rgba(255, 225, 125, 0) 60%),
    linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  color: ${ink};
  font-family: var(--anc-font-body);
}
.anc-error-panel {
  box-sizing: border-box;
  width: 100%;
  max-width: 480px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-xl) var(--anc-space-lg);
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  text-align: center;
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -4px 0 var(--anc-color-parchment-deep),
    0 6px 0 ${ink};
}
.anc-error-page--testing .anc-error-panel {
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -4px 0 var(--anc-color-parchment-deep),
    inset 0 4px 0 var(--anc-color-ember),
    0 6px 0 ${ink};
}
.anc-error-panel__art { line-height: 0; margin-bottom: var(--anc-space-xs); }
.anc-error-glyph { display: block; image-rendering: pixelated; }
.anc-error-glyph__ink { fill: var(--anc-color-ink); }
.anc-error-glyph__stone { fill: var(--anc-color-stone-tile); }
.anc-error-glyph__glint { fill: var(--anc-color-gold-bright); }
.anc-error-glyph__crack { fill: var(--anc-color-ink-soft); }
.anc-error-glyph__timber { fill: var(--anc-color-timber); }
.anc-error-panel__tag {
  padding: 1px 8px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-timber);
  color: var(--anc-color-parchment-light);
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  text-transform: uppercase;
}
.anc-error-page--testing .anc-error-panel__tag { background: var(--anc-color-ember); color: var(--anc-color-white); }
.anc-error-panel__title {
  margin: var(--anc-space-xs) 0 0;
  font-family: var(--anc-font-heading);
  font-size: 1.5rem;
  font-weight: 800;
  line-height: 1.2;
  color: ${ink};
}
.anc-error-panel__body { margin: 0; font-size: 1rem; line-height: 1.5; color: var(--anc-color-ink-soft); max-width: 36ch; }
.anc-error-panel__label {
  margin: var(--anc-space-xs) 0 0;
  font-family: var(--anc-font-pixel);
  font-size: 0.65rem;
  text-transform: uppercase;
  color: var(--anc-color-ink-soft);
}
.anc-error-panel__reason {
  box-sizing: border-box;
  width: 100%;
  margin: 0;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-stone-light);
  box-shadow: inset 0 2px 0 var(--anc-color-stone-dark);
  font-family: var(--anc-font-numeric);
  font-size: 0.9rem;
  text-align: left;
  overflow-wrap: anywhere;
}
.anc-error-panel__actions {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--anc-space-sm);
  margin-top: var(--anc-space-sm);
}
.anc-error-panel__actions .anc-button { width: 100%; }
.anc-error-panel__status { min-height: 1.2em; margin: 0; font-size: 0.85rem; color: var(--anc-color-ink-soft); }
.anc-error-panel__details {
  box-sizing: border-box;
  width: 100%;
  resize: vertical;
  font-family: var(--anc-font-numeric);
  font-size: 0.8rem;
}
@media (min-width: ${breakpoints.tablet}px) {
  .anc-error-panel { padding: var(--anc-space-xxl) var(--anc-space-xl); }
  .anc-error-panel__title { font-size: 1.85rem; }
  .anc-error-panel__actions { flex-direction: row; justify-content: center; }
  .anc-error-panel__actions .anc-button { width: auto; min-width: 180px; }
}

/* ==========================================================================
   Daylight Shrine Modal Dialog
   ========================================================================== */
.anc-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--anc-space-md);
  background: rgba(30, 23, 46, 0.72);
}
.anc-modal {
  width: 100%;
  max-width: 520px;
  max-height: 90dvh;
  display: flex;
  flex-direction: column;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    0 6px 0 ${ink};
  overflow: hidden;
}
.anc-modal--sm { max-width: 380px; }
.anc-modal--lg { max-width: 720px; }
.anc-modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 25%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-parchment-light);
  border-bottom: 2px solid ${ink};
  box-shadow: inset 0 -2px 0 var(--anc-color-sunlight);
}
.anc-modal__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.15rem;
  font-weight: 800;
  text-shadow: 0 2px 0 ${ink};
}
.anc-modal__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  min-height: 36px;
  padding: 0;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: ${ink};
  box-shadow: 0 2px 0 ${ink};
  cursor: pointer;
}
.anc-modal__close:active { transform: translateY(1px); box-shadow: none; }
.anc-modal__close:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-modal__body {
  padding: var(--anc-space-md);
  overflow-y: auto;
}
.anc-modal__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border-top: 2px solid var(--anc-color-parchment-deep);
  background: var(--anc-color-parchment-deep);
}

/* ==========================================================================
   Collectible 16-Bit Daylight Shrine Skill Cards (#39, #467, #481)
   ========================================================================== */
.anc-skill-card {
  --anc-tilt-x: 0deg;
  --anc-tilt-y: 0deg;
  --anc-glint-x: 50%;
  --anc-glint-y: 50%;
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  flex: 0 1 clamp(114px, 14.8vw, 186px);
  width: min(100%, clamp(114px, 14.8vw, 186px));
  min-width: 0;
  padding: 5px;
  border: 2px solid var(--anc-color-timber-dark);
  border-radius: var(--anc-radius-md);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 56%, var(--anc-color-parchment-deep) 100%);
  color: ${ink};
  font-family: var(--anc-font-body);
  text-align: left;
  box-shadow:
    inset 0 0 0 1px rgba(255, 240, 198, 0.72),
    inset 0 -3px 0 rgba(110, 74, 46, 0.34),
    0 4px 0 ${ink};
  overflow: visible;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transform-origin: center center;
  transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 160ms ease, filter 140ms ease;
}
.anc-skill-card *,
.anc-skill-card *::before,
.anc-skill-card *::after {
  box-sizing: border-box;
}
button.anc-skill-card {
  appearance: none;
  margin: 0;
  font: inherit;
  cursor: pointer;
}

.anc-skill-card--dock {
  flex: 0 1 clamp(104px, min(14.8vw, 19.5dvh), 164px);
  width: min(100%, clamp(104px, min(14.8vw, 19.5dvh), 164px));
  height: auto;
}
.anc-skill-card--inspector {
  flex: 0 0 auto;
  width: min(100%, 206px);
  height: auto;
  max-height: none;
  min-height: 0;
  padding: 6px;
}
.anc-skill-card--compact {
  flex: 0 0 auto;
  width: min(100%, clamp(104px, 12vw, 146px));
  height: auto;
  padding: 4px;
}

.anc-skill-card__inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  height: auto;
  flex: 1 0 auto;
  min-width: 0;
  min-height: 0;
}

/* Top Banner: bold name + subtle part slot + glowing top-right root-class emblem */
.anc-skill-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 3px;
  padding: 2px 4px;
  border: 2px solid var(--anc-color-timber);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white);
  flex-shrink: 0;
  min-width: 0;
}
.anc-skill-card__title-group {
  display: flex;
  align-items: center;
  gap: 3px;
  min-width: 0;
  flex: 1;
}
.anc-skill-card__name {
  font-family: var(--anc-font-heading);
  font-size: clamp(9.5px, 0.84vw, 11.5px);
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.15;
  color: ${ink};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.anc-skill-card--inspector .anc-skill-card__name {
  font-size: 0.74rem;
  letter-spacing: -0.015em;
}
.anc-skill-card--compact .anc-skill-card__name {
  font-size: 0.66rem;
}

.anc-skill-card__crest-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: none;
}
.anc-skill-card__slot {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: none;
  padding: 1px 3px;
  border: 1px solid rgba(30, 23, 46, 0.35);
  border-radius: 3px;
  background: rgba(234, 211, 160, 0.75);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.46rem;
  font-weight: 700;
  line-height: 1.1;
  text-transform: uppercase;
}
.anc-skill-card__slot-icon {
  width: 9px;
  height: 9px;
}
.anc-skill-card__slot-label {
  display: none;
}
.anc-skill-card--inspector .anc-skill-card__slot-label {
  display: inline;
}

.anc-skill-card__emblem {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex: none;
  border: 2px solid var(--anc-color-timber-dark);
  border-radius: 999px;
  background: linear-gradient(180deg, #8C6432 0%, #593C1E 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 245, 210, 0.55),
    0 1px 0 ${ink};
}
.anc-skill-card--inspector .anc-skill-card__emblem {
  width: 22px;
  height: 22px;
}
.anc-skill-card--compact .anc-skill-card__emblem {
  width: 18px;
  height: 18px;
}
.anc-skill-card__emblem-svg {
  display: block;
}

/* Center Illustrated Art Window (strict 4:3 matching 280x210 PNGs) */
.anc-skill-card__art {
  position: relative;
  flex: 0 0 auto;
  aspect-ratio: 4 / 3;
  width: 100%;
  height: auto;
  min-height: 0;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.24),
    inset 0 -2px 0 rgba(30, 23, 46, 0.42);
}
.anc-skill-card__art::after {
  content: "";
  position: absolute;
  inset: 2px;
  border: 1px solid rgba(255, 248, 224, 0.25);
  border-radius: 2px;
  pointer-events: none;
  z-index: 2;
}
.anc-skill-card__art-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 42%, #FFF3CE 0%, #C79B59 52%, #593B1D 100%);
}
.anc-skill-card__art-emblem {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 2px solid rgba(30, 23, 46, 0.55);
  border-radius: var(--anc-radius-sm);
  background: rgba(30, 23, 46, 0.34);
  color: var(--anc-color-parchment-light);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 2px 0 rgba(30, 23, 46, 0.48);
  transition: opacity 120ms ease;
}
.anc-skill-card--compact .anc-skill-card__art-emblem {
  width: 34px;
  height: 34px;
}
.anc-skill-card__art-emblem--hidden {
  opacity: 0;
}
.anc-skill-card__art-img {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  pointer-events: none;
}

.anc-skill-card__ex-pill {
  position: absolute;
  top: 3px;
  right: 3px;
  z-index: 3;
  padding: 1px 5px;
  border: 2px solid ${ink};
  border-radius: 3px;
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-ex-gleam) 100%);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.58rem;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: 0.04em;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-skill-card__badge {
  position: absolute;
  right: 3px;
  bottom: 3px;
  z-index: 3;
  max-width: calc(100% - 6px);
  padding: 1px 5px;
  border: 2px solid ${ink};
  border-radius: 3px;
  background: var(--anc-color-parchment-light);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.56rem;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 2px 0 ${ink};
}
.anc-skill-card__badge--wait {
  background: var(--anc-color-stone-shadow);
  color: var(--anc-color-white);
}
.anc-skill-card__badge--ready {
  background: var(--anc-color-moss);
  color: var(--anc-color-white);
}
.anc-skill-card__badge--plain {
  background: var(--anc-color-parchment-deep);
  color: ${ink};
}

/* Scannable Visual Metric Badge Tray (icon + bold number + target pill) */
.anc-skill-card__metrics {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  padding: 4px;
  border: 2px solid var(--anc-color-timber);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment) 0%, var(--anc-color-parchment-deep) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45);
  flex-shrink: 0;
  min-width: 0;
}
.anc-skill-card__metric-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
}
.anc-skill-card__metric {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 5px;
  border: 1px solid var(--anc-color-timber);
  border-radius: 4px;
  background: var(--anc-color-parchment-light);
  color: ${ink};
  line-height: 1;
  box-shadow: 0 1px 0 rgba(30, 23, 46, 0.35);
  max-width: 100%;
}
.anc-skill-card__metric-icon {
  flex: none;
}
.anc-skill-card__metric-val {
  font-family: var(--anc-font-numeric);
  font-variant-numeric: tabular-nums;
  font-size: clamp(10.5px, 1.3vh, 13px);
  font-weight: 900;
  letter-spacing: -0.02em;
  line-height: 1;
  white-space: nowrap;
}
.anc-skill-card--compact .anc-skill-card__metric {
  padding: 1px 4px;
  gap: 2px;
}
.anc-skill-card--compact .anc-skill-card__metric-val {
  font-size: 10px;
}
.anc-skill-card__metric-sub {
  padding: 1px 3px;
  border-radius: 2px;
  background: rgba(30, 23, 46, 0.14);
  font-family: var(--anc-font-pixel);
  font-size: 0.48rem;
  font-weight: 700;
  line-height: 1;
  text-transform: uppercase;
  white-space: nowrap;
}

/* Semantic metric category rim accents */
.anc-skill-card__metric--strike,
.anc-skill-card__metric--sweep,
.anc-skill-card__metric--flurry {
  border-color: rgba(242, 132, 82, 0.85);
}
.anc-skill-card__metric--heal,
.anc-skill-card__metric--recovery {
  border-color: rgba(76, 224, 127, 0.85);
}
.anc-skill-card__metric--shield {
  border-color: rgba(108, 224, 242, 0.85);
}
.anc-skill-card__metric--burn {
  border-color: rgba(255, 174, 51, 0.9);
}
.anc-skill-card__metric--poison {
  border-color: rgba(107, 255, 127, 0.88);
}
.anc-skill-card__metric--dot,
.anc-skill-card__metric--invisible {
  border-color: rgba(196, 148, 255, 0.88);
}
.anc-skill-card__metric--stun,
.anc-skill-card__metric--empower,
.anc-skill-card__metric--provoke {
  border-color: rgba(255, 216, 77, 0.9);
}
.anc-skill-card__metric--speedUp,
.anc-skill-card__metric--cleanse {
  border-color: rgba(123, 224, 247, 0.88);
}
.anc-skill-card__metric--speedDown {
  border-color: rgba(168, 184, 204, 0.85);
}
.anc-skill-card__metric--expose {
  border-color: rgba(255, 123, 115, 0.88);
}

.anc-skill-card__target {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  gap: 3px;
  padding: 1px 6px;
  border: 1px solid rgba(30, 23, 46, 0.28);
  border-radius: 999px;
  background: rgba(30, 23, 46, 0.1);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.48rem;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
.anc-skill-card__target-icon {
  flex: none;
}

/* Fallback Description Strip (used when metrics are not passed) */
.anc-skill-card__body {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  padding: 4px 5px;
  border: 2px solid var(--anc-color-timber);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 1px 0 var(--anc-color-white),
    inset 0 -1px 0 var(--anc-color-parchment-deep);
  flex-shrink: 0;
  min-height: 3.4em;
  min-width: 0;
}
.anc-skill-card__desc {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  overflow: hidden;
  font-family: var(--anc-font-body);
  font-size: clamp(9.5px, 1.05vh, 11.5px);
  font-weight: 700;
  line-height: 1.25;
  color: ${ink};
  word-break: break-word;
}
.anc-skill-card--inspector .anc-skill-card__desc {
  font-size: 0.76rem;
  line-height: 1.3;
  -webkit-line-clamp: 4;
  line-clamp: 4;
}
.anc-skill-card--compact .anc-skill-card__body {
  min-height: 2.5em;
  padding: 3px 4px;
}
.anc-skill-card--compact .anc-skill-card__desc {
  font-size: clamp(9px, 1vh, 10.5px);
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

/* Dedicated Ancestral Origin / Lore Plaque (Team & Starter Reveal large cards only, #501) */
.anc-skill-card--lore {
  flex: 0 0 auto;
  height: auto !important;
  max-height: none !important;
  min-height: 0;
}
.anc-skill-card--lore .anc-skill-card__inner {
  height: auto;
  flex: 1 0 auto;
}
.anc-skill-card--lore .anc-skill-card__art {
  flex: 0 0 auto;
  aspect-ratio: 4 / 3;
  width: 100%;
  height: auto;
  min-height: 0;
}
.anc-skill-card--lore .anc-skill-card__art-img {
  object-fit: cover;
  object-position: center;
}
.anc-skill-card--lore .anc-skill-card__body {
  flex: 0 0 auto;
  justify-content: flex-start;
  min-height: 0;
  padding: 6px 8px;
}
.anc-skill-card--lore .anc-skill-card__desc {
  display: block;
  -webkit-line-clamp: unset;
  line-clamp: unset;
  overflow: visible;
}
.anc-skill-card__origin {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 5px 7px;
  border: 1.5px solid var(--anc-color-timber);
  border-left: 3px solid var(--anc-color-sunlight-deep);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, rgba(255, 252, 240, 0.96) 0%, rgba(242, 230, 200, 0.94) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
  flex: 0 0 auto;
  min-width: 0;
  text-align: left;
}
.anc-skill-card__origin-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--anc-font-pixel);
  font-size: 0.52rem;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--anc-color-timber-dark);
}
.anc-skill-card__origin-icon {
  width: 9px;
  height: 9px;
  flex: none;
}
.anc-skill-card__origin-text {
  display: block;
  font-family: var(--anc-font-body);
  font-size: 0.74rem;
  font-style: italic;
  font-weight: 600;
  line-height: 1.36;
  color: ${ink};
  word-break: break-word;
}

/* ==========================================================================
   Full Root-Class Elemental Collectible Card Skins (High Contrast >= 11:1)
   ========================================================================== */

/* Shared dark elemental text & tray contrast rules for the 6 root classes */
.anc-skill-card--emberoth,
.anc-skill-card--gravorn,
.anc-skill-card--thalune,
.anc-skill-card--zephyrn,
.anc-skill-card--noctharn,
.anc-skill-card--briaroth {
  color: var(--anc-color-white);
}
.anc-skill-card--emberoth .anc-skill-card__name,
.anc-skill-card--gravorn .anc-skill-card__name,
.anc-skill-card--thalune .anc-skill-card__name,
.anc-skill-card--zephyrn .anc-skill-card__name,
.anc-skill-card--noctharn .anc-skill-card__name,
.anc-skill-card--briaroth .anc-skill-card__name {
  text-shadow: 0 1px 0 ${ink};
}
.anc-skill-card--emberoth .anc-skill-card__slot,
.anc-skill-card--gravorn .anc-skill-card__slot,
.anc-skill-card--thalune .anc-skill-card__slot,
.anc-skill-card--zephyrn .anc-skill-card__slot,
.anc-skill-card--noctharn .anc-skill-card__slot,
.anc-skill-card--briaroth .anc-skill-card__slot {
  background: rgba(30, 23, 46, 0.55);
  border-color: rgba(255, 255, 255, 0.24);
  color: var(--anc-color-parchment-light);
}
.anc-skill-card--emberoth .anc-skill-card__metric-sub,
.anc-skill-card--gravorn .anc-skill-card__metric-sub,
.anc-skill-card--thalune .anc-skill-card__metric-sub,
.anc-skill-card--zephyrn .anc-skill-card__metric-sub,
.anc-skill-card--noctharn .anc-skill-card__metric-sub,
.anc-skill-card--briaroth .anc-skill-card__metric-sub {
  background: rgba(255, 255, 255, 0.14);
  color: var(--anc-color-gold-bright);
}
.anc-skill-card--emberoth .anc-skill-card__target,
.anc-skill-card--gravorn .anc-skill-card__target,
.anc-skill-card--thalune .anc-skill-card__target,
.anc-skill-card--zephyrn .anc-skill-card__target,
.anc-skill-card--noctharn .anc-skill-card__target,
.anc-skill-card--briaroth .anc-skill-card__target {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.22);
  color: var(--anc-color-parchment-light);
}

/* 1. EMBEROTH (Fire): Molten crimson-bronze card body + fiery amber-gold bevel */
.anc-skill-card--emberoth {
  border-color: #F2A73B;
  background: linear-gradient(180deg, #4B1D13 0%, #33140F 100%);
  box-shadow:
    inset 0 0 0 1px rgba(255, 212, 128, 0.42),
    inset 0 -3px 0 rgba(20, 7, 5, 0.65),
    0 4px 0 ${ink};
}
.anc-skill-card--emberoth .anc-skill-card__header {
  border-color: #D97E2B;
  background: linear-gradient(180deg, #5E2518 0%, #3B160F 100%);
  box-shadow: inset 0 1px 0 rgba(255, 206, 130, 0.26);
}
.anc-skill-card--emberoth .anc-skill-card__name { color: #FFF5E4; }
.anc-skill-card--emberoth .anc-skill-card__emblem {
  border-color: #F7B93E;
  background: radial-gradient(circle at 50% 40%, #8C2B19 0%, #3A120D 100%);
  box-shadow: 0 0 6px rgba(242, 167, 59, 0.55), 0 1px 0 ${ink};
}
.anc-skill-card--emberoth .anc-skill-card__art { border-color: #C76C26; }
.anc-skill-card--emberoth .anc-skill-card__art-backdrop {
  background: radial-gradient(circle at 50% 42%, #FFE599 0%, #E8672E 45%, #5E1712 100%);
}
.anc-skill-card--emberoth .anc-skill-card__metrics,
.anc-skill-card--emberoth .anc-skill-card__body {
  border-color: #B55B24;
  background: linear-gradient(180deg, #2B100B 0%, #210C08 100%);
  box-shadow: inset 0 1px 0 rgba(255, 190, 110, 0.16);
}
.anc-skill-card--emberoth .anc-skill-card__metric {
  background: linear-gradient(180deg, #471B12 0%, #33130D 100%);
  color: #FFF7EB;
}
.anc-skill-card--emberoth .anc-skill-card__desc { color: #FFF4E2; }
.anc-skill-card--emberoth .anc-skill-card__origin {
  border-color: #8F441B;
  border-left-color: #F2A73B;
  background: linear-gradient(180deg, #1E0B07 0%, #150704 100%);
  box-shadow: inset 0 1px 0 rgba(255, 200, 120, 0.14);
}
.anc-skill-card--emberoth .anc-skill-card__origin-label { color: #FFD178; }
.anc-skill-card--emberoth .anc-skill-card__origin-text { color: #FCEBD4; }

/* 2. GRAVORN (Stone): Carved granite-slate & terracotta-ochre + hammered bronze bevel */
.anc-skill-card--gravorn {
  border-color: #C9A469;
  background: linear-gradient(180deg, #3D342D 0%, #2A2420 100%);
  box-shadow:
    inset 0 0 0 1px rgba(242, 224, 186, 0.36),
    inset 0 -3px 0 rgba(18, 15, 13, 0.65),
    0 4px 0 ${ink};
}
.anc-skill-card--gravorn .anc-skill-card__header {
  border-color: #A68553;
  background: linear-gradient(180deg, #4C4138 0%, #332B26 100%);
  box-shadow: inset 0 1px 0 rgba(245, 232, 200, 0.22);
}
.anc-skill-card--gravorn .anc-skill-card__name { color: #FBF5E8; }
.anc-skill-card--gravorn .anc-skill-card__emblem {
  border-color: #D9B77B;
  background: radial-gradient(circle at 50% 40%, #6E5F4E 0%, #2D2621 100%);
  box-shadow: 0 0 6px rgba(201, 164, 105, 0.45), 0 1px 0 ${ink};
}
.anc-skill-card--gravorn .anc-skill-card__art { border-color: #967A52; }
.anc-skill-card--gravorn .anc-skill-card__art-backdrop {
  background: radial-gradient(circle at 50% 42%, #F5EBCE 0%, #A9987B 48%, #3B332B 100%);
}
.anc-skill-card--gravorn .anc-skill-card__metrics,
.anc-skill-card--gravorn .anc-skill-card__body {
  border-color: #826B4C;
  background: linear-gradient(180deg, #25201C 0%, #1C1815 100%);
  box-shadow: inset 0 1px 0 rgba(240, 222, 184, 0.14);
}
.anc-skill-card--gravorn .anc-skill-card__metric {
  background: linear-gradient(180deg, #3C342D 0%, #2B2520 100%);
  color: #FFF9EE;
}
.anc-skill-card--gravorn .anc-skill-card__desc { color: #F7F0E1; }
.anc-skill-card--gravorn .anc-skill-card__origin {
  border-color: #6B573D;
  border-left-color: #C9A469;
  background: linear-gradient(180deg, #1A1613 0%, #13100D 100%);
  box-shadow: inset 0 1px 0 rgba(242, 224, 186, 0.14);
}
.anc-skill-card--gravorn .anc-skill-card__origin-label { color: #E7CB96; }
.anc-skill-card--gravorn .anc-skill-card__origin-text { color: #F1E8D7; }

/* 3. THALUNE (Water): Luminous ocean-azure & seafoam-teal + pearl-cyan bevel */
.anc-skill-card--thalune {
  border-color: #6EDDF0;
  background: linear-gradient(180deg, #173D56 0%, #0F283A 100%);
  box-shadow:
    inset 0 0 0 1px rgba(190, 248, 255, 0.42),
    inset 0 -3px 0 rgba(8, 22, 34, 0.65),
    0 4px 0 ${ink};
}
.anc-skill-card--thalune .anc-skill-card__header {
  border-color: #4BB8D4;
  background: linear-gradient(180deg, #1F4E6D 0%, #133349 100%);
  box-shadow: inset 0 1px 0 rgba(195, 248, 255, 0.25);
}
.anc-skill-card--thalune .anc-skill-card__name { color: #F0FCFF; }
.anc-skill-card--thalune .anc-skill-card__emblem {
  border-color: #8CE9F5;
  background: radial-gradient(circle at 50% 40%, #287596 0%, #0E2A3D 100%);
  box-shadow: 0 0 6px rgba(110, 221, 240, 0.55), 0 1px 0 ${ink};
}
.anc-skill-card--thalune .anc-skill-card__art { border-color: #3EA2C0; }
.anc-skill-card--thalune .anc-skill-card__art-backdrop {
  background: radial-gradient(circle at 50% 42%, #E3FCFF 0%, #44A8C7 46%, #13364D 100%);
}
.anc-skill-card--thalune .anc-skill-card__metrics,
.anc-skill-card--thalune .anc-skill-card__body {
  border-color: #2E7A99;
  background: linear-gradient(180deg, #0D2333 0%, #091B28 100%);
  box-shadow: inset 0 1px 0 rgba(165, 238, 252, 0.16);
}
.anc-skill-card--thalune .anc-skill-card__metric {
  background: linear-gradient(180deg, #163B52 0%, #102B3D 100%);
  color: #F4FDFF;
}
.anc-skill-card--thalune .anc-skill-card__desc { color: #ECFBFF; }
.anc-skill-card--thalune .anc-skill-card__origin {
  border-color: #25627D;
  border-left-color: #6EDDF0;
  background: linear-gradient(180deg, #081824 0%, #05111B 100%);
  box-shadow: inset 0 1px 0 rgba(165, 238, 252, 0.14);
}
.anc-skill-card--thalune .anc-skill-card__origin-label { color: #9AF0FF; }
.anc-skill-card--thalune .anc-skill-card__origin-text { color: #E0F8FF; }

/* 4. ZEPHYRN (Wind): Sky-emerald & tempest-teal + bright mint-gold bevel */
.anc-skill-card--zephyrn {
  border-color: #86EBD2;
  background: linear-gradient(180deg, #19473E 0%, #10302B 100%);
  box-shadow:
    inset 0 0 0 1px rgba(217, 242, 155, 0.42),
    inset 0 -3px 0 rgba(8, 26, 22, 0.65),
    0 4px 0 ${ink};
}
.anc-skill-card--zephyrn .anc-skill-card__header {
  border-color: #54BA9E;
  background: linear-gradient(180deg, #21594E 0%, #143B34 100%);
  box-shadow: inset 0 1px 0 rgba(204, 255, 240, 0.24);
}
.anc-skill-card--zephyrn .anc-skill-card__name { color: #F2FFF9; }
.anc-skill-card--zephyrn .anc-skill-card__emblem {
  border-color: #D9F29B;
  background: radial-gradient(circle at 50% 40%, #2A7D6D 0%, #10302A 100%);
  box-shadow: 0 0 6px rgba(134, 235, 210, 0.52), 0 1px 0 ${ink};
}
.anc-skill-card--zephyrn .anc-skill-card__art { border-color: #469E8A; }
.anc-skill-card--zephyrn .anc-skill-card__art-backdrop {
  background: radial-gradient(circle at 50% 42%, #F2FFFB 0%, #58BEB3 46%, #14423F 100%);
}
.anc-skill-card--zephyrn .anc-skill-card__metrics,
.anc-skill-card--zephyrn .anc-skill-card__body {
  border-color: #347C6D;
  background: linear-gradient(180deg, #0E2924 0%, #0A1F1B 100%);
  box-shadow: inset 0 1px 0 rgba(184, 252, 234, 0.16);
}
.anc-skill-card--zephyrn .anc-skill-card__metric {
  background: linear-gradient(180deg, #18423A 0%, #11302A 100%);
  color: #F4FFFA;
}
.anc-skill-card--zephyrn .anc-skill-card__desc { color: #EEFFF7; }
.anc-skill-card--zephyrn .anc-skill-card__origin {
  border-color: #2A6458;
  border-left-color: #86EBD2;
  background: linear-gradient(180deg, #091D19 0%, #061512 100%);
  box-shadow: inset 0 1px 0 rgba(184, 252, 234, 0.14);
}
.anc-skill-card--zephyrn .anc-skill-card__origin-label { color: #B4F7E2; }
.anc-skill-card--zephyrn .anc-skill-card__origin-text { color: #E2FFF4; }

/* 5. NOCTHARN (Night): Midnight obsidian-violet + glowing amethyst bevel */
.anc-skill-card--noctharn {
  border-color: #B487FF;
  background: linear-gradient(180deg, #281A42 0%, #1A112B 100%);
  box-shadow:
    inset 0 0 0 1px rgba(218, 190, 255, 0.42),
    inset 0 -3px 0 rgba(12, 7, 22, 0.72),
    0 4px 0 ${ink};
}
.anc-skill-card--noctharn .anc-skill-card__header {
  border-color: #8E5CE6;
  background: linear-gradient(180deg, #342254 0%, #22163A 100%);
  box-shadow: inset 0 1px 0 rgba(226, 204, 255, 0.25);
}
.anc-skill-card--noctharn .anc-skill-card__name { color: #F7F0FF; }
.anc-skill-card--noctharn .anc-skill-card__emblem {
  border-color: #D8B8FF;
  background: radial-gradient(circle at 50% 40%, #6A42B0 0%, #201238 100%);
  box-shadow: 0 0 7px rgba(180, 135, 255, 0.6), 0 1px 0 ${ink};
}
.anc-skill-card--noctharn .anc-skill-card__art { border-color: #7B4EC9; }
.anc-skill-card--noctharn .anc-skill-card__art-backdrop {
  background: radial-gradient(circle at 50% 42%, #DEC7FF 0%, #6D47AD 46%, #1D1030 100%);
}
.anc-skill-card--noctharn .anc-skill-card__metrics,
.anc-skill-card--noctharn .anc-skill-card__body {
  border-color: #5C3A96;
  background: linear-gradient(180deg, #160E26 0%, #100A1C 100%);
  box-shadow: inset 0 1px 0 rgba(210, 180, 255, 0.16);
}
.anc-skill-card--noctharn .anc-skill-card__metric {
  background: linear-gradient(180deg, #281B42 0%, #1D1330 100%);
  color: #FBF6FF;
}
.anc-skill-card--noctharn .anc-skill-card__desc { color: #F5ECFF; }
.anc-skill-card--noctharn .anc-skill-card__origin {
  border-color: #4C2F7D;
  border-left-color: #B487FF;
  background: linear-gradient(180deg, #100A1D 0%, #0A0613 100%);
  box-shadow: inset 0 1px 0 rgba(210, 180, 255, 0.14);
}
.anc-skill-card--noctharn .anc-skill-card__origin-label { color: #DEC2FF; }
.anc-skill-card--noctharn .anc-skill-card__origin-text { color: #EFE4FF; }

/* 6. BRIAROTH (Seed): Lush woodland-emerald & bark + sunlit leaf-gold bevel */
.anc-skill-card--briaroth {
  border-color: #B6DF63;
  background: linear-gradient(180deg, #1F4525 0%, #142E19 100%);
  box-shadow:
    inset 0 0 0 1px rgba(224, 252, 168, 0.4),
    inset 0 -3px 0 rgba(10, 24, 12, 0.65),
    0 4px 0 ${ink};
}
.anc-skill-card--briaroth .anc-skill-card__header {
  border-color: #7DB844;
  background: linear-gradient(180deg, #295730 0%, #193A1F 100%);
  box-shadow: inset 0 1px 0 rgba(220, 250, 168, 0.24);
}
.anc-skill-card--briaroth .anc-skill-card__name { color: #F7FDE8; }
.anc-skill-card--briaroth .anc-skill-card__emblem {
  border-color: #D4F07D;
  background: radial-gradient(circle at 50% 40%, #448533 0%, #16331A 100%);
  box-shadow: 0 0 6px rgba(182, 223, 99, 0.5), 0 1px 0 ${ink};
}
.anc-skill-card--briaroth .anc-skill-card__art { border-color: #639E3B; }
.anc-skill-card--briaroth .anc-skill-card__art-backdrop {
  background: radial-gradient(circle at 50% 42%, #E9FFBE 0%, #5BA341 46%, #183615 100%);
}
.anc-skill-card--briaroth .anc-skill-card__metrics,
.anc-skill-card--briaroth .anc-skill-card__body {
  border-color: #447A3C;
  background: linear-gradient(180deg, #112615 0%, #0C1D0F 100%);
  box-shadow: inset 0 1px 0 rgba(204, 245, 148, 0.16);
}
.anc-skill-card--briaroth .anc-skill-card__metric {
  background: linear-gradient(180deg, #1E4223 0%, #153019 100%);
  color: #FAFFEF;
}
.anc-skill-card--briaroth .anc-skill-card__desc { color: #F3FCE2; }
.anc-skill-card--briaroth .anc-skill-card__origin {
  border-color: #36632F;
  border-left-color: #B6DF63;
  background: linear-gradient(180deg, #0B1B0E 0%, #07130A 100%);
  box-shadow: inset 0 1px 0 rgba(204, 245, 148, 0.14);
}
.anc-skill-card--briaroth .anc-skill-card__origin-label { color: #D4F489; }
.anc-skill-card--briaroth .anc-skill-card__origin-text { color: #E9F9D4; }

/* 7. WANDERYN & PLAIN ATTACK: Warm antique sunlit parchment & carved timber */
.anc-skill-card--wanderyn,
.anc-skill-card--plain {
  border-color: var(--anc-color-timber-dark);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 56%, var(--anc-color-parchment-deep) 100%);
  color: ${ink};
  box-shadow:
    inset 0 0 0 1px rgba(255, 248, 224, 0.8),
    inset 0 -3px 0 rgba(110, 74, 46, 0.34),
    0 4px 0 ${ink};
}
.anc-skill-card--wanderyn .anc-skill-card__header,
.anc-skill-card--plain .anc-skill-card__header {
  border-color: var(--anc-color-timber);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white);
}
.anc-skill-card--wanderyn .anc-skill-card__name,
.anc-skill-card--plain .anc-skill-card__name {
  color: ${ink};
  text-shadow: none;
}
.anc-skill-card--wanderyn .anc-skill-card__slot,
.anc-skill-card--plain .anc-skill-card__slot {
  background: var(--anc-color-parchment-deep);
  border-color: rgba(110, 74, 46, 0.45);
  color: ${ink};
}
.anc-skill-card--wanderyn .anc-skill-card__emblem,
.anc-skill-card--plain .anc-skill-card__emblem {
  border-color: var(--anc-color-sunlight-deep);
  background: radial-gradient(circle at 50% 40%, #8C6432 0%, #4B301D 100%);
  box-shadow: 0 1px 0 ${ink};
}
.anc-skill-card--wanderyn .anc-skill-card__art,
.anc-skill-card--plain .anc-skill-card__art {
  border-color: var(--anc-color-timber-dark);
}
.anc-skill-card--wanderyn .anc-skill-card__art-backdrop,
.anc-skill-card--plain .anc-skill-card__art-backdrop {
  background: radial-gradient(circle at 50% 42%, #FFF3CE 0%, #C79B59 48%, #593B1D 100%);
}
.anc-skill-card--wanderyn .anc-skill-card__metrics,
.anc-skill-card--wanderyn .anc-skill-card__body,
.anc-skill-card--plain .anc-skill-card__metrics,
.anc-skill-card--plain .anc-skill-card__body {
  border-color: var(--anc-color-timber);
  background: linear-gradient(180deg, var(--anc-color-parchment) 0%, var(--anc-color-parchment-deep) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);
}
.anc-skill-card--wanderyn .anc-skill-card__metric,
.anc-skill-card--plain .anc-skill-card__metric {
  background: var(--anc-color-parchment-light);
  color: ${ink};
}
.anc-skill-card--wanderyn .anc-skill-card__metric-sub,
.anc-skill-card--plain .anc-skill-card__metric-sub {
  background: rgba(30, 23, 46, 0.12);
  color: var(--anc-color-timber-dark);
}
.anc-skill-card--wanderyn .anc-skill-card__target,
.anc-skill-card--plain .anc-skill-card__target {
  background: rgba(110, 74, 46, 0.14);
  border-color: rgba(110, 74, 46, 0.35);
  color: ${ink};
}
.anc-skill-card--wanderyn .anc-skill-card__desc,
.anc-skill-card--plain .anc-skill-card__desc {
  color: ${ink};
}
.anc-skill-card--wanderyn .anc-skill-card__origin,
.anc-skill-card--plain .anc-skill-card__origin {
  border-color: var(--anc-color-timber);
  border-left-color: var(--anc-color-sunlight-deep);
  background: linear-gradient(180deg, #FFFDF5 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white);
}
.anc-skill-card--wanderyn .anc-skill-card__origin-label,
.anc-skill-card--plain .anc-skill-card__origin-label {
  color: var(--anc-color-timber-dark);
}
.anc-skill-card--wanderyn .anc-skill-card__origin-text,
.anc-skill-card--plain .anc-skill-card__origin-text {
  color: ${ink};
}

/* Rare top star-gem crest */
.anc-skill-card--rare {
  box-shadow:
    inset 0 2px 0 var(--anc-color-gold-bright),
    inset 0 -3px 0 rgba(30, 23, 46, 0.45),
    0 4px 0 ${ink};
}
.anc-skill-card__rare-crest {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 16px;
  border: 2px solid ${ink};
  border-radius: 999px;
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-gold-bright) 48%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: 0 2px 0 ${ink}, 0 0 8px rgba(255, 225, 125, 0.72);
  pointer-events: none;
  animation: anc-skill-card-rare-glint 2.4s steps(4) infinite;
}
.anc-skill-card__rare-icon {
  width: 10px;
  height: 10px;
}

/* EX radiant golden double-border + diagonal shimmer layered OVER root-class card skins */
.anc-skill-card--ex {
  border-color: var(--anc-color-ex-gleam);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-gold-bright),
    inset 0 0 0 3px var(--anc-color-gold-border),
    0 0 14px rgba(255, 216, 77, 0.65),
    0 4px 0 ${ink};
}
.anc-skill-card--ex .anc-skill-card__header {
  border-color: var(--anc-color-ex-gleam);
}
.anc-skill-card__shimmer-clip {
  position: absolute;
  inset: 0;
  z-index: 3;
  border-radius: calc(var(--anc-radius-md) - 2px);
  overflow: hidden;
  pointer-events: none;
}
.anc-skill-card__ex-shimmer {
  position: absolute;
  inset: -20%;
  background: linear-gradient(
    115deg,
    transparent 34%,
    rgba(255, 255, 255, 0.36) 48%,
    rgba(255, 216, 77, 0.32) 54%,
    transparent 66%
  );
  animation: anc-skill-card-shimmer 2.8s steps(10) infinite;
}

/* Dynamic Pointer-Tracking Specular Foil Glint (#481) */
.anc-skill-card__foil-glint {
  position: absolute;
  inset: 0;
  z-index: 2;
  opacity: 0;
  pointer-events: none;
  background:
    radial-gradient(
      circle 120px at var(--anc-glint-x, 50%) var(--anc-glint-y, 50%),
      rgba(255, 250, 232, 0.36) 0%,
      rgba(255, 228, 168, 0.14) 38%,
      transparent 74%
    ),
    linear-gradient(
      125deg,
      transparent 24%,
      rgba(255, 252, 240, 0.2) 47%,
      rgba(255, 236, 180, 0.12) 53%,
      transparent 74%
    );
  background-size: 100% 100%, 220% 220%;
  background-position: center, var(--anc-glint-x, 50%) var(--anc-glint-y, 50%);
  mix-blend-mode: screen;
  transition: opacity 180ms ease;
}
.anc-skill-card--rare .anc-skill-card__foil-glint,
.anc-skill-card--ex .anc-skill-card__foil-glint {
  background:
    radial-gradient(
      circle 132px at var(--anc-glint-x, 50%) var(--anc-glint-y, 50%),
      rgba(255, 249, 214, 0.48) 0%,
      rgba(255, 216, 77, 0.26) 32%,
      rgba(182, 130, 255, 0.18) 56%,
      transparent 78%
    ),
    linear-gradient(
      118deg,
      transparent 16%,
      rgba(255, 216, 77, 0.3) 34%,
      rgba(255, 252, 238, 0.36) 46%,
      rgba(176, 122, 255, 0.32) 58%,
      rgba(125, 224, 255, 0.2) 68%,
      transparent 84%
    );
  background-size: 100% 100%, 240% 240%;
  background-position: center, var(--anc-glint-x, 50%) var(--anc-glint-y, 50%);
  mix-blend-mode: screen;
}

/* Mystic Plum-Velvet Mystery Battle Card Mode */
.anc-skill-card--mystery {
  border-color: var(--anc-color-sunlight);
  background: linear-gradient(180deg, var(--anc-color-mystery-edge) 0%, var(--anc-color-mystery-bg) 60%, #171026 100%);
  color: var(--anc-color-parchment-light);
  box-shadow:
    inset 0 0 0 2px ${ink},
    inset 0 2px 0 rgba(255, 216, 77, 0.3),
    0 4px 0 ${ink};
}
.anc-skill-card--mystery.anc-skill-card--ex {
  border-color: var(--anc-color-ex-gleam);
  box-shadow:
    inset 0 0 0 2px ${ink},
    0 0 0 2px var(--anc-color-gold-bright),
    0 0 12px rgba(255, 216, 77, 0.52),
    0 4px 0 ${ink};
}
.anc-skill-card--mystery .anc-skill-card__header {
  background: linear-gradient(180deg, #2D2045 0%, var(--anc-color-mystery-bg) 100%);
  border-color: var(--anc-color-sunlight-deep);
  box-shadow: inset 0 1px 0 rgba(255, 225, 125, 0.22);
}
.anc-skill-card--mystery .anc-skill-card__name {
  color: var(--anc-color-gold-bright);
  font-family: var(--anc-font-pixel);
  font-size: 0.64rem;
  letter-spacing: 0.04em;
}
.anc-skill-card--mystery .anc-skill-card__mystery-slot-icon {
  color: var(--anc-color-gold-bright);
}
.anc-skill-card--mystery .anc-skill-card__ex-pill {
  position: static;
  box-shadow: none;
}
.anc-skill-card--mystery .anc-skill-card__art {
  border-color: var(--anc-color-sunlight-deep);
}
.anc-skill-card--mystery .anc-skill-card__art-backdrop {
  background: radial-gradient(circle at 50% 45%, #463268 0%, var(--anc-color-mystery-bg) 62%, #150F22 100%);
}
.anc-skill-card__mystery-seal {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 2px solid var(--anc-color-sunlight);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #2A1E42 0%, ${ink} 100%);
  box-shadow: inset 0 2px 0 rgba(255, 225, 125, 0.32), 0 3px 0 ${ink};
}
.anc-skill-card--compact .anc-skill-card__mystery-seal {
  width: 34px;
  height: 34px;
}
.anc-skill-card__mystery-q {
  font-family: var(--anc-font-pixel);
  font-size: 1.45rem;
  font-weight: 700;
  line-height: 1;
  color: var(--anc-color-ex-gleam);
  text-shadow: 0 2px 0 ${ink};
}
.anc-skill-card--compact .anc-skill-card__mystery-q {
  font-size: 1.15rem;
}
.anc-skill-card--mystery .anc-skill-card__body {
  justify-content: center;
  background: linear-gradient(180deg, #2E2148 0%, var(--anc-color-mystery-bg) 100%);
  border-color: var(--anc-color-sunlight-deep);
  box-shadow: inset 0 1px 0 rgba(255, 225, 125, 0.16);
}
.anc-skill-card--mystery .anc-skill-card__desc {
  color: var(--anc-color-parchment);
  text-align: center;
  font-family: var(--anc-font-pixel);
  font-size: 0.6rem;
  letter-spacing: 0.04em;
}
.anc-skill-card__mystery-shimmer {
  position: absolute;
  inset: -20%;
  background: linear-gradient(
    115deg,
    transparent 36%,
    rgba(255, 216, 77, 0.16) 50%,
    transparent 64%
  );
  animation: anc-skill-card-shimmer 3.2s steps(8) infinite;
}

/* Tactile 3D Hover Tilt, Foil Glint, Focus, Press-Squish, Select, Sibling Fan-Spread, and Disabled States (#481) */
@media (hover: hover) {
  .anc-skill-card--interactive:not(:disabled):hover {
    transform: perspective(680px) translateY(-9px) scale(1.035) rotateX(var(--anc-tilt-x, 0deg)) rotateY(var(--anc-tilt-y, 0deg));
    z-index: 6;
    will-change: transform;
    transition: transform 90ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 140ms ease, filter 120ms ease;
    box-shadow:
      0 0 0 2px var(--anc-color-gold-bright),
      0 14px 24px rgba(30, 23, 46, 0.38),
      0 5px 0 ${ink};
  }
  .anc-skill-card--ex.anc-skill-card--interactive:not(:disabled):hover {
    box-shadow:
      inset 0 0 0 2px var(--anc-color-gold-bright),
      0 0 0 2px var(--anc-color-ex-gleam),
      0 0 22px rgba(255, 216, 77, 0.72),
      0 14px 24px rgba(30, 23, 46, 0.38),
      0 5px 0 ${ink};
  }
  .anc-skill-card--interactive:not(:disabled):hover .anc-skill-card__foil-glint {
    opacity: 1;
  }
  .anc-skill-card--rare.anc-skill-card--interactive:not(:disabled):hover .anc-skill-card__foil-glint,
  .anc-skill-card--ex.anc-skill-card--interactive:not(:disabled):hover .anc-skill-card__foil-glint {
    opacity: 1;
    filter: saturate(1.18) brightness(1.06);
  }

  /* Pure-CSS Sibling Deck Fan-Spread inside horizontal card hands (supports direct cards and slot wrappers) */
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > .anc-skill-card:not(.anc-skill-card--selected):has(+ .anc-skill-card--interactive:not(:disabled):hover),
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > :has(> .anc-skill-card):has(+ * > .anc-skill-card--interactive:not(:disabled):hover) > .anc-skill-card:not(.anc-skill-card--selected) {
    transform: translateX(-4px) rotate(-1.2deg);
  }
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > .anc-skill-card--interactive:not(:disabled):hover + .anc-skill-card:not(.anc-skill-card--selected),
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > :has(> .anc-skill-card--interactive:not(:disabled):hover) + * > .anc-skill-card:not(.anc-skill-card--selected) {
    transform: translateX(4px) rotate(1.2deg);
  }
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > .anc-skill-card--selected:has(+ .anc-skill-card--interactive:not(:disabled):hover),
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > :has(> .anc-skill-card--selected):has(+ * > .anc-skill-card--interactive:not(:disabled):hover) > .anc-skill-card--selected {
    transform: translateY(-8px) scale(1.03) translateX(-4px) rotate(-1.2deg);
  }
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > .anc-skill-card--interactive:not(:disabled):hover + .anc-skill-card--selected,
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > :has(> .anc-skill-card--interactive:not(:disabled):hover) + * > .anc-skill-card--selected {
    transform: translateY(-8px) scale(1.03) translateX(4px) rotate(1.2deg);
  }
}
.anc-skill-card--interactive:not(:disabled):focus-visible {
  transform: perspective(680px) translateY(-9px) scale(1.035) rotateX(var(--anc-tilt-x, 0deg)) rotateY(var(--anc-tilt-y, 0deg));
  z-index: 6;
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
  box-shadow:
    0 0 0 2px var(--anc-color-sunlight),
    0 14px 24px rgba(30, 23, 46, 0.38),
    0 5px 0 ${ink};
}
.anc-skill-card--interactive:not(:disabled):focus-visible .anc-skill-card__foil-glint {
  opacity: 0.9;
}
.anc-skill-card--interactive:not(:disabled):active {
  transform: perspective(680px) translateY(-2px) scale(0.975);
  z-index: 6;
  transition: transform 65ms cubic-bezier(0.2, 0.9, 0.3, 1), box-shadow 80ms ease;
  box-shadow:
    0 0 0 2px var(--anc-color-sunlight),
    0 4px 10px rgba(30, 23, 46, 0.3),
    0 2px 0 ${ink};
}
.anc-skill-card--selected {
  transform: translateY(-8px) scale(1.03);
  z-index: 5;
  border-color: var(--anc-color-gold-bright);
  box-shadow:
    0 0 0 3px var(--anc-color-sunlight),
    0 0 18px rgba(255, 216, 77, 0.72),
    0 10px 18px rgba(30, 23, 46, 0.34);
}
@media (hover: hover) {
  .anc-skill-card--selected.anc-skill-card--interactive:not(:disabled):hover {
    transform: perspective(680px) translateY(-9px) scale(1.035) rotateX(var(--anc-tilt-x, 0deg)) rotateY(var(--anc-tilt-y, 0deg));
    z-index: 7;
  }
  .anc-skill-card--selected.anc-skill-card--interactive:not(:disabled):active {
    transform: perspective(680px) translateY(-2px) scale(0.975);
    z-index: 7;
  }
}
.anc-skill-card--disabled,
.anc-skill-card:disabled {
  cursor: not-allowed;
  filter: saturate(0.45) brightness(0.88);
  opacity: 0.72;
  transform: none;
}
.anc-skill-card--disabled .anc-skill-card__foil-glint,
.anc-skill-card:disabled .anc-skill-card__foil-glint {
  opacity: 0;
}

@media (max-width: 767px) {
  .anc-skill-card--dock {
    flex: 1 1 0;
    width: 100%;
    max-width: clamp(112px, 31vw, 156px);
    height: auto;
    padding: 3px;
  }
  .anc-skill-card--dock .anc-skill-card__inner {
    gap: 2px;
  }
  .anc-skill-card--dock .anc-skill-card__header {
    padding: 2px 3px;
    gap: 2px;
  }
  .anc-skill-card--dock .anc-skill-card__name {
    font-size: clamp(9px, 2.4vw, 11px);
  }
  .anc-skill-card--dock .anc-skill-card__emblem {
    width: 16px;
    height: 16px;
  }
  .anc-skill-card--dock .anc-skill-card__art {
    min-height: 0;
  }
  .anc-skill-card--dock .anc-skill-card__metrics {
    padding: 2px 3px;
    gap: 2px;
  }
  .anc-skill-card--dock .anc-skill-card__metric {
    padding: 1px 3px;
    gap: 2px;
  }
  .anc-skill-card--dock .anc-skill-card__metric-val {
    font-size: 10px;
  }
  .anc-skill-card--dock .anc-skill-card__body {
    padding: 3px 4px;
    min-height: 3.1em;
  }
  .anc-skill-card--lore .anc-skill-card__desc {
    font-size: 0.82rem;
    line-height: 1.38;
  }
  .anc-skill-card--lore .anc-skill-card__origin {
    padding: 6px 8px;
    gap: 4px;
  }
  .anc-skill-card--lore .anc-skill-card__origin-label {
    font-size: 0.56rem;
  }
  .anc-skill-card--lore .anc-skill-card__origin-text {
    font-size: 0.8rem;
    line-height: 1.42;
  }
}

@media (max-width: 480px) {
  .anc-skill-card--dock .anc-skill-card__slot {
    display: none;
  }
}

@keyframes anc-skill-card-shimmer {
  0% { transform: translateX(-115%); }
  100% { transform: translateX(115%); }
}
@keyframes anc-skill-card-rare-glint {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.22); }
}

/* ==========================================================================
   Notifications Pane, Drawer & Challenge Alert (#122, D-13)
   ========================================================================== */
.anc-notifs {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 4px 0 var(--anc-color-stone-shadow);
  overflow: hidden;
}
.anc-notifs__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 25%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-parchment-light);
  border-bottom: 2px solid ${ink};
  box-shadow: inset 0 -2px 0 var(--anc-color-sunlight);
}
.anc-notifs__title {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.15rem;
  font-weight: 800;
  text-shadow: 0 2px 0 ${ink};
}
.anc-notifs__title .anc-badge { text-shadow: none; }
.anc-notifs__actions { display: inline-flex; align-items: center; gap: var(--anc-space-xs); }
.anc-notifs__actions .anc-button--ghost { color: var(--anc-color-parchment-light); border-color: var(--anc-color-sunlight); }
.anc-notifs__empty { margin: 0; padding: var(--anc-space-lg) var(--anc-space-md); color: var(--anc-color-ink-soft); text-align: center; }
.anc-notifs__list { margin: 0; padding: 0; list-style: none; overflow-y: auto; }
.anc-notif + .anc-notif { border-top: 2px dashed var(--anc-color-parchment-deep); }
.anc-notif__button {
  display: flex;
  align-items: flex-start;
  gap: var(--anc-space-sm);
  width: 100%;
  min-height: var(--anc-tap);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 0;
  background: transparent;
  color: ${ink};
  font: inherit;
  text-align: left;
}
button.anc-notif__button { cursor: pointer; }
button.anc-notif__button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: -3px; }
.anc-notif--unread .anc-notif__button {
  background: linear-gradient(90deg, rgba(242, 179, 61, 0.28) 0%, rgba(255, 225, 125, 0.12) 100%);
  box-shadow: inset 4px 0 0 var(--anc-color-sunlight);
}
.anc-notif__icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  box-shadow: 0 2px 0 ${ink};
}
.anc-notif--objection .anc-notif__icon { color: var(--anc-color-ember); }
.anc-notif--reply .anc-notif__icon { color: var(--anc-color-sky); }
.anc-notif--challenge .anc-notif__icon { color: var(--anc-color-plum); }
.anc-notif__content { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.anc-notif__meta { display: flex; align-items: center; gap: var(--anc-space-xs); flex-wrap: wrap; }
.anc-notif__dot {
  padding: 0 4px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-gold-bright);
  font-family: var(--anc-font-pixel);
  font-size: 0.6rem;
  line-height: 16px;
}
.anc-notif__ago { font-family: var(--anc-font-numeric); font-size: 0.75rem; color: var(--anc-color-ink-soft); }
.anc-notif__headline { font-weight: 800; overflow-wrap: anywhere; }
.anc-notif__text { font-size: 0.88rem; color: var(--anc-color-ink-soft); overflow-wrap: anywhere; }
@media (hover: hover) {
  button.anc-notif__button:hover { background: var(--anc-color-parchment-light); }
  .anc-notifs__actions .anc-button--ghost:hover:not(:disabled) { color: ${ink}; }
}

.anc-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(30, 23, 46, 0.6);
}
.anc-drawer {
  width: 100%;
  max-height: 85dvh;
  display: flex;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  animation: anc-drawer-up 160ms steps(4) both;
}
.anc-drawer > .anc-notifs { max-height: 100%; border-radius: var(--anc-radius-md) var(--anc-radius-md) 0 0; box-shadow: 0 -4px 0 ${ink}; }
@media (min-width: ${breakpoints.tablet}px) {
  .anc-drawer-backdrop { align-items: stretch; justify-content: flex-end; }
  .anc-drawer { width: 400px; max-height: none; padding: var(--anc-space-md); animation-name: anc-drawer-left; }
  .anc-drawer > .anc-notifs { border-radius: var(--anc-radius-sm); box-shadow: 0 6px 0 ${ink}; }
}
@keyframes anc-drawer-up { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes anc-drawer-left { from { transform: translateX(24px); opacity: 0; } to { transform: none; opacity: 1; } }

.anc-challenge-alert {
  position: fixed;
  z-index: 55;
  left: var(--anc-space-sm);
  right: var(--anc-space-sm);
  bottom: calc(76px + env(safe-area-inset-bottom, 0px));
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 35%, var(--anc-color-parchment) 100%);
  color: ${ink};
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight), 0 4px 0 ${ink};
  animation: anc-drawer-up 160ms steps(4) both;
}
.anc-challenge-alert__icon { flex: none; color: var(--anc-color-plum); }
.anc-challenge-alert__content { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
.anc-challenge-alert__headline { font-family: var(--anc-font-heading); font-weight: 800; overflow-wrap: anywhere; }
.anc-challenge-alert__details { font-size: 0.85rem; color: var(--anc-color-ink-soft); }
.anc-challenge-alert__actions { display: inline-flex; align-items: center; gap: var(--anc-space-xs); flex: none; }
@media (min-width: ${breakpoints.tablet}px) {
  .anc-challenge-alert { left: auto; right: var(--anc-space-md); bottom: auto; top: 76px; width: 380px; }
}

/* ==========================================================================
   Reduced Motion Accessibility
   ========================================================================== */
${vfxChoreographyCss}
@media (prefers-reduced-motion: reduce) {
  .anc-creature__layer--ex {
    animation: none;
    filter: drop-shadow(1px 0 0 var(--anc-color-ex-gleam)) drop-shadow(-1px 0 0 var(--anc-color-ex-gleam));
  }
  .anc-drawer,
  .anc-challenge-alert,
  .anc-creature__sparkle::before,
  .anc-creature__sparkle::after,
  .anc-creature--anim-idle,
  .anc-creature--anim-hit,
  .anc-creature--anim-attack,
  .anc-vfx__burst,
  .anc-vfx__banner,
  .anc-vfx__piece,
  .anc-mystery-card__shimmer,
  .anc-skill-card__ex-shimmer,
  .anc-skill-card__mystery-shimmer,
  .anc-skill-card__rare-crest {
    animation: none;
  }
  .anc-b-figure--casting .anc-b-figure__sprite-wrap,
  .anc-pm-figure--casting .anc-pm-figure__sprite-wrap,
  .anc-b-figure--hit-impact .anc-b-figure__sprite-wrap,
  .anc-pm-figure--hit-impact .anc-pm-figure__sprite-wrap,
  .anc-b-figure--buff-impact .anc-b-figure__sprite-wrap,
  .anc-pm-figure--buff-impact .anc-pm-figure__sprite-wrap,
  .anc-b-arena--shake-light,
  .anc-b-arena--shake-medium,
  .anc-b-arena--shake-heavy,
  .anc-pm-arena--shake-light,
  .anc-pm-arena--shake-medium,
  .anc-pm-arena--shake-heavy,
  .anc-float-pop {
    animation: none !important;
  }
  .anc-button,
  .anc-sound-toggle,
  .anc-nav__button,
  .anc-sidebar-toggle,
  .anc-sidebar-expand,
  .anc-iconbtn,
  .anc-chip,
  .anc-stat__fill,
  .anc-skill-card,
  .anc-skill-card__foil-glint {
    transition: none;
  }
  .anc-skill-card__foil-glint {
    display: none;
    animation: none;
  }
  .anc-skill-card--interactive:not(:disabled):hover,
  .anc-skill-card--interactive:not(:disabled):focus-visible,
  .anc-skill-card--interactive:not(:disabled):active,
  .anc-skill-card--selected,
  .anc-skill-card--selected.anc-skill-card--interactive:not(:disabled):hover,
  .anc-skill-card--selected.anc-skill-card--interactive:not(:disabled):active,
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > .anc-skill-card:not(.anc-skill-card--selected):has(+ .anc-skill-card--interactive:not(:disabled):hover),
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > :has(> .anc-skill-card):has(+ * > .anc-skill-card--interactive:not(:disabled):hover) > .anc-skill-card:not(.anc-skill-card--selected),
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > .anc-skill-card--interactive:not(:disabled):hover + .anc-skill-card:not(.anc-skill-card--selected),
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > :has(> .anc-skill-card--interactive:not(:disabled):hover) + * > .anc-skill-card:not(.anc-skill-card--selected),
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > .anc-skill-card--selected:has(+ .anc-skill-card--interactive:not(:disabled):hover),
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > :has(> .anc-skill-card--selected):has(+ * > .anc-skill-card--interactive:not(:disabled):hover) > .anc-skill-card--selected,
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > .anc-skill-card--interactive:not(:disabled):hover + .anc-skill-card--selected,
  :is(.anc-b-card-hand, .anc-pvp-card-hand, [data-card-hand="true"]) > :has(> .anc-skill-card--interactive:not(:disabled):hover) + * > .anc-skill-card--selected {
    transform: none;
    will-change: auto;
  }
}
`;
