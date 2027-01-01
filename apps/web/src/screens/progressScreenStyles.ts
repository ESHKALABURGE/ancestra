// Everybody's progress: the weeks as orbs of gold, the six skills on a shelf, and the players side by side.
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

/* the road of the total level is narrower here than on Tasks, so only the next stop has its name */
.anc-pg .anc-road__line li:not([data-next]) > span:not(.anc-sr-only) { visibility: hidden; }

/* the weeks: orbs of glass, filled with gold */
.anc-pg-orbs { display: grid; grid-template-columns: repeat(auto-fit, 58px); justify-content: center; gap: 18px 20px; padding: 8px 0 2px; }
.anc-pg-orb { display: block; width: 58px; height: 58px; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; }
.anc-pg-orb > span { position: relative; display: block; width: 100%; height: 100%; overflow: hidden; border-radius: 50%; background: radial-gradient(circle at 50% 30%, #4B3220, #1A0F08 72%); box-shadow: 0 0 0 3px #A5752C, 0 0 0 5px #2A180C, 0 5px 9px rgba(0, 0, 0, 0.5); transition: box-shadow 160ms var(--anc-soft-ease); }
.anc-pg-orb i { position: absolute; inset: auto 0 0; background: linear-gradient(#FFF1AE, #F2B93C 22%, #C87A17 70%, #7E420D); box-shadow: 0 -1px 8px rgba(255, 207, 92, 0.75); }
.anc-pg-orb > span::after { content: ""; position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(ellipse 46% 26% at 36% 20%, rgba(255, 255, 255, 0.75), transparent), radial-gradient(circle at 50% 45%, transparent 58%, rgba(0, 0, 0, 0.5)); }
.anc-pg-orb:hover > span { box-shadow: 0 0 0 3px #D9A13F, 0 0 0 5px #2A180C, 0 5px 9px rgba(0, 0, 0, 0.5); }
.anc-pg-orb[aria-pressed="true"] > span { box-shadow: 0 0 0 3px var(--anc-color-gold-bright), 0 0 0 5px #2A180C, 0 0 18px 6px rgba(255, 200, 84, 0.5); }
.anc-pg-orb:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 8px; }
.anc-pg-week { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 30px; }
.anc-pg-said { display: flex; align-items: baseline; justify-content: center; gap: 11px; margin: 0; color: var(--anc-quiet); font-weight: 700; }
.anc-pg-said b { color: var(--anc-win); font: 800 2rem/1.1 var(--anc-font-heading); font-variant-numeric: tabular-nums; }
.anc-pg-flames { display: flex; gap: 7px; margin: 0; }
.anc-pg-flames > span { opacity: 0.3; filter: grayscale(1); }
.anc-pg-flames > span[data-lit] { opacity: 1; filter: drop-shadow(0 0 5px rgba(255, 150, 40, 0.6)); color: #FF9D2E; }
.anc-pg-flames svg { display: block; }

/* a painting in its gold frame, as on the profile */
.anc-pg-art { position: relative; display: block; aspect-ratio: 1; padding: 4px; border-radius: 22px; background: var(--anc-gold); box-shadow: 0 0 0 2px #2A180C, 0 5px 9px rgba(0, 0, 0, 0.45); }
.anc-pg-art > :first-child { display: grid; width: 100%; height: 100%; border-radius: 18px; background: var(--anc-hole); object-fit: cover; }
.anc-pg-art > b { position: absolute; left: 50%; bottom: -9px; min-width: 46px; padding: 2px 10px; transform: translateX(-50%); border-radius: 12px; background: var(--anc-wood), linear-gradient(#5B3A20, #2F1B0E); box-shadow: 0 0 0 2px #C99438, 0 2px 4px rgba(0, 0, 0, 0.5); color: #FFE9B0; font: 800 1.15rem/1.3 var(--anc-font-body); text-align: center; }
.anc-pg-shelf { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 20px; padding-top: 6px; }
.anc-pg-shelf > li { display: grid; align-content: start; gap: 7px; min-width: 0; text-align: center; }
.anc-pg-shelf h3 { margin: 0; padding-top: 8px; overflow: hidden; font: 800 1.08rem/1.3 var(--anc-font-heading); text-overflow: ellipsis; }
.anc-pg-shelf small { color: var(--anc-win); font-size: 1rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.anc-pg-shelf small[data-none] { color: var(--anc-quiet); opacity: 0.6; }
.anc-pg-plate .anc-rec__value small { color: var(--anc-quiet); font: 700 1rem/1 var(--anc-font-body); }

/* the players: each line opens a skill tree */
.anc-pg-people { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 18px; }
.anc-pg-people button { display: grid; grid-template: "face name level xp go" auto "face bar bar bar go" auto / 64px auto minmax(0, 1fr) auto 14px; align-items: center; gap: 8px 12px; width: 100%; padding: 14px 16px 14px 14px; border: 0; border-radius: 18px; background: var(--anc-plate); box-shadow: var(--anc-plate-edge); color: inherit; font: inherit; text-align: left; cursor: pointer; }
.anc-pg-people button:hover { filter: brightness(1.12); }
.anc-pg-people button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-pg-people__face { position: relative; grid-area: face; }
.anc-pg-people__face .anc-who { width: 60px; height: 60px; font-size: 1.5rem; }
.anc-pg-people__face .anc-icon { position: absolute; left: 50%; top: -15px; transform: translateX(-50%) rotate(-6deg); color: #FFD24A; filter: drop-shadow(0 2px 0 #2A180C) drop-shadow(0 0 4px rgba(0, 0, 0, 0.7)); }
.anc-pg-people b { grid-area: name; color: var(--anc-heading); font: 800 1.25rem/1.15 var(--anc-font-heading); }
.anc-pg-people button > small { grid-area: level; color: var(--anc-quiet); font-size: 0.95rem; font-weight: 700; }
.anc-pg-people__xp { grid-area: xp; color: var(--anc-win); font: 800 1.35rem/1 var(--anc-font-heading); font-variant-numeric: tabular-nums; }
.anc-pg-people__xp small { font: 700 0.86rem/1 var(--anc-font-body); color: var(--anc-quiet); }
.anc-pg-people .anc-meter { grid-area: bar; height: 16px; }
.anc-pg-people button > svg { grid-area: go; width: 14px; height: 14px; color: var(--anc-win); }

/* side by side: the pictures on a shelf, and a line for each player */
.anc-pg-table { width: 100%; border-collapse: separate; border-spacing: 0 9px; table-layout: fixed; }
.anc-pg-table thead td { width: 21%; }
.anc-pg-table thead th { padding: 0 9px 2px; vertical-align: top; }
.anc-pg-table thead .anc-pg-art { border-radius: 18px; }
.anc-pg-table thead .anc-pg-art > :first-child { border-radius: 14px; }
.anc-pg-table thead .anc-medal { width: 76px; height: 76px; margin: 0 auto; }
.anc-pg-table thead .anc-medal__in { display: grid; place-items: center; color: var(--anc-color-gold-bright); }
.anc-pg-table thead th > span:last-child { display: block; margin-top: 9px; font: 800 1rem/1.15 var(--anc-font-heading); }
.anc-pg-table tbody :is(th, td) { height: 58px; padding: 0; background: var(--anc-field); box-shadow: inset 0 1.5px 0 var(--anc-line), inset 0 -1.5px 0 var(--anc-line); }
.anc-pg-table tbody th { border-radius: 16px 0 0 16px; text-align: left; }
.anc-pg-table tbody td:last-child { border-radius: 0 16px 16px 0; }
.anc-pg-table tbody th > span { display: flex; align-items: center; gap: 12px; padding-left: 12px; color: var(--anc-heading); font: 800 1.1rem/1.2 var(--anc-font-heading); }
.anc-pg-table tbody .anc-who { flex: none; width: 40px; height: 40px; font-size: 1.05rem; }
.anc-pg-table tbody td { font-size: 1.2rem; font-weight: 800; font-variant-numeric: tabular-nums; text-align: center; }
.anc-pg-table td[data-most] > span { display: inline-grid; place-items: center; min-width: 42px; height: 42px; padding: 0 8px; border-radius: 21px; background: linear-gradient(#FFEDB0, #F4BE4B 55%, #D98F22); box-shadow: 0 0 0 2px #2A180C, 0 3px 6px rgba(0, 0, 0, 0.5); color: #2E1808; }

@media (max-width: ${breakpoints.laptop - 0.02}px) {
  .anc-pg-people { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-pg { gap: 24px; }
  .anc-pg__top { gap: 9px; }
  .anc-pg-panel { gap: 13px; padding: 14px 12px 15px; }
  .anc-pg-orbs { grid-template-columns: repeat(auto-fit, 36px); gap: 15px 11px; }
  .anc-pg-orb { width: 36px; height: 44px; margin: -4px 0; }
  .anc-pg-orb > span { height: 36px; box-shadow: 0 0 0 2px #A5752C, 0 0 0 3.5px #2A180C, 0 3px 6px rgba(0, 0, 0, 0.5); }
  .anc-pg-said b { font-size: 1.6rem; }
  .anc-pg-flames { gap: 4px; }
  .anc-pg-art { padding: 3px; border-radius: 18px; }
  .anc-pg-art > :first-child { border-radius: 15px; }
  .anc-pg-shelf { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px 18px; }
  .anc-pg-shelf .anc-pg-art { width: 76px; margin: 0 auto; }
  .anc-pg-shelf > li { gap: 5px; }
  .anc-pg-shelf h3 { font-size: 0.95rem; }
  .anc-pg-plate.anc-rec { grid-template: "emblem title value" auto / 50px minmax(0, 1fr) auto; }
  .anc-pg-people { gap: 10px; }
  .anc-pg-people button { grid-template-columns: 50px auto minmax(0, 1fr) auto 12px; gap: 6px 9px; padding: 11px 11px 11px 10px; }
  .anc-pg-people__face .anc-who { width: 46px; height: 46px; font-size: 1.2rem; }
  .anc-pg-people b { font-size: 1.08rem; }
  .anc-pg-people button > small { font-size: 0.86rem; }
  .anc-pg-people__xp { font-size: 1.15rem; }
  .anc-pg-people .anc-meter { height: 13px; }
  .anc-pg-table { border-spacing: 0 7px; }
  .anc-pg-table thead td { width: 13%; }
  .anc-pg-table thead th { padding: 0 3px; }
  .anc-pg-table thead .anc-pg-art { padding: 2px; border-radius: 12px; }
  .anc-pg-table thead .anc-pg-art > :first-child { border-radius: 10px; }
  .anc-pg-table thead .anc-medal { width: 44px; height: 44px; }
  .anc-pg-table thead .anc-medal :is(.anc-icon, .anc-egg, .anc-rec__walker) { width: 24px; height: 24px; }
  .anc-pg-table thead th > span:last-child { margin-top: 6px; font: 700 0.7rem/1.15 var(--anc-font-body); }
  .anc-pg-table tbody :is(th, td) { height: 48px; }
  .anc-pg-table tbody th > span { padding-left: 7px; }
  .anc-pg-table tbody th > span > span:last-child { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .anc-pg-table tbody .anc-who { width: 32px; height: 32px; font-size: 0.9rem; }
  .anc-pg-table tbody td { font-size: 1.02rem; }
  .anc-pg-table td[data-most] > span { min-width: 32px; height: 32px; padding: 0 5px; }
}
@media (max-width: 379px) {
  .anc-pg-table thead th { padding: 0 1px; }
  .anc-pg-table thead th > span:last-child { font-size: 0.62rem; }
}
`;

/** The plates are those of the family records, so their styles come along. */
export function ProgressScreenStyles() {
  return createElement("style", { "data-progress": "", dangerouslySetInnerHTML: { __html: familyRecordsCss + progressScreenCss } });
}
