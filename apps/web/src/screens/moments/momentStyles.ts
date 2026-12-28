import { createElement } from "react";
import { breakpoints } from "../../ui-kit";

// The styles of the big and small moments. Whatever moves does so over `--anc-lasts`, with transform and opacity only.
// Without the movement every rule here is a finished picture: that is what somebody sees who wants no motion.
const css = `
.anc-mo { --anc-mo-out: cubic-bezier(0.16, 1, 0.3, 1); color: var(--anc-color-parchment-light); }
.anc-mo__light { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; pointer-events: none; }
.anc-mo .anc-fig { pointer-events: none; }

/* ---------- medium and big: over the page ---------- */
.anc-mo--medium, .anc-mo--big { position: fixed; inset: 0; z-index: 80; display: grid; align-content: center; justify-items: center; gap: clamp(10px, 2.4vh, 26px); overflow: hidden; pointer-events: none; animation: anc-mo-layer var(--anc-lasts) linear both; }
.anc-mo[data-covers] { pointer-events: auto; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
.anc-mo[data-covers]::before { content: ""; position: absolute; inset: 0; background: radial-gradient(circle at 50% 44%, rgba(18, 11, 7, 0.86), rgba(18, 11, 7, 0.96) 75%); }
/* the page behind knows already who is in the egg */
.anc-mo[data-moment="hatch"]::before { background: rgba(18, 11, 7, 0.97); }
.anc-mo--medium > *, .anc-mo--big > * { position: relative; }
.anc-mo--medium > .anc-mo__light, .anc-mo--big > .anc-mo__light { position: absolute; }
/* a try lasts as long as the server needs, so it does not fade by the clock */
.anc-mo[data-moment="catch"] { animation: anc-mo-in 160ms ease-out both; }

.anc-mo__words { display: grid; gap: 4px; justify-items: center; max-width: min(92vw, 720px); text-align: center; animation: anc-mo-words var(--anc-lasts) var(--anc-mo-out) both; }
.anc-mo__words > strong { color: var(--anc-color-gold-bright); font: 800 clamp(2rem, 8.4vw, 3.6rem)/1.12 var(--anc-font-heading); text-shadow: 0 2px 0 var(--anc-rim-dark), 0 0 26px rgba(255, 194, 58, 0.6); overflow-wrap: anywhere; }
.anc-mo__words > span { font: 700 clamp(1.05rem, 4.2vw, 1.4rem)/1.3 var(--anc-font-body); text-shadow: 0 1px 3px var(--anc-rim-dark); }
.anc-mo__crown { width: clamp(84px, 13vh, 120px); overflow: visible; filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.6)) drop-shadow(0 0 18px rgba(255, 194, 58, 0.7)); animation: anc-mo-crown var(--anc-lasts) var(--anc-mo-out) both; }

.anc-mo__team { display: flex; justify-content: center; align-items: flex-end; }
.anc-mo__team .anc-fig { --anc-fig: 220; margin: 0 -22px; }
.anc-mo__team .anc-fig { animation: anc-mo-rise var(--anc-lasts) var(--anc-mo-out) both; }
.anc-mo__team .anc-fig:nth-child(2) { z-index: 1; animation-name: anc-mo-rise-2; }
.anc-mo__team .anc-fig:nth-child(3) { animation-name: anc-mo-rise-3; }

/* the tension, and the answer */
.anc-mo__catch .anc-fig { --anc-fig: 300; }
.anc-mo__catch[data-state="waiting"] .anc-fig { animation: anc-mo-heart 700ms ease-in-out infinite; }
.anc-mo__catch[data-state="caught"] .anc-fig { animation: anc-mo-pop 620ms var(--anc-mo-out) both; }
.anc-mo__catch[data-state="away"] .anc-fig { opacity: 0.35; animation: anc-mo-gone var(--anc-lasts) ease-in both; }
.anc-mo[data-moment="catch"] [role="status"] { display: grid; min-height: clamp(76px, 15vw, 104px); }
.anc-mo[data-moment="catch"] .anc-mo__words { animation: anc-mo-say 380ms var(--anc-mo-out) both; }

/* the egg: three cracks, then two halves, and who was in it */
.anc-mo__nest { display: grid; place-items: center; }
.anc-mo__nest > * { grid-area: 1 / 1; }
.anc-mo__nest .anc-fig { --anc-fig: 330; animation: anc-mo-hatched var(--anc-lasts) var(--anc-mo-out) both; }
.anc-mo__egg { position: relative; width: clamp(150px, 26vh, 220px); aspect-ratio: 100 / 112; opacity: 0; animation: anc-mo-egg var(--anc-lasts) ease-in-out both; }
.anc-mo__shell, .anc-mo__cracks { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.anc-mo__shell--top { animation: anc-mo-shell-top var(--anc-lasts) ease-out both; }
.anc-mo__shell--bottom { animation: anc-mo-shell-bottom var(--anc-lasts) ease-out both; }
.anc-mo__shell--whole { animation: anc-mo-cracks var(--anc-lasts) step-end both; }
.anc-mo__cracks { filter: drop-shadow(0 0 5px var(--anc-color-sunlight)); animation: anc-mo-cracks var(--anc-lasts) linear both; }
.anc-mo__cracks path { fill: none; stroke: var(--anc-color-gold-bright); stroke-width: 1.8; stroke-linejoin: round; animation: anc-mo-crack-1 var(--anc-lasts) linear both; }
.anc-mo__cracks path:nth-child(2) { animation-name: anc-mo-crack-2; }
.anc-mo__cracks path:nth-child(3) { animation-name: anc-mo-crack-3; }

/* a skill turns to gold */
.anc-mo__card { position: relative; width: clamp(180px, 52vw, 260px); aspect-ratio: 1; animation: anc-mo-card var(--anc-lasts) var(--anc-mo-out) both; }
.anc-mo .anc-square { --anc-gem-size: 18px; cursor: inherit; }
.anc-mo__card .anc-square { position: absolute; inset: 0; border-radius: 30px; }
.anc-mo__card .anc-mo__gold { animation: anc-mo-gold var(--anc-lasts) ease-out both; }
.anc-mo__card .anc-square--ex { box-shadow: 0 0 0 6px var(--anc-color-gold-bright), 0 0 0 9px var(--anc-color-sunlight-deep), 0 0 60px var(--anc-color-sunlight); }
.anc-mo__card .anc-square--ex::after { padding: 2px 18px; border-radius: 18px 0 30px 0; font-size: 1.9rem; }

/* the picture itself stands still here: all of it is bright enough */
.anc-mo__card .anc-square img { animation: none; }

/* the boss: it stands in its embers and goes dark */
.anc-mo__boss { display: grid; animation: anc-mo-boss var(--anc-lasts) ease-out both; }
.anc-mo__boss .anc-fig { --anc-fig: 360; grid-area: 1 / 1; }
.anc-mo__boss .anc-mo__dark { filter: brightness(0.3) saturate(0.6); animation: anc-mo-dark var(--anc-lasts) linear both; }

/* what opens: its painting in a gate of gold */
.anc-mo__gate { width: min(80vw, 480px); aspect-ratio: 16 / 10; padding: 7px; border-radius: 50% 50% 22px 22px / 62% 62% 22px 22px; background: var(--anc-gold); box-shadow: 0 0 0 3px var(--anc-rim-dark), 0 0 70px rgba(255, 194, 58, 0.55); animation: anc-mo-gate var(--anc-lasts) var(--anc-mo-out) both; }
.anc-mo__gate > img { display: block; width: 100%; height: 100%; border-radius: inherit; object-fit: cover; }
.anc-mo__sign { width: clamp(150px, 26vh, 210px); filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.6)); animation: anc-mo-gate var(--anc-lasts) var(--anc-mo-out) both; }
.anc-mo__sign > svg { display: block; width: 100%; }
.anc-mo__sign > .anc-square { aspect-ratio: 1; height: auto; border-radius: 30px; background: radial-gradient(circle at 50% 35%, var(--anc-color-timber), var(--anc-rim-dark)); color: var(--anc-color-gold-bright); font: 800 6.4rem/1 var(--anc-font-heading); }
.anc-mo[data-moment="champion"] .anc-mo__crown { width: clamp(170px, 30vh, 250px); }

/* ---------- small: a sign at the top that lets everything through ---------- */
.anc-mo--small { position: fixed; z-index: 85; left: 50%; top: calc(74px + env(safe-area-inset-top, 0px)); display: flex; align-items: center; gap: 14px; width: max-content; max-width: calc(100vw - 32px); padding: 9px 24px 9px 11px; border-radius: 22px; background: var(--anc-wood), linear-gradient(var(--anc-color-timber), var(--anc-color-timber-dark)); box-shadow: inset 0 1px 0 rgba(255, 226, 170, 0.3), 0 0 0 2px var(--anc-rim-dark), 0 0 0 4px var(--anc-rim-gold), 0 0 34px rgba(255, 194, 58, 0.55), 0 12px 22px rgba(0, 0, 0, 0.5); transform: translateX(-50%); pointer-events: none; animation: anc-mo-sign var(--anc-lasts) var(--anc-mo-out) both; }
/* In a fight it stands under the order of the turns, and under the sign of a move that is played already. */
@media (min-width: ${breakpoints.tablet}px) { :root:has(.anc-b-shell--going) .anc-mo--small { top: 140px; } }
:root:has(.anc-b-call) .anc-mo--small { top: calc(144px + env(safe-area-inset-top, 0px)); }
@media (min-width: ${breakpoints.tablet}px) { :root:has(.anc-b-call) .anc-mo--small { top: 232px; } }
/* A question that has to be answered is not covered. */
:root:has(.anc-b-run .anc-ask) .anc-mo--small { visibility: hidden; }
.anc-mo__say { display: grid; min-width: 0; }
.anc-mo__say > small { font: 700 0.95rem/1.2 var(--anc-font-body); }
.anc-mo__say > b { color: var(--anc-color-gold-bright); font: 800 1.35rem/1.2 var(--anc-font-heading); text-shadow: 0 1px 0 var(--anc-rim-dark); overflow-wrap: anywhere; }
.anc-mo__cards { display: flex; flex: none; }
.anc-mo--small .anc-square { --anc-gem-size: 9px; flex: none; width: 54px; height: 54px; border-radius: 14px; }
.anc-mo__cards .anc-square + .anc-square { margin-left: -20px; }

@keyframes anc-mo-in { from { opacity: 0; } }
@keyframes anc-mo-layer { 0% { opacity: 0; } 5%, 90% { opacity: 1; } 100% { opacity: 0; } }
@keyframes anc-mo-sign { 0% { opacity: 0; transform: translate(-50%, -26px) scale(0.92); } 14%, 84% { opacity: 1; transform: translateX(-50%); } 100% { opacity: 0; transform: translate(-50%, -12px); } }
@keyframes anc-mo-words { 0%, 12% { opacity: 0; transform: translateY(18px); } 26%, 100% { opacity: 1; transform: none; } }
@keyframes anc-mo-say { from { opacity: 0; transform: translateY(14px) scale(0.94); } }
@keyframes anc-mo-crown { 0%, 8% { opacity: 0; transform: translateY(-46px) scale(1.5); } 22%, 100% { opacity: 1; transform: none; } }
@keyframes anc-mo-rise { 0% { opacity: 0; transform: translateY(34px) scale(0.92); } 18%, 100% { opacity: 1; transform: none; } }
@keyframes anc-mo-rise-2 { 0%, 4% { opacity: 0; transform: translateY(34px) scale(0.92); } 22%, 100% { opacity: 1; transform: none; } }
@keyframes anc-mo-rise-3 { 0%, 8% { opacity: 0; transform: translateY(34px) scale(0.92); } 26%, 100% { opacity: 1; transform: none; } }
@keyframes anc-mo-heart { 0%, 100% { transform: none; } 18% { transform: scale(1.045); } 36% { transform: scale(1.005); } 50% { transform: scale(1.03); } }
@keyframes anc-mo-pop { 0% { transform: scale(0.86); } 45% { transform: scale(1.07); } 100% { transform: none; } }
@keyframes anc-mo-gone { 0% { opacity: 1; transform: none; } 55%, 100% { opacity: 0; transform: translateX(34vw) scale(0.86); } }
@keyframes anc-mo-egg { 0% { opacity: 0; transform: scale(0.8); } 7% { opacity: 1; transform: none; } 11% { transform: rotate(0); } 13% { transform: rotate(-5deg); } 16% { transform: rotate(4deg); } 19%, 27% { transform: rotate(0); } 29% { transform: rotate(6deg); } 32% { transform: rotate(-6deg); } 35% { transform: rotate(4deg); } 38% { transform: rotate(-3deg); } 45% { opacity: 1; transform: scale(1.08); } 62%, 100% { opacity: 0; transform: scale(1.08); } }
@keyframes anc-mo-shell-top { 0%, 45% { transform: none; } 62%, 100% { transform: translate(26%, -78%) rotate(38deg); } }
@keyframes anc-mo-shell-bottom { 0%, 45% { transform: none; } 62%, 100% { transform: translate(-10%, 34%) rotate(-12deg); } }
@keyframes anc-mo-cracks { 0%, 45% { opacity: 1; } 47%, 100% { opacity: 0; } }
@keyframes anc-mo-crack-1 { 0%, 11% { opacity: 0; } 13%, 100% { opacity: 1; } }
@keyframes anc-mo-crack-2 { 0%, 27% { opacity: 0; } 29%, 100% { opacity: 1; } }
@keyframes anc-mo-crack-3 { 0%, 34% { opacity: 0; } 36%, 100% { opacity: 1; } }
@keyframes anc-mo-hatched { 0%, 45% { opacity: 0; transform: scale(0.55); } 50% { opacity: 1; } 60%, 100% { opacity: 1; transform: none; } }
@keyframes anc-mo-card { 0% { opacity: 0; transform: scale(0.8); } 12% { opacity: 1; transform: scale(0.94); } 20% { transform: scale(0.9); } 30% { transform: scale(1.08); } 44%, 100% { transform: none; } }
@keyframes anc-mo-gold { 0%, 19% { opacity: 0; } 25%, 100% { opacity: 1; } }
@keyframes anc-mo-boss { 0% { opacity: 0; transform: scale(1.12); } 8% { opacity: 1; } 30% { transform: scale(1.06); } 34%, 100% { opacity: 1; transform: none; } }
@keyframes anc-mo-dark { 0%, 26% { opacity: 0; } 36%, 100% { opacity: 1; } }
@keyframes anc-mo-gate { 0% { opacity: 0; transform: scale(0.72); } 24%, 100% { opacity: 1; transform: none; } }
.anc-mo[data-moment="hatch"] .anc-mo__words { animation-name: anc-mo-words-late; }
.anc-mo[data-moment="ex"] .anc-mo__words, .anc-mo[data-moment="boss"] .anc-mo__words, .anc-mo[data-moment="boss"] .anc-mo__crown { animation-name: anc-mo-words-after; }
@keyframes anc-mo-words-late { 0%, 52% { opacity: 0; transform: translateY(18px); } 64%, 100% { opacity: 1; transform: none; } }
@keyframes anc-mo-words-after { 0%, 27% { opacity: 0; transform: translateY(18px); } 40%, 100% { opacity: 1; transform: none; } }

@media (min-width: ${breakpoints.tablet}px) {
  .anc-mo__team .anc-fig { --anc-fig: 330; margin: 0 -16px; }
  .anc-mo__catch .anc-fig { --anc-fig: 400; }
  .anc-mo__nest .anc-fig { --anc-fig: 430; }
  .anc-mo__boss .anc-fig { --anc-fig: 480; }
}
@media (max-width: ${breakpoints.tablet - 1}px) {
  .anc-mo__team .anc-fig { --anc-fig: 158; margin: 0 -20px; }
}
@media (max-height: 560px) {
  .anc-mo__team .anc-fig, .anc-mo__catch .anc-fig, .anc-mo__nest .anc-fig, .anc-mo__boss .anc-fig { --anc-fig: 180; }
  .anc-mo__card { width: 150px; }
  .anc-mo__gate { width: 240px; }
}
@media (prefers-reduced-motion: reduce) { .anc-mo, .anc-mo * { animation: none !important; } }
`;

/** The styles of the moments. Fixed text made of design tokens. */
export function MomentStyles() {
  return createElement("style", { "data-ancestra-moments": "", dangerouslySetInnerHTML: { __html: css } });
}
