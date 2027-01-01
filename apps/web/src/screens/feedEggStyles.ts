// Feeding an egg: who is fed and the part each helps, the rare roll, and everybody who could be fed.
import { createElement } from "react";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const feedEggCss = `
.anc-over__box.anc-feed { --anc-bead: 46; --anc-face: 70; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 14px; max-width: 620px; padding: 24px 30px 26px; text-align: center; }
.anc-feed h2 { padding: 0 50px; }
.anc-feed p { margin: 0; }
.anc-feed__say { min-height: 1.4em; font-weight: 700; }
.anc-feed__fed, .anc-feed__lose { display: grid; gap: 10px; width: 100%; margin: 0; padding: 0; list-style: none; }
.anc-feed__fed > li { display: grid; grid-template-columns: 70px minmax(0, 1fr) 58px; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 16px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); }
.anc-feed__fed .anc-facebtn { width: 60px; height: 60px; --anc-face: 60; }
.anc-feed__parts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.anc-feed__parts button { display: grid; justify-items: center; gap: 4px; min-height: 48px; padding: 4px 0; border: 0; background: none; color: var(--anc-quiet); font: 700 0.82rem/1.1 var(--anc-font-body); cursor: pointer; opacity: 0.6; }
.anc-feed__parts button[aria-pressed="true"] { color: inherit; opacity: 1; }
.anc-feed__parts button[aria-pressed="true"] .anc-bead { box-shadow: 0 0 0 4px #FFD35A, 0 0 14px #FFAB2E; }
.anc-feed__percent { font: 800 1.35rem/1 var(--anc-font-body); font-variant-numeric: tabular-nums; }
.anc-feed__rare { display: grid; justify-items: center; gap: 8px; width: 100%; }
.anc-feed__rare h3 { margin: 0; color: var(--anc-heading); font: 800 1.12rem/1.2 var(--anc-font-heading); }
.anc-feed__places { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.anc-feed__places button { min-height: 44px; padding: 0 14px; border: 0; border-radius: 22px; background: var(--anc-raised); box-shadow: inset 0 0 0 1.5px var(--anc-line); color: inherit; font: 700 0.94rem/1 var(--anc-font-body); cursor: pointer; }
.anc-feed__places button[aria-pressed="true"] { background: var(--anc-gold); color: #3A2010; box-shadow: 0 0 14px #FFAB2E; }
.anc-feed__places button:disabled { opacity: 0.4; cursor: default; }
.anc-feed button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 3px; }
.anc-feed__creatures { width: 100%; max-height: 260px; padding: 8px; overflow-y: auto; justify-content: space-between; gap: 12px 0; }
.anc-feed .anc-facebtn[aria-pressed="true"] .anc-face { box-shadow: 0 0 0 4px #FFD35A, 0 0 18px #FFAB2E; }
.anc-feed .anc-facebtn[aria-disabled="true"] .anc-face__fig { filter: grayscale(1); opacity: 0.4; }
.anc-feed__lose { width: auto; }
.anc-feed__lose > li { display: flex; align-items: center; gap: 14px; text-align: left; }
.anc-feed__lose small { display: block; color: #FF9D7A; font: 700 0.94rem/1.3 var(--anc-font-body); }
.anc-feed > .anc-button { min-width: 200px; }
.anc-offer { display: grid; justify-items: center; gap: 10px; width: 100%; padding: 14px; border-radius: 16px; background: var(--anc-field); box-shadow: inset 0 0 0 2px #D9A23A; }
.anc-over__box.anc-hatched { overflow-x: clip; }
.anc-offer h3, .anc-offer p { margin: 0; }
.anc-offer__swap { display: grid; grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr); align-items: center; gap: 8px; width: 100%; }
.anc-offer__swap > span { display: grid; justify-items: center; gap: 6px; font-weight: 700; }
.anc-offer__swap .anc-square { width: 76px; height: 76px; cursor: default; }
.anc-offer__buttons { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
.anc-breed__food { display: flex; justify-content: center; --anc-face: 34; }
.anc-breed__food > * + * { margin-left: -8px; }
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-over__box.anc-feed { --anc-bead: 36; --anc-face: 58; gap: 10px; padding: 16px 12px 16px; }
  .anc-feed__fed > li { grid-template-columns: 46px minmax(0, 1fr) 44px; gap: 6px; padding: 6px 8px; }
  .anc-feed__fed .anc-facebtn { width: 46px; height: 46px; --anc-face: 46; }
  .anc-feed__parts button { font-size: 0.75rem; }
  .anc-feed__percent { font-size: 1.12rem; }
  .anc-feed__places { gap: 6px; }
  .anc-feed__places button { padding: 0 10px; font-size: 0.88rem; }
  .anc-feed__creatures { max-height: 210px; gap: 8px 0; }
  .anc-hatched:has(.anc-offer) > .anc-fig { --anc-fig: 100; }
  .anc-offer { gap: 7px; padding: 10px; }
  .anc-offer__swap .anc-square { width: 60px; height: 60px; }
}
`;

export function FeedEggStyles() {
  return createElement("style", { "data-feed-egg": "", dangerouslySetInnerHTML: { __html: feedEggCss } });
}
