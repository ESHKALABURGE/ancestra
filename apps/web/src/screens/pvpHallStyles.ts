// PvP outside the fight: challenges, the record, the draft and the tournament. The look itself is in ui-kit/softLook.ts.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const pvpHallCss = `
.anc-pv { display: grid; grid-template-rows: auto; align-content: start; gap: 24px; width: 100%; max-width: 980px; min-height: min(680px, 100%); margin: 0 auto; padding: 26px 40px 28px; }
.anc-pv > .anc-tabs { max-width: 620px; width: 100%; margin: 0 auto; }
.anc-pv-crest { display: grid; place-items: center; flex: none; width: 62px; height: 62px; border-radius: 50%; background: radial-gradient(circle at 36% 28%, #A98AE0, var(--anc-color-plum) 52%, #33205C); box-shadow: inset 0 2px 4px rgba(255, 255, 255, 0.35), inset 0 -6px 10px rgba(20, 8, 46, 0.6), 0 0 0 3px #E2B04A, 0 0 0 5px #6E4517, 0 5px 8px rgba(0, 0, 0, 0.4); color: var(--anc-color-white); font: 800 1.7rem/1 var(--anc-font-heading); text-shadow: 0 2px 3px rgba(20, 8, 46, 0.8); }
.anc-pv-crest--foe { background: radial-gradient(circle at 36% 28%, #E58A63, #A5402A 52%, #4A160D); }
.anc-pv-crest--big { width: 104px; height: 104px; font-size: 2.8rem; }
.anc-pv-bolt { display: inline-flex; align-items: center; gap: 5px; font-variant-numeric: tabular-nums; }
.anc-pv-bolt svg, .anc-pv-wager label svg { color: #A8640F; }
.anc-pv-small { margin: 0; color: var(--anc-quiet); font-weight: 600; line-height: 1.4; text-align: center; }
.anc-pv-empty { display: grid; justify-items: center; gap: 16px; margin: 26px 0; font-size: 1.12rem; font-weight: 700; text-align: center; }
.anc-pv-empty p { margin: 0; }
.anc-pv-message { position: fixed; z-index: 40; left: 50%; bottom: 96px; width: max-content; max-width: calc(100vw - 40px); margin: 0; padding: 12px 20px; transform: translateX(-50%); border-radius: 16px; background: var(--anc-rim-dark); color: #FBEBC4; box-shadow: 0 0 0 2px var(--anc-rim-gold), 0 10px 18px rgba(0, 0, 0, 0.5); font-weight: 700; }
.anc-pv-message:empty { display: none; }
.anc-pv-more { font-weight: 600; line-height: 1.45; }
.anc-pv-more > summary { display: flex; align-items: center; justify-content: center; min-height: var(--anc-tap); color: var(--anc-quiet); font-weight: 700; list-style: none; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
.anc-pv-more > summary::-webkit-details-marker { display: none; }
.anc-pv-more ul { display: grid; gap: 6px; max-width: 680px; margin: 0 auto; padding: 4px 0 4px 18px; }

/* challenge a player */
.anc-pv-form { display: grid; gap: 22px; }
.anc-pv-lapsed { margin: 0; text-align: center; font-weight: 700; }
.anc-pv-players { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 210px)); justify-content: center; gap: 20px; }
.anc-pv-player { display: grid; justify-items: center; align-content: center; gap: 10px; min-width: 0; min-height: 150px; padding: 16px 12px; border: 0; border-radius: 20px; background: rgba(255, 255, 255, 0.4); box-shadow: inset 0 0 0 1.5px var(--anc-line); color: inherit; cursor: pointer; transition: transform 140ms var(--anc-soft-ease), box-shadow 140ms; }
.anc-pv-player b { max-width: 100%; overflow: hidden; color: var(--anc-heading); font: 800 1.2rem/1.25 var(--anc-font-heading); text-overflow: ellipsis; }
.anc-pv-player small { font: 600 0.92rem/1.3 var(--anc-font-body); }
.anc-pv-player[aria-pressed="true"] { background: linear-gradient(#FFF3C4, #FFE08A); box-shadow: inset 0 0 0 3px #E0A02E, 0 0 16px rgba(255, 190, 60, 0.6); }
.anc-pv-player:disabled { cursor: default; }
.anc-pv-player:disabled .anc-pv-crest { filter: grayscale(1) brightness(0.8); }
.anc-pv-player:active:not(:disabled) { transform: scale(0.97); }
.anc-pv-player:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 3px; }
@media (hover: hover) { .anc-pv-player:not(:disabled):hover { transform: translateY(-2px); } }
.anc-pv-terms { display: grid; grid-template-columns: repeat(2, minmax(0, 340px)); justify-content: center; gap: 14px 48px; }
.anc-pv-terms h3 { margin: 0 0 10px; color: var(--anc-heading); font: 800 1.1rem/1.3 var(--anc-font-heading); text-align: center; }
.anc-pv-terms small { color: var(--anc-quiet); font: 700 0.95rem/1 var(--anc-font-body); }
.anc-pv-wager { position: relative; display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; gap: 14px; align-items: center; }
.anc-pv-wager .anc-round { font: 800 1.7rem/1 var(--anc-font-body); }
.anc-pv-wager .anc-round:disabled { background: linear-gradient(#D8C7A2, #A58A5C); opacity: 0.6; cursor: default; }
.anc-pv-wager label { position: absolute; left: 74px; z-index: 1; display: grid; pointer-events: none; }
.anc-pv-wager.anc-pv-wager.anc-pv-wager.anc-pv-wager.anc-pv-wager input[type="number"] { width: 100%; height: 46px; padding: 0 34px; border-radius: 99px; color: var(--anc-heading); font: 800 1.45rem/1 var(--anc-font-body); text-align: center; appearance: textfield; -moz-appearance: textfield; }
.anc-pv-wager input::-webkit-inner-spin-button, .anc-pv-wager input::-webkit-outer-spin-button { margin: 0; -webkit-appearance: none; }
.anc-pv-go { display: grid; justify-items: center; gap: 10px; }
.anc-pv-go .anc-button { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-width: 330px; height: 62px; font-size: 1.35rem; }

/* an offer on the table */
.anc-pv-offer { display: grid; justify-items: center; gap: 20px; padding: 8px 0; }
.anc-pv-offer h2 { width: 100%; font-size: 1.7rem; }
.anc-pv-duel { display: grid; grid-template-columns: 180px 220px 180px; align-items: center; justify-items: center; gap: 20px; padding: 6px 0; }
.anc-pv-duel__side { display: grid; justify-items: center; gap: 14px; max-width: 100%; color: var(--anc-heading); font: 800 1.35rem/1.2 var(--anc-font-heading); overflow-wrap: anywhere; text-align: center; }
.anc-pv-duel__terms { display: grid; justify-items: center; gap: 8px; font-size: 1.2rem; font-weight: 700; }
.anc-pv-duel__terms b { color: var(--anc-heading); font: 800 2.8rem/1 var(--anc-font-heading); }
.anc-pv-ring { display: grid; place-items: center; width: 74px; height: 74px; margin-top: 6px; border: 7px solid transparent; border-radius: 50%; background: radial-gradient(circle at 40% 28%, #5B4632, #1D120A 72%) padding-box, conic-gradient(#3A281A calc(100% - var(--anc-left)), #FFD35A 0) border-box; box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.7), 0 0 0 3px var(--anc-rim-dark), 0 5px 9px rgba(0, 0, 0, 0.4); color: #FFE9B0; font: 800 1.6rem/1 var(--anc-font-body); font-variant-numeric: tabular-nums; }
.anc-pv-ring[data-urgent] { background: radial-gradient(circle at 40% 28%, #7D2A1C, #2B0B06 72%) padding-box, conic-gradient(#3A281A calc(100% - var(--anc-left)), #FF7A55 0) border-box; color: var(--anc-color-white); }
.anc-pv-answers { display: grid; grid-template-columns: repeat(2, 230px); gap: 24px; }
.anc-pv-answers--one { grid-template-columns: 230px; }
.anc-pv-answers .anc-button { height: 58px; font-size: 1.25rem; }
.anc-pv-offer .anc-pv-small { max-width: 620px; }
.anc-pv-counter { display: grid; grid-template-columns: 300px auto; align-items: center; justify-content: center; gap: 14px 24px; padding-top: 6px; }
.anc-pv-counter .anc-button { min-width: 170px; height: 48px; }
.anc-pv-counter .anc-pv-small { grid-column: 1 / -1; justify-self: center; }

/* the record */
.anc-pv-record { display: grid; gap: 22px; }
.anc-pv-record__head { display: flex; align-items: center; gap: 22px; }
.anc-pv-record__head .anc-pv-crest { width: 78px; height: 78px; font-size: 2.1rem; }
.anc-pv-record__head h2 { flex: 1; min-width: 0; margin: 0; color: var(--anc-heading); font: 800 2rem/1.2 var(--anc-font-heading); overflow-wrap: anywhere; }
.anc-pv-score { display: flex; gap: 34px; margin: 0; color: var(--anc-quiet); font-weight: 700; text-align: center; }
.anc-pv-score b { display: block; color: var(--anc-heading); font: 800 2.4rem/1 var(--anc-font-heading); }
.anc-pv-player--row { grid-template-columns: auto minmax(0, 1fr) auto; justify-items: start; align-items: center; min-height: 78px; padding: 10px 18px 10px 14px; }
.anc-pv-player--row .anc-pv-crest { width: 48px; height: 48px; font-size: 1.3rem; }
.anc-pv-record .anc-pv-players { grid-template-columns: repeat(auto-fit, minmax(0, 280px)); }
.anc-pv-tally { font-size: 1.2rem; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
.anc-pv-list { margin: -8px 0 0; padding: 0; list-style: none; }
.anc-pv-list li { display: grid; grid-template-columns: 112px minmax(0, 1fr) 60px 70px 70px; align-items: center; gap: 14px; min-height: 46px; font-size: 1.06rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.anc-pv-list li + li { background: linear-gradient(90deg, transparent, var(--anc-line) 12% 88%, transparent) top / 100% 1px no-repeat; }
.anc-pv-list b { justify-self: start; min-width: 74px; padding: 4px 12px; border-radius: 99px; background: linear-gradient(#8C7B66, #5D5140); color: var(--anc-color-white); font: 800 0.95rem/1.2 var(--anc-font-body); text-align: center; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3); }
.anc-pv-list [data-result="win"] b { background: linear-gradient(#5E9A45, #35682A); }
.anc-pv-list [data-result="loss"] b { background: linear-gradient(#C65540, #8C2B1E); }
.anc-pv-list small { margin-left: 10px; color: var(--anc-quiet); font: inherit; font-size: 0.95rem; }
.anc-pv-list time { color: var(--anc-quiet); text-align: right; white-space: nowrap; }

@media (max-width: ${breakpoints.laptop - 0.02}px) {
  .anc-pv { padding: 22px 24px; }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-pv { gap: 14px; min-height: 100%; padding: 14px 14px 6px; }
  .anc-pv > .anc-tabs { gap: 7px; }
  .anc-pv > .anc-tabs > button { padding: 0 2px; font-size: 0.8rem; }
  .anc-pv-form { gap: 12px; }
  .anc-pv-crest { width: 46px; height: 46px; font-size: 1.3rem; box-shadow: inset 0 2px 3px rgba(255, 255, 255, 0.35), inset 0 -4px 8px rgba(20, 8, 46, 0.6), 0 0 0 2.5px #E2B04A, 0 0 0 4px #6E4517; }
  .anc-pv-crest--big { width: 76px; height: 76px; font-size: 2rem; }
  .anc-pv .anc-pv-players { display: flex; gap: 10px; }
  .anc-pv-players > * { flex: 0 1 calc((100% - 20px) / 3); }
  .anc-pv-player { min-height: 104px; padding: 10px 6px; gap: 8px; border-radius: 16px; }
  .anc-pv-player b { font-size: 1rem; }
  .anc-pv-player small { font-size: 0.8rem; line-height: 1.2; }
  .anc-pv-terms { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .anc-pv-terms h3 { margin-bottom: 6px; font-size: 1rem; }
  .anc-pv-small, .anc-pv-more { font-size: 0.92rem; }
  .anc-pv-go { gap: 8px; }
  .anc-pv-go .anc-button { width: 100%; min-width: 0; height: 52px; font-size: 1.2rem; }
  .anc-pv-offer { gap: 14px; }
  .anc-pv-offer h2 { font-size: 1.3rem; }
  .anc-pv-duel { grid-template-columns: minmax(0, 1fr) 118px minmax(0, 1fr); gap: 6px; width: 100%; }
  .anc-pv-duel__side { font-size: 1.06rem; gap: 10px; }
  .anc-pv-duel__terms { font-size: 1rem; }
  .anc-pv-duel__terms b { font-size: 2.1rem; }
  .anc-pv-ring { width: 60px; height: 60px; border-width: 6px; font-size: 1.3rem; }
  .anc-pv-answers { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; width: 100%; }
  .anc-pv-answers--one { grid-template-columns: minmax(0, 1fr); }
  .anc-pv-answers .anc-button { height: 52px; font-size: 1.12rem; }
  .anc-pv-counter { grid-template-columns: minmax(0, 1fr); }
  .anc-pv-record { gap: 14px; }
  .anc-pv-record__head { gap: 12px; }
  .anc-pv-record__head .anc-pv-crest { width: 52px; height: 52px; font-size: 1.4rem; }
  .anc-pv-record__head h2 { font-size: 1.3rem; }
  .anc-pv-score { gap: 18px; font-size: 0.9rem; }
  .anc-pv-score b { font-size: 1.7rem; }
  .anc-pv-player--row { grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 5px; padding: 8px 4px; }
  .anc-pv-player--row .anc-pv-crest { width: 40px; height: 40px; font-size: 1.1rem; }
  .anc-pv-tally { font-size: 1.05rem; }
  .anc-pv-list li { grid-template-columns: auto minmax(0, 1fr) 34px 46px 48px; gap: 8px; min-height: 42px; font-size: 0.94rem; }
  .anc-pv-list b { min-width: 48px; padding: 4px 8px; font-size: 0.82rem; }
  .anc-pv-list small { display: block; margin: 0; font-size: 0.82rem; line-height: 1.1; }
  .anc-pv-list time { font-size: 0.85rem; }
}
@media (prefers-reduced-motion: reduce) { .anc-pv-player { transition: none; } }
`;

export function PvpHallStyles() {
  return createElement("style", { "data-pvp-hall": "", dangerouslySetInnerHTML: { __html: pvpHallCss } });
}
