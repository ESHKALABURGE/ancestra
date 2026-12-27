// One stylesheet for the whole kit, built from tokens.ts. Mounted once by <ThemeStyles />.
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

.anc-frame {
  box-sizing: border-box;
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  grid-template-columns: 1fr;
  grid-template-rows: auto 1fr auto;
  grid-template-areas: "header" "main" "nav";
  background: var(--anc-color-stone);
  color: ${ink};
  font-family: var(--anc-font-body);
  line-height: 1.4;
}
.anc-frame *, .anc-frame *::before, .anc-frame *::after { box-sizing: border-box; }
.anc-frame__header {
  grid-area: header;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: var(--anc-color-parchment-deep);
  border-bottom: 2px solid ${ink};
}
.anc-frame__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.anc-frame__status { display: flex; align-items: center; gap: var(--anc-space-sm); flex-wrap: wrap; }
.anc-frame__main {
  grid-area: main;
  min-width: 0;
  padding: var(--anc-space-md);
  padding-bottom: calc(var(--anc-space-md) + env(safe-area-inset-bottom, 0px));
}
.anc-frame__nav { grid-area: nav; }
.anc-frame--focus { grid-template-rows: auto 1fr; grid-template-areas: "header" "main"; }

.anc-nav {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: space-around;
  gap: var(--anc-space-xs);
  padding: var(--anc-space-xs) var(--anc-space-xs) calc(var(--anc-space-xs) + env(safe-area-inset-bottom, 0px));
  background: var(--anc-color-parchment-deep);
  border-top: 2px solid ${ink};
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
  border: 2px solid transparent;
  border-radius: var(--anc-radius-md);
  background: transparent;
  color: ${ink};
  font: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}
.anc-nav__button[aria-current="page"] {
  background: var(--anc-color-sunlight);
  border-color: ${ink};
  box-shadow: 0 2px 0 ${ink};
}
.anc-nav__button:focus-visible { outline: 3px solid var(--anc-color-sky); outline-offset: 2px; }
.anc-nav__icon { display: inline-flex; width: 24px; height: 24px; align-items: center; justify-content: center; }

@media (min-width: ${breakpoints.tablet}px) {
  .anc-frame { grid-template-rows: auto auto 1fr; grid-template-areas: "header" "nav" "main"; }
  .anc-frame--focus { grid-template-rows: auto 1fr; grid-template-areas: "header" "main"; }
  .anc-nav { position: static; justify-content: flex-start; border-top: 0; border-bottom: 2px solid ${ink}; padding: var(--anc-space-xs) var(--anc-space-md); }
  .anc-nav__item { flex: 0 0 auto; }
  .anc-nav__button { flex-direction: row; gap: var(--anc-space-xs); font-size: 0.9rem; padding: var(--anc-space-xs) var(--anc-space-md); }
  .anc-frame__main { padding: var(--anc-space-lg); }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-frame {
    grid-template-columns: 200px 1fr;
    grid-template-rows: auto 1fr;
    grid-template-areas: "header header" "nav main";
  }
  .anc-frame--focus { grid-template-columns: 1fr; grid-template-areas: "header" "main"; }
  .anc-nav {
    flex-direction: column;
    justify-content: flex-start;
    border-bottom: 0;
    border-right: 2px solid ${ink};
    padding: var(--anc-space-md) var(--anc-space-sm);
    height: 100%;
  }
  .anc-nav__button { justify-content: flex-start; }
  .anc-frame__main { padding: var(--anc-space-xl); }
}

.anc-frame__main:focus { outline: none; }
.anc-skip {
  position: absolute;
  left: var(--anc-space-sm);
  top: -200px;
  z-index: 10;
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: var(--anc-color-sunlight);
  color: ${ink};
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-md);
  font-family: var(--anc-font-body);
  font-weight: 700;
}
.anc-skip:focus { top: var(--anc-space-sm); outline: 3px solid var(--anc-color-sky); outline-offset: 2px; }

.anc-icon { display: block; flex: none; image-rendering: pixelated; }

.anc-status { display: flex; align-items: center; gap: var(--anc-space-sm); flex-wrap: wrap; justify-content: flex-end; }
.anc-status__energy { display: inline-flex; align-items: center; gap: var(--anc-space-xs); }
.anc-status__num { font-family: var(--anc-font-numeric); }
.anc-status__reset { font-size: 0.8rem; font-weight: 600; color: var(--anc-color-ink-soft); white-space: nowrap; }
.anc-status__reset .anc-status__label, .anc-chip__name { display: none; }

