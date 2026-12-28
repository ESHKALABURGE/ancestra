// Notifications as a page and in a drawer, and the alert that somebody challenged you (#122, D-13).
import { PHONE_MAX_WIDTH } from "./styles";
import { breakpoints } from "./tokens";

export const noticeCss = `
.anc-notifs { display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr); gap: 16px; min-width: 0; padding: 22px 26px 26px; }
.anc-notifs--page { width: 100%; max-width: 760px; margin: 0 auto; }
/* the page says its name in the bar above already */
.anc-notifs--page .anc-notifs__title { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.anc-notifs--page .anc-notifs__header { justify-content: flex-end; }
.anc-notifs--page .anc-notifs__header:not(:has(button)) { display: contents; }
.anc-notifs__header { display: flex; align-items: center; gap: 14px; min-height: 44px; }
.anc-notifs__title { flex: 1; min-width: 0; margin: 0; color: var(--anc-heading); font: 800 1.6rem/1.25 var(--anc-font-heading); }
.anc-notifs__actions { display: inline-flex; align-items: center; gap: 12px; }
.anc-notifs__empty { margin: 0; padding: 26px 10px; font-size: 1.05rem; line-height: 1.45; text-align: center; }
.anc-notifs__list { display: grid; align-content: start; gap: 12px; margin: -6px; padding: 6px; overflow: hidden auto; overscroll-behavior: contain; list-style: none; }
.anc-notif__button { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 16px; width: 100%; min-height: var(--anc-tap); padding: 14px 18px; border: 0; border-radius: 16px; background: rgba(255, 255, 255, 0.4); box-shadow: inset 0 0 0 1.5px var(--anc-line); color: var(--anc-color-ink); font: 600 1rem/1.35 var(--anc-font-body); text-align: left; touch-action: manipulation; }
button.anc-notif__button { cursor: pointer; }
button.anc-notif__button:active { transform: scale(0.99); }
button.anc-notif__button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-notif--unread .anc-notif__button { background: linear-gradient(90deg, rgba(255, 211, 90, 0.55), rgba(255, 244, 214, 0.7) 60%); box-shadow: inset 0 0 0 2px #D9A13F, 0 3px 8px rgba(122, 74, 26, 0.25); }
.anc-notif__icon { display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; background: radial-gradient(circle at 36% 28%, var(--anc-notif-light), var(--anc-notif) 55%, var(--anc-notif-dark)); box-shadow: inset 0 2px 4px rgba(255, 255, 255, 0.35), inset 0 -5px 9px rgba(20, 10, 4, 0.5), 0 0 0 3px #E2B04A, 0 0 0 4.5px #6E4517; color: #FFF4DC; }
.anc-notif--objection { --anc-notif-light: #E8836B; --anc-notif: var(--anc-color-ember); --anc-notif-dark: #641B10; }
.anc-notif--reply { --anc-notif-light: #7FB8E8; --anc-notif: var(--anc-color-sky); --anc-notif-dark: #1B3F63; }
.anc-notif--challenge { --anc-notif-light: #A98AE0; --anc-notif: var(--anc-color-plum); --anc-notif-dark: #33205C; }
.anc-notif__content { display: grid; gap: 3px; min-width: 0; }
.anc-notif__headline { font-size: 1.05rem; font-weight: 800; overflow-wrap: anywhere; }
.anc-notif__text { color: var(--anc-quiet); overflow-wrap: anywhere; }
.anc-notif__meta { display: grid; gap: 4px; justify-items: end; color: var(--anc-quiet); font-size: 0.88rem; font-weight: 700; white-space: nowrap; }
.anc-notif__dot { padding: 2px 10px; border-radius: 10px; background: var(--anc-gold); box-shadow: 0 0 0 1.5px #6E4517; color: #3A2010; font-weight: 800; }
@media (hover: hover) {
  button.anc-notif__button:hover { background: rgba(255, 255, 255, 0.75); }
  .anc-notif--unread button.anc-notif__button:hover { background: linear-gradient(90deg, rgba(255, 211, 90, 0.8), rgba(255, 249, 232, 0.9) 60%); }
}

.anc-drawer-backdrop { position: fixed; inset: 0; z-index: 60; display: flex; align-items: flex-end; justify-content: center; background: rgba(18, 11, 7, 0.6); }
.anc-drawer { display: flex; flex-direction: column; width: 100%; max-height: 85dvh; animation: anc-drawer-up 200ms cubic-bezier(0.23, 1, 0.32, 1) both; }
.anc-drawer > .anc-notifs { min-height: 0; padding-bottom: calc(20px + env(safe-area-inset-bottom, 0px)); border-radius: 22px 22px 0 0; }
@media (min-width: ${breakpoints.tablet}px) {
  .anc-drawer-backdrop { align-items: stretch; justify-content: flex-end; }
  .anc-drawer { width: min(480px, 100vw); max-height: none; padding: 18px; animation-name: anc-drawer-left; }
  .anc-drawer > .anc-notifs { max-height: 100%; padding-bottom: 26px; border-radius: 22px; }
}
@keyframes anc-drawer-up { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes anc-drawer-left { from { transform: translateX(24px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-notifs { gap: 10px; padding: 14px 14px 16px; }
  .anc-notifs__title { font-size: 1.3rem; }
  .anc-notif__button { gap: 12px; padding: 12px; }
  .anc-notif__icon { width: 42px; height: 42px; }
}

/* Over whatever page is open: above the menu on a phone, top right on a laptop. */
.anc-challenge-alert { position: fixed; z-index: 55; left: 12px; right: 12px; bottom: calc(82px + env(safe-area-inset-bottom, 0px)); display: flex; align-items: center; gap: 14px; padding: 14px 16px; animation: anc-drawer-up 200ms cubic-bezier(0.23, 1, 0.32, 1) both; }
.anc-challenge-alert__icon { flex: none; color: var(--anc-color-plum); }
.anc-challenge-alert__content { display: grid; flex: 1; gap: 2px; min-width: 0; }
.anc-challenge-alert__headline { color: var(--anc-heading); font: 800 1.05rem/1.3 var(--anc-font-heading); overflow-wrap: anywhere; }
.anc-challenge-alert__details { color: var(--anc-quiet); font-size: 0.92rem; }
.anc-challenge-alert__actions { display: inline-flex; flex: none; align-items: center; gap: 10px; }
@media (min-width: ${breakpoints.tablet}px) {
  .anc-challenge-alert { left: auto; right: 24px; bottom: auto; top: 84px; width: 420px; }
}
@media (prefers-reduced-motion: reduce) { .anc-drawer, .anc-challenge-alert { animation: none; } }
`;
