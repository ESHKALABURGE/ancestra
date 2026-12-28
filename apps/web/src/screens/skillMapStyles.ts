// The skill map: jewels in engraved metal on dark stone. The stone and the rune circle are cut from Jasper's art.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import stone from "./skillMapArt/stone.webp";

export const skillMapCss = `
.anc-frame__main:has(> .anc-map) { padding: 0; max-width: none; }
.anc-map { position: relative; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; height: 100%; overflow: hidden; background: #0d0807 url("${stone}") center / cover; box-shadow: inset 0 0 80px 10px rgba(0, 0, 0, 0.6); color: #F3E3C0; }
.anc-map__head { position: relative; z-index: 2; display: flex; align-items: center; gap: 18px; padding: 20px 28px 0; }
.anc-map__head h2 { flex: 1; min-width: 0; margin: 0; color: #FFE17D; font: 800 1.7rem/1.2 var(--anc-font-heading); text-shadow: 0 2px 0 #000, 0 0 12px #000; }
.anc-map__stage { min-height: 0; touch-action: pan-y; container-type: size; }
.anc-map__board { position: relative; height: 100%; }
.anc-map__board > .anc-map__svg { position: relative; }
.anc-map__svg { display: block; width: 100%; height: 100%; overflow: visible; user-select: none; -webkit-user-select: none; }
.anc-map__svg { animation: anc-map-out 260ms var(--anc-soft-ease); }
.anc-map__svg--one { transform-origin: 12% 50%; animation-name: anc-map-in; }
.anc-map__svg--tall { transform-origin: 50% 88%; }
/* jewels stand on top of each other here, so their spikes point aside */
.anc-map__svg--tall .anc-map-node > path.anc-map-met { transform: rotate(45deg); }
@keyframes anc-map-in { from { opacity: 0; transform: scale(0.72); } }
@keyframes anc-map-out { from { opacity: 0; transform: scale(1.12); } }
.anc-map__foot { position: relative; z-index: 2; display: flex; align-items: center; justify-content: center; gap: 24px; padding: 0 28px 18px; }
.anc-map__read { display: grid; align-content: center; justify-items: center; gap: 2px; width: min(560px, 100%); height: 82px; text-align: center; font: 700 1.06rem/1.35 var(--anc-font-body); text-shadow: 0 0 6px #000, 0 0 14px #000, 0 0 24px #000; }
.anc-map__read b { color: #FFE17D; font: 800 1.25rem/1.3 var(--anc-font-heading); }
.anc-map__read small { color: #D8C6A0; font: 700 0.96rem/1.3 var(--anc-font-body); }
.anc-map-facts { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 18px; font-variant-numeric: tabular-nums; }
.anc-map-energy { display: inline-flex; align-items: center; gap: 4px; }
.anc-map-energy svg { color: #F2B33D; }

.anc-map__owner { display: block; color: #D8C6A0; font: 700 0.95rem/1.1 var(--anc-font-body); text-shadow: 0 0 6px #000, 0 0 12px #000; }
.anc-map__hush { animation: anc-map-hush 2200ms ease-in-out both; color: #C9B896; }
@keyframes anc-map-hush { 0%, 100% { opacity: 0; } 18%, 70% { opacity: 1; } }

/* covered paths: painted once, under everything that is known, with mist that drifts over them */
.anc-covered { position: absolute; top: 50%; left: 50%; width: calc(min(100cqw, 100cqh * 2260 / 1400) * 1.2); aspect-ratio: 2712 / 1680; pointer-events: none; transform: translate(-50%, -50%); }
.anc-covered > * { position: absolute; }
.anc-covered__stone { width: 100%; height: 100%; opacity: 0; transition: opacity 900ms ease-out; }
.anc-covered__stone[data-done] { opacity: 0.9; }
.anc-covered__mist { inset: 0; overflow: hidden; }
.anc-covered__mist > canvas { position: absolute; inset: -6% -10%; width: 120%; height: 112%; opacity: 0.2; animation: anc-covered-drift 74s ease-in-out infinite alternate; }
.anc-covered__mist > canvas + canvas { opacity: 0.15; animation-duration: 103s; animation-direction: alternate-reverse; }
@keyframes anc-covered-drift { from { transform: translate3d(-7%, -2%, 0) scale(1); } to { transform: translate3d(7%, 3%, 0) scale(1.12); } }
.anc-covered > i { width: 26px; height: 26px; margin: -13px 0 0 -13px; background: radial-gradient(closest-side, rgba(255, 226, 160, 0.9), rgba(255, 206, 120, 0.25) 30%, transparent 70%), linear-gradient(transparent 48%, rgba(255, 232, 180, 0.75) 50%, transparent 52%), linear-gradient(90deg, transparent 48%, rgba(255, 232, 180, 0.75) 50%, transparent 52%); border-radius: 50%; opacity: 0; animation: anc-covered-glint calc(19s + var(--anc-nth) * 7s) ease-in-out calc(5s + var(--anc-nth) * 6s) infinite; }
@keyframes anc-covered-glint { 0%, 88%, 100% { opacity: 0; transform: scale(0.4) rotate(0deg); } 94% { opacity: 0.55; transform: scale(1) rotate(24deg); } }

/* everybody who plays, and somebody else's map */
.anc-map-face { display: grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: 50%; background: radial-gradient(circle at 36% 28%, #E58A63, #A5402A 52%, #4A160D); box-shadow: inset 0 2px 3px rgba(255, 255, 255, 0.35), inset 0 -4px 7px rgba(20, 8, 46, 0.6), 0 0 0 2px #C79A5A, 0 0 0 3.5px #2A1505, 0 3px 6px rgba(0, 0, 0, 0.6); color: #FFF4E2; font: 800 1.1rem/1 var(--anc-font-heading); text-shadow: 0 1px 2px rgba(20, 8, 46, 0.8); }
.anc-map-face--you { background: radial-gradient(circle at 36% 28%, #A98AE0, var(--anc-color-plum) 52%, #33205C); }
.anc-map-faces { display: flex; gap: 6px; }
.anc-map-faces button { display: flex; align-items: center; gap: 9px; min-width: 44px; height: 44px; margin: 0; padding: 0 3px; border: 0; border-radius: 99px; background: none; color: #F3E3C0; font: 800 1.05rem/1 var(--anc-font-heading); cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.anc-map-faces button:not([aria-pressed="true"]) .anc-map-face { opacity: 0.72; }
.anc-map-faces button[aria-pressed="true"] .anc-map-face { box-shadow: inset 0 2px 3px rgba(255, 255, 255, 0.35), inset 0 -4px 7px rgba(20, 8, 46, 0.6), 0 0 0 2.5px #FFE17D, 0 0 0 4px #2A1505, 0 0 14px 2px rgba(255, 214, 110, 0.55); }
.anc-map-faces button > span:last-child:not(.anc-map-face) { max-width: 150px; padding-right: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-shadow: 0 0 6px #000, 0 0 12px #000; }
.anc-map-faces button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 1px; }
@media (hover: hover) { .anc-map-faces button:hover .anc-map-face { opacity: 1; } }
.anc-map-beside { display: grid; grid-template-columns: fit-content(42%) auto minmax(36px, 1fr) auto; align-items: center; gap: 5px 12px; width: min(420px, 100%); font-variant-numeric: tabular-nums; }
.anc-map-beside p { display: contents; }
.anc-map-beside b { overflow: hidden; font-size: 1.1rem; text-align: right; text-overflow: ellipsis; white-space: nowrap; }
.anc-map-beside small { text-align: left; white-space: nowrap; }
.anc-map-beside__way { height: 9px; border-radius: 9px; background: #0d0807; box-shadow: inset 0 1px 2px #000, 0 0 0 1.5px #6b4a2c; overflow: hidden; }
.anc-map-beside__way > i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(#FFE17D, #C98A2C); }

.anc-map-xp { fill: none; stroke: color-mix(in srgb, var(--c) 62%, #ffe7ae); stroke-width: 4.5; stroke-linecap: round; }
.anc-map-mine { fill: none; stroke: #e6e0d6; stroke-width: 2.5; stroke-linecap: round; stroke-dasharray: 1 7; opacity: 0.8; }
.anc-map-hub .anc-map-yours { font: 800 20px var(--anc-font-body); fill: #d9d3c8; paint-order: stroke; stroke: #0a0606; stroke-width: 6px; }
.anc-map-core .anc-map-whose { font: 800 20px var(--anc-font-heading); fill: #FFE17D; }

.anc-map-met { fill: url(#anc-map-met); stroke: #0b0605; stroke-width: 1.5; }
.anc-map-cut { fill: #0d0807; stroke: #000; stroke-width: 1; }
.anc-map-groove, .anc-map-cord, .anc-map-edge, .anc-map-lit, .anc-map-glow { fill: none; stroke-linecap: round; stroke-linejoin: round; }
.anc-map-groove { stroke: #050303; stroke-width: 12; opacity: 0.75; }
.anc-map-cord { stroke: #5d432a; stroke-width: 5; }
.anc-map-cord--far { stroke-dasharray: 3 10; }
.anc-map-edge { stroke: #b58a50; stroke-width: 1; opacity: 0.65; }
.anc-map-glow { stroke: var(--c); stroke-width: 20; opacity: 0.16; }
.anc-map-glow--near { stroke-width: 11; opacity: 0.32; }
.anc-map-lit { stroke: color-mix(in srgb, var(--c) 45%, #ffe7ae); stroke-width: 3.5; }
.anc-map-orbit { fill: none; stroke: #c79a5a; stroke-opacity: 0.13; stroke-width: 1.5; }
.anc-map-shine { fill: none; stroke: #fff; stroke-opacity: 0.5; stroke-width: 2.5; stroke-linecap: round; }
.anc-map-hit { fill: transparent; }

.anc-map-press { cursor: pointer; outline: 0; -webkit-tap-highlight-color: transparent; }
.anc-map-press:focus-visible > .anc-map-met, .anc-map-press--chosen > .anc-map-met { stroke: #ffe9b0; stroke-width: 3.5; }
@media (hover: hover) { .anc-map-press:hover > .anc-map-met { stroke: #ffe9b0; stroke-width: 3.5; } }
.anc-map-node:not(.anc-map-open) .anc-map-met, .anc-map-goal:not(.anc-map-open) .anc-map-met { fill: url(#anc-map-iron); }
.anc-map-node text { font: 800 18px var(--anc-font-heading); text-anchor: middle; fill: #b9a88f; paint-order: stroke; stroke: #0a0606; stroke-width: 4px; }
.anc-map-open.anc-map-node text { fill: #fff4d6; }
.anc-map-goal text, .anc-map-name, .anc-map-sign { font: 800 24px var(--anc-font-heading); letter-spacing: 0.02em; fill: #e9cf96; paint-order: stroke; stroke: #0a0606; stroke-width: 7px; }
.anc-map-goal:not(.anc-map-open) text { fill: #c5b394; }
.anc-map-sign { font-size: 21px; }
.anc-map-crown { fill: #6f6152; }
.anc-map-open .anc-map-crown { fill: url(#anc-map-gold); stroke: #2a1505; stroke-width: 1.5; }
.anc-map-hub text { font: 800 23px var(--anc-font-heading); text-anchor: middle; fill: #ffe9ad; }
.anc-map-hub .anc-map-name { font-size: 27px; fill: #e9cf96; }
.anc-map-glyph { color: #ffe9ad; }
.anc-map-rivet { fill: #f1d59a; stroke: #2a1505; }
.anc-map-ticks { stroke: #c79a5a; stroke-width: 1.5; opacity: 0.6; }
.anc-map-ring { fill: none; stroke: #a77b3e; stroke-width: 1.5; }
.anc-map-core > text { text-anchor: middle; }
.anc-map-total { font: 800 60px var(--anc-font-heading); fill: url(#anc-map-gold); }
.anc-map-small { font: 700 18px var(--anc-font-body); fill: #d9c7a2; }

@media (min-width: ${breakpoints.laptop}px) {
  /* the map has the whole pane, and what there is to read lies over its empty places */
  .anc-map__head, .anc-map__foot { position: absolute; right: 0; left: 0; pointer-events: none; }
  .anc-map__head > button, .anc-map__foot > button { pointer-events: auto; }
  .anc-map__head { top: 0; }
  .anc-map__foot { bottom: 0; }
  .anc-map__stage { grid-row: 1 / -1; }
  .anc-map--whole h2 { visibility: hidden; }
  .anc-map-faces { pointer-events: auto; }
  .anc-map--whole .anc-map-faces { position: absolute; top: 20px; left: 50%; transform: translateX(-50%); }
  /* with more than six skills one of them points up, and the corner is free */
  .anc-map--whole.anc-map--many .anc-map-faces { left: 90px; transform: none; }
}
@media (max-width: ${breakpoints.laptop - 0.02}px) {
  /* the whole map lies under its words here, larger than the screen, and a finger moves it */
  .anc-map--whole .anc-map__stage { grid-area: 1 / 1 / -1 / -1; display: grid; place-content: safe center; overflow: auto; overscroll-behavior: contain; scrollbar-width: none; touch-action: pan-x pan-y; }
  .anc-map--whole .anc-map__stage::-webkit-scrollbar { display: none; }
  .anc-map--whole .anc-map__head { grid-row: 1; grid-column: 1; padding-bottom: 22px; background: linear-gradient(rgba(0, 0, 0, 0.72) 45%, transparent); }
  .anc-map--whole .anc-map__foot { grid-row: 3; grid-column: 1; background: linear-gradient(transparent, rgba(0, 0, 0, 0.72) 55%); }
  .anc-map--whole .anc-map__head, .anc-map--whole .anc-map__foot { pointer-events: none; }
  .anc-map--whole .anc-map__head > :not(h2) { pointer-events: auto; }
  .anc-map__board--tall { width: calc(min(100cqw, (100cqh - 200px) * 590 / 760) * 2); height: auto; aspect-ratio: 1180 / 1520; overflow: hidden; background: url("${stone}") center / cover; }
  .anc-map__board--tall > .anc-covered { width: 100%; aspect-ratio: auto; height: 100%; }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-map__head { gap: 12px; padding: 12px 14px 0; }
  .anc-map__head h2 { overflow: hidden; font-size: 1.35rem; text-overflow: ellipsis; white-space: nowrap; }
  .anc-map-faces { gap: 0; }
  .anc-map-faces button { padding: 0 3px; }
  .anc-map-faces button > span:last-child:not(.anc-map-face) { display: none; }
  .anc-map-beside { column-gap: 8px; }
  .anc-map__read .anc-map-beside b { font-size: 0.98rem; }
  .anc-map__foot { gap: 8px; padding: 0 12px 26px; }
  .anc-map__read { flex: 1; height: 106px; gap: 1px; font-size: 0.98rem; line-height: 1.25; }
  .anc-map__read b { font-size: 1.05rem; line-height: 1.2; }
  .anc-map__read small { font-size: 0.86rem; line-height: 1.25; }
}
@media (prefers-reduced-motion: reduce) { .anc-map__svg { animation: none; } }
@media (prefers-reduced-motion: reduce) { .anc-covered__mist > canvas, .anc-covered > i, .anc-map__hush { animation: none; } .anc-covered__stone { transition: none; } }
`;

export function SkillMapStyles() {
  return createElement("style", { "data-skill-map": "", dangerouslySetInnerHTML: { __html: skillMapCss } });
}
