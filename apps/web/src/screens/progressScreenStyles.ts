// Everybody's progress: the weeks as columns, the six skills on a shelf, and the players side by side.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { familyRecordsCss } from "./familyRecordsStyles";

export const progressScreenCss = `
.anc-pg { display: grid; grid-template-columns: minmax(0, 1fr); gap: 30px; width: 100%; max-width: 1080px; margin: 0 auto; }
.anc-pg :where(ul) { margin: 0; padding: 0; list-style: none; }
.anc-pg__top { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 14px; }
.anc-pg .anc-recs { width: 100%; }
.anc-pg-panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; padding: 22px 28px 26px; }

/* the road of the total level is narrower here than on Tasks, so a long name takes two lines */
.anc-pg .anc-road__line li > span:not(.anc-sr-only) { width: 104px; white-space: normal; line-height: 1.15; text-align: center; }

/* the weeks: as many places as a season has, so that the chart fills up as it goes on */
.anc-pg-weeks { display: grid; gap: 12px; }
.anc-pg-weeks__said { display: flex; align-items: baseline; justify-content: center; gap: 10px; margin: 0; color: var(--anc-quiet); font-weight: 700; }
.anc-pg-weeks__said b { color: var(--anc-win); font: 800 1.7rem/1.1 var(--anc-font-heading); font-variant-numeric: tabular-nums; }
.anc-pg-weeks__bars { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; height: 170px; padding: 12px 12px 0; border-radius: 14px 14px 4px 4px; background: var(--anc-field); box-shadow: inset 0 -2px 0 var(--anc-line), inset 0 0 0 1.5px var(--anc-line); }
.anc-pg-weeks__bars > button { display: flex; flex-direction: column; justify-content: end; min-width: 0; height: 100%; padding: 0; border: 0; border-radius: 8px 8px 0 0; background: none; cursor: pointer; }
.anc-pg-weeks__bars > button > span { display: flex; flex-direction: column-reverse; gap: 2px; width: 100%; max-width: 44px; min-height: 3px; margin: 0 auto; overflow: hidden; border-radius: 6px 6px 0 0; background: var(--anc-line); opacity: 0.66; }
.anc-pg-weeks__bars > button[aria-pressed="true"] > span, .anc-pg-weeks__bars > button:hover > span { opacity: 1; }
.anc-pg-weeks__bars > button[aria-pressed="true"] { background: linear-gradient(transparent, rgba(255, 210, 110, 0.16)); }
.anc-pg-weeks__bars > button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-pg-weeks__bars button i { --anc-who: var(--anc-color-sunlight); flex: 1 1 0; min-height: 2px; background: linear-gradient(90deg, color-mix(in srgb, var(--anc-who) 78%, #fff), var(--anc-who) 45%, color-mix(in srgb, var(--anc-who) 72%, #000)); }
.anc-pg-weeks__bars button i[data-turn="0"] { --anc-who: var(--anc-color-plum); }
.anc-pg-weeks__bars button i[data-turn="1"] { --anc-who: var(--anc-color-ember); }
.anc-pg-weeks__bars button i[data-turn="2"] { --anc-who: var(--anc-color-class-thalune); }
.anc-pg-weeks__bars button i[data-turn="3"] { --anc-who: var(--anc-color-moss); }
.anc-pg-weeks__ahead { align-self: end; justify-self: center; width: 100%; max-width: 44px; height: 3px; border-radius: 3px; background: var(--anc-line); opacity: 0.5; }
.anc-pg-weeks__who { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
.anc-pg-weeks__who li { display: flex; align-items: center; justify-content: center; gap: 9px; min-width: 0; }
.anc-pg-weeks__who .anc-who { width: 30px; height: 30px; font-size: 0.9rem; }
.anc-pg-weeks__who b { font-size: 1.1rem; font-variant-numeric: tabular-nums; }
.anc-pg-weeks__who small { color: var(--anc-quiet); font-weight: 700; }

.anc-pg-sums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 0; }
.anc-pg-sums > div { display: flex; flex-direction: column-reverse; justify-content: flex-end; align-items: center; gap: 2px; padding: 12px 8px; border-radius: 14px; background: var(--anc-plate); box-shadow: var(--anc-plate-edge); text-align: center; }
.anc-pg-sums dt { color: var(--anc-quiet); font-size: 0.94rem; font-weight: 700; }
.anc-pg-sums dd { margin: 0; color: var(--anc-heading); font: 800 1.5rem/1.15 var(--anc-font-heading); font-variant-numeric: tabular-nums; }
.anc-pg-sums dd small { font: 700 0.9rem/1 var(--anc-font-body); }

/* the six skills */
.anc-pg-skills { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.anc-pg-skills > li { display: grid; grid-template: "pic name level" auto "pic bar bar" auto "pic small small" auto / 64px minmax(0, 1fr) auto; align-items: center; gap: 5px 13px; padding: 12px 14px; border-radius: 16px; background: var(--anc-plate); box-shadow: var(--anc-plate-edge); }
.anc-pg-skills .anc-medal { grid-area: pic; width: 64px; height: 64px; }
.anc-pg-skills h3 { grid-area: name; margin: 0; color: var(--anc-heading); font: 800 1.08rem/1.2 var(--anc-font-heading); }
.anc-pg-skills li > b { grid-area: level; color: var(--anc-win); font: 800 1.5rem/1 var(--anc-font-heading); font-variant-numeric: tabular-nums; }
.anc-pg-skills .anc-meter { grid-area: bar; }
.anc-pg-skills li > small { grid-area: small; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 8px; color: var(--anc-quiet); font-size: 0.88rem; font-weight: 700; }
.anc-pg-skills em { color: var(--anc-win); font-style: normal; }
.anc-pg-plate .anc-rec__value small { color: var(--anc-quiet); font: 700 1rem/1 var(--anc-font-body); }

/* the players: each plate opens a skill tree */
.anc-pg-people { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 26px; }
.anc-pg-people button { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px 12px; width: 100%; height: 100%; padding: 14px 16px; border: 0; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.anc-pg-people button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-pg-people button:hover .anc-pg-people__go { text-decoration: underline; text-underline-offset: 3px; }
.anc-pg-people .anc-who { width: 46px; height: 46px; font-size: 1.2rem; }
.anc-pg-people b { display: block; overflow-wrap: anywhere; color: var(--anc-heading); font: 800 1.1rem/1.2 var(--anc-font-heading); }
.anc-pg-people small { color: var(--anc-quiet); font-size: 0.92rem; font-weight: 700; }
.anc-pg-people__go { display: flex; grid-column: 1 / -1; align-items: center; justify-content: center; gap: 7px; padding-top: 9px; border-top: 1px solid var(--anc-line); color: var(--anc-win); font-weight: 800; }
.anc-pg-people__go svg { width: 13px; height: 13px; }

/* side by side */
.anc-pg-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.anc-pg-table thead td { width: 30%; }
.anc-pg-table thead th { padding: 0 4px 8px; }
.anc-pg-table thead .anc-who { margin: 0 auto 4px; }
.anc-pg-table thead th span:last-child { display: block; overflow: hidden; font: 800 1rem/1.2 var(--anc-font-heading); text-overflow: ellipsis; }
.anc-pg-table__part th { padding: 14px 0 6px; color: var(--anc-quiet); font: 800 0.94rem/1.2 var(--anc-font-heading); text-align: left; }
.anc-pg-table tbody tr:not(.anc-pg-table__part) > :is(th[scope="row"], td) { height: 48px; border-top: 1px solid var(--anc-line); }
.anc-pg-table th[scope="row"] { color: var(--anc-heading); font: 800 1rem/1.15 var(--anc-font-heading); text-align: left; }
.anc-pg-table th[scope="row"] > span { vertical-align: middle; }
.anc-pg-table .anc-medal { display: inline-grid; width: 36px; height: 36px; margin-right: 11px; }
.anc-pg-table .anc-medal__in { display: grid; place-items: center; color: var(--anc-color-gold-bright); }
.anc-pg-table .anc-medal .anc-icon { width: 20px; height: 20px; }
.anc-pg-table .anc-medal :is(.anc-egg, .anc-rec__walker) { width: 25px; height: 25px; image-rendering: pixelated; }
.anc-pg-table .anc-medal .anc-fig { --anc-fig: 36; }
.anc-pg-table tbody td { font-size: 1.12rem; font-weight: 800; font-variant-numeric: tabular-nums; text-align: center; }
.anc-pg-table td[data-most] { color: var(--anc-win); font-size: 1.3rem; }

@media (max-width: ${breakpoints.laptop - 0.02}px) {
  .anc-pg-skills { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-pg { gap: 24px; }
  .anc-pg__top { gap: 9px; }
  .anc-pg-panel { gap: 13px; padding: 14px 12px 15px; }
  .anc-pg-weeks__bars { gap: 5px; height: 130px; padding: 9px 8px 0; }
  .anc-pg-weeks__who li { flex-direction: column; gap: 3px; }
  .anc-pg-weeks__who b { font-size: 1rem; }
  .anc-pg-weeks__who small { font-size: 0.8rem; }
  .anc-pg-sums { gap: 8px; }
  .anc-pg-sums > div { padding: 9px 4px; }
  .anc-pg-sums dt { font-size: 0.8rem; }
  .anc-pg-sums dd { font-size: 1.2rem; }
  .anc-pg-sums dd small { font-size: 0.8rem; }
  .anc-pg-skills { grid-template-columns: minmax(0, 1fr); gap: 9px; }
  .anc-pg-skills > li { grid-template-columns: 52px minmax(0, 1fr) auto; padding: 9px 12px 9px 9px; }
  .anc-pg-skills .anc-medal { width: 52px; height: 52px; }
  .anc-pg-plate.anc-rec { grid-template: "emblem title value" auto / 50px minmax(0, 1fr) auto; }
  .anc-pg-people { grid-auto-flow: row; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px 20px; }
  .anc-pg-people button { padding: 11px 11px 10px; }
  .anc-pg-people .anc-who { width: 38px; height: 38px; font-size: 1rem; }
  .anc-pg-people b { font-size: 1rem; }
  .anc-pg-people small { font-size: 0.84rem; }
  .anc-pg-table thead td { width: 32%; }
  .anc-pg-table thead th span:last-child { font-size: 0.82rem; }
  .anc-pg-table tbody tr:not(.anc-pg-table__part) > :is(th[scope="row"], td) { height: 42px; }
  .anc-pg-table th[scope="row"] { font-size: 0.86rem; }
  .anc-pg-table .anc-medal { display: none; }
  .anc-pg-table tbody td { font-size: 1rem; }
  .anc-pg-table td[data-most] { font-size: 1.12rem; }
}
`;

/** The plates are those of the family records, so their styles come along. */
export function ProgressScreenStyles() {
  return createElement("style", { "data-progress": "", dangerouslySetInnerHTML: { __html: familyRecordsCss + progressScreenCss } });
}