.anc-iconbtn, .anc-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--anc-tap);
  min-width: var(--anc-tap);
  border: 2px solid ${ink};
  background: var(--anc-color-parchment-light);
  color: ${ink};
  box-shadow: 0 2px 0 ${ink};
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.anc-iconbtn { padding: 0; border-radius: var(--anc-radius-md); }
.anc-chip { gap: var(--anc-space-xs); padding: 2px; border-radius: 999px; }
.anc-iconbtn:active, .anc-chip:active { transform: translateY(2px); box-shadow: none; }
.anc-iconbtn:focus-visible, .anc-chip:focus-visible { outline: 3px solid var(--anc-color-sky); outline-offset: 2px; }
.anc-iconbtn[aria-current="page"], .anc-chip[aria-current="page"] { background: var(--anc-color-sunlight); }
.anc-iconbtn__count {
  position: absolute;
  top: -8px;
  right: -8px;
  min-width: 22px;
  padding: 0 4px;
  border: 2px solid ${ink};
  border-radius: 999px;
  background: var(--anc-color-ember);
  color: var(--anc-color-white);
  font-family: var(--anc-font-numeric);
  font-size: 0.7rem;
  line-height: 18px;
  text-align: center;
}
.anc-chip__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 2px solid ${ink};
  border-radius: 999px;
  background: var(--anc-color-plum);
  color: var(--anc-color-white);
  font-family: var(--anc-font-heading);
}

@media (hover: hover) {
  .anc-nav__button:not([aria-current="page"]):hover,
  .anc-iconbtn:not([aria-current="page"]):hover,
  .anc-chip:not([aria-current="page"]):hover { background: var(--anc-color-parchment); border-color: ${ink}; }
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-status__reset .anc-status__label, .anc-chip__name { display: inline; }
  .anc-chip { padding-right: var(--anc-space-md); }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-nav__button { font-size: 1rem; padding: var(--anc-space-sm) var(--anc-space-md); }
}

.anc-card {
  background: var(--anc-color-parchment);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-md);
  box-shadow: 0 3px 0 var(--anc-color-stone-shadow);
  padding: var(--anc-space-md);
}
.anc-card + .anc-card { margin-top: var(--anc-space-md); }
.anc-card--stone { background: var(--anc-color-stone); }
.anc-card--highlight { background: var(--anc-color-parchment-light); border-color: var(--anc-color-sunlight-deep); box-shadow: 0 3px 0 var(--anc-color-sunlight-deep); }
.anc-card__title { margin: 0 0 var(--anc-space-sm); font-family: var(--anc-font-heading); font-size: 1.1rem; }

.anc-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--anc-space-xs);
  min-height: var(--anc-tap);
  min-width: var(--anc-tap);
  padding: var(--anc-space-sm) var(--anc-space-lg);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-md);
  box-shadow: 0 3px 0 ${ink};
  font: inherit;
  font-weight: 700;
  color: ${ink};
  background: var(--anc-color-parchment-light);
  cursor: pointer;
  transition: transform 60ms steps(1), box-shadow 60ms steps(1);
}
.anc-button:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 ${ink}; }
.anc-button:focus-visible { outline: 3px solid var(--anc-color-sky); outline-offset: 2px; }
.anc-button:disabled { cursor: not-allowed; opacity: 0.55; box-shadow: none; }
.anc-button--primary { background: var(--anc-color-sunlight); }
.anc-button--danger { background: var(--anc-color-ember); color: var(--anc-color-white); }
.anc-button--ghost { background: transparent; box-shadow: none; border-color: transparent; }
.anc-button--small { min-height: 32px; padding: var(--anc-space-xs) var(--anc-space-md); font-size: 0.85rem; }
.anc-button--full { width: 100%; }
@media (pointer: coarse) { .anc-button--small { min-height: var(--anc-tap); } }

.anc-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  background: var(--anc-color-parchment-light);
  color: ${ink};
}
.anc-badge--energy { background: var(--anc-color-sunlight); }
.anc-badge--level { background: var(--anc-color-plum); color: var(--anc-color-white); }
.anc-badge--success { background: var(--anc-color-moss); color: var(--anc-color-white); }
.anc-badge--danger { background: var(--anc-color-ember); color: var(--anc-color-white); }
.anc-badge--info { background: var(--anc-color-sky); color: var(--anc-color-white); }
.anc-badge--locked { background: var(--anc-color-stone-shadow); color: var(--anc-color-white); }
.anc-badge--ex { background: var(--anc-color-ex-gleam); }

