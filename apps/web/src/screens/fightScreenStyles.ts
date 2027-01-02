// A fight: the painting of the place, both teams on it, and the moves below. Also how it starts, how it ends and
// catching what was beaten. The cards, faces and tips are the shared ones (ui-kit/creatureLook.ts); the lunges, hits
// and shakes are in ui-kit/styles.ts, which finds the figures by the names used here.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { fightMomentsCss } from "./fightMomentsStyles";

export const fightScreenCss = `
.anc-frame:has(.anc-b-shell) { height: 100vh; height: 100dvh; min-height: 0; overflow: hidden; }
.anc-frame .anc-frame__main:has(> .anc-b-shell) { display: grid; min-height: 0; max-width: none; padding: 0; overflow: hidden; }
.anc-b-shell { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; min-height: 0; overflow: hidden; background: var(--anc-stars) center top / 100% 30% no-repeat, var(--anc-sky), var(--anc-b-painting) center bottom / cover; }
/* In a fight the painting comes closer, so that everybody stands on its ground. */
@media (min-width: ${breakpoints.tablet}px) { .anc-b-shell--going { background-size: 100% 30%, auto, max(125%, 215vh) auto; } }
.anc-b-shell::before { content: ""; position: absolute; inset: 0; background: linear-gradient(rgba(13, 8, 6, 0.35), transparent 22%, transparent 58%, rgba(13, 8, 6, 0.75)); pointer-events: none; }
.anc-b-shell > p[role="status"] { position: absolute; z-index: 40; left: 50%; top: 84px; width: fit-content; max-width: calc(100% - 32px); margin: 0; padding: 10px 24px; transform: translateX(-50%); border-radius: 18px; background: var(--anc-grain), var(--anc-paper); box-shadow: 0 0 0 2px var(--anc-rim-gold), 0 0 0 5px var(--anc-rim), 0 10px 20px rgba(0, 0, 0, 0.5); font-weight: 700; }
.anc-b-shell > p[role="status"]:empty { display: none; }
.anc-b-cost { display: inline-flex; align-items: center; gap: 5px; font: 800 1.12em/1 var(--anc-font-body); }
.anc-b-shell .anc-button { touch-action: manipulation; }
.anc-b-run .anc-button, .anc-b-met .anc-button { display: inline-flex; align-items: center; justify-content: center; gap: 12px; }
.anc-b-run > p { max-width: 340px; margin: 0; padding: 10px 16px; border-radius: 16px; background: rgba(28, 16, 9, 0.82); color: #F6E3BC; font-weight: 600; line-height: 1.35; }

/* ---------- somebody is in the way ---------- */
.anc-b-met { position: relative; grid-row: 1 / -1; align-self: end; display: grid; justify-items: center; gap: 18px; padding: 0 24px 56px; text-align: center; }
.anc-b-met h1 { margin: 0; color: var(--anc-color-gold-bright); font: 800 2.6rem/1.2 var(--anc-font-heading); text-shadow: 0 3px 0 var(--anc-color-ink), 0 0 14px #000; }
.anc-b-met__choices { display: grid; grid-template-columns: repeat(2, 270px); gap: 26px; }
.anc-b-met .anc-b-run { position: static; display: grid; align-items: center; }
.anc-b-met__choices:has(.anc-b-run > p:not(.anc-sr-only)) { grid-template-columns: 340px; justify-items: center; }
.anc-b-met .anc-button { width: 100%; height: 68px; font-size: 1.5rem; }
.anc-b-met__crown { display: grid; place-items: center; width: 96px; height: 96px; border-radius: 50%; background: radial-gradient(circle at 40% 28%, #8E3B2A, #4A140D 72%); box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.7), 0 0 0 4px #D9A13F, 0 0 0 7px var(--anc-rim-dark), 0 0 34px rgba(255, 110, 60, 0.75); color: var(--anc-color-gold-bright); }
.anc-b-met__cost { max-width: 560px; margin: 0; padding: 10px 22px; border-radius: 18px; background: rgba(28, 16, 9, 0.82); color: #F6E3BC; font-size: 1.06rem; font-weight: 600; line-height: 1.4; }

/* ---------- who comes next ---------- */
.anc-b-order { --anc-face: 52; position: absolute; z-index: 24; left: 50%; top: 14px; transform: translateX(-50%); }
.anc-b-order ol { display: flex; gap: 12px; margin: 0; padding: 4px; list-style: none; }
.anc-b-order { display: flex; align-items: center; gap: 8px; }
.anc-b-order__round { flex: none; display: grid; place-items: center; grid-auto-flow: column; gap: 5px; height: 44px; padding: 0 16px; border-radius: 99px; color: #2B1706; background: linear-gradient(#FFDC7A, #E59A25); box-shadow: 0 0 0 2px var(--anc-rim-dark), 0 4px 6px rgba(0, 0, 0, 0.5); font: 800 1.1rem/1 var(--anc-font-heading); white-space: nowrap; }
.anc-b-order__round span { white-space: pre; }
[data-sudden] .anc-b-order__round { color: #FFF3E4; background: linear-gradient(#FF7A5C, #B3241A); }
/* where the next round starts: a line with its number, in front of its first turn */
.anc-b-sudden { position: absolute; z-index: 23; left: 50%; top: 78px; transform: translateX(-50%); display: flex; align-items: center; gap: 9px; margin: 0; padding: 2px 15px; border-radius: 99px; color: #F6E7C1; background: rgba(27, 16, 11, 0.86); box-shadow: 0 0 0 2px #7A4F24; font: 700 0.95rem/1.4 var(--anc-font-body); white-space: nowrap; pointer-events: none; }
.anc-b-sudden > span { display: flex; gap: 4px; }
/* while a move of the other side is announced, its sign has this place */
.anc-b-shell:has(.anc-b-call) .anc-b-sudden { visibility: hidden; }
.anc-b-sudden i { width: 10px; height: 10px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px #B98B4B; }
.anc-b-sudden i[data-on] { background: #FF8A4C; box-shadow: none; }
.anc-b-sudden[data-now] { color: #FFF3E4; background: #8D1A10; box-shadow: 0 0 0 2px #FFB09A; }
.anc-b-arena::after { content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none; opacity: 0; transition: opacity 0.6s; background: radial-gradient(75% 80%, transparent, rgba(161, 15, 6, 0.6)); }
[data-sudden] .anc-b-arena::after { opacity: 1; }
.anc-b-roundsign { position: absolute; z-index: 40; left: 0; right: 0; top: 30%; margin: 0; text-align: center; color: var(--anc-color-gold-bright); font: 800 3.4rem/1.1 var(--anc-font-heading); text-shadow: 0 3px 0 #4A2205, 0 0 24px #000, 0 0 8px #000; pointer-events: none; animation: anc-b-roundsign 1.25s ease-out forwards; }
@keyframes anc-b-roundsign { 0% { opacity: 0; transform: scale(0.88); } 16%, 68% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .anc-b-roundsign { animation-name: anc-b-roundsign-still; } .anc-b-arena::after { transition: none; } }
@keyframes anc-b-roundsign-still { 0%, 100% { opacity: 0; } 20%, 75% { opacity: 1; } }
.anc-b-order .anc-face { box-shadow: inset 0 0 0 2px #5E3F22, 0 0 0 2px #4F8F45, 0 0 0 4px var(--anc-rim-dark), 0 4px 6px rgba(0, 0, 0, 0.5); }
.anc-b-order li[data-side="wild"] .anc-face { box-shadow: inset 0 0 0 2px #5E3F22, 0 0 0 2px #C2452F, 0 0 0 4px var(--anc-rim-dark), 0 4px 6px rgba(0, 0, 0, 0.5); }
.anc-b-order li[data-now] .anc-face { box-shadow: inset 0 0 0 2px #5E3F22, 0 0 0 4px var(--anc-color-gold-bright), 0 0 16px 4px #FFAB2E; }
/* The next few are enough to plan with. */
.anc-b-order li:nth-child(n + 8) { display: none; }
.anc-b-modifier { position: absolute; z-index: 23; left: 20px; top: 16px; max-width: 300px; }
.anc-b-shell--met .anc-b-modifier { left: 50%; transform: translateX(-50%); }

/* ---------- the two teams ---------- */
.anc-b-arena { position: relative; min-height: 0; container-type: size; }
/* What a move paints may go past the stage: down behind the cards, and to the sides while the stage shakes. */
.anc-b-arena__vfx { --anc-paint-side: 24px; --anc-paint-below: 36vh; }
/* Each side stands on one clean diagonal: the first in front, nearest the middle, and each next one a step back and a step out. Both sides mirror each other, and so do their bars.
   --k counts the steps, --rise is how high one is, --mid how far the first stands from the middle. All are as large as the stage allows, with the bars under the turn order; one with a tall crown (--anc-reach) is a little smaller, so that the crown stays under its bars. */
.anc-b-arena { --rise: clamp(0px, (100cqh - 330px) * 0.25, 7.5cqh); --floor: calc(2cqh + max(0px, (100cqh - 540px) * 0.35)); --tall: 0.97; }
.anc-b-team { --mid: 10.5cqw; --step: 13.6cqw; --reach: 2; }
.anc-b-team[data-team-size="2"] { --mid: 13cqw; --step: 16cqw; --reach: 1; }
.anc-b-team[data-team-size="1"] { --mid: 17cqw; --reach: 0; }
.anc-b-figure { --k: 0; --scale: calc(min(var(--anc-class-scale, 1), 1 / max(0.5, var(--anc-reach, 1))) * var(--anc-boss-scale, 1)); --up: calc(var(--floor) + var(--k) * var(--rise)); --fighter: min(19cqw, 320px, (100cqh - var(--floor) - 180px) / var(--tall), (100cqh - var(--floor) - var(--reach) * var(--rise) - 162px) / var(--tall)); position: absolute; z-index: calc(4 - var(--k)); bottom: var(--up); width: var(--fighter); height: var(--fighter); }
.anc-b-team > [data-slot="1"] { --k: 1; }
.anc-b-team > [data-slot="2"] { --k: 2; }
.anc-b-figure { --in: calc(50cqw - var(--mid) - var(--k) * var(--step) - var(--fighter) / 2); }
.anc-b-figure--player { left: var(--in); }
.anc-b-figure--wild { right: var(--in); }
/* how big each class is next to the others, from its story, and by how tall its body is painted: nobody is tiny */
.anc-b-figure--gravorn { --anc-class-scale: 1.04; }
.anc-b-figure--briaroth { --anc-class-scale: 1.15; }
.anc-b-figure--emberoth { --anc-class-scale: 1.08; }
.anc-b-figure--noctharn { --anc-class-scale: 1.05; }
.anc-b-figure--thalune { --anc-class-scale: 1.08; }
.anc-b-figure--zephyrn { --anc-class-scale: 1.2; }
/* Its painting floats high over its own ground. A little lower it still floats, but over its ring. */
.anc-b-figure--zephyrn .anc-b-figure__sprite-wrap { bottom: calc(var(--fighter) * -0.09); }
.anc-b-figure--wanderyn { --anc-class-scale: 1.2; }
/* The boss is the biggest one there, in front of its helpers, and its name is over its bars. */
.anc-b-figure--boss { --anc-class-scale: 1; --anc-boss-scale: 1.25; --fighter: min(19cqw, 320px, (100cqh - var(--floor) - 200px) / var(--tall) / 1.25); }
.anc-b-team:has(.anc-b-figure--boss) { --mid: 11.5cqw; --step: 13.8cqw; --plate: min(11.8cqw, 176px); }
.anc-b-figure__hit { position: absolute; inset: 0; display: grid; justify-items: center; align-items: end; padding: 0; border: 0; background: none; cursor: pointer; touch-action: manipulation; }
.anc-b-figure__hit:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; border-radius: 28px; }
.anc-b-figure__sprite-wrap { position: absolute; z-index: 2; left: 50%; bottom: 0; display: flex; align-items: flex-end; justify-content: center; width: calc(var(--fighter) * var(--scale)); height: calc(var(--fighter) * var(--scale)); margin-left: calc(var(--fighter) * var(--scale) / -2); transform-origin: center bottom; filter: drop-shadow(0 6px 5px rgba(0, 0, 0, 0.5)); }
.anc-b-figure__sprite { display: block; flex: none; transform-origin: center bottom; transform: scale(var(--fit, 1)); }
.anc-b-figure__ring { position: absolute; z-index: 1; left: -2%; bottom: calc(var(--fighter) * -0.035); width: 104%; height: 12%; border-radius: 50%; background: radial-gradient(closest-side, rgba(10, 6, 4, 0.5), transparent); }
.anc-b-figure--acting .anc-b-figure__ring { box-shadow: 0 0 0 3px var(--anc-color-gold-bright), 0 0 14px 3px rgba(255, 171, 46, 0.8), inset 0 0 14px rgba(255, 171, 46, 0.6); }
.anc-b-figure--targetable .anc-b-figure__ring { box-shadow: 0 0 0 3px #FF8F7A, 0 0 14px 4px rgba(225, 60, 40, 0.85), inset 0 0 14px rgba(225, 60, 40, 0.7); animation: anc-b-aim 700ms ease-in-out infinite alternate; }
.anc-b-figure--targetable.anc-b-figure--player .anc-b-figure__ring { box-shadow: 0 0 0 3px #A6E48B, 0 0 14px 4px rgba(80, 170, 60, 0.85), inset 0 0 14px rgba(80, 170, 60, 0.7); }
/* What of the skill being looked at would do nothing on this creature. It warns and forbids nothing. */
.anc-b-wasted { position: absolute; z-index: 13; left: 50%; bottom: 8%; display: grid; justify-items: center; width: max-content; max-width: 150px; padding: 4px 10px 5px; transform: translateX(-50%); border-radius: 10px; background: rgba(28, 16, 9, 0.92); box-shadow: 0 0 0 2px #A99A86; color: #E9DCC4; font-size: 0.85rem; font-weight: 600; line-height: 1.2; text-align: center; pointer-events: none; }
.anc-b-wasted b { color: #FFC4B8; font-weight: 800; }
.anc-b-figure--safe .anc-b-figure__sprite-wrap { filter: brightness(0.6); }
.anc-b-figure--defeated .anc-b-figure__sprite-wrap { filter: drop-shadow(0 6px 5px rgba(0, 0, 0, 0.5)) grayscale(1) brightness(0.55); opacity: 0.55; }
.anc-b-figure--defeated .anc-b-hp, .anc-b-figure--defeated .anc-b-mana, .anc-b-figure--defeated .anc-b-effects { visibility: hidden; }
@keyframes anc-b-aim { from { transform: scale(0.94); } to { transform: scale(1.05); } }
@media (hover: hover) { .anc-b-figure:hover { z-index: 3; } .anc-b-figure__hit:hover .anc-b-figure__sprite-wrap { filter: drop-shadow(0 0 10px rgba(255, 225, 125, 0.95)); } }

/* The bars stand over the head, for everyone at the same height above the feet, so they make one line on each side. */
.anc-b-plate { position: absolute; z-index: 12; left: 50%; bottom: calc(var(--fighter) * var(--tall) * var(--anc-boss-scale, 1) + 4px); display: grid; justify-items: center; gap: 5px; width: var(--plate, min(12.8cqw, 190px)); transform: translateX(-50%); pointer-events: none; }
/* A long name goes past the bar on both sides and does not make it longer. */
/* The awakened boss is the same boss with a light of its own. */
[data-awakened] .anc-b-figure--boss .anc-sprite, [data-awakened] .anc-b-figure--boss .anc-b-figure__hit > * { filter: drop-shadow(0 0 3px #FFD35A) drop-shadow(0 0 16px rgba(255, 140, 30, 0.85)); }
.anc-b-end__echo { color: var(--anc-heading); font-weight: 800; }
.anc-b-figure--boss .anc-b-plate { grid-template-columns: minmax(0, 1fr); }
.anc-b-plate__boss { display: flex; align-items: center; justify-content: center; gap: 7px; color: var(--anc-color-gold-bright); font: 800 1rem/1.2 var(--anc-font-heading); white-space: nowrap; text-shadow: 0 1px 2px #000, 0 0 5px #000, 0 0 9px #000; }
.anc-b-plate__boss > svg { flex: none; filter: drop-shadow(0 2px 0 var(--anc-color-ink)); }
.anc-b-hp { position: relative; width: 100%; height: 22px; padding: 2px; overflow: hidden; border-radius: 99px; background: #24150C; box-shadow: 0 0 0 2px var(--anc-rim-dark), 0 0 0 3.5px #A0713A, 0 4px 6px rgba(0, 0, 0, 0.5); }
.anc-b-hp > i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(#9BE06A, #4A8F2E 60%, #33691C); transition: width 420ms var(--anc-soft-ease); }
.anc-b-hp[data-low] > i { background: linear-gradient(#FF9A6E, #C2452F 60%, #7D1C10); }
.anc-b-hp > b { position: absolute; inset: 0; display: grid; place-items: center; color: var(--anc-color-white); font: 800 0.94rem/1 var(--anc-font-body); font-variant-numeric: tabular-nums; text-shadow: 0 1px 2px #000, 0 0 3px #000; }
/* Mana hangs under Health: a notch for each point, filled as far as --mana goes. The number itself moves, so a gain runs through the notches. */
@property --mana { syntax: "<number>"; inherits: true; initial-value: 0; }
.anc-b-mana { position: relative; justify-self: center; display: flex; gap: 2px; width: calc(100% - 14px); height: 11px; margin: -6px auto 0; padding: 2px 3px; border-radius: 0 0 8px 8px; background: #120C1A; box-shadow: 0 0 0 2px var(--anc-rim-dark), 0 0 0 3.5px #A0713A, 0 5px 6px rgba(0, 0, 0, 0.5); transition: --mana 420ms var(--anc-soft-ease); }
.anc-b-mana > i { position: relative; flex: 1; overflow: hidden; border-radius: 1.5px; background: #26304A; }
.anc-b-mana > i::before { content: ""; position: absolute; inset: 0; background: linear-gradient(#A6EEFF, #2F9FE6 55%, #1658A8); transform: scaleX(clamp(0, var(--mana) - var(--notch), 1)); transform-origin: left; }
.anc-b-mana > i[data-spends] { box-shadow: 0 0 7px 1px #BFF0FF; }
.anc-b-mana > i[data-spends]::before { background: linear-gradient(#FFF, #8FE0FF 60%, #3FA8EA); }
.anc-b-mana > b { position: absolute; z-index: 2; left: clamp(12%, 100% * var(--mana) / var(--full), 90%); bottom: 2px; color: #C9F5FF; font: 800 1.3rem/1 var(--anc-font-body); text-shadow: 0 0 3px #04142E, 0 0 3px #04142E, 0 2px 3px #04142E, 0 0 8px #04142E; opacity: 0; animation: anc-b-gain 1100ms ease-out; pointer-events: none; }
.anc-b-tick { --anc-hit-delay: 0ms; }
.anc-b-say .anc-cause { color: #B4F29C; }
.anc-b-say .anc-cause--less { color: #FFB3A6; }
@keyframes anc-b-gain { 0% { opacity: 0; transform: translate(-50%, 4px); } 18% { opacity: 1; transform: translate(-50%, -8px); } 65% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -36px); } }
@keyframes anc-b-gain-still { 0%, 100% { opacity: 0; transform: translate(-50%, -14px); } 20%, 75% { opacity: 1; transform: translate(-50%, -14px); } }
.anc-b-effects { position: absolute; bottom: calc(100% + 8px); display: flex; justify-content: center; gap: 7px; pointer-events: auto; }
.anc-b-effect { position: relative; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: radial-gradient(circle at 38% 28%, #6D3A2C, #2B0E09 75%); box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.6), 0 0 0 2px #C2452F, 0 0 0 3.5px var(--anc-rim-dark); }
.anc-b-effect[data-good] { background: radial-gradient(circle at 38% 28%, #4F6B3C, #14240E 75%); box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.6), 0 0 0 2px #6FB053, 0 0 0 3.5px var(--anc-rim-dark); }
.anc-b-effect > i { position: absolute; right: -6px; bottom: -6px; min-width: 18px; border-radius: 99px; background: var(--anc-rim-dark); color: #FFE9B0; font: 800 0.8rem/18px var(--anc-font-body); text-align: center; }

/* ---------- the hand ---------- */
.anc-b-deck { position: relative; z-index: 25; container-type: inline-size; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 14px; padding: 0 24px 26px; }
.anc-b-say { color: #F6E3BC; overflow-wrap: anywhere; }
.anc-b-say h2 { margin: 0; color: var(--anc-color-gold-bright); font: 800 1.12rem/1.3 var(--anc-font-heading); }
.anc-b-say p { margin: 0; font-weight: 600; line-height: 1.3; }
.anc-b-say:not(.anc-b-say--picked) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.anc-b-say--picked { position: absolute; bottom: 100%; margin-bottom: 14px; padding: 8px 26px; border-radius: 99px; background: rgba(28, 16, 9, 0.86); box-shadow: 0 0 0 2px var(--anc-rim-gold); }
.anc-b-say--picked, .anc-b-say--picked p { display: flex; align-items: baseline; gap: 12px; }
.anc-b-say--picked p > span { display: none; }
/* Only on a phone. */
.anc-b-whose { display: none; }
/* What every creature can do, next to its four cards. */
.anc-b-acts { display: grid; align-content: center; gap: 18px; width: min(100%, 176px); min-height: 48px; }
.anc-b-act.anc-button { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; height: 56px; min-height: 0; padding: 0 8px; font-size: 1.12rem; white-space: nowrap; }
.anc-b-act--on.anc-button { box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.2), 0 0 0 3px var(--anc-color-sunlight), 0 0 22px 4px #FFAB2E; }
.anc-b-act .anc-facts { font-size: 1.12em; }
.anc-b-hand[data-picked] .anc-b-act:not(.anc-b-act--on) { filter: brightness(0.7); }
.anc-b-rest__gives { display: inline-flex; align-items: center; gap: 9px; font: 800 1.12em/1 var(--anc-font-body); font-variant-numeric: tabular-nums; }
.anc-b-rest__gives::before { content: ""; width: 27px; height: 31px; background: var(--anc-crystal) center / contain no-repeat; }
.anc-b-hand { position: relative; --gap: min(32px, 2.4cqw); --card: min(192px, 23.5vh, calc((100cqw - 5 * var(--gap)) / 6 - 0.1px)); display: grid; grid-template-columns: minmax(0, 1fr) repeat(4, var(--card)) minmax(0, 1fr); align-items: center; gap: var(--gap); width: 100%; }
.anc-b-hand > .anc-slot:first-child { grid-column-start: 2; }
.anc-b-hand .anc-slot { width: var(--card); height: calc(var(--card) * 1.365); }
.anc-b-hand .anc-slot:disabled { cursor: default; }
/* The words stand over the middle of their card, as far as the row reaches: --anc-at counts the cards from the middle. */
.anc-b-hand .anc-tip { --half: calc(50cqw - 165px); --middle: calc(var(--anc-at, 0) * (var(--card) + var(--gap))); margin-left: calc(clamp(-1 * var(--half), var(--middle), var(--half)) - var(--middle) - 165px); }
.anc-b-hand .anc-slot__card, .anc-b-hand .anc-mini { transition: filter 150ms, opacity 150ms; }
.anc-b-hand[data-picked] .anc-slot:not(.anc-slot--read) .anc-slot__card, .anc-b-hand[data-picked] .anc-slot:not(.anc-slot--read) .anc-mini, .anc-b-move--costly .anc-slot__card, .anc-b-move--costly .anc-mini { filter: brightness(0.5) saturate(0.6); }
/* A skill that would do nothing at all right now, whomever it is aimed at. It can be used all the same. */
.anc-b-useless { position: absolute; z-index: 6; left: 50%; top: 38%; padding: 3px 12px 4px; transform: translate(-50%, -50%); border-radius: 8px; background: rgba(28, 16, 9, 0.92); box-shadow: 0 0 0 2px #A99A86; color: #FFC4B8; font-size: 0.9rem; font-weight: 800; white-space: nowrap; pointer-events: none; }
.anc-b-hand .anc-slot--read { transform: translateY(-10px); }
.anc-b-hand .anc-slot--read .anc-skill-card { box-shadow: 0 0 0 3px var(--anc-color-sunlight), 0 0 22px 4px #FFAB2E; }

/* ---------- top right: what happened, and running away ---------- */
.anc-b-log { position: absolute; z-index: 32; right: 236px; top: 16px; }
.anc-b-log .anc-iconbtn { position: relative; width: 46px; height: 46px; border: 0; border-radius: 50%; background: var(--anc-grain), linear-gradient(var(--anc-color-parchment-light), #EAD3A0); background-blend-mode: multiply; box-shadow: 0 0 0 2px var(--anc-rim-dark), 0 0 0 3.5px #A0713A, 0 5px 8px rgba(0, 0, 0, 0.4); }
.anc-b-run { position: absolute; z-index: 31; right: 24px; top: 16px; }
.anc-b-run .anc-button { height: 46px; padding: 0 22px; font-size: 1.12rem; }
.anc-b-log__sheet { position: absolute; right: -204px; top: 62px; width: 400px; max-width: calc(100vw - 28px); max-height: calc(100dvh - 80px); padding: 16px 12px 16px 22px; overflow-y: auto; }
.anc-b-log__sheet > footer { display: grid; gap: 10px; justify-items: center; margin-top: 12px; padding-right: 10px; }
.anc-b-log__sheet > div { max-height: min(420px, 50vh); margin-top: 8px; padding-right: 10px; overflow-y: auto; overscroll-behavior: contain; font-size: 1rem; line-height: 1.4; }
.anc-b-log__sheet ol { margin: 0; padding: 0; list-style: none; }
.anc-b-log__sheet li { padding: 6px 0; }
.anc-b-log__sheet li + li { box-shadow: inset 0 1.5px 0 var(--anc-line); }

/* ---------- against another player: the clock, giving up ---------- */
.anc-b-met__crown--pvp { background: radial-gradient(circle at 40% 28%, #3F6B78, #14262E 72%); box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.7), 0 0 0 4px #D9A13F, 0 0 0 7px var(--anc-rim-dark), 0 0 30px rgba(120, 200, 220, 0.6); }
.anc-b-clock { position: absolute; z-index: 24; left: 50%; top: 92px; display: grid; place-items: center; width: 78px; height: 78px; transform: translateX(-50%); border-radius: 50%; background: radial-gradient(circle at 40% 28%, #5B4632, #1D120A 72%) padding-box, conic-gradient(#3A281A calc(100% - var(--anc-left)), #FFD35A 0) border-box; border: 7px solid transparent; box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.7), 0 0 0 3px var(--anc-rim-dark), 0 6px 12px rgba(0, 0, 0, 0.5); color: #FFE9B0; pointer-events: none; }
.anc-b-clock b { font: 800 1.7rem/1 var(--anc-font-body); font-variant-numeric: tabular-nums; }
.anc-b-clock[data-urgent] { background: radial-gradient(circle at 40% 28%, #7D2A1C, #2B0B06 72%) padding-box, conic-gradient(#3A281A calc(100% - var(--anc-left)), #FF7A55 0) border-box; color: var(--anc-color-white); }
.anc-b-missed { position: absolute; z-index: 24; left: 50%; top: 180px; margin: 0; padding: 4px 16px; transform: translateX(-50%); border-radius: 18px; background: rgba(28, 16, 9, 0.82); color: #FFCF9E; font-size: 0.94rem; font-weight: 700; line-height: 1.3; white-space: nowrap; }
.anc-b-deck--waiting .anc-b-hand .anc-slot__card, .anc-b-deck--waiting .anc-b-hand .anc-mini { filter: brightness(0.55) saturate(0.7); }
.anc-b-deck--waiting .anc-b-say { position: absolute; bottom: 100%; width: auto; height: auto; margin-bottom: 14px; padding: 8px 26px; overflow: visible; clip-path: none; border-radius: 99px; background: rgba(28, 16, 9, 0.86); box-shadow: 0 0 0 2px var(--anc-rim-gold); }
.anc-b-shell--going .anc-b-run:has(.anc-ask) { z-index: 40; }
.anc-b-shell--going .anc-b-run .anc-ask { position: absolute; right: 0; top: 0; width: 440px; padding: 20px; background: var(--anc-grain), var(--anc-paper); background-blend-mode: var(--anc-grain-mix); box-shadow: 0 0 0 4px var(--anc-rim), 0 0 0 6px var(--anc-rim-dark), 0 16px 30px rgba(0, 0, 0, 0.6); }
.anc-b-met .anc-b-run .anc-ask { grid-column: 1 / -1; background: var(--anc-grain), var(--anc-paper); background-blend-mode: var(--anc-grain-mix); box-shadow: 0 0 0 4px var(--anc-rim), 0 0 0 6px var(--anc-rim-dark); }
.anc-b-met .anc-b-run .anc-ask .anc-button { height: auto; min-height: 50px; font-size: 1.06rem; }
.anc-b-met__choices:has(.anc-ask) { grid-template-columns: 520px; justify-items: center; }

/* ---------- a closer look at one creature ---------- */
.anc-b-look { max-width: 1120px; padding: 26px 36px 32px; }
.anc-b-look header { --anc-face: 84; display: flex; align-items: center; gap: 20px; }
.anc-b-look header > div { display: grid; gap: 10px; width: 300px; }
.anc-b-look h2 { font-size: 1.5rem; white-space: nowrap; }
.anc-b-look h2 svg { color: #C98A1B; }
.anc-b-look .anc-b-mana { width: 100%; margin-top: 0; border-radius: 8px; }
.anc-b-look__effects { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: 16px 0 0; padding: 0; list-style: none; font-weight: 700; }
.anc-b-look__effects li { display: flex; align-items: center; gap: 8px; }
.anc-b-look__cards { display: grid; grid-template-columns: repeat(4, 186px); justify-content: space-evenly; margin: 34px 0 0; padding: 0; list-style: none; }
.anc-b-look__cards .anc-slot { width: 186px; height: 254px; }
.anc-b-look__cards .anc-tip { bottom: auto; top: calc(100% - 60px); width: 260px; margin-left: -130px; }

/* ---------- how it ended ---------- */
.anc-b-shell--ended:not(.anc-b-shell--going) .anc-b-arena { grid-row: 1 / -1; }
.anc-b-shell--ended .anc-b-log { right: 24px; }
.anc-b-shell--ended .anc-b-log__sheet { right: 0; }
.anc-b-end { position: absolute; inset: 0; z-index: 30; display: grid; grid-template-columns: minmax(0, 1fr); padding: 24px; overflow-y: auto; overscroll-behavior: contain; background: rgba(18, 11, 7, 0.55); }
.anc-b-end__box { position: relative; display: grid; overflow: clip; justify-items: center; gap: 14px; width: fit-content; min-width: min(560px, 100%); max-width: 100%; margin: auto; padding: 24px 32px 28px; text-align: center; }
.anc-b-end__box:has(.anc-cap__one:nth-child(2)) { width: 780px; }
.anc-b-end__box:has(.anc-cap__one:nth-child(3)) { width: 1140px; }
.anc-b-end h2 { display: flex; align-items: center; gap: 16px; margin: 0; color: var(--anc-heading); font: 800 2.2rem/1.2 var(--anc-font-heading); }
.anc-b-end h2 svg { color: #C98A1B; filter: drop-shadow(0 2px 0 rgba(74, 42, 18, 0.6)); }
.anc-b-end[data-result="win"] .anc-b-end__box { box-shadow: inset 0 0 26px rgba(122, 74, 26, 0.27), inset 0 0 0 2px rgba(192, 138, 58, 0.8), 0 0 0 5px #D9A13F, 0 0 0 8px var(--anc-rim-dark), 0 0 60px rgba(255, 190, 70, 0.55); }
.anc-b-end p { margin: 0; font-size: 1.06rem; line-height: 1.4; }
.anc-b-end__back { display: grid; justify-items: center; width: 100%; margin-top: 4px; }
.anc-b-end__back > .anc-button { min-width: 260px; min-height: 50px; font-size: 1.12rem; }
/* A question lies over what it is about, so the sheet never grows past the window. */
.anc-b-end__back { min-height: 50px; }
.anc-b-end__back .anc-ask, .anc-cap__choice .anc-ask { position: absolute; z-index: 5; bottom: 12px; background: var(--anc-grain), var(--anc-paper); background-blend-mode: var(--anc-grain-mix); box-shadow: 0 0 0 3px var(--anc-rim), 0 0 0 5px var(--anc-rim-dark), 0 10px 24px rgba(0, 0, 0, 0.5); }
.anc-b-end__back .anc-ask { width: min(520px, calc(100% - 24px)); }
.anc-cap__choice .anc-ask { left: 10px; right: 10px; width: auto; }
.anc-b-awards { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px 12px; margin: 0; padding: 0; list-style: none; }
.anc-b-awards[data-closer]::before { content: "EX"; align-self: center; color: var(--anc-award); font: 800 1rem/1.2 var(--anc-font-heading); }
.anc-b-awards li { display: grid; align-content: start; gap: 6px; width: 50px; }
.anc-b-awards .anc-square { height: 50px; border-radius: 13px; }
.anc-b-awards .anc-meter { height: 9px; }
.anc-b-awards li[data-ex] { width: 96px; }
.anc-b-awards li[data-ex] .anc-square { height: 96px; }
.anc-b-awards li[data-ex] b { color: var(--anc-award); font: 800 1rem/1.2 var(--anc-font-heading); }

/* ---------- catching ---------- */
.anc-cap { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; width: 100%; }
.anc-cap__lead { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 18px; font-weight: 700; }
.anc-cap__energy { display: inline-flex; align-items: center; gap: 6px; padding: 4px 14px; border-radius: 99px; background: var(--anc-gold); box-shadow: 0 0 0 2px var(--anc-rim-dark); color: var(--anc-color-ink); font-size: 1.12rem; }
.anc-cap details { font-weight: 600; }
.anc-cap summary { padding: 10px 4px; color: var(--anc-link); font-weight: 700; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
.anc-cap details:not([open]) p { display: none; }
.anc-cap details[open] { flex-basis: 100%; max-width: 760px; }
.anc-cap details p { margin-top: 8px; font-size: 1rem; }
.anc-cap__rolling { text-align: center; font-weight: 700; }
.anc-cap__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 340px)); justify-content: center; gap: 20px; }
/* Who it is and what to press are two rows that all cards share, so the buttons stand on one line. */
.anc-cap__grid > .anc-cap__one { margin: 0; }
.anc-cap__one { position: relative; display: grid; grid-row: span 2; grid-template: subgrid / 108px minmax(0, 1fr); align-items: center; gap: 14px; text-align: left; }
.anc-cap__one > .anc-fig { --anc-fig: 108; }
.anc-cap__one h3 { margin: 0; color: var(--anc-heading); font: 800 1.12rem/1.25 var(--anc-font-heading); }
.anc-cap__one > p, .anc-cap__choices { grid-column: 1 / -1; }
.anc-cap__one[data-state="away"] .anc-fig, .anc-cap__one[data-state="left"] .anc-fig { filter: grayscale(1); opacity: 0.5; }
.anc-cap__one[data-state="caught"] { --anc-quiet: var(--anc-quiet-raised); background: var(--anc-caught); box-shadow: inset 0 0 0 2.5px #D99A2B, 0 0 22px rgba(255, 180, 50, 0.5); }
.anc-cap__mark { display: inline-block; margin-top: 4px; padding: 2px 12px; border-radius: 99px; background: #5A4632; color: #F6E3BC; font-size: 0.94rem; }
.anc-cap__one[data-state="caught"] .anc-cap__mark { background: linear-gradient(#5F9F45, #336B22); color: var(--anc-color-white); }
.anc-cap-skills { --anc-gem-size: 6px; display: grid; grid-template-columns: repeat(4, 32px); gap: 5px; margin: 8px 0 0; padding: 0; list-style: none; }
.anc-cap-skills li { position: relative; height: 32px; }
.anc-cap-skills button { position: absolute; inset: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.anc-cap-skills button::after { content: ""; position: absolute; inset: -6px -2.5px; }
.anc-cap-skills button[aria-expanded="true"] .anc-square { outline: 3px solid var(--anc-color-gold-bright); }
.anc-cap-skills .anc-aim { left: 2px; top: 2px; bottom: auto; transform: none; gap: 1.5px; padding: 2px; box-shadow: none; }
.anc-cap-skills .anc-aim > i { width: 5px; height: 5px; }
.anc-cap-read > b { display: block; }
.anc-cap-read { margin-top: 6px; margin: 8px 0 0; font-size: 0.94rem; line-height: 1.35; }
.anc-cap-skills .anc-square { border-radius: 9px; }
.anc-cap-skills .anc-square--none { color: var(--anc-quiet); font-weight: 800; opacity: 0.9; }
.anc-cap-skills .anc-square--ex::after { content: none; }
.anc-cap__choices { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.anc-cap__choices { min-height: 84px; }
.anc-cap__choices > p { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px; }
.anc-cap__choices > .anc-cap__poor { justify-content: center; font-weight: 700; text-align: center; }
.anc-cap__why { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-weight: 700; }
.anc-cap__why i { padding: 1px 9px; border-radius: 99px; box-shadow: inset 0 0 0 1.5px var(--anc-line); font-style: normal; font-size: 0.88rem; white-space: nowrap; }
.anc-cap__tried { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 14px; }
.anc-cap__choice > .anc-button { display: grid; justify-items: center; align-content: center; gap: 6px; width: 100%; height: 84px; padding: 0; border-radius: 18px; }
.anc-cap__boosts { display: flex; gap: 6px; }
.anc-cap__boosts i { width: 11px; height: 11px; transform: rotate(45deg); border-radius: 2px; background: #22140B; box-shadow: inset 0 1px 2px #000, 0 0 0 1.5px #7D6142; }
.anc-cap__boosts i[data-lit] { background: linear-gradient(135deg, #FFF 8%, #FFE88F 32% 52%, #C47A12); box-shadow: 0 0 0 1.5px #1E172E, 0 0 7px #FFC23A; }
.anc-cap__hint { font-size: 0.94rem; line-height: 1; }
.anc-cap__price { display: flex; align-items: center; gap: 4px; font: 800 0.94rem/1 var(--anc-font-body); }

@media (max-width: 1340px) { .anc-b-order { --anc-face: 44; left: 20px; transform: none; } .anc-b-modifier { top: 84px; } }
@media (max-width: 900px) { .anc-b-order li:nth-child(n + 7) { display: none; } }
/* Beside the button that brings the menu back. */
@media (min-width: ${breakpoints.laptop}px) and (max-width: 1340px) { [data-sidebar-collapsed="true"] .anc-b-order { left: 148px; } }
/* A low window: the same sheet with less air, so the end of a fight is seen whole. */
@media (min-width: ${breakpoints.tablet}px) and (max-height: 799.98px) {
  .anc-b-end { padding: 14px; }
  .anc-b-end__box { gap: 10px; padding: 14px 28px 18px; }
  .anc-b-end h2 { font-size: 1.75rem; }
  .anc-b-awards li, .anc-b-awards li[data-ex] { width: 50px; }
  .anc-b-awards li[data-ex] .anc-square { height: 50px; }
  .anc-b-awards li[data-ex] b { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .anc-cap { gap: 12px; }
}
@media (max-width: 1160px) {
  .anc-b-look__cards { grid-template-columns: repeat(auto-fit, 186px); justify-content: center; gap: 30px 26px; }
}
/* Without room for six cards large enough to read, there are small ones: the picture, the number and the name. */
@media (min-width: ${breakpoints.tablet}px) and (max-width: 1339.98px), (min-width: ${breakpoints.tablet}px) and (max-height: 759.98px) {
  .anc-b-hand { --gap: 20px; --card: min(132px, calc((100cqw - 5 * var(--gap)) / 6)); gap: 20px; }
  .anc-b-act.anc-button { height: 48px; font-size: 1rem; }
  .anc-b-hand .anc-slot { width: auto; height: auto; }
  .anc-b-hand .anc-slot__card { display: none; }
  .anc-b-hand .anc-slot__mini { display: block; }
}
/* Where nothing can be pointed at, the first press reads: the words come up above the cards. */
@media (hover: none) and (min-width: ${breakpoints.tablet}px) {
  .anc-b-say--picked { max-width: 640px; border-radius: 22px; text-align: center; }
  .anc-b-say--picked, .anc-b-say--picked p { display: block; }
  .anc-b-say--picked p > span { display: inline; }
}

/* A phone on its side has no room for a fight, so it asks to be turned. A low window on a laptop does not. */
.anc-b-upright { display: none; }
@media (orientation: landscape) and (max-height: 480px) and (pointer: coarse) {
  .anc-b-upright { position: fixed; inset: 0; z-index: 90; display: grid; place-content: center; justify-items: center; gap: 18px; margin: 0; background: var(--anc-wood), linear-gradient(#4A2F1D, #24160D); color: #F6E3BC; font: 700 1.25rem/1.3 var(--anc-font-body); }
  .anc-b-upright > i { width: 38px; height: 66px; border: 4px solid var(--anc-color-gold-bright); border-radius: 9px; animation: anc-b-upright 2.4s ease-in-out infinite; }
}
@keyframes anc-b-upright { 0%, 25% { transform: rotate(-90deg); } 65%, 100% { transform: rotate(0); } }

/* ---------- phone: everything on one screen ---------- */
@media (max-width: ${PHONE_MAX_WIDTH}) {
  /* While fighting there is only the fight: the strip with the faces takes the place of the header, the moves that of the menu. */
  .anc-frame:has(.anc-b-shell--met), .anc-frame:has(.anc-b-shell--going:not(.anc-b-shell--ended)) { grid-template-rows: auto minmax(0, 1fr); grid-template-areas: "header" "main"; }
  .anc-frame:has(.anc-b-shell--met) .anc-frame__nav, .anc-frame:has(.anc-b-shell--going:not(.anc-b-shell--ended)) .anc-frame__nav, .anc-frame:has(.anc-b-shell--going:not(.anc-b-shell--ended)) .anc-frame__header { display: none; }
  .anc-b-shell { background-position: center top, 0 0, 72% 100%; }
  /* The painting ends where the moves begin, so everybody stands on the ground. */
  .anc-b-shell--going { background: #24160D; }
  .anc-b-shell--going .anc-b-arena { background: linear-gradient(rgba(13, 8, 6, 0.25), transparent 20%), var(--anc-sky), var(--anc-b-painting) center 100% / auto 192%; }
  .anc-b-shell--going { grid-template-rows: calc(56px + env(safe-area-inset-top, 0px)) minmax(0, 1fr) auto; }
  .anc-b-shell--going::after { content: ""; grid-row: 1; grid-column: 1; background: var(--anc-wood), linear-gradient(#5A3B26, #38230F); box-shadow: 0 2px 0 var(--anc-color-sunlight-deep), 0 4px 8px rgba(0, 0, 0, 0.5); }
  .anc-b-shell > p[role="status"] { top: calc(66px + env(safe-area-inset-top, 0px)); width: calc(100% - 32px); text-align: center; }
  .anc-b-order { --anc-face: 34; left: 8px; top: calc(5px + env(safe-area-inset-top, 0px)); right: 162px; overflow: hidden; }
  .anc-b-order ol { gap: 7px; padding: 5px; }
  .anc-b-order { gap: 4px; }
  .anc-b-order__round { height: 34px; padding: 0 10px; font-size: 1rem; }
  .anc-b-order__round span { display: none; }
  .anc-b-order__round::before { content: "R"; margin-right: -4px; }
  .anc-b-sudden { padding: 3px 11px; font-size: 0.85rem; }
  .anc-b-sudden i { width: 7px; height: 7px; }
  .anc-b-roundsign { font-size: 2.4rem; }
  .anc-b-order li:nth-child(n + 5) { display: none; }
  .anc-b-order .anc-face, .anc-b-order li[data-side="wild"] .anc-face { box-shadow: inset 0 0 0 1px #5E3F22, 0 0 0 2px #4F8F45; }
  .anc-b-order li[data-side="wild"] .anc-face { box-shadow: inset 0 0 0 1px #5E3F22, 0 0 0 2px #C2452F; }
  .anc-b-order li[data-now] .anc-face { box-shadow: inset 0 0 0 1px #5E3F22, 0 0 0 3px var(--anc-color-gold-bright), 0 0 8px #FFAB2E; }
  .anc-b-modifier { left: 50%; top: calc(62px + env(safe-area-inset-top, 0px)); transform: translateX(-50%); }
  .anc-b-log { right: 118px; top: calc(8px + env(safe-area-inset-top, 0px)); }
  .anc-b-log .anc-iconbtn { width: 40px; height: 40px; min-width: 40px; min-height: 40px; }
  .anc-b-log .anc-iconbtn::after { content: ""; position: absolute; inset: -3px; }
  .anc-b-log__sheet { right: -111px; top: 54px; width: calc(100vw - 14px); padding: 14px 10px 14px 16px; }
  .anc-b-run { right: 9px; top: calc(8px + env(safe-area-inset-top, 0px)); }
  .anc-b-run .anc-button { gap: 5px; height: 40px; min-height: 40px; padding: 0 11px; font-size: 1rem; }
  /* a finger's width around each button. Relative, or it would lie over the whole page and take the press of Fight. */
  .anc-b-run .anc-button { position: relative; }
  .anc-b-run .anc-button::after { content: ""; position: absolute; inset: -3px; }
  .anc-b-met .anc-b-run > p { max-width: none; font-size: 0.94rem; }
  .anc-b-shell--going .anc-b-run > p:not(.anc-sr-only) { position: fixed; left: 16px; right: 16px; top: calc(64px + env(safe-area-inset-top, 0px)); max-width: none; font-size: 0.94rem; }
  .anc-b-run__away { display: none; }

  .anc-b-met { gap: 14px; padding: 0 18px calc(34px + env(safe-area-inset-bottom, 0px)); }
  .anc-b-met h1 { font-size: 1.75rem; }
  .anc-b-met__choices { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; width: 100%; }
  .anc-b-met__choices:has(.anc-b-run > p:not(.anc-sr-only)) { grid-template-columns: minmax(0, 1fr); }
  .anc-b-met .anc-b-run .anc-button, .anc-b-met .anc-button { height: 58px; padding: 0 6px; font-size: 1.12rem; }
  .anc-b-met .anc-b-run__away { display: inline; }
  .anc-b-met__cost { font-size: 0.94rem; }

  /* Two rows that face each other: theirs behind, yours in front, next to your cards. The painting comes so close that its ground begins behind them: nobody stands in the air. */
  .anc-b-arena { --row: 51cqh; --side: min(33.333cqw, 150px); --bars: 8px; grid-row: 2; }
  .anc-b-arena:has(.anc-b-figure--boss) { --bars: 30px; }
  /* A third of the width each. On a low phone they are smaller, so that heads stay under the bars. */
  .anc-b-figure { --fighter: min(33cqw, 100cqh - var(--row) - 24px - var(--bars), 150px); --scale: calc(var(--anc-even, 1) * var(--anc-boss-scale, 1)); }
  /* In this little room every class is as tall as the others, by how tall its body is painted. */
  .anc-b-figure--gravorn { --anc-even: 0.96; }
  .anc-b-figure--briaroth { --anc-even: 1.15; }
  .anc-b-figure--emberoth { --anc-even: 1.08; }
  .anc-b-figure--noctharn { --anc-even: 1.05; }
  .anc-b-figure--thalune { --anc-even: 1.12; }
  .anc-b-figure--zephyrn { --anc-even: 1.25; }
  .anc-b-figure--wanderyn { --anc-even: 1.3; }
  /* --at is how many places a creature stands from the middle of its row. */
  .anc-b-team > .anc-b-figure.anc-b-figure { --at: 0; --up: 38px; left: calc(50cqw + var(--at) * var(--side) - var(--fighter) / 2); right: auto; z-index: 3; }
  .anc-b-team--wild > .anc-b-figure.anc-b-figure { --up: var(--row); z-index: 2; }
  .anc-b-team[data-team-size="2"] > .anc-b-figure[data-slot="0"] { --at: -0.5; }
  .anc-b-team[data-team-size="2"] > .anc-b-figure[data-slot="1"] { --at: 0.5; }
  .anc-b-team[data-team-size="3"] > .anc-b-figure[data-slot="0"] { --at: -1; }
  .anc-b-team[data-team-size="3"] > .anc-b-figure[data-slot="2"] { --at: 1; }
  /* The boss stands in the middle, between its two helpers, with its name over its bars. */
  .anc-b-team[data-team-size="3"] > .anc-b-figure--boss[data-slot="0"] { --at: 0; --anc-boss-scale: 1.2; --fighter: min(33cqw, (100cqh - var(--row) - 24px - var(--bars)) / 1.2, 150px); }
  .anc-b-team[data-team-size="3"] > .anc-b-figure--boss ~ .anc-b-figure[data-slot="1"] { --at: -1; }
  .anc-b-figure__ring { left: 6%; width: 88%; }
  /* All bars of a side are in one line: theirs along the top of the painting, yours along the bottom. */
  .anc-b-figure .anc-b-plate { bottom: -32px; gap: 3px; width: calc(var(--side) - 16px); }
  .anc-b-figure--wild .anc-b-plate { bottom: auto; top: calc(var(--fighter) + var(--row) - 100cqh + var(--bars)); }
  .anc-b-hp { height: 16px; padding: 1.5px; box-shadow: 0 0 0 1.5px var(--anc-rim-dark); }
  .anc-b-hp > b { font-size: 0.8rem; }
  .anc-b-mana { gap: 1px; width: calc(100% - 10px); height: 8px; margin-top: -4px; padding: 1.5px 2px; box-shadow: 0 0 0 1.5px var(--anc-rim-dark); }
  .anc-b-mana > b { font-size: 1.06rem; }
  .anc-b-plate__boss { position: absolute; left: 50%; bottom: calc(100% + 3px); width: max-content; max-width: calc(100cqw - 16px); gap: 5px; transform: translateX(-50%); font-size: 0.94rem; }
  /* Effects stand on the creature's side of its bars, in a second line when there are many. */
  .anc-b-effects, .anc-b-figure--wild .anc-b-effects { left: 50%; right: auto; bottom: calc(100% + 5px); flex-flow: row wrap-reverse; gap: 5px; width: 112px; transform: translateX(-50%); }
  .anc-b-figure--wild .anc-b-effects { top: calc(100% + 6px); bottom: auto; flex-wrap: wrap; }
  .anc-b-effect { width: 24px; height: 24px; }
  .anc-b-effect svg { width: 15px; height: 15px; }
  .anc-b-effect > i { right: -4px; bottom: -4px; min-width: 14px; font-size: 0.75rem; line-height: 14px; }

  .anc-b-deck { grid-row: 3; justify-items: stretch; gap: 12px; padding: 8px 12px calc(12px + env(safe-area-inset-bottom, 0px)); background: var(--anc-wood), linear-gradient(#4A2F1D, #24160D); box-shadow: 0 -2px 0 var(--anc-color-sunlight-deep), 0 -5px 10px rgba(0, 0, 0, 0.45); }
  /* One thin line: whose turn it is, and the two small buttons. All other height is for the cards. */
  .anc-b-shell { --card-tall: clamp(84px, 20dvh - 28px, 160px); }
  .anc-b-whose { display: block; align-self: center; width: calc(100% - 202px); height: 36px; overflow: hidden; color: var(--anc-color-gold-bright); font: 800 1rem/36px var(--anc-font-heading); text-overflow: ellipsis; white-space: nowrap; }
  .anc-b-deck--waiting .anc-b-whose { width: 100%; }
  .anc-b-deck--waiting .anc-b-say { width: 1px; height: 1px; margin: 0; padding: 0; overflow: hidden; clip-path: inset(50%); }
  /* What a picked skill does comes up between the two teams, and only then. It takes no press. */
  .anc-b-deck .anc-b-say--picked { z-index: 30; left: 12px; right: 12px; bottom: calc(100% + (100dvh - 152px - 2 * var(--card-tall)) * 0.51 - 84px); display: block; margin: 0; padding: 7px 14px 9px; border-radius: 16px; background: rgba(28, 16, 9, 0.92); box-shadow: 0 0 0 2px #D9A13F, 0 6px 14px rgba(0, 0, 0, 0.5); font-size: 0.94rem; text-align: center; pointer-events: none; }
  .anc-b-say h2 { font-size: 1.06rem; }
  .anc-b-say--picked p { display: block; line-height: 1.28; }
  .anc-b-say--picked p > span { display: inline; }
  /* The skill told in its own words is with the creature, a press away. Here are the numbers. */
  .anc-b-say--picked .anc-b-say__own { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .anc-b-say--picked strong { color: var(--anc-color-gold-bright); }
  /* Four cards, two by two. The two small buttons are up beside whose turn it is. */
  .anc-b-hand { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .anc-b-hand > .anc-slot:first-child { grid-column-start: auto; }
  .anc-b-acts { position: absolute; right: 2px; bottom: calc(100% + 16px); grid-template-columns: repeat(2, 94px); gap: 8px; width: auto; min-height: 0; }
  .anc-b-act.anc-button { position: relative; gap: 4px; height: 34px; padding: 0 4px; font-size: 0.82rem; }
  .anc-b-act.anc-button::after { content: ""; position: absolute; inset: -5px -4px; }
  .anc-b-rest__gives { gap: 4px; }
  .anc-b-rest__gives::before { width: 18px; height: 21px; }
  .anc-b-hand .anc-slot { width: auto; height: auto; touch-action: manipulation; }
  .anc-b-hand .anc-slot--read { transform: none; }
  /* Three stand side by side here, so a sign is no wider than its own creature's place. On your side what the creature carries is right under it and says why. */
  .anc-b-wasted { bottom: 4%; max-width: 30cqw; padding: 3px 5px 4px; font-size: 0.74rem; line-height: 1.15; }
  .anc-b-figure--player .anc-b-wasted { bottom: 27%; }
  .anc-b-figure--player .anc-b-wasted b ~ span { display: none; }
  /* The painting is the whole card. The name and the numbers stand on it, each on one line. */
  .anc-b-hand .anc-mini { padding: 0; overflow: visible; }
  .anc-b-hand .anc-mini img, .anc-b-hand .anc-mini__none { height: var(--card-tall); aspect-ratio: auto; border-radius: 14px; }
  .anc-b-hand .anc-mini::before { content: ""; position: absolute; z-index: 2; inset: auto 0 0; height: 66px; border-radius: 0 0 14px 14px; background: linear-gradient(transparent, rgba(24, 9, 6, 0.82) 48%, rgba(24, 9, 6, 0.94)); pointer-events: none; }
  .anc-b-hand .anc-mini__name { position: absolute; z-index: 4; left: 10px; right: 8px; bottom: 25px; display: block; height: auto; font-size: min(0.94rem, 8.4cqw); line-height: 1.2; text-align: left; white-space: nowrap; text-shadow: 0 1px 2px #000; }
  .anc-b-hand .anc-mini .anc-mini__name[data-long] { font-size: min(0.74rem, 6.9cqw); line-height: 1.5; }
  .anc-b-hand .anc-mini .anc-facts.anc-facts { position: absolute; z-index: 4; left: 9px; bottom: 5px; justify-content: start; gap: 0.6em; height: 19px; margin: 0; font-size: 0.9rem; text-shadow: 0 1px 2px #000; }
  .anc-b-hand .anc-mini .anc-facts.anc-facts > .anc-fact { display: inline-flex; }
  .anc-b-hand .anc-mini .anc-facts.anc-facts:has(> :nth-child(3)) { gap: 0.4em; font-size: min(0.9rem, 7.4cqw); }
  .anc-b-hand .anc-mini--ex .anc-mini__art { border-radius: 14px; }
  /* Up beside the crystal, clear of the numbers. */
  .anc-b-hand .anc-mini__ex { right: 30px; top: 0; bottom: auto; border-radius: 0 0 9px 9px; }

  /* On the ground between the two rows: nothing covers a bar there. */
  .anc-b-clock, .anc-b-missed, .anc-b-sudden, .anc-b-shell--going > .anc-b-modifier, .anc-b-shell--going > p[role="status"] { grid-area: 2 / 1 / 3 / 2; top: 49.5%; }
  .anc-b-clock { left: 8px; width: 50px; height: 50px; transform: none; border-width: 4px; }
  .anc-b-clock b { font-size: 1.12rem; }
  .anc-b-missed { top: calc(49.5% + 30px); padding: 1px 10px; font-size: 0.8rem; }
  .anc-b-shell--going .anc-b-run .anc-ask { position: fixed; left: 12px; right: 12px; top: calc(66px + env(safe-area-inset-top, 0px)); width: auto; }
  .anc-b-met__choices:has(.anc-ask) { grid-template-columns: minmax(0, 1fr); }

  .anc-b-look { padding: 16px 16px 18px; }
  .anc-b-look header { --anc-face: 58; gap: 14px; padding-right: 50px; }
  .anc-b-look header > div { width: 100%; }
  .anc-b-look h2 { padding: 0; font-size: 1.12rem; }
  .anc-b-look__effects { margin-top: 12px; font-size: 0.94rem; }
  .anc-b-look__cards { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; margin-top: 18px; }
  .anc-b-look__cards .anc-slot { display: grid; grid-template-columns: 74px minmax(0, 1fr); align-items: center; gap: 12px; width: auto; height: auto; cursor: default; }
  .anc-b-look__cards .anc-mini__name { display: none; }
  .anc-b-look__cards .anc-mini img, .anc-b-look__cards .anc-mini__none { height: 62px; aspect-ratio: auto; }
  .anc-b-look__cards .anc-tip { position: static; display: flex; gap: 2px; width: auto; margin: 0; padding: 0; background: none; box-shadow: none; font-size: 0.94rem; line-height: 1.3; opacity: 1; visibility: visible; }
  .anc-b-look__cards .anc-tip > b { font-size: 1rem; }

  .anc-b-shell--ended .anc-b-log { right: 14px; top: 12px; }
  .anc-b-shell--ended .anc-b-log__sheet { right: -7px; }
  .anc-b-end { padding: 14px 14px 34px; }
  .anc-b-end__box { gap: 10px; padding: 16px 14px 18px; }
  .anc-b-end h2 { font-size: 1.6rem; }
  .anc-b-end p { font-size: 0.94rem; }
  .anc-b-awards { gap: 7px 8px; }
  .anc-b-awards li { gap: 4px; width: 33px; }
  .anc-b-awards .anc-square { height: 33px; border-radius: 9px; }
  .anc-b-awards .anc-meter { height: 7px; }
  .anc-b-awards li[data-ex] { width: 72px; }
  .anc-b-awards li[data-ex] .anc-square { height: 72px; }
  .anc-cap { gap: 10px; }
  .anc-cap__lead { gap: 6px 14px; }
  .anc-cap__grid { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .anc-cap__one { grid-template-columns: 76px minmax(0, 1fr); gap: 8px 12px; padding: 10px 12px; }
  .anc-cap__one > .anc-fig { --anc-fig: 76; }
  .anc-cap__one h3 { font-size: 1rem; }
  .anc-cap-skills { grid-template-columns: repeat(4, 30px); margin-top: 5px; }
  .anc-cap-skills li { height: 30px; }
  .anc-cap__choices { gap: 9px; min-height: 68px; }
  .anc-cap__choice > .anc-button { height: 68px; border-radius: 16px; }
  .anc-cap__hint { font-size: 0.94rem; }
}
@media (max-width: 385px) { .anc-b-order li:nth-child(n + 4) { display: none; } }
@media (max-width: ${PHONE_MAX_WIDTH}) and (max-height: 700px) {
  /* Here the rows stand closer, so that everybody can be bigger. */
  .anc-b-arena { --row: 45cqh; }
}
@media (prefers-reduced-motion: reduce) { .anc-b-upright > i { animation: none; } .anc-b-figure--targetable .anc-b-figure__ring { animation: none; } .anc-b-hp > i, .anc-b-mana { transition: none; } .anc-b-mana > b { animation-name: anc-b-gain-still; } }
${fightMomentsCss}`;

export function FightScreenStyles() {
  return createElement("style", { "data-fight-screen": "", dangerouslySetInnerHTML: { __html: fightScreenCss } });
}
