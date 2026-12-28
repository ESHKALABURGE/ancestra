// Phone pass of the Notifications and Profile screens (#174, screens.md §3 and §4 screens 3 and 11).
// The laptop pass (#124) lives in screens/notificationsScreenStyles.ts and screens/profileScreenStyles.ts
// and applies at every width. Each rule here is one selector step stronger than the laptop rule it
// replaces, so the phone look wins whichever stylesheet the browser reads last.
import { PHONE_MAX_WIDTH } from "./styles";

/** The Profile screen root the laptop pass themes. */
const PROFILE_SHELL = '.anc-profile-shell[data-profile-theme="daylight-shrine"]';

/** The two themed notification panes: the bell drawer and the full Notifications screen. */
const THEMED_PANES =
  ":is(.anc-drawer > .anc-notifs.anc-notifs--drawer, .anc-notifs-page > .anc-notifs.anc-notifs--screen)";

export const NOTICES_PROFILE_PHONE_QUERY = `@media (max-width: ${PHONE_MAX_WIDTH})`;

export const noticesProfilePhoneCss = `
/* ==========================================================================
   Phone: Notifications drawer + screen, Profile screen (#174)
   ========================================================================== */
${NOTICES_PROFILE_PHONE_QUERY} {
  /* Drawer is a bottom sheet: parchment runs to the bottom edge, the list clears the home bar. */
  .anc-drawer-backdrop > .anc-drawer { padding-bottom: 0; }
  .anc-drawer > .anc-notifs { padding-bottom: env(safe-area-inset-bottom, 0px); }
  .anc-drawer .anc-notifs__list { overscroll-behavior: contain; }

  /* Header: when the buttons wrap under the title they stay on the right. */
  .anc-notifs__actions { margin-left: auto; }
  .anc-notifs__actions .anc-modal__close,
  .anc-challenge-alert__actions .anc-modal__close {
    min-width: var(--anc-tap);
    min-height: var(--anc-tap);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  button.anc-notif__button {
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  /* Themed panes: tighter rows so a notice reads on one screen width. */
  ${THEMED_PANES} .anc-notifs__header { padding: var(--anc-space-sm) var(--anc-space-md); }
  ${THEMED_PANES} .anc-notifs__list { padding: var(--anc-space-sm); gap: var(--anc-space-sm); }
  ${THEMED_PANES} .anc-notif__button {
    gap: var(--anc-space-sm);
    padding: var(--anc-space-sm) var(--anc-space-md) var(--anc-space-sm) var(--anc-space-sm);
  }
  ${THEMED_PANES} .anc-notif--unread > .anc-notif__button { padding-left: calc(var(--anc-space-sm) + 6px); }
  ${THEMED_PANES} .anc-notif__icon { width: 32px; height: 32px; }
  ${THEMED_PANES} .anc-notifs__empty { margin: var(--anc-space-sm); padding: var(--anc-space-lg) var(--anc-space-md); }

  /* Notifications screen banner: counts on one row, Open Feed and Back side by side under them. */
  .anc-notifs-page .anc-notifs-banner__title { font-size: 1.15rem; }
  .anc-notifs-page .anc-notifs-banner__controls { width: 100%; }
  .anc-notifs-page .anc-notifs-banner__pills { flex: 1 1 100%; }
  .anc-notifs-page .anc-notifs-banner__controls > .anc-button { flex: 1 1 0; }

  /* Profile panel (any wrapper): three record tiles fit 375px, Sign out spans the width. */
  .anc-profile__stats > .anc-profile__stat { min-width: 0; padding: var(--anc-space-sm) var(--anc-space-xs); }
  .anc-profile__stats > .anc-profile__stat > dd { font-size: 1.05rem; overflow-wrap: anywhere; }
  .anc-profile__actions > .anc-button { flex: 1 1 auto; }

  /* Profile screen: smaller passport, plaque and crests so the record shows without scrolling past the header. */
  ${PROFILE_SHELL} .anc-profile-passport__title { font-size: 1.15rem; }
  ${PROFILE_SHELL} .anc-profile-passport__meta { width: 100%; justify-content: space-between; }
  ${PROFILE_SHELL} .anc-profile-crests > .anc-profile-crest { gap: var(--anc-space-sm); padding: var(--anc-space-sm) var(--anc-space-md); }
  ${PROFILE_SHELL} .anc-profile-crest > .anc-profile-crest__icon { width: 36px; height: 36px; }
  ${PROFILE_SHELL} .anc-profile-crest__body > .anc-profile-crest__value { font-size: 1.15rem; }
  ${PROFILE_SHELL} .anc-profile > .anc-profile__head { gap: var(--anc-space-sm); padding: var(--anc-space-sm) var(--anc-space-md); }
  ${PROFILE_SHELL} .anc-profile__head > .anc-profile__avatar { width: 56px; height: 56px; font-size: 1.5rem; }
  ${PROFILE_SHELL} .anc-profile__who > .anc-profile__name { padding: 2px var(--anc-space-sm); font-size: 1.15rem; }
  ${PROFILE_SHELL} .anc-profile__stats > .anc-profile__stat { padding: var(--anc-space-sm) var(--anc-space-xs); }
  ${PROFILE_SHELL} .anc-profile__stats > .anc-profile__stat > dd { font-size: 1.1rem; }
  ${PROFILE_SHELL} .anc-profile-gate > .anc-button { flex: 1 1 100%; }
}
`;
