// Standalone Daylight Shrine Grand Season Championship styles for PvpTournament (#134, D-82, D-83).
import { useEffect } from "react";

const ink = "var(--anc-color-ink)";
const STYLE_ATTR = "data-anc-tournament-styles";

export const tournamentScreenCss = `
.anc-pvp-stack {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-md);
}
.anc-pvp-stack > * { min-width: 0; }
.anc-pvp-stack .anc-card + .anc-card { margin-top: 0; }
.anc-pvp-status-toast { margin: 0; font-size: 0.9rem; font-weight: 700; color: var(--anc-color-ember); }
.anc-pvp-status-toast:empty { display: none; }
.anc-pvp-actions { display: flex; flex-wrap: wrap; gap: var(--anc-space-sm); align-items: center; margin: var(--anc-space-sm) 0 0; }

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
.anc-pvp-tourney-rules__text { display: grid; gap: var(--anc-space-xs); }
.anc-pvp-tourney-rules__text p { margin: 0; font-size: 0.9rem; }

.anc-pvp-champion-plaque {
  background:
    radial-gradient(circle at 50% 0%, rgba(255, 225, 125, 0.55) 0%, transparent 60%),
    linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 45%, var(--anc-color-parchment-deep) 100%);
}
.anc-pvp-champion-plaque__inner { display: flex; align-items: center; gap: var(--anc-space-md); }
.anc-pvp-trophy {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 64px; height: 64px; border: 2px solid ${ink}; border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber-dark) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-gold-bright), 0 3px 0 ${ink};
}

.anc-pvp-table-wrap {
  width: 100%; overflow-x: auto; border: 2px solid ${ink};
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

.anc-pvp-fixtures { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--anc-space-sm); }
.anc-pvp-fixture {
  padding: var(--anc-space-sm) var(--anc-space-md); border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-pvp-fixture--yours { border-left: 6px solid var(--anc-color-sunlight); }
.anc-pvp-fixture--final {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, #FFF6D6 100%);
  box-shadow: inset 0 0 0 1px var(--anc-color-sunlight), 0 3px 0 var(--anc-color-gold-border);
}
.anc-pvp-fixture--live { border-left: 6px solid var(--anc-color-sky); }
.anc-pvp-fixture--done { background: var(--anc-color-stone-light); }
.anc-pvp-fixture__head { margin: 0; font-size: 0.94rem; }
.anc-pvp-fixture__badges { display: flex; flex-wrap: wrap; gap: var(--anc-space-xs); margin-top: var(--anc-space-xs); }
.anc-pvp-choice-row {
  margin: var(--anc-space-sm) 0 0; display: flex; flex-wrap: wrap;
  align-items: center; gap: var(--anc-space-sm); font-size: 0.88rem;
}
.anc-pvp-past-entry {
  display: grid; gap: var(--anc-space-sm); padding: var(--anc-space-md);
  border: 2px solid var(--anc-color-stone-dark); border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
}
.anc-pvp-past-entry + .anc-pvp-past-entry { margin-top: var(--anc-space-md); }
.anc-pvp-past-entry__title { margin: 0; font-family: var(--anc-font-heading); font-size: 0.96rem; }
`;

export function useTournamentScreenStyles(): void {
  useEffect(() => {
    if (typeof document === "undefined" || !document.head) return;
    if (document.head.querySelector(`style[${STYLE_ATTR}]`)) return;
    const el = document.createElement("style");
    el.setAttribute(STYLE_ATTR, "");
    el.textContent = tournamentScreenCss;
    document.head.appendChild(el);
  }, []);
}
