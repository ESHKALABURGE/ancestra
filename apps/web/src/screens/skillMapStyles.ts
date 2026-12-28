// The skill map: jewels in engraved metal on dark stone. The stone and the rune circle are cut from Jasper's art.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import stone from "./skillMapArt/stone.webp";

export const skillMapCss = `
.anc-frame__main:has(> .anc-map) { padding: 0; max-width: none; }
.anc-map { position: relative; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; height: 100%; overflow: hidden; background: #0d0807 url("${stone}") center / cover; box-shadow: inset 0 0 80px 10px rgba(0, 0, 0, 0.6); color: #F3E3C0; }
.anc-map__head { position: relative; z-index: 2; display: flex; align-items: center; gap: 18px; padding: 20px 28px 0; }
.anc-map__head h2 { flex: 1; margin: 0; color: #FFE17D; font: 800 1.7rem/1.2 var(--anc-font-heading); text-shadow: 0 2px 0 #000, 0 0 12px #000; }
.anc-map__stage { min-height: 0; touch-action: pan-y; }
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
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-map__head { gap: 12px; padding: 12px 14px 0; }
  .anc-map__head h2 { font-size: 1.35rem; }
  .anc-map__foot { gap: 8px; padding: 0 12px 26px; }
  .anc-map__read { flex: 1; height: 106px; gap: 1px; font-size: 0.98rem; line-height: 1.25; }
  .anc-map__read b { font-size: 1.05rem; line-height: 1.2; }
  .anc-map__read small { font-size: 0.86rem; line-height: 1.25; }
}
@media (prefers-reduced-motion: reduce) { .anc-map__svg { animation: none; } }
`;

export function SkillMapStyles() {
  return createElement("style", { "data-skill-map": "", dangerouslySetInnerHTML: { __html: skillMapCss } });
}
