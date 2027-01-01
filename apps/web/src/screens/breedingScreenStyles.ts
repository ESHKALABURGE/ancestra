// Breeding: the pair and its egg on one side, the creatures to pick from and the nests on the other.
import { createElement } from "react";

export const breedingScreenCss = `
.anc-breed { display: grid; grid-template-columns: minmax(0, 1fr) 440px; gap: 48px; margin-top: 30px; }
.anc-breed__pair { display: grid; grid-template-columns: minmax(0, 1fr) 160px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); grid-auto-rows: auto; gap: 12px 0; overflow: clip; text-align: center; }
.anc-parent { --anc-fig: 330; display: grid; align-content: center; justify-items: center; gap: 4px; min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: 700 1.06rem/1.3 var(--anc-font-body); cursor: pointer; }
/* On a smaller laptop the figure is as wide as its place, so neither parent is cut off. */
@media (max-width: 1480px) { .anc-parent { --anc-fig: 228; } }
.anc-parent > b { max-width: 100%; overflow: hidden; color: var(--anc-heading); font: 800 1.5rem/1.3 var(--anc-font-heading); text-overflow: ellipsis; white-space: nowrap; }
.anc-parent > .anc-fig { position: relative; }
.anc-parent > .anc-fig::before { content: ""; position: absolute; left: 8%; right: 8%; bottom: 1%; height: 11%; border-radius: 50%; background: radial-gradient(closest-side, rgba(36, 21, 12, 0.55), transparent); }
.anc-parentbox { position: relative; display: grid; min-width: 0; }
.anc-parentbox > .anc-treebtn { position: absolute; left: 8px; top: 8px; }
.anc-parentbox--right > .anc-treebtn { left: auto; right: 8px; }
.anc-parent:focus-visible, .anc-nest--egg:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 4px; border-radius: 22px; }
.anc-parent__hole { display: grid; place-items: center; width: calc(var(--anc-fig) * 0.75px); height: calc(var(--anc-fig) * 0.75px); border-radius: 50%; box-shadow: inset 0 4px 14px rgba(74, 42, 18, 0.45), inset 0 0 0 2px var(--anc-line); color: var(--anc-mark); font: 700 2.6rem/1 var(--anc-font-body); }
.anc-parent__bred { display: inline-flex; align-items: center; gap: 10px; font-variant-numeric: tabular-nums; white-space: nowrap; }
/* An echo is the boss it is left of, dark and with a light round it. */
.anc-echo { position: relative; display: grid; place-items: center; aspect-ratio: 1; }
.anc-echo > img { width: 100%; height: 100%; object-fit: contain; opacity: 0.92; filter: drop-shadow(0 0 2px #FFD35A) drop-shadow(0 0 14px rgba(255, 171, 46, 0.75)); }
.anc-echo > span { width: 60%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle, #FFD35A, rgba(255, 171, 46, 0.1) 70%); }
.anc-parentbox--echo { align-content: center; gap: 8px; }
.anc-parent > .anc-echo { width: calc(var(--anc-fig) * 1px); max-width: 100%; }
.anc-parentbox--echo .anc-parent { --anc-fig: 220; }
.anc-echo__ultras { --anc-bead: 44; display: flex; justify-content: center; gap: 6px; }
.anc-echo__ultras button { display: grid; justify-items: center; gap: 3px; min-width: 48px; min-height: 48px; padding: 2px 0; border: 0; background: none; color: var(--anc-quiet); font: 700 0.82rem/1.1 var(--anc-font-body); cursor: pointer; }
.anc-echo__ultras button[aria-pressed="true"] { color: inherit; }
.anc-echo__ultras button[aria-pressed="true"] .anc-bead { box-shadow: 0 0 0 4px #FFD35A, 0 0 14px #FFAB2E; }
.anc-echo__ultras button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; border-radius: 12px; }
.anc-breed__middle b { font-size: 1.25rem; }
.anc-breed__middle { display: grid; align-content: center; justify-items: center; gap: 6px; font-size: 1.06rem; line-height: 1.35; }
.anc-egg { overflow: visible; filter: drop-shadow(0 3px 3px rgba(0, 0, 0, 0.45)); }
.anc-breed__middle .anc-egg { width: 116px; height: 130px; margin-bottom: 8px; }
.anc-breed__middle--waiting .anc-egg { filter: grayscale(1); opacity: 0.4; }
.anc-breed__middle .anc-button { margin-top: 6px; }
.anc-breed__say, .anc-breed__go { grid-column: 1 / -1; justify-self: center; }
/* It says who hatched, and the light of the moment comes up over it. */
:root:has(.anc-mo[data-moment="hatch"]) .anc-breed__say { visibility: hidden; }
.anc-breed__say { min-height: 1.4em; margin: 0; font-size: 1.06rem; font-weight: 700; line-height: 1.4; }
.anc-breed .anc-breed__go { width: min(100% - 8px, 380px); min-height: 64px; margin-bottom: 6px; font-size: 1.4rem; }
.anc-breed__cost { font: 800 1em/1 var(--anc-font-body); }
.anc-breed__side { display: flex; flex-direction: column; padding-left: 44px; background: linear-gradient(transparent, var(--anc-line) 12% 88%, transparent) left / 1px 100% no-repeat; }
.anc-breed h2 { margin: 0 0 12px; }
.anc-breed .anc-five { --anc-face: 70; justify-content: space-between; gap: 12px 0; }
.anc-breed__creatures { max-height: 340px; margin: -8px -8px 14px; padding: 8px; overflow-y: auto; }
.anc-breed .anc-facebtn .anc-face > b { min-width: 0; padding: 0 5px; font-size: 0.82rem; }
.anc-breed .anc-facebtn[aria-pressed="true"] .anc-face { box-shadow: 0 0 0 4px #FFD35A, 0 0 18px #FFAB2E; }
.anc-breed .anc-facebtn[data-gray] .anc-face__fig { filter: grayscale(1); opacity: 0.4; }
.anc-breed .anc-facebtn[aria-disabled="true"]:not([data-gray]) { opacity: 0.55; }
.anc-nest { position: relative; display: grid; align-content: center; justify-items: center; width: 100%; height: 100%; padding: 0; border: 0; border-radius: 50%; background: none; box-shadow: inset 0 0 0 2px var(--anc-line), inset 0 4px 10px var(--anc-hollow); font: 700 0.82rem/1.2 var(--anc-font-body); }
.anc-nest--egg { background: radial-gradient(circle at 50% 35%, #6D4A2F, #2D1B10); box-shadow: inset 0 0 0 2px #A0713A; color: #FBEBC4; cursor: pointer; }
.anc-nest--egg[aria-pressed="true"] { box-shadow: 0 0 0 4px #FFD35A, 0 0 18px #FFAB2E; }
.anc-nest .anc-egg { width: 32px; height: 36px; }
.anc-nest--ready { background: var(--anc-gold); box-shadow: 0 0 0 2px var(--anc-rim-dark), 0 0 16px #FFB93A; color: #3A2010; }
.anc-nest--paused .anc-egg { filter: grayscale(1); opacity: 0.6; }
.anc-breed__egg { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 2.8em; margin: 12px 0 0; line-height: 1.4; }
.anc-breed__egg p { margin: 0; }
/* for testing: the mark says that it is not part of the game */
.anc-breed__rush { flex: none; gap: 8px; white-space: nowrap; }
.anc-breed__rush small { padding: 1px 7px; border: 1px dashed currentColor; border-radius: 6px; font: 700 0.75rem/1.3 var(--anc-font-body); opacity: 0.85; }

/* who came out of the egg */
.anc-over__box.anc-hatched { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 14px; max-width: 520px; padding: 24px 28px 26px; text-align: center; }
.anc-hatched h2 { padding: 0 50px; }
.anc-hatched > .anc-treebtn { position: absolute; left: 16px; top: 16px; }
.anc-hatched > .anc-fig { --anc-fig: 230; }
.anc-hatched__parts { display: flex; gap: 12px; margin: 0 0 6px; padding: 0; list-style: none; }
.anc-hatched__parts .anc-square { width: 72px; height: 72px; cursor: default; }
.anc-hatched .anc-nameform { width: 100%; text-align: left; }
.anc-hatched > .anc-button { min-width: 200px; }

/* Too narrow for both next to each other: the pair first, then the creatures and the nests below it. */
@container anc-team (max-width: 1091px) {
  .anc-breed { grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .anc-breed__pair, .anc-breed__side { width: 100%; max-width: 640px; margin: 0 auto; }
  .anc-breed__pair { grid-template-rows: auto; }
  .anc-parent { --anc-fig: 230; }
  .anc-breed__side { padding: 0; background: none; }
  .anc-breed .anc-five { --anc-face: 88; }
  .anc-breed__creatures { max-height: 420px; }
}
@container anc-team (max-width: 767px) {
  .anc-breed { gap: 8px; margin-top: 12px; padding: 16px 18px 12px; }
  .anc-breed__pair { grid-template-columns: minmax(0, 1fr) 84px minmax(0, 1fr); gap: 4px 0; }
  .anc-parent { --anc-fig: 106; gap: 0; font-size: 0.94rem; }
  .anc-parent > b { font-size: 1rem; }
  .anc-parentbox--echo .anc-parent { --anc-fig: 112; }
  /* Four in a row do not fit in half a phone, so they stand two by two. */
  .anc-echo__ultras { display: grid; grid-template-columns: repeat(2, 54px); justify-content: center; gap: 2px 6px; }
  .anc-parentbox > .anc-treebtn { left: 3px; top: 3px; width: 34px; height: 34px; }
  .anc-parentbox--right > .anc-treebtn { left: auto; right: 3px; }
  .anc-breed__middle .anc-button { position: relative; min-height: 32px; margin-top: 2px; padding: 0 9px; font-size: 0.8rem; }
  .anc-breed__middle .anc-button::after { content: ""; position: absolute; inset: -6px 0; }
  .anc-breed__middle .anc-button + .anc-button { margin-top: 10px; }
  .anc-breed__middle:has(.anc-button) .anc-egg { width: 40px; height: 45px; margin-bottom: 2px; }
  .anc-parent__hole { width: 100px; height: 100px; font-size: 2rem; }
  .anc-parent__bred { gap: 5px; }
  .anc-parent .anc-dots { gap: 3px; }
  .anc-parent .anc-dots i { width: 11px; height: 11px; }
  .anc-breed__middle b { font-size: 1rem; }
  .anc-breed__middle { gap: 2px; font-size: 0.88rem; line-height: 1.2; }
  .anc-breed__middle .anc-egg { width: 52px; height: 58px; margin-bottom: 4px; }
  .anc-breed__say { font-size: 0.94rem; line-height: 1.3; }
  .anc-breed .anc-breed__go { width: calc(100% - 8px); min-height: 48px; font-size: 1.12rem; }
  .anc-breed .anc-breed__go:not(:has(.anc-breed__cost)) { padding: 0 10px; font-size: 0.88rem; }
  .anc-breed h2 { margin: 6px 0; font-size: 1.06rem; }
  .anc-breed .anc-five { --anc-face: 58; gap: 6px 0; }
  .anc-breed__creatures { max-height: 142px; margin-bottom: -4px; }
  .anc-breed__creatures > .anc-face--none:nth-child(n + 11) { display: none; }
  .anc-breed .anc-breed__nests { --anc-face: 54; }
  .anc-nest { font-size: 0.75rem; }
  .anc-nest .anc-egg { width: 24px; height: 27px; }
  .anc-breed__egg { min-height: 0; margin-top: 4px; font-size: 0.88rem; line-height: 1.25; }
}
@media (max-width: 767px) {
  .anc-over__box.anc-hatched { gap: 10px; padding: 20px 16px 18px; }
  .anc-hatched > .anc-treebtn { left: 10px; top: 10px; }
  .anc-hatched > .anc-fig { --anc-fig: 170; }
  .anc-hatched__parts { gap: 8px; }
  .anc-hatched__parts .anc-square { --anc-gem-size: 9px; width: min(56px, 15vw); height: min(56px, 15vw); border-radius: 14px; }
}
@container anc-team (max-width: 345px) {
  .anc-parent { --anc-fig: 96; }
  .anc-parent__hole { width: 92px; height: 92px; }
  .anc-breed .anc-five, .anc-breed .anc-breed__nests { --anc-face: 50; }
}
`;

export function BreedingScreenStyles() {
  return createElement("style", { "data-breeding-screen": "", dangerouslySetInnerHTML: { __html: breedingScreenCss } });
}
