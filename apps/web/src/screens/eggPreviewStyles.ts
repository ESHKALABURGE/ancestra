// What could hatch: each part of the first parent on the left, of the second on the right, and what a mutation could bring.
import { createElement } from "react";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const eggPreviewCss = `
.anc-eggpreview { --anc-bead: 46; display: grid; gap: 14px; max-width: 720px; padding: 26px 34px 28px; }
.anc-egg-who { --anc-face: 46; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); padding: 0 104px 0 94px; color: var(--anc-heading); font: 800 1.12rem/1.2 var(--anc-font-heading); }
.anc-egg-who > span { display: flex; align-items: center; gap: 10px; min-width: 0; }
.anc-egg-who b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.anc-egg-parts, .anc-egg-classes { margin: 0; padding: 0; list-style: none; }
.anc-egg-parts { display: grid; gap: 8px; }
.anc-egg-parts > li { display: grid; grid-template-columns: 70px minmax(0, 1fr); align-items: center; gap: 12px; }
.anc-egg-parts h3 { margin: 0; color: var(--anc-heading); font: 800 1.06rem/1.2 var(--anc-font-heading); }
.anc-egg-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 92px; align-items: center; min-height: 64px; padding: 8px 12px; border-radius: 16px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); }
.anc-egg-row[data-gold] { box-shadow: inset 0 0 0 2.5px #F5C242, 0 0 14px rgba(255, 171, 46, 0.45); }
.anc-egg-gold { display: grid; justify-items: center; gap: 8px; padding: 0 40px; text-align: center; }
.anc-egg-gold h3, .anc-egg-gold p { margin: 0; }
.anc-egg-gold h3 { color: var(--anc-heading); font: 800 1.12rem/1.2 var(--anc-font-heading); }
.anc-egg-gold h3 b { margin-left: 6px; font-variant-numeric: tabular-nums; }
.anc-egg-get { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 0 12px; }
.anc-egg-get .anc-bead { grid-row: 1 / 3; }
.anc-egg-get b { font: 800 1.25rem/1.1 var(--anc-font-body); font-variant-numeric: tabular-nums; }
.anc-egg-get small { overflow: hidden; color: var(--anc-quiet); font: 600 0.88rem/1.2 var(--anc-font-body); text-overflow: ellipsis; white-space: nowrap; }
.anc-egg-get[data-from="both"] { grid-column: 1 / 3; justify-self: center; }
.anc-egg-row[data-fed] { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto 72px; }
.anc-egg-fed { --anc-bead: 36; grid-column: 3; display: flex; gap: 8px; padding: 0 8px; }
.anc-egg-fed > span { display: grid; justify-items: center; gap: 3px; }
.anc-egg-fed b { font: 800 0.94rem/1 var(--anc-font-body); }
.anc-egg-row[data-fed] .anc-egg-other { grid-column: 4; }
.anc-egg-other { --anc-bead: 26; grid-column: 3; display: grid; justify-items: center; gap: 5px; }
.anc-egg-other__pictures { position: relative; display: flex; }
.anc-egg-other__pictures::after { content: ""; position: absolute; right: -9px; top: -10px; width: 18px; height: 18px; background: linear-gradient(#FFC23A, #E26A0C); clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%); }
/* What takes the place of a rare skill here is no mutation. */
.anc-egg-row[data-plain] .anc-egg-other__pictures::after { content: none; }
.anc-egg-other__pictures > * + * { margin-left: -8px; }
.anc-egg-other b { font: 800 0.94rem/1 var(--anc-font-body); }
.anc-egg-mutation { display: flex; align-items: center; justify-content: center; gap: 10px; font-weight: 600; }
.anc-egg-spark { flex: none; width: 20px; height: 20px; background: linear-gradient(#FFE9A0, #E89A1C); clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%); }
.anc-egg-classes { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 12px; }
.anc-egg-classes > li { display: flex; align-items: center; gap: 10px; min-height: 50px; padding: 6px 16px 6px 12px; border-radius: 14px; background: var(--anc-raised); box-shadow: inset 0 0 0 1.5px var(--anc-line); --anc-quiet: var(--anc-quiet-raised); }
.anc-egg-classes b > span { margin-left: 6px; font-size: 1.12em; font-variant-numeric: tabular-nums; }
.anc-egg-classes small { display: block; color: var(--anc-quiet); font: 600 0.88rem/1.25 var(--anc-font-body); }
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-eggpreview { --anc-bead: 38; gap: 9px; padding: 14px 14px 16px; }
  .anc-egg-who { --anc-face: 36; padding: 0 62px 0 10px; font-size: 0.94rem; }
  .anc-egg-gold { gap: 6px; padding: 0; }
  .anc-egg-gold h3 { font-size: 1rem; }
  .anc-egg-parts { gap: 5px; }
  .anc-egg-parts > li { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .anc-egg-parts h3 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .anc-egg-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 58px; min-height: 54px; padding: 6px 4px 6px 10px; }
  .anc-egg-row[data-fed] { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto 44px; }
  .anc-egg-row[data-fed] .anc-egg-get { grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 2px; }
  .anc-egg-row[data-fed] .anc-egg-get .anc-bead { grid-row: auto; }
  .anc-egg-row[data-fed] .anc-egg-get small { display: none; }
  .anc-egg-fed { --anc-bead: 32; gap: 5px; padding: 0 4px; }
  .anc-egg-get { gap: 0 9px; }
  .anc-egg-get b { font-size: 1.12rem; }
  .anc-egg-get small { font-size: 0.8rem; }
  .anc-egg-other { --anc-bead: 22; }
  .anc-egg-other b { font-size: 0.82rem; }
  .anc-egg-mutation { gap: 8px; font-size: 0.94rem; }
  .anc-egg-classes { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 8px; }
  .anc-egg-classes > li { gap: 7px; min-height: 42px; padding: 4px 11px 4px 8px; font-size: 0.94rem; }
  .anc-egg-classes > li:last-child:nth-child(odd) { grid-column: 1 / -1; justify-self: center; }
  .anc-egg-classes > li svg { width: 22px; height: 22px; }
  .anc-egg-classes small { font-size: 0.8rem; }
}
`;

export function EggPreviewStyles() {
  return createElement("style", { "data-egg-preview": "", dangerouslySetInnerHTML: { __html: eggPreviewCss } });
}
