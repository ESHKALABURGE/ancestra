import { createElement } from "react";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { breakpoints } from "../ui-kit/tokens";

// Before the game: signing in, making a player, and meeting the first creature. Each stands on a painting of the
// island, with one sheet for what has to be filled in, and fits one screen.

export const onboardingCss = `
.anc-ob-frame .anc-frame__main { position: relative; display: grid; padding: 0; background: #1C1510; }
.anc-ob-frame .anc-frame__main > .anc-page { width: 100%; max-width: none; }
.anc-ob-painting { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 40%; pointer-events: none; }
.anc-ob-shade { position: absolute; inset: 0; background: linear-gradient(rgba(24, 14, 26, 0.34), rgba(24, 14, 26, 0.05) 26%, rgba(20, 12, 8, 0.1) 60%, rgba(16, 9, 5, 0.72)); pointer-events: none; }
.anc-ob-frame .anc-fig { position: relative; display: block; }
.anc-ob-stage { position: relative; display: grid; min-height: 100%; overflow: clip; box-sizing: border-box; color: #FFF4DC; }
.anc-ob-title { margin: 0; color: var(--anc-color-gold-bright); font: 800 2.4rem/1.15 var(--anc-font-heading); text-align: center; text-shadow: 0 3px 0 rgba(30, 16, 8, 0.9), 0 0 26px rgba(20, 10, 4, 0.75); }
.anc-ob-alert { margin: 0; color: var(--anc-refused); font-weight: 700; line-height: 1.35; }
.anc-ob-alert:empty { display: none; }
/* a class as it stands on the painting: its size comes from --anc-fig */
.anc-ob-shadow { position: absolute; left: 14%; right: 14%; bottom: 3%; height: 13%; border-radius: 50%; background: radial-gradient(closest-side, rgba(10, 5, 2, 0.6), transparent); }

/* ---------- the header ---------- */
.anc-ob-bar { display: flex; align-items: center; gap: 12px; }
.anc-ob-music-pill { display: inline-flex; align-items: center; gap: 8px; color: #F1DDB4; font: 600 0.95rem/1 var(--anc-font-body); }
.anc-ob-music-pill svg { fill: currentColor; }
.anc-ob-music-pill--playing svg { animation: anc-ob-music-note-bob 1.4s ease-in-out infinite; }
.anc-ob-music-pill--muted { opacity: 0.6; }
@keyframes anc-ob-music-note-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }

/* ---------- signing in ---------- */
.anc-ob-signin { grid-template: "name sheet" minmax(0, 1fr) "six six" auto / minmax(0, 1fr) 460px; gap: 24px 60px; align-items: center; width: 100%; max-width: 1240px; margin: 0 auto; padding: 40px 48px 26px; }
.anc-ob-name { grid-area: name; }
.anc-ob-name p { margin: 0; }
.anc-ob-name__big { color: var(--anc-color-gold-bright); font: 800 5.4rem/1 var(--anc-font-heading); letter-spacing: 0.02em; text-shadow: 0 4px 0 rgba(40, 20, 8, 0.95), 0 0 44px rgba(20, 10, 4, 0.8); }
.anc-ob-name__words { max-width: 440px; padding-top: 18px; color: #FFF4DC; font: 700 1.35rem/1.4 var(--anc-font-body); text-shadow: 0 2px 5px rgba(20, 10, 4, 0.95), 0 0 16px rgba(20, 10, 4, 0.8); }
.anc-ob-sheet { grid-area: sheet; display: grid; gap: 18px; padding: 26px 28px 28px; }
.anc-ob-sheet form { display: grid; gap: 14px; }
.anc-ob-sheet .anc-button { width: 100%; min-height: 56px; margin-top: 4px; }
.anc-ob-six { grid-area: six; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
.anc-ob-six li { --anc-fig: 150; position: relative; display: grid; justify-items: center; }
.anc-ob-six b { font: 800 1.02rem/1.6 var(--anc-font-heading); text-shadow: 0 2px 4px #1C0F07; }

/* ---------- making a player ---------- */
.anc-ob-create { grid-template-rows: auto minmax(0, 1fr) auto; gap: 16px; width: 100%; max-width: 1240px; margin: 0 auto; padding: 32px 40px 34px; }
.anc-ob-choices.anc-ob-choices { display: grid; background: none; box-shadow: none; grid-template-columns: repeat(6, minmax(0, 1fr)); align-self: center; gap: 14px; min-width: 0; margin: 0; padding: 0; border: 0; }
.anc-ob-choices > legend { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.anc-ob-choice { --anc-fig: 178; position: relative; display: grid; justify-items: center; padding: 8px 4px 10px; border-radius: 24px; cursor: pointer; transition: transform 180ms var(--anc-soft-ease); }
.anc-ob-choice input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.anc-ob-choice .anc-fig { transition: filter 180ms; pointer-events: none; }
.anc-ob-choice b { color: #FFF4DC; font: 800 1.22rem/1.4 var(--anc-font-heading); text-shadow: 0 2px 4px #1C0F07; pointer-events: none; }
.anc-ob-choices:has(input:checked) .anc-ob-choice:not(:has(input:checked)) .anc-fig { filter: brightness(0.72); }
.anc-ob-choice:has(input:checked) { transform: translateY(-6px) scale(1.06); }
.anc-ob-choice:has(input:checked) b { color: var(--anc-color-gold-bright); }
.anc-ob-choice:has(input:checked) .anc-ob-shadow { bottom: 0; height: 17%; background: none; box-shadow: 0 0 0 3px #FFD35A, 0 0 20px #FFB23A, inset 0 0 18px rgba(255, 190, 70, 0.6); }
.anc-ob-choice:has(input:focus-visible) { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-ob-who { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 14px 36px; padding: 22px 28px 24px; }
.anc-ob-about { display: grid; align-content: center; gap: 6px; }
.anc-ob-about h2 { display: flex; align-items: center; gap: 10px; margin: 0; color: var(--anc-heading); font: 800 1.6rem/1.2 var(--anc-font-heading); }
.anc-ob-about p { margin: 0; line-height: 1.4; }
.anc-ob-fields.anc-ob-fields { display: grid; background: none; box-shadow: none; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; min-width: 0; margin: 0; padding: 0; border: 0; }
.anc-ob-fields > .anc-field:nth-child(3) { grid-column: 1 / -1; }
.anc-ob-fields > .anc-field, .anc-ob-sheet .anc-field { margin: 0; }
.anc-ob-fields > p { grid-column: 1 / -1; margin: 0; font-size: 0.95rem; line-height: 1.35; }
.anc-ob-who > .anc-button { grid-column: 2; min-height: 54px; }
.anc-ob-who > .anc-ob-alert { grid-column: 1 / -1; }
.anc-ob-frame .anc-over__box { width: min(500px, 100%); }
.anc-ob-sure { --anc-fig: 200; display: grid; justify-items: center; gap: 14px; padding: 22px 26px 26px; text-align: center; }
.anc-ob-sure.anc-ob-sure h2 { margin: 0; padding: 0; color: var(--anc-heading); font: 800 1.7rem/1.2 var(--anc-font-heading); }
.anc-ob-sure.anc-ob-sure p { margin: 0; color: var(--anc-text); font-weight: 600; line-height: 1.45; }
.anc-ob-sure .anc-ask__answers { width: 100%; }

/* ---------- the first creature ---------- */
.anc-sr-stage { --anc-gap: 20px; grid-template-rows: minmax(0, 1fr) auto; gap: 26px; width: 100%; max-width: 1180px; margin: 0 auto; padding: 24px 32px 30px; }
.anc-sr-meet { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 30px; align-items: center; min-height: 0; }
.anc-sr-hero { position: relative; justify-self: center; align-self: end; }
.anc-sr-hero .anc-fig { --anc-fig: 420; position: relative; }
.anc-sr-hero .anc-ob-shadow { bottom: 1%; height: 12%; box-shadow: 0 0 0 3px #FFD35A, 0 0 26px #FFB23A, inset 0 0 22px rgba(255, 190, 70, 0.6); background: none; }
.anc-sr-words { display: grid; gap: 14px; padding: 26px 30px 28px; }
.anc-sr-words h2 { display: flex; align-items: center; gap: 12px; margin: 0; color: var(--anc-heading); font: 800 2.3rem/1.1 var(--anc-font-heading); }
.anc-sr-words p { margin: 0; line-height: 1.45; }
.anc-sr-says { display: grid; align-content: start; gap: 6px; min-height: 146px; }
.anc-sr-says b { color: var(--anc-heading); font: 800 1.2rem/1.3 var(--anc-font-heading); }
.anc-sr-words .anc-button { justify-self: start; min-width: 240px; min-height: 56px; }
.anc-sr-hand { display: grid; grid-template-columns: repeat(4, minmax(0, 192px)); justify-content: center; gap: var(--anc-gap); margin: 0; padding: 0; list-style: none; }
.anc-sr-hand .anc-slot { width: 100%; height: auto; aspect-ratio: 192 / 262; }
.anc-sr-hand .anc-slot[aria-pressed="true"] { transform: translateY(-8px); }
.anc-sr-hand .anc-slot[aria-pressed="true"] .anc-skill-card { box-shadow: 0 0 0 4px var(--anc-color-sunlight), 0 0 22px #FFAB2E; }

@media (min-width: ${breakpoints.tablet}px) and (max-height: 779.98px) {
  .anc-sr-hero .anc-fig { --anc-fig: 235; }
  .anc-sr-stage { padding: 16px 32px 22px; }
  .anc-sr-words { gap: 8px; padding: 15px 24px 17px; }
  .anc-sr-words h2 { font-size: 1.75rem; }
  .anc-sr-says { min-height: 122px; }
  .anc-sr-words .anc-button { min-height: 48px; }
  .anc-ob-six li { --anc-fig: 110; }
  .anc-ob-choice { --anc-fig: 140; }
}
@media (min-width: ${breakpoints.tablet}px) and (max-width: ${breakpoints.laptop - 0.02}px) {
  .anc-ob-signin { grid-template: "name" auto "sheet" auto "six" auto / minmax(0, 1fr); justify-items: center; align-content: center; text-align: center; }
  .anc-ob-sheet { width: 460px; text-align: left; }
  .anc-ob-six { width: 100%; }
  .anc-ob-six li, .anc-ob-choice { --anc-fig: 106; }
  .anc-ob-who { grid-template-columns: minmax(0, 1fr); }
  .anc-ob-who > .anc-button { grid-column: 1; }
  .anc-sr-hero .anc-fig { --anc-fig: 300; }
  .anc-sr-hand { --anc-gap: 14px; }
  .anc-sr-hand .anc-slot { aspect-ratio: 192 / 284; }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-ob-frame .anc-frame__status button { padding: 0 14px; }
  .anc-ob-frame .anc-sound-toggle__label { display: none; }
  .anc-ob-title { font-size: 1.45rem; }
  .anc-ob-music-pill { display: none; }
  .anc-ob-signin { grid-template: "name" auto "six" minmax(0, 1fr) "sheet" auto / minmax(0, 1fr); gap: 10px; padding: 22px 14px calc(18px + env(safe-area-inset-bottom, 0px)); text-align: center; }
  .anc-ob-name__big { font-size: 2.9rem; }
  .anc-ob-name .anc-ob-name__words { max-width: 260px; margin: 0 auto; padding-top: 6px; font-size: 1.05rem; line-height: 1.35; }
  .anc-ob-six { align-self: end; gap: 0; }
  .anc-ob-six li { --anc-fig: 60; }
  .anc-ob-six b { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .anc-ob-sheet { gap: 12px; padding: 16px; text-align: left; }
  .anc-ob-sheet form { gap: 10px; }

  .anc-ob-create { gap: 10px; padding: 14px 14px calc(16px + env(safe-area-inset-bottom, 0px)); }
  .anc-ob-choices.anc-ob-choices { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; }
  .anc-ob-choice { --anc-fig: 92; padding: 2px 2px 4px; }
  .anc-ob-choice b { color: #FFF4DC; font-size: 1rem; }
  .anc-ob-who { grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 14px 16px 16px; }
  .anc-ob-about { gap: 2px; min-height: 50px; }
  .anc-ob-about h2 { font-size: 1.2rem; }
  .anc-ob-about p { font-size: 0.92rem; line-height: 1.35; }
  .anc-ob-about__story { display: none; }
  .anc-ob-fields.anc-ob-fields { gap: 8px; }
  .anc-ob-fields .anc-field { padding: 8px 10px 10px; }
  .anc-ob-fields .anc-field__label { font-size: 0.86rem; white-space: nowrap; }
  .anc-ob-fields .anc-input { min-width: 0; width: 100%; padding: 0 10px; }
  .anc-ob-fields > p { font-size: 0.85rem; }
  .anc-ob-who > .anc-button { grid-column: 1; }
  .anc-ob-sure { --anc-fig: 150; padding: 18px; }

  .anc-sr-stage { display: flex; flex-direction: column; gap: 14px; padding: 8px 14px calc(16px + env(safe-area-inset-bottom, 0px)); }
  .anc-sr-meet { display: contents; }
  .anc-sr-hero { flex: 1 1 auto; display: grid; align-items: end; align-self: center; }
  .anc-sr-hero .anc-fig { --anc-fig: 204; }
  .anc-sr-words { order: 2; gap: 10px; padding: 14px 16px 16px; }
  .anc-sr-words h2 { font-size: 1.5rem; }
  .anc-sr-says { min-height: 142px; font-size: 0.95rem; }
  .anc-sr-says p { line-height: 1.35; }
  .anc-sr-words .anc-button { justify-self: stretch; }
  .anc-sr-hand { order: 1; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }
  .anc-sr-hand .anc-slot { aspect-ratio: auto; }
  .anc-sr-hand .anc-slot[aria-pressed="true"] { transform: none; }
  .anc-sr-hand .anc-slot[aria-pressed="true"] .anc-mini { box-shadow: 0 0 0 3px var(--anc-color-sunlight), 0 0 14px #FFAB2E; }
}
@media (max-width: ${PHONE_MAX_WIDTH}) and (max-height: 620px) {
  .anc-ob-signin .anc-ob-six { display: none; }
  .anc-ob-name__words { display: none; }
  .anc-ob-choice { --anc-fig: 66; }
  .anc-sr-hero .anc-fig { --anc-fig: 150; }
}
@media (prefers-reduced-motion: reduce) {
  .anc-ob-choice { transition: none; }
  .anc-ob-music-pill--playing svg { animation: none; }
}
`;

/** The styles of the pages before the game. Fixed text made of design tokens. */
export function OnboardingStyles() {
  return createElement("style", {
    "data-ancestra-onboarding": "",
    dangerouslySetInnerHTML: { __html: onboardingCss },
  });
}