.anc-stat { display: grid; gap: 4px; }
.anc-stat__head { display: flex; justify-content: space-between; gap: var(--anc-space-sm); font-size: 0.85rem; font-weight: 700; }
.anc-stat__numbers { font-family: var(--anc-font-numeric); }
.anc-stat__track {
  height: 14px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  overflow: hidden;
}
.anc-stat__fill {
  height: 100%;
  background-color: var(--anc-stat-color, var(--anc-color-stone-dark));
  background-image: repeating-linear-gradient(90deg, transparent 0 6px, rgba(30, 23, 46, 0.18) 6px 8px);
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

.anc-total-level__value { font-family: var(--anc-font-numeric); }

.anc-skills__total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  margin-bottom: var(--anc-space-md);
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: var(--anc-color-parchment-light);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow: 0 3px 0 var(--anc-color-sunlight-deep);
}
.anc-skills__total-label { font-family: var(--anc-font-heading); font-weight: 700; font-size: 1rem; }
.anc-skills__total-value { font-family: var(--anc-font-numeric); font-weight: 700; font-size: 1.5rem; line-height: 1; }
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
}
.anc-skill--max { border-color: var(--anc-color-sunlight-deep); box-shadow: 0 2px 0 var(--anc-color-sunlight-deep); }
.anc-skill__head { display: flex; align-items: center; justify-content: space-between; gap: var(--anc-space-sm); min-width: 0; }
.anc-skill__name { font-family: var(--anc-font-heading); font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.anc-skill__badges { display: inline-flex; gap: var(--anc-space-xs); flex-shrink: 0; }
@media (min-width: ${breakpoints.tablet}px) {
  .anc-skills__list { grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
}

.anc-tasks__tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--anc-space-xs);
  margin-bottom: var(--anc-space-sm);
}
.anc-tasks__tab {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: var(--anc-tap);
  min-width: 0;
  padding: var(--anc-space-xs);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow: 0 3px 0 ${ink};
  font: inherit;
  font-family: var(--anc-font-heading);
  font-weight: 700;
  font-size: 0.9rem;
  color: ${ink};
  background: var(--anc-color-stone);
  cursor: pointer;
}
.anc-tasks__tab:focus-visible { outline: 3px solid var(--anc-color-sky); outline-offset: 2px; }
.anc-tasks__tab:active { transform: translateY(2px); box-shadow: 0 1px 0 ${ink}; }
.anc-tasks__tab--active { background: var(--anc-color-sunlight); box-shadow: 0 3px 0 var(--anc-color-sunlight-deep); }
.anc-tasks__count { font-family: var(--anc-font-numeric); font-size: 0.75rem; font-weight: 700; }
.anc-tasks__panel:focus-visible { outline: 3px solid var(--anc-color-sky); outline-offset: 2px; }
.anc-tasks__note { margin: 0 0 var(--anc-space-sm); font-size: 0.9rem; color: var(--anc-color-ink-soft); }
.anc-tasks__list { display: grid; gap: var(--anc-space-sm); margin: 0; padding: 0; list-style: none; }
.anc-task {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: "text tick" "rewards rewards" "progress progress";
  align-items: center;
  gap: var(--anc-space-xs) var(--anc-space-sm);
  padding: var(--anc-space-sm);
  background: var(--anc-color-parchment-light);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
}
.anc-task--quest { border-color: var(--anc-color-plum); box-shadow: 0 2px 0 var(--anc-color-plum); }
.anc-task--done { background: var(--anc-color-parchment-deep); }
.anc-task--done .anc-task__label { text-decoration: line-through; text-decoration-thickness: 2px; }
.anc-task__text { grid-area: text; display: grid; gap: 2px; min-width: 0; }
.anc-task__label { font-weight: 700; overflow-wrap: anywhere; }
.anc-task__skill { font-size: 0.8rem; color: var(--anc-color-ink-soft); }
.anc-task__detail { font-size: 0.85rem; color: var(--anc-color-ink-soft); overflow-wrap: anywhere; }
.anc-task__rewards { grid-area: rewards; display: flex; flex-wrap: wrap; gap: var(--anc-space-xs); }
.anc-task__progress { grid-area: progress; }
.anc-task__tick, .anc-task__done { grid-area: tick; justify-self: end; }
@media (min-width: ${breakpoints.tablet}px) {
  .anc-task {
    grid-template-columns: minmax(0, 1fr) auto auto;
    grid-template-areas: "text rewards tick" "progress progress progress";
  }
  .anc-tasks__tab { flex-direction: row; gap: var(--anc-space-sm); font-size: 1rem; }
}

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
.anc-creature__layer--ex { animation: anc-ex-gleam 1.2s steps(4) infinite; }
@keyframes anc-ex-gleam {
  0%, 100% { filter: drop-shadow(1px 0 0 var(--anc-color-ex-gleam)) drop-shadow(-1px 0 0 var(--anc-color-ex-gleam)); }
  50% { filter: drop-shadow(1px 0 0 var(--anc-color-white)) drop-shadow(-1px 0 0 var(--anc-color-white)) brightness(1.15); }
}
@media (prefers-reduced-motion: reduce) {
  .anc-creature__layer--ex { animation: none; filter: drop-shadow(1px 0 0 var(--anc-color-ex-gleam)) drop-shadow(-1px 0 0 var(--anc-color-ex-gleam)); }
  .anc-button { transition: none; }
  .anc-tasks__tab:active { transform: none; }
}
`;
