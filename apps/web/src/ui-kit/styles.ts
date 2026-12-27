// One stylesheet for the whole kit, built from tokens.ts. Mounted once by <ThemeStyles />.
// Aesthetic: Artsy Option #3 "Daylight Shrine — Sunlit 16-Bit Pixel RPG" (D-82, D-83).
// Class names all start with `anc-` so they never collide with screen code.
import { breakpoints, cssVariables } from "./tokens";

const rootVars = Object.entries(cssVariables())
  .map(([k, v]) => `  ${k}: ${v};`)
  .join("\n");

const ink = "var(--anc-color-ink)";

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
.anc-status__reset .anc-status__label, .anc-chip__name { display: none; }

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
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-status__reset .anc-status__label, .anc-chip__name { display: inline; }
  .anc-chip { padding-right: var(--anc-space-md); }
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
   Creature Rig Compositor, Animations (#207), EX Gleam (D-26) & Avatar
   ========================================================================== */
.anc-creature {
  position: relative;
  display: inline-block;
  overflow: hidden;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
.anc-creature--empty { border: 2px dashed var(--anc-color-stone-dark); border-radius: var(--anc-radius-sm); }
.anc-creature__layer {
  position: absolute;
  display: block;
  max-width: none;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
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
  image-rendering: pixelated;
  image-rendering: crisp-edges;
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
   6-Element Battle VFX Overlay (#207)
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
}
.anc-vfx__canvas {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
.anc-vfx__burst {
  position: absolute;
  inset: 0;
  opacity: 0;
  animation: anc-vfx-flash 420ms steps(4) 1;
}
.anc-vfx--emberoth .anc-vfx__burst { background: radial-gradient(circle, rgba(242, 179, 61, 0.35), transparent 65%); }
.anc-vfx--gravorn .anc-vfx__burst { background: radial-gradient(circle, rgba(207, 198, 180, 0.4), transparent 65%); }
.anc-vfx--thalune .anc-vfx__burst { background: radial-gradient(circle, rgba(95, 211, 223, 0.35), transparent 65%); }
.anc-vfx--zephyrn .anc-vfx__burst { background: radial-gradient(circle, rgba(166, 240, 236, 0.35), transparent 65%); }
.anc-vfx--noctharn .anc-vfx__burst { background: radial-gradient(circle, rgba(125, 76, 196, 0.38), transparent 65%); }
.anc-vfx--briaroth .anc-vfx__burst { background: radial-gradient(circle, rgba(135, 209, 88, 0.35), transparent 65%); }
.anc-vfx__banner {
  position: absolute;
  top: var(--anc-space-xs);
  left: 50%;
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
  animation: anc-vfx-banner-pop 760ms steps(4) 1;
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
  35% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes anc-vfx-banner-pop {
  0% { opacity: 0; transform: translate(-50%, 6px); }
  20% { opacity: 1; transform: translate(-50%, 0); }
  85% { opacity: 1; transform: translate(-50%, 0); }
  100% { opacity: 0; transform: translate(-50%, -4px); }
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
  .anc-mystery-card__shimmer {
    animation: none;
  }
  .anc-button,
  .anc-nav__button,
  .anc-sidebar-toggle,
  .anc-sidebar-expand,
  .anc-iconbtn,
  .anc-chip,
  .anc-stat__fill {
    transition: none;
  }
}
`;
