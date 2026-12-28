// The family records: plates with an emblem, a number and the face of who holds it, and a shelf of the six skills.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const familyRecordsCss = `
.anc-recs { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; max-width: 1080px; margin: 0 auto; padding: 24px 32px 30px; }
.anc-recs__back { position: absolute; z-index: 1; left: 20px; top: 18px; }
.anc-recs :where(ul) { margin: 0; padding: 0; list-style: none; }
.anc-recs__plates { display: grid; gap: 16px; }
.anc-recs__plates--three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.anc-recs__plates--five { grid-template-columns: repeat(5, minmax(0, 1fr)); }

.anc-rec { display: grid; align-content: start; justify-items: center; gap: 8px; min-width: 0; padding: 18px 10px 14px; border-radius: 18px; background: var(--anc-plate); box-shadow: var(--anc-plate-edge); text-align: center; --anc-quiet: var(--anc-quiet-raised); }
.anc-rec--open { background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); }
.anc-rec__emblem { width: 72px; height: 72px; border-radius: 20px; }
.anc-rec__emblem .anc-medal__in { display: grid; place-items: center; border-radius: 17px; color: var(--anc-color-gold-bright); }
.anc-rec__emblem .anc-icon { filter: drop-shadow(0 2px 0 rgba(0, 0, 0, 0.6)) drop-shadow(0 0 8px rgba(255, 190, 70, 0.55)); }
.anc-rec__emblem .anc-egg { width: 46px; height: 46px; }
.anc-rec__emblem .anc-rec__walker { width: 48px; height: 48px; object-fit: contain; image-rendering: pixelated; }
.anc-rec__emblem .anc-fig { --anc-fig: 74; }
.anc-rec--open .anc-rec__emblem { background: linear-gradient(#A79A83, #5D5140); }
.anc-rec--open .anc-rec__emblem .anc-medal__in { filter: grayscale(1) brightness(0.62) contrast(0.9); }
.anc-rec h3 { margin: 0; color: var(--anc-heading); font: 800 1.06rem/1.25 var(--anc-font-heading); }
.anc-rec h3 small { display: block; margin-top: 2px; color: var(--anc-quiet); font: 600 0.88rem/1.3 var(--anc-font-body); }
.anc-rec__value { color: var(--anc-win); font: 800 1.9rem/1.1 var(--anc-font-heading); font-variant-numeric: tabular-nums; white-space: nowrap; }
.anc-rec__who { display: inline-flex; align-items: center; justify-content: center; gap: 9px; min-width: 0; font-weight: 800; }
.anc-rec__faces { display: inline-flex; flex: none; }
.anc-rec__faces .anc-who { width: 32px; height: 32px; font-size: 0.94rem; }
.anc-rec__faces .anc-who + .anc-who { margin-left: -10px; }
.anc-rec__names { min-width: 0; overflow-wrap: anywhere; line-height: 1.2; }
.anc-rec__yours, .anc-rec__nobody { color: var(--anc-quiet); font-size: 0.94rem; font-weight: 600; }

/* the skills side by side, each with its two records under it */
.anc-recs__skills { display: grid; grid-template: auto auto auto / 116px repeat(6, minmax(0, 1fr)); grid-auto-flow: column; gap: 10px 8px; padding: 14px 12px; border-radius: 18px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); }
.anc-recs__skills > li { display: grid; grid-row: 1 / -1; grid-template-rows: subgrid; justify-items: center; min-width: 0; }
.anc-recs__heads { align-items: center; color: var(--anc-heading); font: 800 1rem/1.25 var(--anc-font-heading); }
.anc-recs__heads > span { justify-self: start; }
.anc-recs__skill { display: grid; justify-items: center; gap: 6px; min-width: 0; }
.anc-recs__skill-name { font: 800 0.94rem/1.2 var(--anc-font-heading); }
.anc-rec-cell { display: grid; align-content: start; justify-items: center; gap: 6px; width: 100%; padding-top: 10px; background: linear-gradient(90deg, transparent, var(--anc-line) 14% 86%, transparent) top / 100% 1px no-repeat; text-align: center; line-height: 1.25; }
.anc-rec-cell b { display: block; color: var(--anc-win); font-size: 1.12rem; font-weight: 800; white-space: nowrap; }
.anc-rec-cell .anc-rec__names { display: block; font-size: 0.94rem; font-weight: 700; }
.anc-rec-cell .anc-rec__yours { display: block; font-size: 0.88rem; }

@media (max-width: ${breakpoints.laptop - 0.02}px) and (min-width: ${breakpoints.tablet}px) {
  .anc-recs__plates--five { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .anc-recs__skills { grid-template-columns: 84px repeat(6, minmax(0, 1fr)); }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-recs { gap: 12px; padding: 14px 12px 16px; }
  .anc-recs__back { left: 10px; top: 8px; width: 38px; height: 38px; }
  .anc-recs__plates, .anc-recs__plates--three, .anc-recs__plates--five { grid-template-columns: minmax(0, 1fr); gap: 11px; }
  /* one line each: the emblem, what it is and who holds it, and the number */
  .anc-rec { grid-template: "emblem title value" auto "emblem who yours" auto / 50px minmax(0, 1fr) auto; align-items: center; justify-items: start; gap: 4px 11px; padding: 8px 12px 9px 9px; border-radius: 15px; text-align: left; }
  .anc-rec__emblem { grid-area: emblem; width: 50px; height: 50px; border-radius: 14px; }
  .anc-rec__emblem .anc-medal__in { border-radius: 12px; }
  .anc-rec__emblem .anc-egg, .anc-rec__emblem .anc-rec__walker { width: 34px; height: 34px; }
  .anc-rec__emblem .anc-icon { width: 27px; height: 27px; }
  .anc-rec__emblem .anc-fig { --anc-fig: 52; }
  .anc-rec h3 { grid-area: title; font-size: 0.94rem; }
  .anc-rec h3 small { font-size: 0.82rem; }
  .anc-rec__value { grid-area: value; justify-self: end; font-size: 1.2rem; }
  .anc-rec__who, .anc-rec > .anc-rec__nobody { grid-area: who; font-size: 0.94rem; }
  .anc-rec__faces .anc-who { width: 26px; height: 26px; font-size: 0.8rem; }
  .anc-rec > .anc-rec__yours { grid-area: yours; justify-self: end; font-size: 0.88rem; }
  /* the skills below each other */
  .anc-recs__skills { grid-template: none / 48px repeat(2, minmax(0, 1fr)); grid-auto-flow: row; gap: 0 8px; padding: 10px 10px 4px; }
  .anc-recs__skills > li { grid-row: auto; grid-column: 1 / -1; grid-template: auto / subgrid; align-items: center; padding: 8px 0; }
  .anc-recs__skills > li + li { background: linear-gradient(90deg, transparent, var(--anc-line) 6% 94%, transparent) top / 100% 1px no-repeat; }
  .anc-recs__heads { padding-top: 0; font-size: 0.88rem; }
  .anc-recs__skill { gap: 3px; }
  .anc-recs__skill .anc-medal { width: 42px; height: 42px; }
  .anc-recs__skill-name { display: none; }
  .anc-rec-cell { grid-template-columns: auto minmax(0, 1fr); align-items: center; justify-items: start; gap: 8px; padding: 0; background: none; text-align: left; }
  .anc-rec-cell.anc-rec__nobody { padding-left: 10px; }
  .anc-rec-cell b { font-size: 1rem; }
  .anc-rec-cell .anc-rec__names { font-size: 0.86rem; }
  .anc-rec-cell .anc-rec__yours { font-size: 0.8rem; }
}
`;

export function FamilyRecordsStyles() {
  return createElement("style", { "data-family-records": "", dangerouslySetInnerHTML: { __html: familyRecordsCss } });
}
