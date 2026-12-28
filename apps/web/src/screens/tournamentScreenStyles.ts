// Standalone Daylight Shrine Grand Season Championship styles for PvpTournament (#134, #176, D-82, D-83).
import { useEffect, useLayoutEffect } from "react";
import { breakpoints } from "../ui-kit";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const ink = "var(--anc-color-ink)";
const STYLE_ATTR = "data-anc-tournament-styles";

/** Widest phone viewport: matches ui-kit/styles.ts (screens.md section 1: phones are 375px to 430px, below tablet). */
export const TOURNAMENT_PHONE_MAX_WIDTH = `${breakpoints.tablet - 0.02}px`;

export const tournamentScreenCss = `
.anc-pvp-stack,
.anc-tourney-screen {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-md);
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
.anc-pvp-stack > *,
.anc-tourney-screen > * {
  min-width: 0;
  max-width: 100%;
}
.anc-pvp-stack .anc-card + .anc-card,
.anc-tourney-screen .anc-card + .anc-card {
  margin-top: 0;
}
.anc-tourney-screen .anc-button,
.anc-tourney-screen #tournament-size {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

.anc-pvp-status-toast {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--anc-color-ember);
  overflow-wrap: break-word;
}
.anc-pvp-status-toast:empty { display: none; }
.anc-pvp-muted { margin: 0; color: var(--anc-color-ink-soft); }
.anc-pvp-note { margin: var(--anc-space-xs) 0 0; font-size: 0.88rem; color: var(--anc-color-ink-soft); }
.anc-pvp-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--anc-space-sm);
  align-items: center;
  margin: var(--anc-space-sm) 0 0;
}
.anc-pvp-form { display: grid; gap: var(--anc-space-md); }
.anc-pvp-field { margin: 0; display: grid; gap: var(--anc-space-xs); }
.anc-pvp-field label {
  font-family: var(--anc-font-heading);
  font-size: 0.9rem;
  font-weight: 800;
  color: ${ink};
}
.anc-pvp-field__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-sm);
}
.anc-tourney-join-copy {
  margin: 0 0 var(--anc-space-sm);
  font-size: 0.94rem;
  line-height: 1.45;
  overflow-wrap: break-word;
}

.anc-pvp-tourney-banner {
  background:
    radial-gradient(circle at 92% 18%, rgba(255, 225, 125, 0.35) 0%, transparent 45%),
    linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
}
.anc-pvp-tourney-rules { display: flex; gap: var(--anc-space-md); align-items: flex-start; }
.anc-pvp-tourney-crest {
  display: inline-flex; align-items: center; justify-content: center;
  width: 48px; height: 48px; flex: none;
  border: 2px solid ${ink}; border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink}; box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 ${ink};
}
.anc-pvp-tourney-rules__text { display: grid; gap: var(--anc-space-xs); min-width: 0; flex: 1; }
.anc-pvp-tourney-rules__text p { margin: 0; font-size: 0.9rem; line-height: 1.45; }

.anc-pvp-champion-plaque {
  background:
    radial-gradient(circle at 50% 0%, rgba(255, 225, 125, 0.55) 0%, transparent 60%),
    linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 45%, var(--anc-color-parchment-deep) 100%);
}
.anc-pvp-champion-plaque__inner { display: flex; align-items: center; gap: var(--anc-space-md); }
.anc-pvp-champion-plaque__inner p { margin: 0; min-width: 0; overflow-wrap: break-word; }
.anc-pvp-trophy {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 64px; height: 64px; border: 2px solid ${ink}; border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber-dark) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-gold-bright), 0 3px 0 ${ink};
}

.anc-pvp-table-wrap {
  width: 100%; max-width: 100%; min-width: 0; overflow-x: auto;
  -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm); background: var(--anc-color-parchment-light);
  box-shadow: 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-pvp-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; font-variant-numeric: tabular-nums; }
.anc-pvp-table thead th {
  padding: var(--anc-space-sm);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-parchment-light); font-family: var(--anc-font-heading); font-size: 0.8rem;
  font-weight: 800; text-align: left; border-bottom: 2px solid ${ink};
  border-right: 1px solid rgba(255, 225, 125, 0.22); white-space: nowrap;
}
.anc-pvp-table thead th:last-child { border-right: 0; }
.anc-pvp-table tbody tr { background: var(--anc-color-parchment-light); }
.anc-pvp-table tbody tr:nth-child(even) { background: var(--anc-color-parchment); }
.anc-pvp-table tbody td {
  padding: var(--anc-space-sm); border-top: 1px solid var(--anc-color-ink);
  border-right: 1px solid rgba(30, 23, 46, 0.16); color: ${ink};
}
.anc-pvp-table tbody td:last-child { border-right: 0; }
.anc-pvp-rank-cell { font-family: var(--anc-font-pixel); font-weight: 700; text-align: center; width: 52px; }
.anc-pvp-rank-1 { background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%); color: ${ink}; box-shadow: inset 0 0 0 2px var(--anc-color-gold-border); }
.anc-pvp-rank-2 { background: linear-gradient(180deg, #F4F1EC 0%, #CFCAC0 100%); color: ${ink}; box-shadow: inset 0 0 0 2px var(--anc-color-stone-shadow); }
.anc-pvp-rank-3 { background: linear-gradient(180deg, #F0C69A 0%, #C98B56 100%); color: ${ink}; box-shadow: inset 0 0 0 2px var(--anc-color-timber); }
.anc-pvp-player-cell { font-weight: 800; font-family: var(--anc-font-heading); }
.anc-pvp-points-cell { font-family: var(--anc-font-pixel); font-weight: 700; }
.anc-pvp-table-notes {
  margin-top: var(--anc-space-sm); padding: var(--anc-space-xs) var(--anc-space-sm);
  border-left: 4px solid var(--anc-color-sunlight-deep); background: rgba(251, 243, 222, 0.72);
  font-size: 0.84rem; color: var(--anc-color-ink-soft);
}
.anc-pvp-table-notes p { margin: 2px 0; }

.anc-pvp-fixtures {
  margin: 0; padding: 0; list-style: none;
  display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--anc-space-sm);
}
.anc-pvp-fixture {
  padding: var(--anc-space-sm) var(--anc-space-md); border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: 0 3px 0 var(--anc-color-stone-shadow);
  min-width: 0;
  max-width: 100%;
}
.anc-pvp-fixture--yours { border-left: 6px solid var(--anc-color-sunlight); }
.anc-pvp-fixture--final {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, #FFF6D6 100%);
  box-shadow: inset 0 0 0 1px var(--anc-color-sunlight), 0 3px 0 var(--anc-color-gold-border);
}
.anc-pvp-fixture--live { border-left: 6px solid var(--anc-color-sky); }
.anc-pvp-fixture--done { background: var(--anc-color-stone-light); }
.anc-pvp-fixture__head { margin: 0; font-size: 0.94rem; line-height: 1.45; overflow-wrap: break-word; }
.anc-pvp-fixture__badges { display: flex; flex-wrap: wrap; gap: var(--anc-space-xs); margin-top: var(--anc-space-xs); }

.anc-tourney-matchup {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-xs);
  margin-top: var(--anc-space-xs);
  min-width: 0;
}
.anc-tourney-contender {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  padding: 4px 10px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 var(--anc-color-stone-shadow);
  color: ${ink};
  font-family: var(--anc-font-heading);
  font-size: 0.86rem;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.anc-tourney-contender--winner {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 var(--anc-color-gold-border);
}
.anc-tourney-matchup__vs {
  flex: none;
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--anc-color-ink-soft);
}

.anc-pvp-choice-row {
  margin: var(--anc-space-sm) 0 0; display: flex; flex-wrap: wrap;
  align-items: center; gap: var(--anc-space-sm); font-size: 0.88rem;
}
.anc-pvp-choice-row > span:empty { display: none; }

.anc-pvp-past-entry {
  display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--anc-space-sm);
  padding: var(--anc-space-md);
  border: 2px solid var(--anc-color-stone-dark); border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  min-width: 0; max-width: 100%;
}
.anc-pvp-past-entry > * { min-width: 0; }
.anc-pvp-past-entry--finished { border-left: 5px solid var(--anc-color-sunlight-deep); }
.anc-pvp-past-entry--cancelled { border-left: 5px solid var(--anc-color-stone-shadow); }
.anc-pvp-past-entry + .anc-pvp-past-entry { margin-top: var(--anc-space-md); }
.anc-pvp-past-entry__title { margin: 0; font-family: var(--anc-font-heading); font-size: 0.96rem; line-height: 1.4; overflow-wrap: break-word; }

/* ==========================================================================
   Phone Layout (375px to 430px, #176): zero page-level overflow, 44px+ tap
   targets, stacked round fixtures, pinned standings columns, dock clearance.
   ========================================================================== */
@media (max-width: ${TOURNAMENT_PHONE_MAX_WIDTH}) {
  .anc-tourney-screen {
    gap: var(--anc-space-sm);
    overflow-x: clip;
    padding-bottom: calc(var(--anc-tap) + var(--anc-space-lg) + env(safe-area-inset-bottom, 0px));
  }
  .anc-tourney-screen .anc-card {
    padding: var(--anc-space-sm) var(--anc-space-md);
    min-width: 0;
    max-width: 100%;
  }
  .anc-tourney-screen .anc-card__title {
    font-size: 1.02rem;
    line-height: 1.25;
    margin-bottom: var(--anc-space-sm);
    overflow-wrap: break-word;
  }
  .anc-tourney-screen .anc-pvp-status-toast {
    font-size: 0.88rem;
    line-height: 1.4;
  }
  .anc-tourney-screen .anc-tourney-join-copy {
    margin: 0 0 var(--anc-space-xs);
    font-size: 0.9rem;
  }

  .anc-tourney-screen .anc-pvp-tourney-rules {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--anc-space-sm);
  }
  .anc-tourney-screen .anc-pvp-tourney-crest {
    width: 40px;
    height: 40px;
  }
  .anc-tourney-screen .anc-pvp-tourney-rules__text {
    width: 100%;
    min-width: 0;
  }
  .anc-tourney-screen .anc-pvp-tourney-rules__text p {
    font-size: 0.88rem;
    line-height: 1.45;
    overflow-wrap: break-word;
  }

  .anc-tourney-screen .anc-pvp-champion-plaque .anc-pvp-champion-plaque__inner {
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: var(--anc-space-sm);
  }
  .anc-tourney-screen .anc-pvp-champion-plaque__inner p {
    font-size: 0.92rem;
    line-height: 1.45;
  }
  .anc-tourney-screen .anc-pvp-trophy {
    width: 56px;
    height: 56px;
  }

  .anc-tourney-screen .anc-pvp-form {
    gap: var(--anc-space-sm);
  }
  .anc-tourney-screen .anc-pvp-field__row {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-xs);
  }
  .anc-tourney-screen #tournament-size {
    width: 100%;
    min-height: var(--anc-tap);
    font-size: 1rem;
    touch-action: manipulation;
  }
  .anc-tourney-screen .anc-pvp-actions {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-xs);
  }

  .anc-tourney-screen .anc-pvp-choice-row {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-xs);
    margin-top: var(--anc-space-sm);
  }
  .anc-tourney-screen .anc-pvp-choice-row + .anc-pvp-choice-row {
    padding-top: var(--anc-space-sm);
    border-top: 1px dashed var(--anc-color-stone-dark);
  }
  .anc-tourney-screen .anc-pvp-choice-row > span {
    font-size: 0.84rem;
    line-height: 1.4;
    color: var(--anc-color-ink-soft);
    overflow-wrap: break-word;
  }
  .anc-tourney-screen .anc-pvp-choice-row strong[role="alert"] {
    display: block;
    padding: var(--anc-space-xs) var(--anc-space-sm);
    border: 2px solid var(--anc-color-ember);
    border-radius: var(--anc-radius-sm);
    background: var(--anc-color-class-emberoth-soft);
    color: var(--anc-color-ember);
    font-size: 0.85rem;
    line-height: 1.35;
  }
  .anc-tourney-screen .anc-button {
    width: 100%;
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    padding: var(--anc-space-sm) var(--anc-space-md);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    white-space: normal;
    text-align: center;
    line-height: 1.25;
  }

  .anc-tourney-screen .anc-pvp-fixtures {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--anc-space-sm);
  }
  .anc-tourney-screen .anc-pvp-fixture {
    display: flex;
    flex-direction: column;
    gap: var(--anc-space-xs);
    padding: var(--anc-space-sm) var(--anc-space-md);
  }
  .anc-tourney-screen .anc-pvp-fixture--group + .anc-pvp-fixture--final {
    margin-top: var(--anc-space-xs);
  }
  .anc-tourney-screen .anc-pvp-fixture__badges {
    order: 1;
    margin-top: 0;
    gap: 6px;
  }
  .anc-tourney-screen .anc-pvp-fixture__badges .anc-badge {
    font-size: 0.74rem;
    line-height: 1.2;
    padding: 3px 8px;
  }
  .anc-tourney-screen .anc-tourney-matchup {
    order: 2;
    margin-top: 0;
    gap: 6px;
  }
  .anc-tourney-screen .anc-tourney-contender {
    flex: 1 1 0;
    justify-content: center;
    padding: 6px 8px;
    font-size: 0.88rem;
  }
  .anc-tourney-screen .anc-pvp-fixture__head {
    order: 3;
    font-size: 0.88rem;
    line-height: 1.45;
  }
  .anc-tourney-screen .anc-pvp-fixture .anc-pvp-choice-row {
    order: 4;
  }

  .anc-tourney-screen .anc-pvp-table-wrap {
    max-width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
    touch-action: pan-x pan-y;
  }
  .anc-tourney-screen .anc-pvp-table {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 0.82rem;
  }
  .anc-tourney-screen .anc-pvp-table thead th {
    padding: 7px 8px;
    font-size: 0.72rem;
    line-height: 1.2;
  }
  .anc-tourney-screen .anc-pvp-table tbody td {
    padding: 8px;
    white-space: nowrap;
    text-align: center;
  }
  .anc-tourney-screen .anc-pvp-table tbody tr:first-child td {
    border-top: 0;
  }
  .anc-tourney-screen .anc-pvp-table th:nth-child(1),
  .anc-tourney-screen .anc-pvp-table td:nth-child(1) {
    position: sticky;
    left: 0;
    z-index: 2;
    box-sizing: border-box;
    width: 72px;
    min-width: 72px;
    max-width: 72px;
    padding-left: 4px;
    padding-right: 4px;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .anc-tourney-screen .anc-pvp-table th:nth-child(2),
  .anc-tourney-screen .anc-pvp-table td:nth-child(2) {
    position: sticky;
    left: 72px;
    z-index: 2;
    box-sizing: border-box;
    min-width: 80px;
    max-width: 108px;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    box-shadow: 3px 0 6px -2px rgba(30, 23, 46, 0.22);
  }
  .anc-tourney-screen .anc-pvp-table thead th:nth-child(1),
  .anc-tourney-screen .anc-pvp-table thead th:nth-child(2) {
    z-index: 3;
    background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber-dark) 100%);
  }
  .anc-tourney-screen .anc-pvp-table tbody tr:nth-child(odd) td:nth-child(1):not(.anc-pvp-rank-1):not(.anc-pvp-rank-2):not(.anc-pvp-rank-3),
  .anc-tourney-screen .anc-pvp-table tbody tr:nth-child(odd) td:nth-child(2) {
    background: var(--anc-color-parchment-light);
  }
  .anc-tourney-screen .anc-pvp-table tbody tr:nth-child(even) td:nth-child(1):not(.anc-pvp-rank-1):not(.anc-pvp-rank-2):not(.anc-pvp-rank-3),
  .anc-tourney-screen .anc-pvp-table tbody tr:nth-child(even) td:nth-child(2) {
    background: var(--anc-color-parchment);
  }
  .anc-tourney-screen .anc-pvp-table-notes {
    font-size: 0.82rem;
    line-height: 1.45;
    overflow-wrap: break-word;
  }

  .anc-tourney-screen .anc-pvp-past-entry {
    padding: var(--anc-space-sm);
    gap: var(--anc-space-xs);
  }
  .anc-tourney-screen .anc-pvp-past-entry + .anc-pvp-past-entry {
    margin-top: var(--anc-space-sm);
  }
  .anc-tourney-screen .anc-pvp-past-entry__title {
    font-size: 0.9rem;
    line-height: 1.4;
  }
}

@media (max-width: 400px) {
  .anc-tourney-screen .anc-card {
    padding: var(--anc-space-sm);
  }
  .anc-tourney-screen .anc-pvp-fixture {
    padding: var(--anc-space-sm);
  }
}
`;

/** Injects the Tournament stylesheet into document.head once in browser environments (never mutates SSR HTML). */
export function ensureTournamentScreenStyles(): void {
  if (typeof document === "undefined" || !document.head) return;
  const existing = document.head.querySelector(`style[${STYLE_ATTR}]`);
  if (existing) {
    if (existing.textContent !== tournamentScreenCss) existing.textContent = tournamentScreenCss;
    return;
  }
  const el = document.createElement("style");
  el.setAttribute(STYLE_ATTR, "");
  el.textContent = tournamentScreenCss;
  document.head.appendChild(el);
}

/** React hook that guarantees the Daylight Shrine Tournament stylesheet is loaded in the browser without affecting SSR markup. */
export function useTournamentScreenStyles(): void {
  useIsomorphicLayoutEffect(() => {
    ensureTournamentScreenStyles();
  }, []);
}
