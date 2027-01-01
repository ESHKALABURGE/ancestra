// Team: the creature in front stands on a sheet with its cards. Also the pieces the other creature pages share:
// a figure, a face, dots, stats, a badge, a small card, a tip and what opens over a page.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const teamScreenCss = `
/* here it opens over the team only: the header and the menu stay in sight */
.anc-team .anc-over { position: absolute; }
.anc-details { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; max-width: 620px; padding: 28px 36px; font-size: 1.12rem; line-height: 1.45; }
.anc-details__facts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; }
.anc-details .anc-stats { flex-wrap: wrap; gap: 6px 22px; }
.anc-details [role="status"]:empty { display: none; }
.anc-details__locked { color: var(--anc-alarm); font-weight: 700; }
.anc-nameform { display: flex; align-items: center; gap: 12px; }
.anc-nameform label { display: flex; flex: 1; align-items: center; gap: 12px; min-width: 0; font-weight: 700; }
.anc-nameform input { flex: 1; min-width: 0; height: var(--anc-tap); padding: 0 14px; font: 600 1rem/1.2 var(--anc-font-body); }

.anc-skillpage { display: grid; grid-template-columns: 440px minmax(0, 1fr); gap: 26px 40px; max-width: 1010px; padding: 34px 40px 28px; }
.anc-skillpage__art { position: relative; }
.anc-skillpage__seen { text-wrap: balance; }
.anc-skillpage__art img, .anc-skillpage__art .anc-mini__none { display: grid; width: 100%; height: 330px; aspect-ratio: auto; object-fit: cover; border-radius: 20px; box-shadow: 0 0 0 2px #1B1226; }
.anc-skillpage__art { --anc-gem-size: 17px; height: fit-content; border-radius: 20px; }
.anc-skillpage h2 small { margin-left: 6px; color: var(--anc-quiet); font: 700 1.06rem/1 var(--anc-font-body); text-transform: capitalize; }
.anc-skillpage__words { display: flex; flex-direction: column; gap: 12px; font-size: 1.12rem; line-height: 1.4; }
.anc-skillpage__words > .anc-facts { font-size: 1.4rem; }
.anc-skillpage__words > .anc-facts + p { font-size: 1.25rem; font-weight: 700; }
.anc-skillpage__story { margin-top: auto; }
/* where the skill lives: a small map of each region, with its maps lit */
.anc-liveson { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.anc-liveson button { display: inline-flex; align-items: center; gap: 9px; min-height: var(--anc-tap); padding: 4px 14px 4px 8px; border: 0; border-radius: 12px; background: var(--anc-raised); box-shadow: 0 0 0 1.5px var(--anc-line); color: inherit; font: inherit; font-weight: 700; cursor: pointer; }
.anc-liveson button:disabled { cursor: default; }
.anc-liveson__maps { display: grid; grid-template-columns: repeat(3, 9px); gap: 2px; }
.anc-liveson__maps > i { height: 9px; border-radius: 2px; background: var(--anc-hole); box-shadow: inset 0 0 0 1px var(--anc-line); }
.anc-liveson__maps > i[data-lit] { background: var(--anc-color-sunlight); box-shadow: 0 0 5px #FFAB2E; }
.anc-ex { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px; font-weight: 700; font-variant-numeric: tabular-nums; }
.anc-skillpage__row { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(4, 118px); justify-content: center; gap: 22px; padding-top: 6px; }
.anc-skillpage__art .anc-mana { --anc-mana: 60px; }
.anc-skillpage__row .anc-mini img { height: 84px; aspect-ratio: auto; }

/* ---------- the page ---------- */
.anc-frame__main:has(> .anc-team) { padding: 0; }
.anc-team { container: anc-team / inline-size; position: relative; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); height: 100%; min-height: 700px; }
.anc-team[hidden] { display: none; }
.anc-team__tabs { position: relative; z-index: 12; width: 440px; margin: 18px 48px 0; }
.anc-team[data-page="team"] { grid-template-rows: auto minmax(0, 1fr) auto; }
.anc-team[data-page="collection"], .anc-team[data-page="breeding"] { height: auto; min-height: 100%; }
.anc-coll { --anc-face: 102; display: grid; grid-template-columns: auto auto 64px; justify-content: center; gap: 0 46px; margin-top: 30px; padding: 26px 48px 38px; }
.anc-coll__tabs { display: none; }
.anc-coll > section { position: relative; }
.anc-coll__skills::before { content: ""; position: absolute; left: -24px; top: 10px; bottom: 10px; width: 2px; background: linear-gradient(transparent, var(--anc-line) 15% 85%, transparent); }
.anc-coll > section > header { display: flex; align-items: center; gap: 12px; height: 44px; margin-bottom: 10px; }
.anc-coll h2 { min-width: 0; margin: 0; overflow: hidden; color: var(--anc-heading); font: 800 1.4rem/1.25 var(--anc-font-heading); text-overflow: ellipsis; white-space: nowrap; }
.anc-coll__info { position: relative; flex: none; width: 34px; height: 34px; font: 800 1.12rem/1 var(--anc-font-body); }
.anc-coll__tree { width: 34px; height: 34px; }
.anc-coll__version { display: inline-flex; margin-left: auto; padding: 3px; border-radius: 99px; background: var(--anc-hollow); box-shadow: inset 0 0 0 1.5px var(--anc-line); }
.anc-coll__version > button { min-width: 44px; height: 34px; padding: 0 12px; border: 0; border-radius: 99px; background: none; color: inherit; font: 800 0.88rem/1 var(--anc-font-body); cursor: pointer; }
.anc-coll__version > button[aria-pressed="true"] { background: var(--anc-gold); color: #3A2010; }
.anc-coll__version + .anc-coll__count { margin-left: 12px; }
.anc-square--notex .anc-square__art { opacity: 0.35; filter: saturate(0.3); }
.anc-square__many { position: absolute; z-index: 3; left: 4px; bottom: 4px; padding: 0 6px; border-radius: 99px; background: rgba(28, 13, 9, 0.88); color: #FFE9B0; font: 800 0.75rem/1.5 var(--anc-font-body); }
.anc-coll__count { margin-left: auto; font-size: 1.12rem; font-weight: 800; white-space: nowrap; }
.anc-five { display: grid; grid-template-columns: repeat(5, calc(var(--anc-face) * 1px)); grid-auto-rows: calc(var(--anc-face) * 1px); gap: 10px; }
/* Four skills across, as wide as five creatures are. */
.anc-five.anc-five--skills { --anc-side: calc(var(--anc-face) * 1.25px + 2.5px); grid-template-columns: repeat(4, var(--anc-side)); grid-auto-rows: var(--anc-side); }
.anc-five .anc-face--none { background: none; box-shadow: inset 0 0 0 2px var(--anc-line), inset 0 4px 10px var(--anc-hollow); opacity: 0.75; }
.anc-facebtn--locked .anc-face__fig { filter: grayscale(1); opacity: 0.55; }
.anc-square[aria-pressed="true"], .anc-coll .anc-facebtn[aria-pressed="true"] .anc-face { box-shadow: 0 0 0 4px #FFD35A, 0 0 18px #FFAB2E; }
.anc-coll[data-by="creature"] .anc-square:not([aria-pressed="true"]):not(.anc-square--hidden) { opacity: 0.3; filter: saturate(0.5); }
.anc-coll[data-by="skill"] .anc-square:not([aria-pressed="true"]):not(.anc-square--hidden), .anc-coll[data-by="creature"] .anc-facebtn[aria-pressed="false"] { opacity: 0.5; }
.anc-square:focus-visible, .anc-coll__five button:focus-visible, .anc-coll__classes button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 4px; }
.anc-coll__five { display: flex; gap: 8px; margin-left: auto; }
.anc-coll__five button { width: 42px; height: 42px; padding: 0; overflow: hidden; border: 0; border-radius: 10px; background: #3A1410; box-shadow: 0 0 0 2px var(--anc-rim-gold); color: #FFF4E2; font: 800 1rem/1 var(--anc-font-body); cursor: pointer; }
.anc-details .anc-coll__five { justify-content: space-between; max-width: 360px; margin: 0; }
.anc-details .anc-coll__five button { width: 52px; height: 52px; }
.anc-coll__five [data-ex] { position: relative; box-shadow: 0 0 0 3px #FFE17D, 0 0 10px #FFC23A; }
.anc-coll__five [data-ex] img { animation: anc-ex-breathe 1.8s ease-in-out infinite alternate; }
.anc-coll__five [data-ex]::after { content: "EX"; position: absolute; right: 0; bottom: 0; padding: 0 4px; border-radius: 7px 0 0 0; background: var(--anc-gold); color: #3A2010; font: 800 0.75rem/1.3 var(--anc-font-heading); }
.anc-coll__five img { display: block; width: 100%; height: 100%; object-fit: cover; }
.anc-coll__classes { display: flex; flex-direction: column; gap: 14px; padding-top: 54px; }
.anc-coll__classes button { position: relative; display: grid; place-items: center; width: 64px; height: 64px; padding: 0; border: 0; border-radius: 50%; background: radial-gradient(circle at 50% 35%, #6D4A2F, #2D1B10); box-shadow: inset 0 0 0 2px #A0713A, inset 0 3px 8px rgba(0, 0, 0, 0.67); cursor: pointer; }
.anc-coll__classes button[aria-pressed="true"] { box-shadow: 0 0 0 3px #FFD35A, 0 0 14px #FFB93A; }
.anc-coll__classes button[data-none] { opacity: 0.4; }
.anc-coll__classes b { position: absolute; right: -6px; top: -6px; min-width: 26px; border-radius: 99px; background: var(--anc-gold); box-shadow: 0 0 0 2px var(--anc-rim-dark); color: #3A2010; font: 800 1rem/26px var(--anc-font-body); text-align: center; }
@container anc-team (max-width: 1351px) { .anc-coll { --anc-face: 92; } }
@container anc-team (max-width: 1251px) { .anc-coll { --anc-face: 76; } }
/* Too narrow for two grids next to each other: one at a time, with tabs above them. */
@container anc-team (max-width: 1091px) {
  .anc-coll { --anc-face: 96; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 12px; }
  .anc-coll > * { width: 100%; max-width: 520px; }
  .anc-coll[data-grid="creatures"] > .anc-coll__skills, .anc-coll[data-grid="creatures"] > .anc-coll__classes, .anc-coll[data-grid="skills"] > .anc-coll__creatures { display: none; }
  .anc-coll > .anc-coll__tabs { display: grid; grid-template-columns: 1fr 1fr; }
  .anc-coll > section { order: 2; }
  .anc-coll > section::before { content: none; }
  .anc-coll > section > header { gap: 8px; margin-bottom: 6px; }
  .anc-five { justify-content: space-between; }
  .anc-coll__classes { order: 1; flex-direction: row; justify-content: space-between; padding: 4px 0 0; }
}
@container anc-team (max-width: 767px) {
  .anc-coll { --anc-face: 62; gap: 6px; margin-top: 12px; padding: 16px 18px 24px; }
  .anc-coll h2 { font-size: 1.2rem; }
  .anc-coll > section > header { height: 38px; }
  .anc-five { gap: 8px 0; }
  .anc-coll__classes button { width: 48px; height: 48px; }
  .anc-coll__classes svg { width: 26px; height: 26px; }
  .anc-coll__classes b { right: -4px; top: -4px; min-width: 22px; font-size: 0.88rem; line-height: 22px; }
  .anc-coll__five { gap: 5px; }
}
@container anc-team (max-width: 345px) { .anc-coll { --anc-face: 52; } }

.anc-stage { position: relative; min-height: 0; overflow-x: clip; overflow-y: visible; }
/* A tall crown (--anc-reach) stays under the top of the stage. */
.anc-stage > .anc-fig { --anc-fig: min(440, 405 / var(--anc-reach, 1)); position: absolute; z-index: 11; left: 50%; bottom: -26px; margin-left: calc(var(--anc-fig) * -0.5px); pointer-events: none; }
.anc-faces { --anc-face: 88; position: absolute; z-index: 0; left: 48px; top: 18px; display: grid; gap: 14px; }
.anc-faces:hover, .anc-faces:focus-within { z-index: 20; }
.anc-facebtn { position: relative; border-radius: 50%; }
.anc-facebtn[aria-pressed="true"] .anc-face { box-shadow: 0 0 0 3px #FFD35A, 0 0 14px #FFB93A; }
.anc-facebtn .anc-tip { left: calc(100% + 18px); top: 0; }
.anc-stage__prev, .anc-stage__next { position: absolute; z-index: 12; top: calc(50% - 40px); width: 48px; height: 48px; }
.anc-stage > .anc-stage__tree { position: absolute; z-index: 12; right: 48px; top: 18px; width: 52px; height: 52px; }
.anc-stage__prev { left: calc(50% - 300px); }
.anc-stage__next { left: calc(50% + 252px); }
/* No layer of its own: the feet stand in front of the sheet, and the words of a card in front of the feet. */
.anc-teamsheet { z-index: auto; padding: 24px 48px 36px; }
.anc-teamsheet > header { display: flex; align-items: center; gap: 16px; height: 56px; margin-bottom: 20px; }
.anc-teamsheet h2 { margin: 0; overflow: hidden; color: var(--anc-heading); font: 800 1.75rem/1.25 var(--anc-font-heading); text-overflow: ellipsis; white-space: nowrap; }
.anc-teamsheet header > p { flex: 1; margin: 0; }
.anc-teamsheet .anc-stats { margin-left: auto; }
.anc-teamsheet__info { position: relative; flex: none; width: 34px; height: 34px; font: 800 1.12rem/1 var(--anc-font-body); }
/* The round "i" looks small, but a finger has the full 44px. */
.anc-teamsheet__info::after, .anc-coll__info::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; }
.anc-slots { display: flex; justify-content: center; gap: clamp(20px, 3.4vw, 56px); padding: 0 28px 0 38px; }
.anc-teamsheet .anc-slot:is(:hover, :focus-visible) { position: relative; z-index: 60; }
.anc-slot:first-child .anc-tip { margin-left: -100px; }
.anc-slot:last-child .anc-tip { margin-left: -230px; }
.anc-strip { display: none; }
@media (max-width: 1240px) {
  .anc-teamsheet > header { flex-wrap: wrap; height: auto; }
  .anc-slots { gap: 26px; overflow-x: auto; padding: 20px 20px 4px; }
  .anc-slot { flex: none; }
  .anc-skillpage { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-team { min-height: 0; }
  .anc-team[data-page="team"] { min-height: 560px; }
  .anc-team__tabs { width: auto; margin: 12px 16px 0; }
  .anc-stage > .anc-fig { --anc-fig: min(250, 200 / var(--anc-reach, 1)); left: 223px; bottom: -20px; }
  .anc-faces { --anc-face: 52; left: 16px; top: 10px; gap: 7px; }
  .anc-stage__prev, .anc-stage__next { display: none; }
  .anc-stage > .anc-stage__tree { right: 16px; top: 10px; width: 46px; height: 46px; }
  .anc-teamsheet { padding: 16px 18px 28px; }
  .anc-teamsheet > header { display: grid; grid-template-columns: minmax(0, 1fr) auto 36px; gap: 8px; margin: 0; }
  .anc-teamsheet h2 { font-size: 1.3rem; }
  .anc-classline { gap: 7px; }
  .anc-classline > span:not(.anc-dots) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .anc-classline > svg { width: 22px; height: 22px; }
  .anc-details .anc-classline > span:not(.anc-dots) { position: static; width: auto; height: auto; clip-path: none; }
  .anc-stats { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0; width: 100%; }
  .anc-stats > div { display: grid; grid-template-columns: 19px minmax(0, 1fr); gap: 0 5px; }
  .anc-stats svg { width: 18px; height: 18px; }
  .anc-stats dd { font-size: 1.12rem; line-height: 1.3; }
  .anc-stats dd[data-long] { font-size: 0.88rem; line-height: 1.66; }
  .anc-stats dt { grid-column: 1 / -1; font-size: 0.88rem; line-height: 1.25; }
  .anc-teamsheet header > p { grid-column: 1 / -1; }
  .anc-slots { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; overflow: visible; padding: 18px 2px 0 4px; }
  .anc-slot { width: auto; height: auto; }
  .anc-strip { display: grid; grid-template-columns: minmax(0, 1fr) 22px; align-items: center; gap: 8px; width: 100%; height: 78px; margin-top: 12px; padding: 0 12px 0 14px; border-radius: 16px; background: var(--anc-field-soft); box-shadow: inset 0 0 0 1.5px var(--anc-line); font-size: 0.94rem; line-height: 1.25; text-align: left; }
  .anc-strip > span { display: -webkit-box; max-height: 4.9em; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 4; }
  .anc-strip b { display: block; color: var(--anc-heading); font: 800 0.94rem/1.25 var(--anc-font-heading); }
  .anc-strip .anc-chevron { width: 22px; height: 22px; color: #B8741A; }

  .anc-details { gap: 10px; padding: 18px 18px; font-size: 1rem; }
  .anc-details .anc-nameform { gap: 8px; }
  .anc-details .anc-nameform .anc-button { padding-inline: 14px; }
  .anc-skillpage { grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 16px 16px 14px; }
  .anc-skillpage__row { order: -1; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; padding: 6px 46px 0 4px; }
  .anc-skillpage__row .anc-mini { padding: 3px; }
  .anc-skillpage__row .anc-mini img { height: auto; aspect-ratio: 1; }
  /* Here they only are pictures to press: the one that is open says it all. */
  .anc-skillpage__row :is(.anc-mini__name, .anc-facts) { display: none; }
  .anc-skillpage__row .anc-mini .anc-mana { --anc-mana: 22px; }
  .anc-skillpage__art img, .anc-skillpage__art .anc-mini__none { height: 176px; }
  .anc-skillpage h2 small { font-size: 0.94rem; }
  .anc-skillpage__words { gap: 6px; font-size: 1rem; }
  .anc-skillpage__words > .anc-facts { font-size: 1.2rem; }
  .anc-skillpage__words > .anc-facts + p { font-size: 1.06rem; }
}
@media (max-width: 345px) {
  .anc-stats > div { grid-template-columns: 14px minmax(0, 1fr); gap: 0 3px; }
  .anc-stats svg { width: 14px; height: 14px; }
  .anc-stats dd { font-size: 0.94rem; line-height: 1.55; }
  .anc-stats dd[data-long] { font-size: 0.8rem; line-height: 1.82; letter-spacing: -0.03em; }
  .anc-stats dt { font-size: 0.8rem; }
}
@media (prefers-reduced-motion: reduce) { .anc-slot, .anc-tip, .anc-square { transition: none; } .anc-coll__five [data-ex] img { animation: none; } }
`;

export function TeamScreenStyles() {
  return createElement("style", { "data-team-screen": "", dangerouslySetInnerHTML: { __html: teamScreenCss } });
}
