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
/* always in sight, however long the list is */
.anc-notifs__foot { display: grid; gap: 10px; justify-items: center; }
.anc-report__said { margin: 0; color: var(--anc-quiet); font-weight: 600; line-height: 1.4; text-align: center; }
.anc-report__said:empty { display: none; }
.anc-report__text { width: 100%; padding: 10px 12px; font: 500 1rem/1.4 var(--anc-font-body); resize: vertical; }
.anc-notif__button { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 16px; width: 100%; min-height: var(--anc-tap); padding: 14px 18px; border: 0; border-radius: 16px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); color: var(--anc-text); font: 600 1rem/1.35 var(--anc-font-body); text-align: left; touch-action: manipulation; }
button.anc-notif__button { cursor: pointer; }
button.anc-notif__button:active { transform: scale(0.99); }
button.anc-notif__button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-notif--unread .anc-notif__button { background: var(--anc-unread); box-shadow: inset 0 0 0 2px #D9A13F, 0 3px 8px rgba(122, 74, 26, 0.25); --anc-quiet: var(--anc-quiet-raised); }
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
  button.anc-notif__button:hover { background: var(--anc-field-lit); }
  .anc-notif--unread button.anc-notif__button:hover { background: var(--anc-unread-hover); }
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

/* Next to the frame, over whatever page is open and what lies open on it: above the menu on a phone, top right on a laptop. */
.anc-challenge-alert { position: fixed; z-index: 90; left: 12px; right: 12px; bottom: calc(82px + env(safe-area-inset-bottom, 0px)); display: flex; align-items: center; gap: 12px; padding: 10px 14px; animation: anc-drawer-up 200ms cubic-bezier(0.23, 1, 0.32, 1) both; }
.anc-challenge-alert__icon { display: grid; flex: none; place-items: center; width: 46px; height: 46px; border-radius: 50%; background: radial-gradient(circle at 38% 26%, #7A5A3C, #2B190D 76%); box-shadow: inset 0 3px 6px rgba(0, 0, 0, 0.6), 0 0 0 2px #C58F3B, 0 0 0 3.5px #3A2210; color: #FFE3A0; font: 800 1rem/1 var(--anc-font-body); font-variant-numeric: tabular-nums; }
.anc-challenge-alert__icon[data-hurry] { background: radial-gradient(circle at 38% 26%, #A9402C, #2B0B06 76%); color: var(--anc-color-white); }
.anc-challenge-alert--small { left: auto; max-width: calc(100vw - 24px); padding: 6px 18px 6px 8px; border: 0; border-radius: 99px; color: inherit; font-family: inherit; text-align: left; cursor: pointer; }
.anc-challenge-alert--small:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 6px; }
.anc-challenge-alert__content { display: grid; flex: 1; gap: 1px; min-width: 0; }
.anc-challenge-alert__headline { display: -webkit-box; overflow: hidden; color: var(--anc-heading); font: 800 1rem/1.2 var(--anc-font-heading); overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; text-wrap: balance; }
.anc-challenge-alert__details { color: var(--anc-quiet); font-size: 0.92rem; font-weight: 600; line-height: 1.3; }
.anc-challenge-alert__actions { display: inline-flex; flex: none; align-items: center; gap: 10px; }
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-challenge-alert { gap: 10px; padding: 10px; }
  .anc-challenge-alert__icon { width: 42px; height: 42px; font-size: 0.94rem; }
  .anc-challenge-alert__actions { gap: 8px; }
  /* Pages with their buttons at the bottom edge: it stands above them. In a fight that is where the turn is said. */
  .anc-frame--full-bleed ~ .anc-challenge-alert { bottom: calc(248px + env(safe-area-inset-bottom, 0px)); }
  /* the map is as wide as the phone: it stands on the map's lower edge, above the arrows however tall the phone is */
  .anc-frame:has(.anc-world-bar) ~ .anc-challenge-alert { top: calc(min(100vw - 26px, 100dvh - 326px) + env(safe-area-inset-top, 0px)); bottom: auto; }
  /* no arrows, so no walking: the lower edge of the map says why */
  .anc-frame:has(.anc-world-bar):not(:has(.anc-world-pad-dock)) ~ .anc-challenge-alert { top: calc(62px + env(safe-area-inset-top, 0px)); }
  .anc-challenge-alert__details { overflow: hidden; font-size: 0.86rem; text-overflow: ellipsis; white-space: nowrap; }
  .anc-frame:has(.anc-tk-skill) ~ .anc-challenge-alert { bottom: calc(172px + env(safe-area-inset-bottom, 0px)); }
  .anc-frame:has(.anc-b-shell--ended) ~ .anc-challenge-alert { top: calc(60px + env(safe-area-inset-top, 0px)); bottom: auto; }
}
/* While a big moment is told (screens/moments): what does not hurry waits, and what does stands above the picture and its words. */
:root:has(.anc-mo--medium, .anc-mo--big) .anc-challenge-alert--small { visibility: hidden; }
@media (max-width: ${PHONE_MAX_WIDTH}) {
  :root:has(.anc-mo--medium, .anc-mo--big) .anc-frame ~ .anc-challenge-alert { top: calc(12px + env(safe-area-inset-top, 0px)); bottom: auto; }
}
@media (max-width: ${PHONE_MAX_WIDTH}) and (max-height: 620px) {
  .anc-frame:has(.anc-b-shell--going) ~ .anc-challenge-alert { bottom: calc(198px + env(safe-area-inset-bottom, 0px)); }
}
@media (min-width: ${breakpoints.tablet}px) {
  .anc-challenge-alert { left: auto; right: 24px; bottom: auto; top: 84px; width: 440px; }
  .anc-challenge-alert--small { width: auto; }
  /* beside the drawer of notifications */
  .anc-frame:has(.anc-drawer) ~ .anc-challenge-alert { right: 504px; }
  /* under the round buttons of the map and the team */
  .anc-frame:has(.anc-world-dock) ~ .anc-challenge-alert { top: 150px; }
  .anc-frame:has(.anc-stage__tree) ~ .anc-challenge-alert { top: 204px; }
  /* under the buttons of a fight */
  .anc-frame:has(.anc-b-shell--going) ~ .anc-challenge-alert { top: 140px; }
}
@media (prefers-reduced-motion: reduce) { .anc-drawer, .anc-challenge-alert { animation: none; } }
`;
