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
.anc-recs__plates--six { grid-template-columns: repeat(6, minmax(0, 1fr)); }

.anc-rec { display: grid; align-content: start; justify-items: center; gap: 7px; min-width: 0; padding: 16px 10px 14px; border-radius: 18px; background: var(--anc-plate); box-shadow: var(--anc-plate-edge); text-align: center; --anc-quiet: var(--anc-quiet-raised); }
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
.anc-rec__value { color: var(--anc-win); font: 800 1.7rem/1.1 var(--anc-font-heading); font-variant-numeric: tabular-nums; white-space: nowrap; }
.anc-recs__plates--six .anc-rec__value { font-size: 1.4rem; }
.anc-rec__who { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-width: 0; max-width: 100%; font-weight: 700; }
.anc-rec__faces { display: inline-flex; flex: none; }
.anc-rec__faces .anc-who { width: 30px; height: 30px; font-size: 0.94rem; }
.anc-rec__faces .anc-who + .anc-who { margin-left: -10px; }
.anc-rec__names { min-width: 0; overflow: hidden; line-height: 1.25; text-overflow: ellipsis; }
.anc-recs__plates--six .anc-rec__names { white-space: nowrap; }
.anc-rec__nobody { color: var(--anc-quiet); font-size: 0.94rem; font-weight: 600; }

@media (max-width: ${breakpoints.laptop - 0.02}px) and (min-width: ${breakpoints.tablet}px) {
  .anc-recs__plates--five, .anc-recs__plates--six { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-recs { gap: 14px; padding: 18px 14px 20px; }
  .anc-recs > h2:not(:first-of-type) { margin-top: 10px; }
  .anc-recs__back { left: 10px; top: 8px; width: 38px; height: 38px; }
  /* one line each, all on one sheet: the picture, what it is and who holds it, and the number */
  .anc-recs__plates--three, .anc-recs__plates--five { grid-template-columns: minmax(0, 1fr); gap: 0; }
  :is(.anc-recs__plates--three, .anc-recs__plates--five) > .anc-rec { grid-template: "emblem title value" auto "emblem who value" auto / 54px minmax(0, 1fr) auto; align-items: center; align-content: center; justify-items: start; gap: 3px 14px; min-height: 78px; padding: 10px 4px; border-radius: 0; background: none; box-shadow: none; text-align: left; }
  :is(.anc-recs__plates--three, .anc-recs__plates--five) > .anc-rec + .anc-rec { background: linear-gradient(var(--anc-line-soft), var(--anc-line-soft)) top / 100% 1.5px no-repeat; }
  :is(.anc-recs__plates--three, .anc-recs__plates--five) .anc-rec__emblem { grid-area: emblem; width: 54px; height: 54px; border-radius: 15px; }
  :is(.anc-recs__plates--three, .anc-recs__plates--five) .anc-rec__emblem .anc-medal__in { border-radius: 13px; }
  .anc-rec__emblem .anc-egg, .anc-rec__emblem .anc-rec__walker { width: 36px; height: 36px; }
  .anc-rec__emblem .anc-icon { width: 29px; height: 29px; }
  .anc-rec__emblem .anc-fig { --anc-fig: 56; }
  .anc-rec h3 { font-size: 0.94rem; text-wrap: balance; }
  :is(.anc-recs__plates--three, .anc-recs__plates--five) h3 { grid-area: title; }
  :is(.anc-recs__plates--three, .anc-recs__plates--five) .anc-rec__value { grid-area: value; justify-self: end; font-size: 1.35rem; }
  :is(.anc-recs__plates--three, .anc-recs__plates--five) > .anc-rec > :is(.anc-rec__who, .anc-rec__nobody) { grid-area: who; }
  .anc-rec__who { gap: 7px; font-size: 0.94rem; }
  .anc-rec__faces .anc-who { width: 24px; height: 24px; font-size: 0.78rem; }
  /* the six skills, three next to each other */
  .anc-recs__plates--six { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 8px; }
  .anc-recs__plates--six > .anc-rec { gap: 4px; padding: 0; border-radius: 0; background: none; box-shadow: none; }
  .anc-recs__plates--six .anc-rec__emblem { width: 62px; height: 62px; border-radius: 18px; }
  .anc-recs__plates--six .anc-rec__emblem .anc-medal__in { border-radius: 15px; }
  .anc-recs__plates--six h3 { margin-top: 3px; font-size: 0.88rem; }
  .anc-recs__plates--six .anc-rec__value { font-size: 1.2rem; }
  .anc-recs__plates--six .anc-rec__who { font-size: 0.86rem; }
}
`;

export function FamilyRecordsStyles() {
  return createElement("style", { "data-family-records": "", dangerouslySetInnerHTML: { __html: familyRecordsCss } });
}
