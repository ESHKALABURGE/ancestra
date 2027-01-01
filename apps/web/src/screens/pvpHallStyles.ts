// PvP outside the fight: challenges, the record, the draft and the tournament. The look itself is in ui-kit/softLook.ts.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const pvpHallCss = `
.anc-pv { display: grid; grid-template-rows: auto; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 24px; width: 100%; max-width: 980px; margin: 0 auto; padding: 26px 40px 28px; overflow-wrap: break-word; }
.anc-pv h2, .anc-pv h3 { min-width: 0; overflow-wrap: anywhere; }
.anc-pv > .anc-tabs { max-width: 620px; width: 100%; margin: 0 auto; }
.anc-pv-crest { display: grid; place-items: center; flex: none; width: 62px; height: 62px; border-radius: 50%; background: radial-gradient(circle at 36% 28%, #A98AE0, var(--anc-color-plum) 52%, #33205C); box-shadow: inset 0 2px 4px rgba(255, 255, 255, 0.35), inset 0 -6px 10px rgba(20, 8, 46, 0.6), 0 0 0 3px #E2B04A, 0 0 0 5px #6E4517, 0 5px 8px rgba(0, 0, 0, 0.4); color: var(--anc-color-white); font: 800 1.7rem/1 var(--anc-font-heading); text-shadow: 0 2px 3px rgba(20, 8, 46, 0.8); }
.anc-pv-crest--foe { background: radial-gradient(circle at 36% 28%, #E58A63, #A5402A 52%, #4A160D); }
.anc-pv-crest--big { width: 104px; height: 104px; font-size: 2.8rem; }
.anc-pv-bolt { display: inline-flex; align-items: center; gap: 5px; font-variant-numeric: tabular-nums; }
.anc-pv-bolt svg, .anc-pv-wager label svg { color: var(--anc-bolt); }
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
.anc-pv-form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; }
.anc-pv-lapsed { margin: 0; text-align: center; font-weight: 700; }
.anc-pv-players { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 210px)); justify-content: center; gap: 20px; }
.anc-pv-player { display: grid; justify-items: center; align-content: center; gap: 10px; min-width: 0; min-height: 150px; padding: 16px 12px; border: 0; border-radius: 20px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); color: inherit; cursor: pointer; transition: transform 140ms var(--anc-soft-ease), box-shadow 140ms; }
.anc-pv-player b { max-width: 100%; overflow: hidden; color: var(--anc-heading); font: 800 1.2rem/1.25 var(--anc-font-heading); text-overflow: ellipsis; }
.anc-pv-player small { font: 600 0.92rem/1.3 var(--anc-font-body); }
.anc-pv-player[aria-pressed="true"] { background: var(--anc-chosen); box-shadow: inset 0 0 0 3px #E0A02E, 0 0 16px rgba(255, 190, 60, 0.6); }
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
.anc-pv-wager .anc-round:disabled { background: linear-gradient(#D8C7A2, #A58A5C); opacity: var(--anc-off); cursor: default; }
.anc-pv-wager label { position: absolute; left: 74px; z-index: 1; display: grid; pointer-events: none; }
.anc-pv-wager.anc-pv-wager.anc-pv-wager.anc-pv-wager.anc-pv-wager input[type="number"] { width: 100%; height: 46px; padding: 0 34px; border-radius: 99px; color: var(--anc-heading); font: 800 1.45rem/1 var(--anc-font-body); text-align: center; appearance: textfield; -moz-appearance: textfield; }
.anc-pv-wager input::-webkit-inner-spin-button, .anc-pv-wager input::-webkit-outer-spin-button { margin: 0; -webkit-appearance: none; }
.anc-pv-go { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 10px; }
.anc-pv-go > * { max-width: 100%; }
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

/* the draft */
.anc-pv--draft { max-width: 1180px; gap: 16px; }
.anc-pv--draft[data-state="notBegun"], .anc-pv--draft[data-state="forfeited"] { align-content: center; max-width: 980px; min-height: min(560px, 100%); }
.anc-pv--draft .anc-pv-answers--one { grid-template-columns: 280px; }
.anc-pv--draft > h2 { margin: 0; font-size: 1.8rem; }
.anc-pv-teams { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 24px; width: 100%; }
.anc-pv-offer .anc-pv-teams { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.anc-pv-side { display: flex; align-items: center; gap: 20px; min-width: 0; }
.anc-pv-side--foe { flex-direction: row-reverse; }
.anc-pv-side h3 { display: grid; justify-items: center; gap: 8px; width: 78px; margin: 0; color: var(--anc-heading); font: 800 1rem/1.2 var(--anc-font-heading); text-align: center; overflow-wrap: anywhere; }
.anc-pv-side > ul, .anc-pv-pool > ul { display: flex; gap: 14px; margin: 0; padding: 0; list-style: none; }
.anc-pv-side--foe > ul { flex-direction: row-reverse; }
.anc-pv-side li, .anc-pv-pool li { width: 92px; flex: none; }
.anc-pv-tile { --anc-face: 62; display: grid; justify-items: center; align-content: center; gap: 5px; width: 100%; height: 104px; padding: 6px 4px; border: 0; border-radius: 18px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); color: var(--anc-heading); cursor: pointer; }
.anc-pv-tile b { max-width: 100%; overflow: hidden; font: 700 0.82rem/1.2 var(--anc-font-body); text-overflow: ellipsis; white-space: nowrap; }
.anc-pv-tile[aria-pressed="true"] { background: var(--anc-chosen); box-shadow: inset 0 0 0 3px #E0A02E, 0 0 14px rgba(255, 190, 60, 0.6); }
.anc-pv-tile:focus-visible, .anc-pv-reader .anc-minibtn:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-pv-tile--locked .anc-face { filter: grayscale(1) brightness(0.75); }
.anc-pv-tile--locked b { opacity: 0.65; }
.anc-pv-place { display: grid; place-items: center; height: 104px; border-radius: 18px; background: var(--anc-sunk); box-shadow: inset 0 0 0 1.5px var(--anc-line), inset 0 4px 10px rgba(90, 56, 20, 0.22); color: var(--anc-quiet); font: 800 2rem/1 var(--anc-font-heading); }
.anc-pv-place[data-in] { background: radial-gradient(circle at 50% 30%, #6C543C, #24160D); box-shadow: inset 0 0 0 3px #E0A02E; color: #FFE9B0; }
.anc-pv-middle { display: grid; justify-items: center; gap: 8px; font-weight: 700; white-space: nowrap; }
.anc-pv-middle > span:first-child b { margin-right: 6px; color: var(--anc-heading); font: 800 1.4rem/1 var(--anc-font-heading); }
.anc-pv-middle .anc-pv-ring { margin: 0; }
.anc-pv-order { display: flex; gap: 7px; }
.anc-pv-order i { width: 16px; height: 16px; border-radius: 50%; background: radial-gradient(circle at 36% 28%, #E58A63, #A5402A 52%, #4A160D); box-shadow: 0 0 0 2px #6E4517; opacity: 0.45; }
.anc-pv-order i[data-yours] { background: radial-gradient(circle at 36% 28%, #A98AE0, var(--anc-color-plum) 52%, #33205C); }
.anc-pv-order i[data-state] { opacity: 1; }
.anc-pv-order i[data-state="now"] { box-shadow: 0 0 0 2px #6E4517, 0 0 0 5px #FFD35A, 0 0 12px 5px rgba(255, 200, 70, 0.7); }
.anc-pv-pool > ul { flex-wrap: wrap; justify-content: center; max-height: 226px; padding: 4px; overflow-y: auto; }
.anc-pv-whose { width: min(360px, 100%); margin: 0 auto 10px; }
.anc-pv-reader .anc-stats { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; }
.anc-pv-reader .anc-stats > div { justify-content: center; gap: 5px; }
.anc-pv-reader .anc-stats svg { width: 20px; height: 20px; }
.anc-pv-reader .anc-stats dd { font-size: 1.1rem; }
.anc-pv-reader .anc-stats dt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.anc-pv-reader { --anc-face: 96; display: grid; grid-template-columns: 150px 510px minmax(0, 1fr); grid-template-rows: auto 1fr auto; align-items: center; gap: 10px 26px; padding-top: 18px; background: linear-gradient(90deg, transparent, var(--anc-line) 12% 88%, transparent) top / 100% 1.5px no-repeat; }
.anc-pv-reader__who { display: grid; grid-row: 1 / -1; justify-items: center; gap: 10px; }
.anc-pv-reader h3 { margin: 0; color: var(--anc-heading); font: 800 1.2rem/1.2 var(--anc-font-heading); text-align: center; overflow-wrap: anywhere; }
.anc-pv-reader h3 small { display: block; color: var(--anc-quiet); font: 600 0.92rem/1.3 var(--anc-font-body); }
.anc-pv-reader__cards { display: grid; grid-row: 1 / -1; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; padding-top: 8px; }
.anc-pv-reader__words { align-self: end; min-height: 4.2em; margin: 0; font-weight: 600; line-height: 1.4; }
.anc-pv-reader__words b { display: block; color: var(--anc-heading); font: 800 1.15rem/1.3 var(--anc-font-heading); }
.anc-pv-reader__do { min-height: 54px; }
.anc-pv-reader__do p { margin: 0; font-weight: 700; }
.anc-pv-reader__do .anc-button { width: 100%; height: auto; min-height: 54px; font-size: 1.2rem; overflow-wrap: anywhere; }
.anc-pv-foot { position: relative; display: flex; justify-content: center; align-items: start; gap: 30px; }
.anc-pv-foot .anc-pv-more[open] { flex: 1; }
.anc-pv-leave .anc-button { min-height: var(--anc-tap); }
.anc-pv-leave .anc-ask { position: absolute; z-index: 20; right: 0; bottom: 0; width: min(460px, 100%); padding: 20px; background: var(--anc-grain), var(--anc-paper); background-blend-mode: var(--anc-grain-mix); box-shadow: 0 0 0 2px var(--anc-rim-gold), 0 0 0 6px var(--anc-rim), 0 16px 30px rgba(0, 0, 0, 0.6); }
.anc-pv-said { max-width: 640px; margin: 0; font-size: 1.1rem; font-weight: 600; line-height: 1.5; text-align: center; }

/* the record */
.anc-pv-record { display: grid; gap: 22px; }
.anc-pv-record__head { display: flex; align-items: center; gap: 22px; }
.anc-pv-record__head .anc-pv-crest { width: 78px; height: 78px; font-size: 2.1rem; }
.anc-pv-record__head h2 { flex: 1; min-width: 0; margin: 0; color: var(--anc-heading); font: 800 2rem/1.2 var(--anc-font-heading); overflow-wrap: anywhere; }
.anc-pv-record__map { display: grid; justify-items: center; margin: -10px 0 -4px; }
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

/* the tournament */
.anc-pv-tourney { display: grid; gap: 22px; }
.anc-pv-tourney h2 { margin: 0; font-size: 1.8rem; text-align: center; }
.anc-pv-tourney .anc-pv-empty { margin: 8px 0; }
.anc-pv-champion { display: grid; justify-items: center; gap: 12px; }
.anc-pv-champion h2 { color: var(--anc-heading); font: 800 1.9rem/1.2 var(--anc-font-heading); }
.anc-pv-champion__crest { display: grid; justify-items: center; color: var(--anc-cup); }
.anc-pv-champion__crest > svg { margin-bottom: -8px; z-index: 1; filter: drop-shadow(0 2px 1px rgba(60, 30, 5, 0.6)); }
.anc-pv-open { display: grid; justify-items: center; gap: 14px; }
.anc-pv-open .anc-tabs { width: 100%; max-width: 400px; }
.anc-pv-open .anc-button { min-width: 330px; height: 58px; font-size: 1.25rem; }
.anc-pv-cup { display: grid; gap: 26px; }
.anc-pv-seats { display: grid; grid-template-columns: repeat(4, 150px); justify-content: center; gap: 20px; margin: 0; padding: 0; list-style: none; }
.anc-pv-seats li { display: grid; justify-items: center; align-content: center; gap: 12px; height: 146px; border-radius: 20px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); }
.anc-pv-seats li[data-empty] { background: var(--anc-sunk-soft); }
.anc-pv-seats b { max-width: 92%; overflow: hidden; color: var(--anc-heading); font: 800 1.1rem/1.2 var(--anc-font-heading); text-overflow: ellipsis; }
.anc-pv-seats li[data-empty] b { color: var(--anc-quiet); font: 700 1rem/1.3 var(--anc-font-body); }
.anc-pv-crest--none { background: var(--anc-sunk-ring); box-shadow: inset 0 3px 8px rgba(70, 40, 12, 0.35), 0 0 0 2px var(--anc-line); }
.anc-pv-choices { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 24px; }
.anc-pv-choices > div { flex: 0 1 320px; }
.anc-pv-choice { display: grid; justify-items: center; gap: 10px; }
.anc-pv-choice > span:not(.anc-ask):not(.anc-sr-only) { color: var(--anc-quiet); font-weight: 600; line-height: 1.35; text-align: center; }
.anc-pv-choices .anc-button { width: 100%; height: 56px; font-size: 1.15rem; }
.anc-pv-played { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); align-items: start; gap: 40px; }
.anc-pv-played h3 { margin: 0 0 12px; }
.anc-pv-matches { display: grid; gap: 10px; margin: 0 0 10px; padding: 0; list-style: none; }
.anc-pv-match { position: relative; padding: 8px 14px; border-radius: 18px; }
.anc-pv-match[data-yours] { padding: 12px 14px; background: var(--anc-chosen-soft); box-shadow: inset 0 0 0 2px #E0A02E; }
.anc-pv-match__line { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)) 108px; align-items: center; gap: 12px; }
.anc-pv-match__line > span { display: flex; align-items: center; gap: 12px; min-width: 0; }
.anc-pv-match .anc-pv-crest { width: 34px; height: 34px; font-size: 1rem; box-shadow: inset 0 2px 3px rgba(255, 255, 255, 0.35), 0 0 0 2px #E2B04A, 0 0 0 3.5px #6E4517; }
.anc-pv-match b { overflow: hidden; color: var(--anc-heading); font: 800 1.02rem/1.3 var(--anc-font-heading); text-overflow: ellipsis; }
.anc-pv-match [data-lost] { opacity: 0.5; filter: saturate(0.4); }
.anc-pv-match [data-won] b { text-decoration: underline 2px #C98A1B; text-underline-offset: 5px; }
.anc-pv-match small { color: var(--anc-quiet); font: 700 0.92rem/1.25 var(--anc-font-body); text-align: right; }
.anc-pv-match__do { display: flex; flex-wrap: wrap; gap: 10px 14px; margin-top: 12px; }
.anc-pv-match__do > div { flex: 1 1 0; align-content: start; }
.anc-pv-match__do > p:not(.anc-sr-only) { flex: 1 1 100%; margin: 0; }
.anc-pv-match strong { display: flex; align-items: center; justify-content: flex-end; gap: 6px; color: var(--anc-win); font: inherit; }
.anc-pv-match__do .anc-button { width: 100%; height: 46px; padding: 0 8px; font-size: 1rem; }
.anc-pv-match__do .anc-ask { position: absolute; z-index: 20; inset: auto 0 0; padding: 18px; background: var(--anc-grain), var(--anc-paper); background-blend-mode: var(--anc-grain-mix); box-shadow: 0 0 0 2px var(--anc-rim-gold), 0 0 0 6px var(--anc-rim), 0 16px 30px rgba(0, 0, 0, 0.6); }
.anc-pv-table { width: 100%; border-collapse: collapse; font-size: 1.04rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.anc-pv-table th { padding: 6px 4px; color: var(--anc-quiet); font: 700 0.82rem/1.15 var(--anc-font-body); vertical-align: bottom; }
.anc-pv-table td { height: 46px; padding: 4px; text-align: center; background: linear-gradient(var(--anc-line), var(--anc-line)) top / 100% 1px no-repeat; }
.anc-pv-table td:nth-child(2) { color: var(--anc-heading); font: 800 1.05rem/1.2 var(--anc-font-heading); text-align: left; overflow-wrap: anywhere; }
.anc-pv-table tbody tr:first-child td:first-child { color: var(--anc-win); font-size: 1.3rem; }
.anc-pv-played .anc-pv-small { margin-top: 10px; font-size: 0.95rem; }
.anc-pv-mores { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 34px; }
.anc-pv-mores .anc-pv-more[open] { flex: 1 1 100%; }
.anc-pv-mores .anc-pv-more > p { max-width: 680px; margin: 4px auto 12px; text-align: center; }
.anc-pv-past { max-width: 720px; margin: 0 auto 22px; }
.anc-pv-past > p:first-child { text-align: center; }

@media (max-width: ${breakpoints.laptop - 0.02}px) {
  .anc-pv { padding: 22px 24px; }
  .anc-pv-played { grid-template-columns: minmax(0, 1fr); gap: 22px; }
  .anc-pv--draft { gap: 14px; }
  .anc-pv-teams { gap: 14px; }
  .anc-pv-side { flex-direction: column; gap: 10px; }
  .anc-pv-side h3 { display: flex; width: auto; }
  .anc-pv-side .anc-pv-crest { display: none; }
  .anc-pv-reader { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; }
  .anc-pv-reader__who { grid-row: auto; --anc-face: 44; display: flex; justify-content: center; align-items: center; }
  .anc-pv-reader__cards { grid-row: auto; }
  .anc-pv-reader__words { align-self: auto; }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-pv { gap: 14px; padding: 14px 14px 6px; }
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
  /* As in a fight, the clock is running, so the menu makes room. "Leave the draft" is on the sheet. */
  .anc-frame:has(.anc-pv--draft[data-state="going"]) { grid-template-rows: auto minmax(0, 1fr); grid-template-areas: "header" "main"; }
  .anc-frame:has(.anc-pv--draft[data-state="going"]) .anc-frame__nav { display: none; }
  .anc-frame .anc-frame__main:has(> .anc-pv--draft[data-state="going"]) { padding: 14px 14px calc(14px + env(safe-area-inset-bottom, 0px)); }
  .anc-pv--draft { gap: 8px; padding: 10px 14px 14px; }
  .anc-pv--draft .anc-pv-answers--one { grid-template-columns: minmax(0, 1fr); }
  .anc-pv--draft > h2 { font-size: 1.25rem; }
  .anc-pv-teams { gap: 8px; }
  .anc-pv-side { gap: 5px; }
  .anc-pv-side h3 { font-size: 0.9rem; }
  .anc-pv-side > ul { gap: 5px; }
  .anc-pv-side li { width: 36px; }
  .anc-pv-side .anc-pv-tile, .anc-pv-place { --anc-face: 32; height: 44px; padding: 0; border-radius: 12px; font-size: 1.2rem; }
  .anc-pv-side .anc-pv-tile b { display: none; }
  .anc-pv-middle { gap: 5px; font-size: 0.9rem; }
  .anc-pv--draft .anc-pv-middle > span:first-child:not(.anc-pv-order) { display: none; }
  .anc-pv-middle .anc-pv-ring { width: 48px; height: 48px; border-width: 5px; font-size: 1.1rem; }
  .anc-pv-order { gap: 5px; }
  .anc-pv-order i { width: 9px; height: 9px; box-shadow: 0 0 0 1.5px #6E4517; }
  .anc-pv-order i[data-state="now"] { box-shadow: 0 0 0 1.5px #6E4517, 0 0 0 3.5px #FFD35A; }
  .anc-pv-pool > ul { gap: 8px; max-height: 164px; }
  .anc-pv-pool li { width: calc((100% - 24px) / 4); }
  .anc-pv-pool .anc-pv-tile { --anc-face: 50; height: 74px; padding: 3px 2px; gap: 2px; border-radius: 14px; }
  .anc-pv-tile b { font-size: 0.75rem; }
  .anc-pv-reader { gap: 8px; padding-top: 10px; }
  .anc-pv-reader__who { --anc-face: 34; }
  .anc-pv-reader:not(:has(.anc-pv-reader__do > *)) .anc-pv-reader__do { display: none; }
  .anc-pv-reader:has(.anc-pv-reader__do .anc-button) .anc-pv-reader__who { display: none; }
  .anc-pv-whose { margin-bottom: 8px; }
  .anc-pv-reader .anc-stats svg { width: 17px; height: 17px; }
  .anc-pv-reader .anc-stats dd { font-size: 0.98rem; }
  .anc-pv-reader h3 { font-size: 1.06rem; }
  .anc-pv-reader h3 small { display: inline; margin-left: 8px; }
  .anc-pv-reader__cards { gap: 7px; padding-top: 6px; }
  .anc-pv-reader .anc-mini__name { font-size: 0.7rem; }
  .anc-pv-reader__words { min-height: 2.9em; font-size: 0.92rem; line-height: 1.35; }
  .anc-pv-reader__words b { font-size: 1rem; }
  .anc-pv-reader__do { min-height: 48px; }
  .anc-pv-reader__do .anc-button { height: 48px; font-size: 1.1rem; }
  .anc-pv-foot { gap: 10px; flex-wrap: wrap; margin-top: 4px; }
  .anc-pv-leave .anc-button { font-size: 0.95rem; }
  .anc-pv-tourney { gap: 14px; }
  .anc-pv-tourney h2, .anc-pv-champion h2 { font-size: 1.35rem; }
  .anc-pv-open .anc-button { width: 100%; min-width: 0; height: 52px; }
  .anc-pv-cup { gap: 16px; }
  .anc-pv-seats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .anc-pv-seats li { height: 112px; gap: 10px; }
  .anc-pv-choices { gap: 12px; }
  .anc-pv-choices > div { flex-basis: 100%; }
  .anc-pv-choice { gap: 6px; }
  .anc-pv-choice > span:not(.anc-ask):not(.anc-sr-only) { font-size: 0.92rem; }
  .anc-pv-choices .anc-button { height: 50px; }
  .anc-pv-played { gap: 14px; }
  .anc-pv-played h3 { margin-bottom: 8px; }
  .anc-pv-matches { gap: 6px; }
  .anc-pv-match { padding: 6px 4px; }
  .anc-pv-match[data-yours] { padding: 10px; }
  .anc-pv-match__line { grid-template-columns: repeat(2, minmax(0, 1fr)) 76px; gap: 6px; }
  .anc-pv-match__line > span { gap: 8px; }
  .anc-pv-match .anc-pv-crest { width: 28px; height: 28px; font-size: 0.85rem; }
  .anc-pv-match b { font-size: 0.9rem; }
  .anc-pv-match small { font-size: 0.8rem; }
  .anc-pv-match__do { gap: 10px; margin-top: 10px; }
  .anc-pv-match__do .anc-button { height: 44px; font-size: 0.88rem; }
  .anc-pv-table [data-wide] { display: none; }
  .anc-pv-table td { height: 40px; }
  .anc-pv-mores { gap: 0 22px; }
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
