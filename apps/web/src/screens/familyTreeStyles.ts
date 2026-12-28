// The family tree: faces in gold and bronze on living wood, on the parchment or the leather of the game. The creature
// that was opened stands on top with its roots going down to where it came from, or below with its branches going up.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const familyTreeCss = `
.anc-treeicon { display: block; width: 60%; height: 60%; }
.anc-details__tree { gap: 10px; }
.anc-details__tree .anc-treeicon { width: 22px; height: 22px; }
.anc-treebtn { position: relative; flex: none; }
/* However small it looks, a finger has 44px. */
.anc-treebtn::after { content: ""; position: absolute; inset: min(0px, calc((100% - var(--anc-tap)) / 2)); border-radius: 50%; }

.anc-bead { --size: calc(var(--anc-bead, 26) * 1px); position: relative; display: inline-grid; place-items: center; flex: none; width: var(--size); height: var(--size); border-radius: 50%; background: radial-gradient(circle at 50% 30%, #F3DBA6, #B98A4C 80%); box-shadow: 0 0 0 2px var(--anc-bead-ring), 0 0 0 3.5px var(--anc-rim-dark), 0 2px 4px 2px rgba(0, 0, 0, 0.4); color: var(--anc-rim); font: 800 calc(var(--size) * 0.6)/1 var(--anc-font-body); }
.anc-bead img { width: 96%; height: 96%; object-fit: contain; }
/* new by mutation: a spark on its rim */
.anc-bead--new { box-shadow: 0 0 0 2px var(--anc-color-gold-bright), 0 0 0 3.5px var(--anc-rim-dark), 0 0 10px 3px rgba(255, 216, 77, 0.75); }
.anc-bead--new::after { content: ""; position: absolute; z-index: 1; right: -40%; top: -44%; width: 82%; height: 82%; background: linear-gradient(#FFC23A, #E26A0C); clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%); }

.anc-kin { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) 340px; grid-template-rows: auto minmax(0, 1fr); height: 100%; min-height: 0; overflow: hidden; color: var(--anc-text); background: var(--anc-grain), radial-gradient(90% 80% at 40% 45%, var(--anc-paper) 40%, var(--anc-paper-edge)); background-blend-mode: var(--anc-grain-mix), normal; box-shadow: inset 0 0 0 3px var(--anc-rim-wood), inset 0 0 0 4.5px rgba(217, 161, 63, 0.7), inset 0 0 70px rgba(58, 32, 16, 0.4); }
.anc-kin__head { grid-column: 1; display: flex; align-items: center; gap: 18px; padding: 20px 28px 8px; }
.anc-kin__head > div:not(.anc-tabs) { flex: 1; min-width: 0; }
.anc-kin h2 { margin: 0; overflow: hidden; color: var(--anc-heading); font: 800 1.7rem/1.2 var(--anc-font-heading); text-overflow: ellipsis; white-space: nowrap; }
.anc-kin__head p { margin: 0; color: var(--anc-quiet); font-weight: 700; line-height: 1.35; }
.anc-kin__ways { width: 290px; }

/* ---------- the tree ---------- */
.anc-kin__frame { position: relative; grid-column: 1; min-width: 0; min-height: 0; margin: 0 6px 6px; }
.anc-kin__stage { display: grid; height: 100%; overflow: auto; overscroll-behavior: contain; scrollbar-width: none; -webkit-mask: linear-gradient(transparent, #000 14px calc(100% - 22px), transparent); mask: linear-gradient(transparent, #000 14px calc(100% - 22px), transparent); }
.anc-kin__stage::-webkit-scrollbar { display: none; }
.anc-kin__room { position: relative; margin: auto; }
.anc-kin__tree { position: absolute; left: 0; top: 0; transform-origin: 0 0; background: radial-gradient(circle 210px at var(--x) var(--y), rgba(255, 201, 92, 0.42), rgba(255, 190, 70, 0.14) 55%, transparent); transition: transform 360ms var(--anc-soft-ease); }
.anc-kin__band { position: absolute; left: 0; top: 0; pointer-events: none; animation: anc-kin-grow 620ms var(--anc-soft-ease) calc(var(--row) * 110ms) backwards; }
.anc-kin__band > svg { position: absolute; left: 0; top: 0; overflow: visible; }
.anc-kin[data-way="on"] .anc-kin__band { --from: 16px; }
@keyframes anc-kin-grow { from { opacity: 0; transform: translateY(var(--from, -16px)); } }
.anc-kin__lit { animation: anc-kin-light 520ms ease-out calc(var(--row) * 110ms + 260ms) backwards; }
@keyframes anc-kin-light { from { opacity: 0; } }

.anc-kin-wood path { stroke-linejoin: round; stroke-linecap: round; }
.anc-kin-wood__shade { fill: rgba(20, 10, 4, 0.34); transform: translate(3px, 5px); }
.anc-kin-wood__body { fill: var(--anc-color-timber); stroke: var(--anc-rim-dark); stroke-width: 2; }
.anc-kin-wood__light { fill: var(--anc-color-timber-light); }
.anc-kin-wood__bark { fill: none; stroke: var(--anc-color-timber-dark); stroke-width: 1.3; opacity: 0.75; }
.anc-kin-gold path { fill: none; stroke-linecap: round; }
.anc-kin-gold__far { stroke: #FFC23A; opacity: 0.16; }
.anc-kin-gold__near { stroke: #FFC23A; opacity: 0.3; }
.anc-kin-gold__leaf { stroke: var(--anc-color-sunlight); }
.anc-kin-gold__shine { stroke: #FFF6D0; opacity: 0.9; }

.anc-kin__beads { position: absolute; left: 0; top: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 7px 6px; width: max-content; max-width: calc(var(--anc-bead) * 2px + 14px); }

.anc-kin-node { position: absolute; left: 0; top: 0; display: grid; justify-items: center; transition: transform 420ms var(--anc-soft-ease); }
.anc-kin-node > button:first-child { display: grid; justify-items: center; width: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; animation: anc-kin-leaf 460ms var(--anc-soft-ease) calc(var(--row) * 110ms + 160ms) backwards; }
.anc-kin-node > button:first-child:disabled { cursor: default; }
@keyframes anc-kin-leaf { from { opacity: 0; transform: scale(0.8); } }
.anc-kin-face { position: relative; display: block; border-radius: 50%; box-shadow: 0 0 0 3px #A0713A, 0 0 0 5px var(--anc-rim-dark), 0 5px 9px 3px rgba(0, 0, 0, 0.4); }
.anc-kin-node--lit .anc-kin-face { box-shadow: 0 0 0 3.5px #FFD35A, 0 0 0 5.5px var(--anc-rim-dark), 0 0 20px 7px rgba(255, 185, 58, 0.55); }
.anc-kin-node > button[aria-pressed="true"] .anc-kin-face { box-shadow: 0 0 0 5px #FFE17D, 0 0 0 7.5px var(--anc-rim-dark), 0 0 26px 11px rgba(255, 185, 58, 0.75); }
.anc-kin-node--own .anc-kin-face { box-shadow: 0 0 0 4px #FFE9A0, 0 0 0 8px #B8741A, 0 0 0 10px var(--anc-rim-dark), 0 0 30px 12px rgba(255, 185, 58, 0.5); }
.anc-kin-node > button:focus-visible { outline: none; }
.anc-kin-node > button:focus-visible .anc-kin-face { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 9px; }
/* let go: faded like an old painting, and still there */
.anc-kin-face--gone .anc-face { filter: grayscale(0.85) sepia(0.35) brightness(1.08); }
.anc-kin-face--gone .anc-face__fig { opacity: 0.5; }
.anc-kin-face__unknown { display: grid; place-items: center; width: calc(var(--anc-face) * 1px); height: calc(var(--anc-face) * 1px); border-radius: 50%; background: var(--anc-hole); color: #FBEBC4; font: 800 1.6rem/1 var(--anc-font-heading); }
.anc-kin-mark { position: absolute; left: -5px; top: -5px; width: 28px; height: 28px; overflow: visible; }
.anc-kin-mark__rim { fill: #4E7A35; stroke: var(--anc-rim-dark); stroke-width: 1.8; }
.anc-kin-mark__sign { fill: #EAF6CF; stroke: none; }
.anc-kin-mark--starter { width: 34px; height: 34px; left: -9px; top: -9px; }
.anc-kin-mark--starter .anc-kin-mark__rim { fill: #C67F16; }
.anc-kin-mark--starter .anc-kin-mark__sign { fill: #FFF3BF; }

.anc-kin-node__name { position: relative; z-index: 1; display: -webkit-box; max-width: 100%; margin-top: 8px; padding: 2px 5px 3px; overflow: hidden; border-radius: 9px; background: var(--anc-paper); box-shadow: 0 0 0 1.5px #A0713A, 0 2px 4px rgba(0, 0, 0, 0.35); color: var(--anc-text); font: 800 0.86rem/1.15 var(--anc-font-body); overflow-wrap: break-word; text-align: center; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.anc-kin-node--lit .anc-kin-node__name { box-shadow: 0 0 0 1.5px #D9A13F, 0 2px 4px rgba(0, 0, 0, 0.35); color: var(--anc-heading); }
.anc-kin-node:not(.anc-kin-node--own) .anc-kin-node__name[data-long] { font-size: 0.74rem; }
.anc-kin-node--own .anc-kin-node__name { font: 800 1.06rem/1.15 var(--anc-font-heading); }
.anc-kin-node:has(.anc-kin-face--gone) .anc-kin-node__name { color: var(--anc-quiet); }
.anc-kin-node__new { position: absolute; z-index: 2; left: calc(50% + var(--anc-face) * 0.33px); top: -4px; display: flex; flex-direction: column; gap: 6px; }
.anc-kin-node__more { position: relative; min-width: 46px; height: 28px; margin-top: 4px; padding: 0 10px; border: 0; border-radius: 99px; background: var(--anc-wood), linear-gradient(var(--anc-color-timber-light), var(--anc-color-timber)); box-shadow: inset 0 1px 0 rgba(255, 226, 170, 0.35), 0 0 0 2px var(--anc-rim-dark), 0 3px 5px rgba(0, 0, 0, 0.4); color: #FFF0C8; font: 800 0.88rem/1 var(--anc-font-body); cursor: pointer; }
.anc-kin-node__more::after { content: ""; position: absolute; inset: -8px -4px; }
.anc-kin-node__more:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 3px; }
.anc-kin__tools svg { width: 24px; height: 24px; }
.anc-kin__tools { position: absolute; right: 14px; bottom: 14px; display: flex; gap: 10px; }

/* ---------- who it is ---------- */
.anc-kin__side { position: relative; grid-column: 2; grid-row: 1 / -1; display: flex; flex-direction: column; min-height: 0; padding: 26px 26px 14px 24px; background: linear-gradient(transparent, var(--anc-line) 10% 90%, transparent) left / 1.5px 100% no-repeat; }
.anc-kin__read { display: grid; align-content: start; justify-items: center; gap: 5px; min-height: 212px; text-align: center; line-height: 1.35; }
.anc-kin__far { color: var(--anc-text); font-size: 1.12rem; font-weight: 800; }
.anc-kin__name { min-width: 0; color: var(--anc-heading); font: 800 1.75rem/1.12 var(--anc-font-heading); overflow-wrap: anywhere; text-wrap: balance; }
.anc-kin__facts { display: inline-flex; align-items: center; justify-content: center; gap: 7px; font-weight: 600; }
.anc-kin__facts svg { flex: none; }
.anc-kin__also { color: var(--anc-quiet); font-weight: 600; }
.anc-kin__kept { --anc-bead: 28; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 9px; margin-top: 5px; font-weight: 700; }
.anc-kin__kept > span:last-child { flex-basis: 100%; }
.anc-kin__who { display: flex; align-items: center; justify-content: center; gap: 12px; max-width: 100%; }
.anc-kin__who .anc-treebtn { width: 34px; height: 34px; }
.anc-kin__prev, .anc-kin__next { display: none; }
.anc-kin__list { display: flex; flex: 1; flex-direction: column; min-height: 0; margin-top: 8px; }
.anc-kin__list ul { --anc-face: 42; flex: 1; min-height: 0; margin: 8px -8px 0; padding: 4px 8px; overflow-y: auto; list-style: none; }
.anc-kin__list li button { display: grid; grid-template-columns: 50px minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; min-height: 58px; padding: 6px 12px 6px 8px; border: 0; border-radius: 14px; background: none; color: inherit; font: 700 1rem/1.2 var(--anc-font-body); text-align: left; cursor: pointer; }
.anc-kin__list li button[aria-pressed="true"] { background: var(--anc-chosen-soft); box-shadow: inset 0 0 0 1.5px #E0A02E; }
.anc-kin__list li button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); }
.anc-kin__list li span:nth-child(2) { overflow: hidden; text-overflow: ellipsis; }
.anc-kin__list li b { color: var(--anc-heading); font: 800 1.2rem/1 var(--anc-font-heading); }
.anc-kin__list .anc-kin-face { width: 42px; box-shadow: 0 0 0 2px #A0713A, 0 0 0 3.5px var(--anc-rim-dark); }
.anc-kin__list .anc-kin-mark { width: 21px; height: 21px; }
.anc-kin__list .anc-kin-face__unknown { font-size: 1.1rem; }
.anc-kin__missing { margin: 6px 0 0; color: var(--anc-quiet); font-weight: 600; text-align: center; }
@media (hover: hover) {
  .anc-kin__list li button[aria-pressed="false"]:hover { background: var(--anc-field-hover); }
  .anc-kin-node > button:first-child:not(:disabled):hover .anc-kin-face { filter: brightness(1.08); }
}

/* Too narrow for the list: the words go under the tree, with arrows to the next first creature. */
@media (max-width: ${breakpoints.laptop - 0.02}px) {
  .anc-kin { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; }
  .anc-kin__side { grid-column: 1; grid-row: 3; display: block; padding: 10px 66px 14px; background: linear-gradient(90deg, transparent, var(--anc-line) 14% 86%, transparent) top / 100% 1.5px no-repeat; }
  .anc-kin__list { display: none; }
  .anc-kin__read { align-content: center; min-height: 116px; gap: 2px; }
  .anc-kin__prev, .anc-kin__next { position: absolute; top: calc(50% - 22px); display: grid; }
  .anc-kin__prev { left: 14px; }
  .anc-kin__next { right: 14px; }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-kin__head { gap: 12px; padding: 12px 12px 4px; }
  .anc-kin h2 { font-size: 1.25rem; }
  .anc-kin__head p { font-size: 0.88rem; line-height: 1.25; }
  .anc-kin__ways { flex: none; width: auto; gap: 6px; }
  .anc-kin .anc-kin__ways > button { padding: 0 10px; font-size: 0.8rem; }
  .anc-kin__frame { margin: 0 4px; }
  .anc-kin__tools { flex-direction: column-reverse; align-items: flex-end; right: 8px; bottom: 10px; }
  .anc-kin__side { padding: 6px 60px 12px; }
  .anc-kin__read { min-height: 108px; font-size: 0.94rem; line-height: 1.25; }
  .anc-kin__far { font-size: 1rem; }
  .anc-kin__name { font-size: 1.4rem; }
  .anc-kin__name[data-long] { font-size: 1.15rem; }
  .anc-kin__kept { --anc-bead: 22; flex-wrap: nowrap; gap: 8px; margin-top: 3px; }
  .anc-kin__kept > span:last-child { flex-basis: auto; }
  .anc-kin__prev { left: 10px; }
  .anc-kin__next { right: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .anc-kin__band, .anc-kin__lit, .anc-kin-node > button:first-child { animation: none; }
  .anc-kin-node, .anc-kin__tree { transition: none; }
}
`;

export function FamilyTreeStyles() {
  return createElement("style", { "data-family-tree": "", dangerouslySetInnerHTML: { __html: familyTreeCss } });
}
