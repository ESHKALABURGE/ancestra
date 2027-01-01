// The pieces every page with creatures and skills shares: a figure, a face, dots, stats, a small card, a card
// that can be read, and the tip that opens when it is pointed at.
import { PHONE_MAX_WIDTH } from "./styles";
import { breakpoints } from "./tokens";
import { picture } from "./pictures";

export const creatureLookCss = `
:root { --anc-crystal: url("${picture("/assets/ui/mana-crystal.svg")}"); }
/* ---------- a creature ---------- */
.anc-fig { width: calc(var(--anc-fig, 200) * 1px); height: calc(var(--anc-fig, 200) * 1px); }
.anc-fig > .anc-creature-sprite { transform: scale(calc(var(--anc-fig, 200) / 384)); transform-origin: 0 0; }
.anc-face { position: relative; display: block; flex: none; width: calc(var(--anc-face, 60) * 1px); height: calc(var(--anc-face, 60) * 1px); overflow: hidden; border-radius: 50%; background: radial-gradient(circle at 50% 30%, #F3DBA6, #B98A4C 75%); box-shadow: inset 0 0 0 2px #A0713A; }
.anc-face__fig { --anc-fig: calc(var(--anc-face, 60) * 1.95); position: absolute; left: calc((0.5 - var(--anc-face-x) * 1.95) * var(--anc-face, 60) * 1px); top: calc((0.5 - var(--anc-face-y) * 1.95) * var(--anc-face, 60) * 1px); pointer-events: none; }
.anc-face--none { background: rgba(26, 15, 8, 0.6); box-shadow: inset 0 0 0 2px rgba(217, 161, 63, 0.53); }
.anc-facebtn .anc-face--none::after { content: "+"; position: absolute; inset: 0; display: grid; place-items: center; color: rgba(255, 211, 90, 0.8); font: 700 calc(var(--anc-face, 60) * 0.4px)/1 var(--anc-font-body); }
.anc-face > b { position: absolute; left: 50%; bottom: 2px; min-width: 20px; padding: 0 6px; transform: translateX(-50%); border-radius: 9px; background: rgba(36, 21, 12, 0.9); color: #FFE17D; font: 800 0.88rem/1.4 var(--anc-font-body); text-align: center; }
.anc-dots { display: inline-flex; gap: 4px; vertical-align: middle; }
.anc-dots i { width: 14px; height: 14px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--anc-line); }
.anc-dots i[data-lit] { background: radial-gradient(circle at 35% 30%, #FFE9A0, #D99A2B 60%, #8A5512); box-shadow: none; }
.anc-classline { display: inline-flex; align-items: center; gap: 10px; font-weight: 700; white-space: nowrap; }
.anc-stats { display: flex; gap: 22px; margin: 0; }
.anc-stats > div { display: flex; align-items: center; gap: 7px; }
.anc-stats dd { margin: 0; font-size: 1.45rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.anc-stats dt { color: var(--anc-quiet); font-weight: 600; }

/* ---------- what a skill does, what it costs, and a small card ---------- */
/* One line, never wrapped and always as high, also without anything in it. Its size follows the text around it. */
.anc-facts { display: flex; align-items: center; gap: 0.5em; height: 1.35em; font: 800 1.06rem/1 var(--anc-font-body); font-variant-numeric: tabular-nums; white-space: nowrap; }
.anc-fact { display: inline-flex; align-items: center; gap: 0.15em; }
.anc-fact > svg { flex: none; width: 1.1em; height: 1.1em; }
.anc-fact > b { font: inherit; }
.anc-fact > i { font-style: normal; font-size: 0.62em; }
/* A number that something on the creature changes for now: a color, and an arrow that says it without color. */
.anc-if { color: var(--anc-win); }
.anc-fact--up > b, .anc-fact--up > i { color: #7CF26B; }
.anc-fact--down > b, .anc-fact--down > i { color: #FF9A8C; }
.anc-skill-card--plain .anc-fact--up > :is(b, i) { color: #1D6A17; }
.anc-skill-card--plain .anc-fact--down > :is(b, i) { color: #A3241A; }
.anc-fact--fresh { animation: anc-fact-fresh 420ms ease-out; }
@keyframes anc-fact-fresh { 40% { transform: scale(1.25); } }
.anc-cause { color: var(--anc-good); font-weight: 700; }
.anc-cause--less { color: var(--anc-bad); }
.anc-cause > i { font-style: normal; font-size: 0.8em; }
/* what a skill costs: the crystal, the one big shape on a card. Its size is in one place; the number follows it. */
.anc-mana { position: absolute; z-index: 9; right: -13px; top: -17px; display: grid; place-items: center; width: var(--anc-mana, 50px); aspect-ratio: 100 / 116; container-type: size; background: var(--anc-crystal) center / contain no-repeat; filter: drop-shadow(0 4px 4px rgba(0, 0, 0, 0.6)); pointer-events: none; }
.anc-mana > b { color: var(--anc-color-white); font: 800 47cqw/1 var(--anc-font-body); font-variant-numeric: tabular-nums; text-shadow: 0 0 3px #04142E, 0 2px 2px #04142E, 0 0 6px #04142E; }
.anc-mana > b[data-long] { font-size: 40cqw; }
/* On whom a skill lands: one dot or three, red for enemies and green for its own side. */
/* in the corner: the gems of a rare skill stand in the middle */
.anc-aim { position: absolute; z-index: 9; left: 12px; bottom: -9px; display: flex; gap: 3px; padding: 5px; border-radius: 99px; background: rgba(28, 13, 9, 0.88); box-shadow: 0 0 0 1.5px #D9A13F; pointer-events: none; }
.anc-aim > i { width: 9px; height: 9px; border-radius: 50%; background: #FF6B52; }
.anc-aim:is([data-aim="oneAlly"], [data-aim="allAllies"], [data-aim="self"]) > i { background: #7ED957; }
.anc-mini .anc-aim { left: 8px; top: 8px; bottom: auto; transform: none; gap: 2px; padding: 3.5px; }
.anc-mini .anc-aim > i { width: 7px; height: 7px; }
.anc-mini .anc-mana { --anc-mana: 32px; right: -4px; top: -13px; }
.anc-mini { --anc-gem-size: 9px; position: relative; display: block; width: 100%; padding: 5px; border-radius: 14px; background: #3A1410; box-shadow: 0 0 0 2px var(--anc-color-ink); color: #FFF4E2; container-type: inline-size; }
.anc-mini__art { position: relative; display: block; }
.anc-mini img, .anc-mini__none { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 10px; }
.anc-mini__none { display: grid; place-items: center; background: var(--anc-hole); color: var(--anc-line); font: 800 1.5rem/1 var(--anc-font-heading); }
.anc-mini__name { display: grid; place-items: center; height: var(--anc-mini-name, 34px); font: 800 0.82rem/1.1 var(--anc-font-body); text-align: center; overflow-wrap: anywhere; }
.anc-mini .anc-mini__name[data-long] { font-size: 0.68rem; line-height: 1.04; letter-spacing: -0.03em; }
/* The numbers give way to a narrow card, and three of them to each other. */
.anc-mini .anc-facts { justify-content: center; height: 19px; margin: 0 -4px; font-size: min(0.88rem, 12.6cqw); }
.anc-mini .anc-facts:has(> :nth-child(3)) { gap: 0.3em; font-size: min(0.88rem, 10cqw); }
/* The arrows of numbers that are changed for now need room too. */
.anc-mini .anc-facts:has(> :nth-child(2)):has(i) { font-size: min(0.88rem, 11.6cqw); }
.anc-mini .anc-facts:has(> :nth-child(3)):has(i) { gap: 0.25em; font-size: min(0.88rem, 8.6cqw); }
/* Five next to each other on a phone: two fit, on the narrowest one. The words below the row say the rest. */
@container (max-width: 84px) {
  .anc-mini .anc-facts, .anc-mini .anc-facts:has(> :nth-child(3)) { gap: 0.3em; font-size: min(0.7rem, 19.4cqw); }
  .anc-mini .anc-facts:has(> :nth-child(2)) { gap: 0.15em; font-size: min(0.7rem, 18cqw); }
  .anc-mini .anc-fact { gap: 0.05em; }
  .anc-mini .anc-fact > svg { width: 0.9em; height: 0.9em; }
  .anc-mini .anc-fact:nth-child(n + 3) { display: none; }
}
/* Where such a row has the room, on the Team page and with a new creature, two numbers stand under each other, large enough to read. */
@container (max-width: 84px) {
  :is(.anc-slots, .anc-sr-hand) .anc-mini .anc-facts, :is(.anc-slots, .anc-sr-hand) .anc-mini .anc-facts:has(> :nth-child(n + 2)) { flex-direction: column; justify-content: start; gap: 2px; height: 33px; font-size: 0.82rem; line-height: 1.15; }
}
@container (max-width: 50px) {
  .anc-mini .anc-facts, .anc-mini .anc-facts:has(> :nth-child(3)) { font-size: 0.7rem; }
  .anc-mini .anc-fact:nth-child(n + 2) { display: none; }
  :is(.anc-slots, .anc-sr-hand) .anc-mini .anc-fact:nth-child(2) { display: flex; }
  .anc-mini .anc-mini__name { margin: 0 -4px; font-size: 0.75rem; letter-spacing: -0.03em; }
}
.anc-mini__ex { position: absolute; z-index: 4; right: 0; bottom: 0; padding: 0 6px; border-radius: 9px 0 9px 0; background: var(--anc-gold); color: #3A2010; font: 800 0.75rem/1.5 var(--anc-font-heading); }
.anc-mini--ex { box-shadow: 0 0 0 3px #FFE17D, 0 0 12px #FFC23A; }
.anc-mini--ex .anc-mini__art { overflow: hidden; border-radius: 10px; }
.anc-mini--ex img { animation: anc-ex-breathe 1.8s ease-in-out infinite alternate; }
.anc-minibtn, .anc-slot, .anc-facebtn, .anc-strip { padding: 0; border: 0; background: none; color: inherit; font-family: inherit; cursor: pointer; }
.anc-minibtn--on .anc-mini, .anc-slot--read .anc-mini { box-shadow: 0 0 0 3px var(--anc-color-sunlight), 0 0 14px #FFAB2E; }
.anc-minibtn:focus-visible, .anc-slot:focus-visible, .anc-facebtn:focus-visible, .anc-strip:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 4px; border-radius: 18px; }
.anc-facebtn:focus-visible { border-radius: 50%; }

/* Small pictures with a dark outline, where they lie on a panel and not on a card. */
.anc-stats svg, .anc-classline > svg, .anc-skillpage__words .anc-fact > svg { filter: var(--anc-icon-rim); }

/* ---------- a tip: read it by pointing ---------- */
.anc-tip { position: absolute; z-index: 60; display: flex; flex-direction: column; gap: 5px; width: 330px; padding: 14px 18px; border-radius: 16px; background: var(--anc-grain), var(--anc-paper); background-blend-mode: var(--anc-grain-mix); box-shadow: 0 0 0 2px var(--anc-rim-gold), 0 0 0 5px var(--anc-rim), 0 14px 26px rgba(0, 0, 0, 0.7); color: var(--anc-text); font: 600 1.06rem/1.35 var(--anc-font-body); text-align: left; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity 120ms; }
.anc-tip > b { color: var(--anc-heading); font: 800 1.2rem/1.25 var(--anc-font-heading); }

.anc-slot { --anc-gem-size: 14px; position: relative; width: 192px; height: 262px; transition: transform 160ms var(--anc-soft-ease); }
.anc-slot__card { position: absolute; inset: 0; pointer-events: none; }
.anc-slot__mini { display: none; }

.anc-slot .anc-skill-card { width: 100%; height: 100%; max-height: none; padding: 6px; border-radius: 18px; }
.anc-slot .anc-skill-card__inner { height: 100%; }
.anc-slot .anc-skill-card__header { height: 34px; padding: 2px 36px 2px 10px; border-radius: 12px; }
.anc-slot .anc-skill-card__name { display: -webkit-box; font-size: 0.82rem; line-height: 1.12; white-space: normal; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.anc-slot .anc-skill-card__name[data-long] { font-size: 0.72rem; line-height: 1.1; letter-spacing: -0.01em; }
/* The crystal stands where the class emblem was: the class is the color of the card. */
.anc-slot .anc-skill-card__slot, .anc-slot .anc-skill-card__emblem, .anc-slot .anc-skill-card__art-emblem { display: none; }
.anc-slot .anc-skill-card__art { aspect-ratio: 180 / 102; border-radius: 12px; }
.anc-slot .anc-skill-card__body { flex: 1 1 auto; justify-content: flex-start; container-type: inline-size; }
.anc-slot .anc-skill-card .anc-facts { font-size: min(1.06rem, 11.5cqw); }
.anc-slot .anc-skill-card .anc-facts:has(> :nth-child(3)) { gap: 0.35em; font-size: min(1.06rem, 9.4cqw); }
.anc-slot .anc-skill-card .anc-facts:has(> :nth-child(3)):has(i) { gap: 0.3em; font-size: min(1.06rem, 8cqw); }
.anc-slot .anc-skill-card__desc { font-size: 0.86rem; line-height: 1.22; }
.anc-slot .anc-tip { left: 50%; bottom: calc(100% + 24px); margin-left: -165px; }
/* one skill as a small picture */
@keyframes anc-ex-breathe { from { transform: scale(1); filter: brightness(1); } to { transform: scale(1.14); filter: brightness(1.4); } }
.anc-square { --anc-gem-size: 12px; position: relative; display: grid; place-items: center; width: 100%; height: 100%; padding: 0; border: 0; border-radius: 18px; background: #3A1410; color: #FFF4E2; font: 700 0.82rem/1.15 var(--anc-font-body); cursor: pointer; transition: opacity 150ms; }
.anc-square__art { display: grid; place-items: center; width: 100%; height: 100%; overflow: hidden; border-radius: inherit; }
.anc-square img { display: block; width: 100%; height: 100%; object-fit: cover; }
.anc-square--none { background: none; box-shadow: inset 0 0 0 2px var(--anc-line), inset 0 4px 10px var(--anc-hollow); opacity: 0.6; cursor: default; }
/* only seen in a fight, on no creature of the player: the real picture, faded */
.anc-square--seen { background: none; box-shadow: inset 0 0 0 2px var(--anc-line); }
.anc-square--seen .anc-square__art { opacity: 0.4; filter: saturate(0.35); }
.anc-square--seen .anc-rarity { opacity: 0.6; }
/* not discovered: the "?" of a fight, carved into the page */
.anc-square--hidden { opacity: 1; box-shadow: inset 0 0 0 1.5px var(--anc-carved-line), inset 0 4px 10px var(--anc-hollow); color: var(--anc-carved); font: 800 1.5rem/1 var(--anc-font-heading); cursor: pointer; }
.anc-square--hidden .anc-tip { left: 50%; bottom: calc(100% + 12px); gap: 0; width: max-content; padding: 8px 14px; transform: translateX(-50%); font-size: 1rem; }
.anc-square--hidden .anc-tip > b { font-size: 1.06rem; }
.anc-square--hidden:nth-child(5n + 1) .anc-tip { left: 0; transform: none; }
.anc-square--hidden:nth-child(5n) .anc-tip { left: auto; right: 0; transform: none; }
.anc-square--hidden:focus-visible, .anc-square--hidden[data-asked] { z-index: 5; }
.anc-square--hidden:focus-visible .anc-tip, .anc-square--hidden[data-asked] .anc-tip { opacity: 1; visibility: visible; }
.anc-square--ex { box-shadow: 0 0 0 3px #FFE17D, 0 0 16px #FFC23A; }
.anc-square--ex img { animation: anc-ex-breathe 1.8s ease-in-out infinite alternate; }
.anc-square > .anc-mana { --anc-mana: 38px; right: -8px; top: -11px; }
.anc-square--ex::after { content: "EX"; position: absolute; z-index: 4; right: 0; bottom: 0; padding: 0 8px; border-radius: 10px 0 18px 0; background: var(--anc-gold); color: #3A2010; font: 800 0.88rem/1.45 var(--anc-font-heading); }
@media (prefers-reduced-motion: reduce) { .anc-square--ex img, .anc-mini--ex img { animation: none; } }
@media (hover: hover) and (min-width: ${breakpoints.tablet}px) {
  .anc-slot:hover .anc-tip, .anc-facebtn:hover .anc-tip { opacity: 1; visibility: visible; }
  .anc-square--hidden:hover { z-index: 5; }
  .anc-square--hidden:hover .anc-tip { opacity: 1; visibility: visible; }
  .anc-slot:hover { z-index: 5; transform: translateY(-8px); }
}
.anc-slot:focus-visible .anc-tip, .anc-facebtn:focus-visible .anc-tip { opacity: 1; visibility: visible; }

@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-square { --anc-gem-size: 8px; border-radius: 14px; }
  .anc-square--ex::after { padding: 0 5px; border-radius: 8px 0 14px 0; font-size: 0.75rem; }
  .anc-square > .anc-mana { --anc-mana: 28px; right: -5px; top: -9px; }
  .anc-tip { display: none; }
  .anc-square--hidden .anc-tip { display: flex; }
  .anc-square--hidden { font-size: 1.25rem; }
  .anc-slot__card { display: none; }
  .anc-slot__mini { display: block; }
  .anc-mini__name { font-size: 0.75rem; }
  /* The cards of a creature next to each other: a smaller crystal, so it never touches the next card. */
  :is(.anc-slots, .anc-skillpage__row, .anc-pv-reader__cards, .anc-sr-hand) .anc-mini .anc-mana { --anc-mana: 26px; right: -3px; top: -11px; }
}
@media (prefers-reduced-motion: reduce) { .anc-slot, .anc-tip { transition: none; } .anc-fact--fresh { animation: none; } }
`;
