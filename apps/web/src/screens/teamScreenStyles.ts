// Team: the creature in front stands on a sheet with its cards. Also the pieces the other creature pages share:
// a figure, a face, dots, stats, a badge, a small card, a tip and what opens over a page.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const teamScreenCss = `
/* ---------- a creature ---------- */
.anc-fig { width: calc(var(--anc-fig, 200) * 1px); height: calc(var(--anc-fig, 200) * 1px); }
.anc-fig > .anc-creature-sprite { transform: scale(calc(var(--anc-fig, 200) / 384)); transform-origin: 0 0; }
.anc-face { position: relative; display: block; flex: none; width: calc(var(--anc-face, 60) * 1px); height: calc(var(--anc-face, 60) * 1px); overflow: hidden; border-radius: 50%; background: radial-gradient(circle at 50% 30%, #F3DBA6, #B98A4C 75%); box-shadow: inset 0 0 0 2px #A0713A; }
.anc-face__fig { --anc-fig: calc(var(--anc-face, 60) * 1.95); position: absolute; left: calc((0.5 - var(--anc-face-x) * 1.95) * var(--anc-face, 60) * 1px); top: calc((0.5 - var(--anc-face-y) * 1.95) * var(--anc-face, 60) * 1px); pointer-events: none; }
.anc-face--none { background: rgba(26, 15, 8, 0.6); box-shadow: inset 0 0 0 2px rgba(217, 161, 63, 0.53); }
.anc-facebtn .anc-face--none::after { content: "+"; position: absolute; inset: 0; display: grid; place-items: center; color: rgba(255, 211, 90, 0.8); font: 700 calc(var(--anc-face, 60) * 0.4px)/1 var(--anc-font-body); }
.anc-face > b { position: absolute; left: 50%; bottom: 2px; min-width: 20px; padding: 0 6px; transform: translateX(-50%); border-radius: 9px; background: rgba(36, 21, 12, 0.9); color: #FFE17D; font: 800 0.88rem/1.4 var(--anc-font-body); text-align: center; }
.anc-dots { display: inline-flex; gap: 4px; vertical-align: middle; }
.anc-dots i { width: 14px; height: 14px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--anc-line); }
.anc-dots i[data-lit] { background: radial-gradient(circle at 35% 30%, #FFE9A0, #D99A2B 60%, #8A5512); box-shadow: none; }
.anc-classline { display: inline-flex; align-items: center; gap: 10px; font-weight: 700; white-space: nowrap; }
.anc-stats { display: flex; gap: 22px; margin: 0; }
.anc-stats > div { display: flex; align-items: center; gap: 7px; }
.anc-stats dd { margin: 0; font-size: 1.45rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.anc-stats dt { color: var(--anc-quiet); font-weight: 600; }

/* ---------- a badge and a small card ---------- */
.anc-shape { position: absolute; z-index: 8; left: -18px; top: -18px; width: var(--anc-shape, 74px); height: var(--anc-shape, 74px); filter: drop-shadow(0 4px 4px rgba(0, 0, 0, 0.6)); pointer-events: none; container-type: size; }
.anc-shape > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.anc-shape > svg + svg { inset: 24%; width: 52%; height: 52%; }
.anc-shape > b { position: absolute; inset: 0; display: grid; place-items: center; color: var(--anc-color-white); font: 800 35cqw/1 var(--anc-font-body); text-shadow: 0 2px 2px rgba(0, 0, 0, 0.8), 0 0 3px #000; }
.anc-shape > b[data-long] { font-size: 27cqw; }
.anc-shape--burn > b, .anc-shape--poison > b { padding-top: 18cqw; }
.anc-shape--heal > b { padding-bottom: 8cqw; }
.anc-mini { --anc-gem-size: 9px; position: relative; display: block; width: 100%; padding: 5px; border-radius: 14px; background: #3A1410; box-shadow: 0 0 0 2px var(--anc-color-ink); color: #FFF4E2; }
.anc-mini img, .anc-mini__none { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 10px; }
.anc-mini__none { display: grid; place-items: center; background: var(--anc-hole); color: var(--anc-line); font: 800 1.5rem/1 var(--anc-font-heading); }
.anc-mini__name { display: grid; place-items: center; height: 34px; font: 800 0.82rem/1.1 var(--anc-font-body); text-align: center; overflow-wrap: anywhere; }
.anc-mini .anc-shape { --anc-shape: 42px; left: -9px; top: -11px; }
.anc-minibtn, .anc-slot, .anc-facebtn, .anc-strip { padding: 0; border: 0; background: none; color: inherit; font-family: inherit; cursor: pointer; }
.anc-minibtn--on .anc-mini, .anc-slot--read .anc-mini { box-shadow: 0 0 0 3px var(--anc-color-sunlight), 0 0 14px #FFAB2E; }
.anc-minibtn:focus-visible, .anc-slot:focus-visible, .anc-facebtn:focus-visible, .anc-strip:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 4px; border-radius: 18px; }
.anc-facebtn:focus-visible { border-radius: 50%; }

/* ---------- a tip: read it by pointing ---------- */
.anc-tip { position: absolute; z-index: 60; display: flex; flex-direction: column; gap: 5px; width: 330px; padding: 14px 18px; border-radius: 16px; background: var(--anc-grain), var(--anc-color-parchment-light); background-blend-mode: multiply; box-shadow: 0 0 0 2px var(--anc-rim-gold), 0 0 0 5px var(--anc-rim), 0 14px 26px rgba(0, 0, 0, 0.7); color: var(--anc-color-ink); font: 600 1.06rem/1.35 var(--anc-font-body); text-align: left; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity 120ms; }
.anc-tip > b { color: var(--anc-heading); font: 800 1.2rem/1.25 var(--anc-font-heading); }

/* ---------- something open over the page ---------- */
.anc-over { position: absolute; inset: 0; z-index: 70; display: grid; place-items: center; padding: 20px; overflow-y: auto; background: rgba(18, 11, 7, 0.72); }
.anc-over__box { position: relative; width: 100%; }
.anc-over__close { position: absolute; z-index: 9; right: 18px; top: 16px; }
.anc-over h2 { margin: 0; padding-right: 50px; color: var(--anc-heading); font: 800 2rem/1.25 var(--anc-font-heading); }
.anc-over p { margin: 0; }
.anc-over p:empty { display: none; }
.anc-details { display: grid; gap: 14px; max-width: 620px; padding: 28px 36px; font-size: 1.12rem; line-height: 1.45; }
.anc-details__facts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; }
.anc-details__locked { color: var(--anc-color-ember); font-weight: 700; }
.anc-nameform { display: flex; align-items: center; gap: 12px; }
.anc-nameform label { display: flex; flex: 1; align-items: center; gap: 12px; min-width: 0; font-weight: 700; }
.anc-nameform input { flex: 1; min-width: 0; height: var(--anc-tap); padding: 0 14px; font: 600 1rem/1.2 var(--anc-font-body); }

.anc-skillpage { display: grid; grid-template-columns: 440px minmax(0, 1fr); gap: 26px 40px; max-width: 1010px; padding: 34px 40px 28px; }
.anc-skillpage__art { position: relative; }
.anc-skillpage__art img, .anc-skillpage__art .anc-mini__none { display: grid; width: 100%; height: 330px; aspect-ratio: auto; object-fit: cover; border-radius: 20px; box-shadow: 0 0 0 2px #1B1226; }
.anc-skillpage__art { --anc-gem-size: 17px; height: fit-content; border-radius: 20px; }
.anc-skillpage h2 small { margin-left: 6px; color: var(--anc-quiet); font: 700 1.06rem/1 var(--anc-font-body); text-transform: capitalize; }
.anc-skillpage__art .anc-shape { --anc-shape: 92px; left: -22px; top: -24px; }
.anc-skillpage__words { display: flex; flex-direction: column; gap: 12px; font-size: 1.12rem; line-height: 1.4; }
.anc-skillpage__words > h2 + p { font-size: 1.25rem; font-weight: 700; }
.anc-skillpage__story { margin-top: auto; }
.anc-ex { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px; font-weight: 700; font-variant-numeric: tabular-nums; }
.anc-skillpage__row { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(5, 118px); justify-content: center; gap: 22px; padding-top: 6px; }
.anc-skillpage__row .anc-mini img { height: 84px; aspect-ratio: auto; }

/* ---------- the page ---------- */
.anc-frame__main:has(> .anc-team) { padding: 0; }
.anc-team { container: anc-team / inline-size; position: relative; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); height: 100%; min-height: 700px; }
.anc-team__tabs { position: relative; z-index: 12; width: 440px; margin: 18px 48px 0; }
.anc-note { place-self: center; display: grid; gap: 16px; justify-items: center; padding: 26px 36px; font-size: 1.12rem; }
.anc-note p { margin: 0; }
.anc-team[data-page="team"] { grid-template-rows: auto minmax(0, 1fr) auto; }
.anc-team[data-page="collection"], .anc-team[data-page="breeding"] { height: auto; min-height: 100%; }
.anc-coll { --anc-face: 102; display: grid; grid-template-columns: auto auto 64px; justify-content: center; gap: 0 46px; margin-top: 30px; padding: 26px 48px 38px; }
.anc-coll__tabs, .anc-coll__who, .anc-coll__whoinfo { display: none; }
.anc-coll > section { position: relative; }
.anc-coll__skills::before { content: ""; position: absolute; left: -24px; top: 10px; bottom: 10px; width: 2px; background: linear-gradient(transparent, var(--anc-line) 15% 85%, transparent); }
.anc-coll > section > header { display: flex; align-items: center; gap: 12px; height: 44px; margin-bottom: 10px; }
.anc-coll h2 { min-width: 0; margin: 0; overflow: hidden; color: var(--anc-heading); font: 800 1.4rem/1.25 var(--anc-font-heading); text-overflow: ellipsis; white-space: nowrap; }
.anc-coll__info { position: relative; flex: none; width: 34px; height: 34px; font: 800 1.12rem/1 var(--anc-font-body); }
.anc-coll__count { margin-left: auto; font-size: 1.12rem; font-weight: 800; white-space: nowrap; }
.anc-five { display: grid; grid-template-columns: repeat(5, calc(var(--anc-face) * 1px)); grid-auto-rows: calc(var(--anc-face) * 1px); gap: 10px; }
.anc-five .anc-face--none { background: none; box-shadow: inset 0 0 0 2px var(--anc-line), inset 0 4px 10px rgba(122, 78, 30, 0.15); opacity: 0.75; }
.anc-facebtn--locked .anc-face__fig { filter: grayscale(1); opacity: 0.55; }
.anc-square { --anc-gem-size: 12px; position: relative; display: grid; place-items: center; width: 100%; height: 100%; padding: 0; border: 0; border-radius: 18px; background: #3A1410; color: #FFF4E2; font: 700 0.82rem/1.15 var(--anc-font-body); cursor: pointer; transition: opacity 150ms; }
.anc-square__art { display: grid; place-items: center; width: 100%; height: 100%; overflow: hidden; border-radius: inherit; }
.anc-square img { display: block; width: 100%; height: 100%; object-fit: cover; }
.anc-square--none { background: none; box-shadow: inset 0 0 0 2px var(--anc-line), inset 0 4px 10px rgba(122, 78, 30, 0.15); opacity: 0.6; cursor: default; }
.anc-square--ex { box-shadow: 0 0 0 3px #FFE17D, 0 0 16px #FFC23A; }
.anc-square--ex img { animation: anc-ex-breathe 1.8s ease-in-out infinite alternate; }
.anc-square--ex::after { content: "EX"; position: absolute; z-index: 4; right: 0; top: 0; padding: 0 8px; border-radius: 0 18px 0 10px; background: var(--anc-gold); color: #3A2010; font: 800 0.88rem/1.45 var(--anc-font-heading); }
@keyframes anc-ex-breathe { from { transform: scale(1); filter: brightness(1); } to { transform: scale(1.14); filter: brightness(1.4); } }
.anc-square[aria-pressed="true"], .anc-coll .anc-facebtn[aria-pressed="true"] .anc-face { box-shadow: 0 0 0 4px #FFD35A, 0 0 18px #FFAB2E; }
.anc-coll[data-by="creature"] .anc-square:not([aria-pressed="true"]) { opacity: 0.3; filter: saturate(0.5); }
.anc-coll[data-by="skill"] .anc-square:not([aria-pressed="true"]), .anc-coll[data-by="creature"] .anc-facebtn[aria-pressed="false"] { opacity: 0.5; }
.anc-square:focus-visible, .anc-coll__five button:focus-visible, .anc-coll__classes button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 4px; }
.anc-coll__five { display: flex; gap: 8px; margin-left: auto; }
.anc-coll__five button { width: 42px; height: 42px; padding: 0; overflow: hidden; border: 0; border-radius: 10px; background: #3A1410; box-shadow: 0 0 0 2px var(--anc-rim-gold); color: #FFF4E2; font: 800 1rem/1 var(--anc-font-body); cursor: pointer; }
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
  .anc-coll__its { display: none; }
  .anc-coll__who { display: inline; }
  .anc-coll__whoinfo { display: contents; }
}
@container anc-team (max-width: 767px) {
  .anc-coll { --anc-face: 62; gap: 6px; margin-top: 12px; padding: 16px 18px 24px; }
  .anc-coll h2 { font-size: 1.2rem; }
  .anc-coll > section > header { height: 38px; }
  .anc-five { gap: 8px 0; }
  .anc-square { --anc-gem-size: 8px; border-radius: 14px; }
  .anc-square--ex::after { padding: 0 5px; border-radius: 0 14px 0 8px; font-size: 0.75rem; }
  .anc-coll__classes button { width: 48px; height: 48px; }
  .anc-coll__classes svg { width: 26px; height: 26px; }
  .anc-coll__classes b { right: -4px; top: -4px; min-width: 22px; font-size: 0.88rem; line-height: 22px; }
  .anc-coll__five { gap: 5px; }
  .anc-coll__five button { width: 36px; height: 36px; border-radius: 9px; }
}
@container anc-team (max-width: 345px) { .anc-coll { --anc-face: 52; } }

.anc-stage { position: relative; min-height: 0; overflow-x: clip; overflow-y: visible; }
.anc-stage > .anc-fig { --anc-fig: 440; position: absolute; z-index: 11; left: 50%; bottom: -26px; margin-left: -220px; pointer-events: none; }
.anc-faces { --anc-face: 88; position: absolute; z-index: 9; left: 48px; top: 18px; display: grid; gap: 14px; }
.anc-faces:hover, .anc-faces:focus-within { z-index: 20; }
.anc-facebtn { position: relative; border-radius: 50%; }
.anc-facebtn[aria-pressed="true"] .anc-face { box-shadow: 0 0 0 3px #FFD35A, 0 0 14px #FFB93A; }
.anc-facebtn .anc-tip { left: calc(100% + 18px); top: 0; }
.anc-stage__prev, .anc-stage__next { position: absolute; z-index: 12; top: calc(50% - 40px); width: 48px; height: 48px; }
.anc-stage__prev { left: calc(50% - 300px); }
.anc-stage__next { left: calc(50% + 252px); }
.anc-teamsheet { z-index: 10; padding: 24px 48px 36px; }
.anc-teamsheet > header { display: flex; align-items: center; gap: 16px; height: 56px; margin-bottom: 20px; }
.anc-teamsheet h2 { margin: 0; overflow: hidden; color: var(--anc-heading); font: 800 1.75rem/1.25 var(--anc-font-heading); text-overflow: ellipsis; white-space: nowrap; }
.anc-teamsheet header > p { flex: 1; margin: 0; }
.anc-teamsheet .anc-stats { margin-left: auto; }
.anc-teamsheet__info { position: relative; flex: none; width: 34px; height: 34px; font: 800 1.12rem/1 var(--anc-font-body); }
/* The round "i" looks small, but a finger has the full 44px. */
.anc-teamsheet__info::after, .anc-coll__info::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; }
.anc-slots { display: flex; justify-content: space-between; padding: 0 28px 0 38px; }
.anc-slot { --anc-gem-size: 14px; position: relative; width: 192px; height: 262px; transition: transform 160ms var(--anc-soft-ease); }
.anc-slot__card { position: absolute; inset: 0; pointer-events: none; }
.anc-slot__card .anc-shape { --anc-shape: 66px; }
.anc-slot__mini, .anc-strip { display: none; }
.anc-slot .anc-skill-card { width: 100%; height: 100%; max-height: none; padding: 6px; border-radius: 18px; }
.anc-slot .anc-skill-card__inner { height: 100%; }
.anc-slot .anc-skill-card__header { height: 34px; padding: 2px 6px 2px 44px; border-radius: 12px; }
.anc-slot .anc-skill-card__name { font-size: 0.88rem; }
.anc-slot .anc-skill-card__slot, .anc-slot .anc-skill-card__art-emblem { display: none; }
.anc-slot .anc-skill-card__emblem { width: 24px; height: 24px; }
.anc-slot .anc-skill-card__art { border-radius: 12px; }
.anc-slot .anc-skill-card__body { flex: 1 1 auto; }
.anc-slot .anc-skill-card__desc { font-size: 0.9rem; }
.anc-slot .anc-tip { left: 50%; bottom: calc(100% + 24px); margin-left: -165px; }
.anc-slot:first-child .anc-tip { margin-left: -100px; }
.anc-slot:last-child .anc-tip { margin-left: -230px; }
@media (hover: hover) and (min-width: ${breakpoints.tablet}px) {
  .anc-slot:hover .anc-tip, .anc-facebtn:hover .anc-tip { opacity: 1; visibility: visible; }
  .anc-slot:hover { z-index: 5; transform: translateY(-8px); }
}
.anc-slot:focus-visible .anc-tip, .anc-facebtn:focus-visible .anc-tip { opacity: 1; visibility: visible; }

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
  .anc-stage > .anc-fig { --anc-fig: 250; left: 98px; bottom: -20px; margin-left: 0; }
  .anc-faces { --anc-face: 58; left: 16px; top: 12px; gap: 9px; }
  .anc-stage__prev, .anc-stage__next, .anc-tip { display: none; }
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
  .anc-slots { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 9px; overflow: visible; padding: 18px 2px 0 4px; }
  .anc-slot { width: auto; height: auto; }
  .anc-slot__card { display: none; }
  .anc-slot__mini { display: block; }
  .anc-mini__name { font-size: 0.75rem; }
  .anc-mini .anc-shape { --anc-shape: 38px; }
  .anc-strip { display: grid; grid-template-columns: minmax(0, 1fr) 22px; align-items: center; gap: 8px; width: 100%; height: 78px; margin-top: 12px; padding: 0 12px 0 14px; border-radius: 16px; background: rgba(255, 255, 255, 0.45); box-shadow: inset 0 0 0 1.5px var(--anc-line); font-size: 0.94rem; line-height: 1.25; text-align: left; }
  .anc-strip > span { display: -webkit-box; max-height: 4.9em; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 4; }
  .anc-strip b { display: block; color: var(--anc-heading); font: 800 0.94rem/1.25 var(--anc-font-heading); }
  .anc-strip .anc-chevron { width: 22px; height: 22px; color: #B8741A; }

  .anc-over { padding: 16px 16px 30px; }
  .anc-over h2 { font-size: 1.35rem; }
  .anc-details { gap: 10px; padding: 18px 18px; font-size: 1rem; }
  .anc-nameform { flex-wrap: wrap; }
  .anc-nameform label { flex-basis: 100%; }
  .anc-nameform .anc-button { flex: 1; }
  .anc-skillpage { grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 16px 16px 14px; }
  .anc-skillpage__row { order: -1; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; padding: 6px 46px 0 4px; }
  .anc-skillpage__row .anc-mini { padding: 3px; }
  .anc-skillpage__row .anc-mini img { height: auto; aspect-ratio: 1; }
  .anc-skillpage__row .anc-mini__name { display: none; }
  .anc-skillpage__row .anc-mini .anc-shape { --anc-shape: 30px; }
  .anc-skillpage__art img, .anc-skillpage__art .anc-mini__none { height: 176px; }
  .anc-skillpage h2 small { font-size: 0.94rem; }
  .anc-skillpage__art .anc-shape { --anc-shape: 70px; left: -10px; top: -14px; }
  .anc-skillpage__words { gap: 6px; font-size: 1rem; }
  .anc-skillpage__words > h2 + p { font-size: 1.06rem; }
  .anc-over__close { right: 10px; top: 10px; }
}
@media (prefers-reduced-motion: reduce) { .anc-slot, .anc-tip, .anc-square { transition: none; } .anc-square--ex img { animation: none; } }
`;

export function TeamScreenStyles() {
  return createElement("style", { "data-team-screen": "", dangerouslySetInnerHTML: { __html: teamScreenCss } });
}
