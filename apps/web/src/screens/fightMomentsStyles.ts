// The moments around the moves of a fight (FightMoments.tsx) and its log in pictures (FightLog.tsx): who stands there
// before it, the sign that opens it, what a turn is about to do, and what happened. Part of fightScreenStyles.ts.
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

const WOOD = "var(--anc-wood), linear-gradient(var(--anc-rim-wood), var(--anc-rim))";
const FRAME = "0 0 0 2px var(--anc-rim-gold), 0 0 0 5px var(--anc-rim-dark), 0 10px 22px rgba(0, 0, 0, 0.55)";
const YOURS = "#4F8F45";
const THEIRS = "#C2452F";

export const fightMomentsCss = `
/* ---------- who stands there before the fight ---------- */
.anc-b-shell--met:has(.anc-b-wilds) .anc-b-met { align-self: stretch; grid-template: minmax(0, 1fr) / minmax(0, 1fr); padding-bottom: 40px; }
.anc-b-met:has(.anc-b-wilds) .anc-b-run .anc-button { height: 68px; font-size: 1.5rem; }
.anc-b-wilds { --big: 400; display: flex; align-items: flex-end; justify-content: center; align-self: end; min-height: 0; margin: 0; padding: 0; list-style: none; }
.anc-b-wilds[data-count="2"] { --big: 350; }
.anc-b-wilds[data-count="3"] { --big: 320; }
.anc-b-wilds li { position: relative; display: grid; justify-items: center; gap: 8px; margin: 0 -14px; animation: anc-b-met 520ms var(--anc-soft-ease) both; }
.anc-b-wilds li:nth-child(2) { animation-delay: 90ms; }
.anc-b-wilds li:nth-child(3) { animation-delay: 180ms; }
.anc-b-wilds li::before { content: ""; position: absolute; left: 12%; right: 12%; bottom: 26px; height: 34px; border-radius: 50%; background: radial-gradient(closest-side, rgba(10, 6, 4, 0.55), transparent); }
.anc-b-wilds li:has(> .anc-sr-only)::before { bottom: -4px; }
.anc-b-wilds .anc-fig { --anc-fig: calc(var(--big) * var(--anc-class-scale, 1) * 0.86); position: relative; display: block; filter: drop-shadow(0 6px 5px rgba(0, 0, 0, 0.5)); }
.anc-b-wilds b:not(.anc-sr-only) { position: relative; padding: 4px 18px; border-radius: 99px; background: ${WOOD}; box-shadow: 0 0 0 2px var(--anc-rim-gold), 0 0 0 4px var(--anc-rim-dark); color: var(--anc-color-gold-bright); font: 800 1.06rem/1.3 var(--anc-font-heading); }
@keyframes anc-b-met { from { opacity: 0; transform: translateX(60px); } }

/* ---------- how a fight opens ---------- */
.anc-b-open { position: absolute; inset: 0; z-index: 45; display: grid; place-items: center; padding-bottom: 12vh; background: rgba(13, 8, 6, 0.38); animation: anc-b-dim 200ms ease-out both; }
.anc-b-open__skip { position: absolute; inset: 0; width: 100%; border: 0; background: none; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.anc-b-open__sign { position: relative; display: grid; justify-items: center; gap: 12px; min-width: 380px; padding: 62px 40px 22px; border-radius: 26px; background: ${WOOD}; box-shadow: ${FRAME}; animation: anc-b-sign 420ms cubic-bezier(0.2, 1.2, 0.4, 1) 260ms both; }
.anc-b-open__sign h2 { margin: 0; color: var(--anc-color-gold-bright); font: 800 1.9rem/1.2 var(--anc-font-heading); text-align: center; text-shadow: 0 2px 0 var(--anc-color-ink); }
.anc-b-open__sign p { margin: -8px 0 0; color: var(--anc-color-parchment-light); font-weight: 700; }
.anc-b-open__first { --anc-face: 104; position: absolute; top: -56px; }
.anc-b-open__sign .anc-face { box-shadow: 0 0 0 4px ${YOURS}, 0 0 0 7px var(--anc-rim-dark), 0 4px 8px rgba(0, 0, 0, 0.5); }
.anc-b-open__sign[data-side="wild"] .anc-b-open__first .anc-face, .anc-b-open li[data-side="wild"] .anc-face { box-shadow: 0 0 0 4px ${THEIRS}, 0 0 0 7px var(--anc-rim-dark), 0 4px 8px rgba(0, 0, 0, 0.5); }
.anc-b-open ol { --anc-face: 46; display: flex; gap: 16px; margin: 0; padding: 8px 6px 4px; list-style: none; }
.anc-b-open li { animation: anc-b-next 260ms var(--anc-soft-ease) calc(560ms + var(--place) * 80ms) both; }
.anc-b-open li .anc-face, .anc-b-open li[data-side="wild"] .anc-face { box-shadow: 0 0 0 3px ${YOURS}, 0 0 0 5px var(--anc-rim-dark); }
.anc-b-open li[data-side="wild"] .anc-face { box-shadow: 0 0 0 3px ${THEIRS}, 0 0 0 5px var(--anc-rim-dark); }
/* Both teams come in from their own side, one after the other. Their bars come when they stand. */
.anc-b-shell--opening .anc-b-team--player .anc-b-figure { animation: anc-b-from-left 560ms var(--anc-soft-ease) both; }
.anc-b-shell--opening .anc-b-team--wild .anc-b-figure { animation: anc-b-from-right 560ms var(--anc-soft-ease) both; }
.anc-b-shell--opening .anc-b-figure[data-slot="1"] { animation-delay: 80ms; }
.anc-b-shell--opening .anc-b-figure[data-slot="2"] { animation-delay: 160ms; }
.anc-b-shell--opening .anc-b-plate { animation: anc-b-dim 240ms ease-out 520ms both; }
.anc-b-shell--opening .anc-b-figure--acting .anc-b-figure__ring { box-shadow: none; }
/* Known by now: the sign is there almost at once, and everybody stands sooner. */
.anc-b-shell--quick .anc-b-open__sign { animation-duration: 260ms; animation-delay: 60ms; }
.anc-b-shell--quick .anc-b-open li { animation-delay: calc(200ms + var(--place) * 40ms); }
.anc-b-shell--quick .anc-b-figure.anc-b-figure { animation-duration: 420ms; animation-delay: 0ms; }
.anc-b-shell--quick .anc-b-plate { animation-delay: 340ms; }
@keyframes anc-b-dim { from { opacity: 0; } }
@keyframes anc-b-sign { from { opacity: 0; transform: translateY(-26px) scale(0.92); } }
@keyframes anc-b-next { from { opacity: 0; transform: translateX(14px); } }
@keyframes anc-b-from-left { from { opacity: 0; transform: translateX(-34vw); } }
@keyframes anc-b-from-right { from { opacity: 0; transform: translateX(34vw); } }

/* ---------- what a turn is about to do ---------- */
.anc-b-arena__vfx .anc-vfx__banner { display: none; }
.anc-b-call { --anc-face: 46; position: absolute; z-index: 23; left: 50%; top: 78px; display: grid; justify-items: center; gap: 5px; padding: 8px 14px 7px; transform: translateX(-50%); border-radius: 20px; background: ${WOOD}; box-shadow: 0 0 0 2px ${YOURS}, 0 0 0 4px var(--anc-rim-dark), 0 8px 16px rgba(0, 0, 0, 0.5); pointer-events: none; animation: anc-b-call 240ms var(--anc-soft-ease) both; }
.anc-b-call[data-side="wild"] { box-shadow: 0 0 0 2px ${THEIRS}, 0 0 0 4px var(--anc-rim-dark), 0 8px 16px rgba(0, 0, 0, 0.5); }
.anc-b-call > b { color: var(--anc-color-gold-bright); font: 800 1rem/1.2 var(--anc-font-heading); white-space: nowrap; }
.anc-b-call__row, .anc-b-call__on { display: flex; align-items: center; gap: 10px; }
.anc-b-call [data-side] > .anc-face, .anc-b-turn__face > .anc-face { box-shadow: inset 0 0 0 1px var(--anc-rim-wood), 0 0 0 2.5px ${YOURS}; }
.anc-b-call [data-side="wild"] > .anc-face, .anc-b-turn__face[data-side="wild"] > .anc-face { box-shadow: inset 0 0 0 1px var(--anc-rim-wood), 0 0 0 2.5px ${THEIRS}; }
.anc-b-call__on[data-many] { --anc-face: 42; gap: 0; }
.anc-b-call__on[data-many] > span + span { margin-left: -10px; }
.anc-b-call .anc-b-arrow { --arrow: var(--anc-color-gold-bright); }
.anc-b-arrow { flex: none; width: 15px; height: 18px; background: var(--arrow, var(--anc-quiet)); clip-path: polygon(0 34%, 42% 34%, 42% 0, 100% 50%, 42% 100%, 42% 66%, 0 66%); }
.anc-b-used { position: relative; display: grid; place-items: center; width: 70px; height: 46px; overflow: hidden; border-radius: 10px; background: var(--anc-rim-dark); box-shadow: 0 0 0 2px var(--anc-color-ink), 0 0 0 3.5px var(--anc-rim-gold); color: var(--anc-color-gold-bright); font: 800 1.3rem/1 var(--anc-font-heading); }
.anc-b-used img { width: 100%; height: 100%; object-fit: cover; }
.anc-b-used[data-ex] { box-shadow: 0 0 0 2px var(--anc-color-ink), 0 0 0 3.5px var(--anc-color-gold-bright), 0 0 10px 2px var(--anc-color-gold-bright); }
.anc-b-used--none { background: none; box-shadow: none; }
.anc-b-used--none[data-kind="rest"] { background: var(--anc-crystal) center / contain no-repeat; }
.anc-b-used--none[data-kind="timedOut"]::before { content: ""; width: 26px; height: 26px; border: 3px solid currentColor; border-radius: 50%; background: linear-gradient(currentColor, currentColor) 50% 20% / 3px 9px no-repeat, linear-gradient(currentColor, currentColor) 78% 50% / 8px 3px no-repeat; }
@keyframes anc-b-call { from { opacity: 0; transform: translate(-50%, -12px) scale(0.94); } }
/* The clock of a match makes room, and stays in sight. */
.anc-b-clock, .anc-b-missed { transition: transform 200ms var(--anc-soft-ease); }
.anc-b-shell:has(.anc-b-call) .anc-b-clock, .anc-b-shell:has(.anc-b-call) .anc-b-missed { transform: translate(-50%, 92px); }

/* ---------- what happened ---------- */
.anc-b-log__sheet .anc-b-turn { --anc-face: 42; padding: 9px 5px 13px; content-visibility: auto; contain-intrinsic-size: auto 66px; }
.anc-b-log__sheet .anc-b-turn + li { box-shadow: none; }
.anc-b-log__sheet .anc-b-round { --anc-face: 34; display: grid; justify-items: center; gap: 10px; margin: 6px 0; padding: 9px 8px 12px; border-radius: 14px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); }
.anc-b-round > b { color: var(--anc-heading); font: 800 1rem/1.2 var(--anc-font-heading); }
.anc-b-round > span[aria-hidden] { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
.anc-b-turn__row, .anc-b-turn__on { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.anc-b-turn[data-side="wild"] .anc-b-turn__row { flex-direction: row-reverse; }
.anc-b-turn[data-side="wild"] .anc-b-arrow { transform: scaleX(-1); }
.anc-b-turn[data-side="wild"] .anc-b-turn__on { flex-direction: row-reverse; }
.anc-b-turn__on { gap: 10px; }
.anc-b-turn__face { position: relative; display: block; }
.anc-b-turn__face[data-out] > .anc-face { filter: grayscale(1) brightness(0.6); }
.anc-b-turn__face > b, .anc-b-turn__none > b { position: absolute; z-index: 1; left: 50%; bottom: -7px; padding: 0 6px; transform: translateX(-50%); border-radius: 99px; background: ${THEIRS}; box-shadow: 0 0 0 1.5px var(--anc-rim-dark); color: var(--anc-color-white); font: 800 0.8rem/1.3 var(--anc-font-body); font-variant-numeric: tabular-nums; }
.anc-b-turn__face > b[data-good] { background: #336B22; }
.anc-b-turn__none { position: relative; }
.anc-b-turn__none > b { background: #1658A8; }
.anc-b-turn__row > button { position: relative; padding: 0; border: 0; border-radius: 10px; background: none; cursor: pointer; touch-action: manipulation; }
.anc-b-turn__row > button::after { content: ""; position: absolute; inset: -6px -4px; }
.anc-b-turn__row > button[aria-expanded="true"] .anc-b-used { box-shadow: 0 0 0 2px var(--anc-color-ink), 0 0 0 4.5px var(--anc-color-sunlight); }
.anc-b-turn__row > button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 5px; }
.anc-b-turn .anc-b-used { width: 58px; height: 42px; }
.anc-b-turn .anc-b-used--none { color: var(--anc-quiet); }
.anc-b-log__sheet .anc-b-turn__card { margin: 12px 0 0; }
.anc-b-turn__card > b { display: block; }
.anc-b-turn[data-side="wild"] .anc-b-turn__card { text-align: right; }

@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-b-shell--met:has(.anc-b-wilds) .anc-b-met { padding-bottom: calc(34px + env(safe-area-inset-bottom, 0px)); }
  .anc-b-met:has(.anc-b-wilds) .anc-b-run .anc-button { height: 58px; font-size: 1.12rem; }
  .anc-b-wilds { --big: 310; }
  .anc-b-wilds[data-count="2"] { --big: 210; }
  .anc-b-wilds[data-count="3"] { --big: 172; }
  .anc-b-wilds .anc-fig { --anc-fig: calc(var(--big) * (1 + var(--anc-class-scale, 1)) / 2 * 0.86); }
  .anc-b-wilds li { gap: 5px; margin: 0 -8px; }
  /* Three do not fit side by side: the middle one stands in front, lower down. */
  .anc-b-wilds[data-count="3"] li { margin: 0 -20px 70px; }
  .anc-b-wilds[data-count="3"] li:nth-child(2) { z-index: 1; margin-bottom: 0; }
  .anc-b-wilds b:not(.anc-sr-only) { padding: 3px 12px; font-size: 0.94rem; }

  .anc-b-open { padding-bottom: 26vh; }
  .anc-b-open__sign { min-width: 0; max-width: calc(100% - 32px); padding: 50px 22px 16px; border-radius: 22px; gap: 9px; }
  .anc-b-open__sign h2 { font-size: 1.35rem; }
  .anc-b-open__first { --anc-face: 84; top: -46px; }
  .anc-b-open ol { --anc-face: 36; gap: 13px; }

  /* Between the two rows, where it covers no bar. */
  .anc-b-call { --anc-face: 34; grid-area: 2 / 1 / 3 / 2; top: 46%; gap: 3px; padding: 5px 9px; border-radius: 15px; }
  .anc-b-call > b { max-width: 184px; overflow: hidden; font-size: 0.82rem; text-overflow: ellipsis; }
  .anc-b-call__row { gap: 7px; }
  .anc-b-call__on[data-many] { --anc-face: 30; }
  .anc-b-call__on[data-many] > span + span { margin-left: -12px; }
  .anc-b-call .anc-b-used { width: 46px; height: 34px; }
  .anc-b-call .anc-b-arrow { width: 11px; height: 14px; }
  .anc-b-shell:has(.anc-b-call) .anc-b-clock { transform: none; }
  .anc-b-shell:has(.anc-b-call) .anc-b-missed { visibility: hidden; }
}
@media (prefers-reduced-motion: reduce) {
  .anc-b-wilds li, .anc-b-open, .anc-b-open__sign, .anc-b-open li, .anc-b-call, .anc-b-shell--opening .anc-b-team .anc-b-figure, .anc-b-shell--opening .anc-b-plate { animation: none; }
  .anc-b-clock, .anc-b-missed { transition: none; }
}
`;
