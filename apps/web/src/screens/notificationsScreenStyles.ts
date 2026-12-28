// Daylight Shrine laptop and mobile phone styling for NotificationsScreen & NotificationsDrawer (#124, #174, D-13, D-48, D-82).
import { useEffect, useLayoutEffect } from "react";
import { breakpoints, MIN_TAP_TARGET } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const ink = "var(--anc-color-ink)";
const tapTarget = `var(--anc-tap, ${MIN_TAP_TARGET}px)`;
export const NOTIFICATIONS_STYLE_ID = "anc-notifications-styles";
const STYLE_ATTR = "data-anc-notifications-styles";

/** Phone breakpoint aligned with #169 AppShell (375px-430px iPhones up to tablet). */
export const NOTIFICATIONS_PHONE_MAX_WIDTH = PHONE_MAX_WIDTH;

/** Compact portrait phone stacking breakpoint (covers <= 640px and 390x844 iPhones). */
export const NOTIFICATIONS_COMPACT_PHONE_MAX_WIDTH = "640px";

export const notificationsScreenCss = `
/* ==========================================================================
   Shrine Bell & Notices - Laptop Daylight Shrine Layout (#124)
   Styles both the full Notifications screen and the slide-out Notifications drawer.
   ========================================================================== */
.anc-notifs-page {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-md);
  width: 100%;
  max-width: 880px;
  margin: 0 auto;
  min-width: 0;
}
.anc-notifs-page > .anc-card + .anc-card {
  margin-top: 0;
}

/* ---- Full-Page Shrine Bell Ledger Header Banner ---- */
.anc-notifs-banner {
  background:
    radial-gradient(circle at 90% 18%, rgba(255, 225, 125, 0.44) 0%, transparent 46%),
    linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 42%, var(--anc-color-parchment) 100%);
  border: 2px solid ${ink};
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -3px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-notifs-banner__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--anc-space-md);
}
.anc-notifs-banner__copy {
  display: grid;
  gap: 4px;
  min-width: 0;
  flex: 1 1 280px;
}
.anc-notifs-banner__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--anc-color-timber);
}
.anc-notifs-banner__eyebrow .anc-icon {
  color: var(--anc-color-sunlight-deep);
}
.anc-notifs-banner__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.32rem;
  font-weight: 800;
  color: ${ink};
  line-height: 1.2;
}
.anc-notifs-banner__subtitle {
  margin: 0;
  font-size: 0.88rem;
  color: var(--anc-color-ink-soft);
}
.anc-notifs-banner__controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--anc-space-sm);
}
.anc-notifs-banner__pills {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--anc-space-xs);
}

/* ---- Crisp Carved Timber Header Plaque (Pane + Drawer) ---- */
.anc-notifs.anc-notifs--screen,
.anc-notifs.anc-notifs--drawer {
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    0 5px 0 var(--anc-color-stone-shadow);
}
.anc-notifs.anc-notifs--screen .anc-notifs__header,
.anc-notifs.anc-notifs--drawer .anc-notifs__header {
  padding: var(--anc-space-md) var(--anc-space-lg);
  background:
    radial-gradient(circle at 12% 0%, rgba(255, 225, 125, 0.22) 0%, transparent 48%),
    linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 34%, var(--anc-color-timber-dark) 100%);
  border-bottom: 2px solid ${ink};
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.24),
    inset 0 -3px 0 var(--anc-color-sunlight);
}
.anc-notifs.anc-notifs--screen .anc-notifs__title,
.anc-notifs.anc-notifs--drawer .anc-notifs__title {
  font-size: 1.18rem;
  letter-spacing: 0.01em;
}
.anc-notifs.anc-notifs--screen .anc-notifs__title .anc-icon,
.anc-notifs.anc-notifs--drawer .anc-notifs__title .anc-icon {
  color: var(--anc-color-gold-bright);
  filter: drop-shadow(0 2px 0 ${ink});
}
.anc-notifs.anc-notifs--screen .anc-notifs__actions,
.anc-notifs.anc-notifs--drawer .anc-notifs__actions {
  gap: var(--anc-space-sm);
}
.anc-notifs.anc-notifs--screen .anc-notifs__actions .anc-button--ghost,
.anc-notifs.anc-notifs--drawer .anc-notifs__actions .anc-button--ghost {
  background: rgba(255, 225, 125, 0.16);
  color: var(--anc-color-parchment-light);
  border: 2px solid var(--anc-color-sunlight);
  box-shadow: 0 2px 0 ${ink};
}
.anc-notifs.anc-notifs--drawer .anc-notifs__actions .anc-modal__close {
  border: 2px solid ${ink};
  background: var(--anc-color-parchment-light);
  color: ${ink};
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

/* ---- Parchment Notification Cards List ---- */
.anc-notifs.anc-notifs--screen .anc-notifs__list,
.anc-notifs.anc-notifs--drawer .anc-notifs__list {
  display: grid;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-md);
  background:
    linear-gradient(180deg, rgba(207, 198, 180, 0.32) 0%, rgba(234, 211, 160, 0.22) 100%);
  flex: 1 1 auto;
  min-height: 0;
}
.anc-notifs.anc-notifs--screen .anc-notif,
.anc-notifs.anc-notifs--drawer .anc-notif {
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.72),
    0 3px 0 var(--anc-color-stone-shadow);
  overflow: hidden;
  transition: transform 110ms ease, box-shadow 110ms ease;
}
.anc-notifs.anc-notifs--screen .anc-notif + .anc-notif,
.anc-notifs.anc-notifs--drawer .anc-notif + .anc-notif {
  border-top: 2px solid ${ink};
}

/* ---- Unread Gold Highlight Bar & Read Distinction ---- */
.anc-notifs.anc-notifs--screen .anc-notif--unread,
.anc-notifs.anc-notifs--drawer .anc-notif--unread {
  background: linear-gradient(90deg, rgba(255, 225, 125, 0.34) 0%, var(--anc-color-white) 24%, var(--anc-color-parchment-light) 100%);
  box-shadow:
    inset 6px 0 0 var(--anc-color-sunlight),
    inset 0 2px 0 var(--anc-color-white),
    0 3px 0 ${ink};
}
.anc-notifs.anc-notifs--screen .anc-notif--unread .anc-notif__button,
.anc-notifs.anc-notifs--drawer .anc-notif--unread .anc-notif__button {
  background: transparent;
  box-shadow: none;
  padding-left: calc(var(--anc-space-md) + 4px);
}
.anc-notifs.anc-notifs--screen .anc-notif:not(.anc-notif--unread),
.anc-notifs.anc-notifs--drawer .anc-notif:not(.anc-notif--unread) {
  opacity: 0.94;
}

/* ---- Row Content, Kind Medallion, Right-Aligned Timestamp & Quote Well ---- */
.anc-notifs.anc-notifs--screen .anc-notif__button,
.anc-notifs.anc-notifs--drawer .anc-notif__button {
  gap: var(--anc-space-md);
  padding: var(--anc-space-md);
  transition: background-color 110ms ease;
}
.anc-notifs.anc-notifs--screen .anc-notif__icon,
.anc-notifs.anc-notifs--drawer .anc-notif__icon {
  width: 38px;
  height: 38px;
  border-radius: var(--anc-radius-sm);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 ${ink};
}
.anc-notifs.anc-notifs--screen .anc-notif--objection .anc-notif__icon,
.anc-notifs.anc-notifs--drawer .anc-notif--objection .anc-notif__icon {
  background: var(--anc-color-class-emberoth-soft);
  color: var(--anc-color-ember);
}
.anc-notifs.anc-notifs--screen .anc-notif--reply .anc-notif__icon,
.anc-notifs.anc-notifs--drawer .anc-notif--reply .anc-notif__icon {
  background: var(--anc-color-class-thalune-soft);
  color: var(--anc-color-sky);
}
.anc-notifs.anc-notifs--screen .anc-notif--challenge .anc-notif__icon,
.anc-notifs.anc-notifs--drawer .anc-notif--challenge .anc-notif__icon {
  background: var(--anc-color-class-noctharn-soft);
  color: var(--anc-color-plum);
}
.anc-notifs.anc-notifs--screen .anc-notif__content,
.anc-notifs.anc-notifs--drawer .anc-notif__content {
  flex: 1 1 auto;
  gap: 5px;
}
.anc-notifs.anc-notifs--screen .anc-notif__meta,
.anc-notifs.anc-notifs--drawer .anc-notif__meta {
  width: 100%;
  gap: 6px;
}
.anc-notifs.anc-notifs--screen .anc-notif__dot,
.anc-notifs.anc-notifs--drawer .anc-notif__dot {
  padding: 1px 6px;
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: 0 1px 0 ${ink};
}
.anc-notifs.anc-notifs--screen .anc-notif__ago,
.anc-notifs.anc-notifs--drawer .anc-notif__ago {
  margin-left: auto;
  font-weight: 700;
  white-space: nowrap;
  padding: 1px 6px;
  border-radius: var(--anc-radius-sm);
  background: rgba(30, 23, 46, 0.06);
  color: var(--anc-color-ink-soft);
}
.anc-notifs.anc-notifs--screen .anc-notif__headline,
.anc-notifs.anc-notifs--drawer .anc-notif__headline {
  font-size: 0.96rem;
  line-height: 1.35;
  color: ${ink};
}
.anc-notifs.anc-notifs--screen .anc-notif__text,
.anc-notifs.anc-notifs--drawer .anc-notif__text {
  display: block;
  margin-top: 2px;
  padding: 6px 10px;
  border-left: 3px solid var(--anc-color-parchment-deep);
  border-radius: 0 var(--anc-radius-sm) var(--anc-radius-sm) 0;
  background: rgba(255, 255, 255, 0.68);
  color: var(--anc-color-ink-soft);
  font-size: 0.88rem;
  line-height: 1.4;
}
.anc-notifs.anc-notifs--screen .anc-notif--objection .anc-notif__text,
.anc-notifs.anc-notifs--drawer .anc-notif--objection .anc-notif__text {
  border-left-color: var(--anc-color-ember);
}
.anc-notifs.anc-notifs--screen .anc-notif--reply .anc-notif__text,
.anc-notifs.anc-notifs--drawer .anc-notif--reply .anc-notif__text {
  border-left-color: var(--anc-color-sky);
}
.anc-notifs.anc-notifs--screen .anc-notif--challenge .anc-notif__text,
.anc-notifs.anc-notifs--drawer .anc-notif--challenge .anc-notif__text {
  border-left-color: var(--anc-color-plum);
}

/* ---- Framed Empty & Loading Sanctuary ---- */
.anc-notifs.anc-notifs--screen .anc-notifs__empty,
.anc-notifs.anc-notifs--drawer .anc-notifs__empty {
  margin: var(--anc-space-md);
  padding: var(--anc-space-xl) var(--anc-space-lg);
  border: 2px dashed var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background:
    radial-gradient(circle at 50% 0%, rgba(255, 225, 125, 0.28) 0%, transparent 65%),
    var(--anc-color-parchment-light);
  color: var(--anc-color-ink-soft);
  font-size: 0.94rem;
  font-weight: 700;
  line-height: 1.5;
}

/* ---- Laptop Drawer Framing (1024px+ / 1280x800+) ---- */
@media (min-width: ${breakpoints.laptop}px) {
  .anc-drawer-backdrop[role="presentation"] {
    background: rgba(30, 23, 46, 0.56);
    backdrop-filter: blur(2px);
  }
  .anc-drawer-backdrop > .anc-drawer[role="dialog"] {
    width: min(460px, calc(100vw - 32px));
    padding: var(--anc-space-lg);
  }
  .anc-drawer > .anc-notifs.anc-notifs--drawer {
    height: 100%;
    border-radius: var(--anc-radius-md);
    box-shadow:
      0 0 0 2px var(--anc-color-sunlight),
      0 8px 24px rgba(30, 23, 46, 0.36),
      0 6px 0 ${ink};
  }
  .anc-notifs-page {
    gap: var(--anc-space-lg);
  }
  .anc-notifs.anc-notifs--screen .anc-notifs__list {
    padding: var(--anc-space-lg);
    gap: var(--anc-space-md);
  }
}

/* ==========================================================================
   Phone Layout for Notifications Screen & Bottom-Sheet Drawer (#174, screens.md)
   Zero horizontal overflow at 390x844, >= 44px tap targets, bottom-sheet framing,
   safe-area insets, and clearance above #169's raised mobile bottom dock.
   ========================================================================== */
@media (max-width: ${NOTIFICATIONS_PHONE_MAX_WIDTH}) {
  .anc-notifs-page {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    gap: var(--anc-space-sm);
    overflow-x: clip;
    padding-bottom: calc(var(--anc-space-md) + ${tapTarget} / 2 + env(safe-area-inset-bottom, 0px));
  }
  .anc-notifs-page > * {
    min-width: 0;
    max-width: 100%;
  }

  /* Shrine Bell summary banner */
  .anc-notifs-banner {
    padding: var(--anc-space-sm) var(--anc-space-md);
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
  }
  .anc-notifs-banner__copy {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .anc-notifs-banner__eyebrow {
    font-size: 0.64rem;
    flex-wrap: wrap;
  }
  .anc-notifs-banner__title {
    font-size: 1.14rem;
    line-height: 1.22;
    overflow-wrap: anywhere;
  }
  .anc-notifs-banner__subtitle {
    font-size: 0.84rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .anc-notifs-banner__pills {
    min-width: 0;
    max-width: 100%;
  }
  .anc-notifs-banner__pills .anc-badge {
    max-width: 100%;
    white-space: normal;
  }

  /* Thumb-friendly >= 44px tap targets on every action button & close control */
  .anc-notifs-banner__controls .anc-button,
  .anc-notifs.anc-notifs--screen .anc-notifs__actions .anc-button,
  .anc-notifs.anc-notifs--drawer .anc-notifs__actions .anc-button,
  .anc-notifs.anc-notifs--drawer .anc-notifs__actions .anc-modal__close {
    min-height: ${tapTarget};
    min-width: ${tapTarget};
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  /* Pane & drawer headers and readable single-column notice cards */
  .anc-notifs.anc-notifs--screen,
  .anc-notifs.anc-notifs--drawer {
    width: 100%;
    max-width: 100%;
    min-width: 0;
  }
  .anc-notifs.anc-notifs--screen .anc-notifs__header,
  .anc-notifs.anc-notifs--drawer .anc-notifs__header {
    padding: var(--anc-space-sm) var(--anc-space-md);
    gap: var(--anc-space-xs) var(--anc-space-sm);
  }
  .anc-notifs.anc-notifs--screen .anc-notifs__title,
  .anc-notifs.anc-notifs--drawer .anc-notifs__title {
    font-size: 1.02rem;
    min-width: 0;
    flex: 1 1 auto;
    flex-wrap: wrap;
    gap: 6px;
  }
  .anc-notifs.anc-notifs--screen .anc-notifs__actions,
  .anc-notifs.anc-notifs--drawer .anc-notifs__actions {
    gap: var(--anc-space-xs);
    flex-wrap: wrap;
    justify-content: flex-end;
    max-width: 100%;
  }
  .anc-notifs.anc-notifs--screen .anc-notifs__list,
  .anc-notifs.anc-notifs--drawer .anc-notifs__list {
    padding: var(--anc-space-sm);
    gap: var(--anc-space-sm);
    overflow-x: hidden;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .anc-notifs.anc-notifs--screen .anc-notif,
  .anc-notifs.anc-notifs--drawer .anc-notif {
    min-width: 0;
    max-width: 100%;
  }
  .anc-notifs.anc-notifs--screen .anc-notif__button,
  .anc-notifs.anc-notifs--drawer .anc-notif__button {
    min-height: ${tapTarget};
    gap: var(--anc-space-sm);
    padding: var(--anc-space-sm) var(--anc-space-md);
    min-width: 0;
    max-width: 100%;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-notifs.anc-notifs--screen .anc-notif--unread .anc-notif__button,
  .anc-notifs.anc-notifs--drawer .anc-notif--unread .anc-notif__button {
    padding-left: calc(var(--anc-space-sm) + 6px);
  }
  .anc-notifs.anc-notifs--screen button.anc-notif__button:active,
  .anc-notifs.anc-notifs--drawer button.anc-notif__button:active {
    background: rgba(255, 255, 255, 0.56);
  }
  .anc-notifs.anc-notifs--screen .anc-notif__icon,
  .anc-notifs.anc-notifs--drawer .anc-notif__icon {
    width: 34px;
    height: 34px;
  }
  .anc-notifs.anc-notifs--screen .anc-notif__content,
  .anc-notifs.anc-notifs--drawer .anc-notif__content {
    min-width: 0;
    max-width: 100%;
    gap: 4px;
  }
  .anc-notifs.anc-notifs--screen .anc-notif__meta,
  .anc-notifs.anc-notifs--drawer .anc-notif__meta {
    min-width: 0;
    max-width: 100%;
    gap: 4px 6px;
  }
  .anc-notifs.anc-notifs--screen .anc-notif__headline,
  .anc-notifs.anc-notifs--drawer .anc-notif__headline {
    font-size: 0.92rem;
    line-height: 1.35;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .anc-notifs.anc-notifs--screen .anc-notif__text,
  .anc-notifs.anc-notifs--drawer .anc-notif__text {
    font-size: 0.86rem;
    line-height: 1.4;
    padding: 6px 8px;
    overflow-wrap: anywhere;
    word-break: break-word;
    max-width: 100%;
  }
  .anc-notifs.anc-notifs--screen .anc-notifs__empty,
  .anc-notifs.anc-notifs--drawer .anc-notifs__empty {
    margin: var(--anc-space-sm);
    padding: var(--anc-space-lg) var(--anc-space-md);
    font-size: 0.9rem;
    overflow-wrap: anywhere;
  }

  /* Bottom-sheet NotificationsDrawer framing with safe-area padding inside the sheet */
  .anc-drawer-backdrop[role="presentation"] {
    align-items: flex-end;
    justify-content: center;
    padding: 0;
  }
  .anc-drawer-backdrop > .anc-drawer[role="dialog"] {
    width: 100%;
    max-width: 100%;
    max-height: min(86dvh, calc(100dvh - 48px));
    padding: 0;
  }
  .anc-drawer > .anc-notifs.anc-notifs--drawer {
    height: auto;
    max-height: 100%;
    border-left: 0;
    border-right: 0;
    border-bottom: 0;
    border-radius: var(--anc-radius-lg) var(--anc-radius-lg) 0 0;
    box-shadow:
      inset 0 2px 0 var(--anc-color-gold-bright),
      0 -4px 0 ${ink};
  }
  .anc-drawer > .anc-notifs.anc-notifs--drawer .anc-notifs__header {
    position: relative;
    padding-top: calc(var(--anc-space-md) + 6px);
  }
  .anc-drawer > .anc-notifs.anc-notifs--drawer .anc-notifs__header::before {
    content: "";
    position: absolute;
    top: 6px;
    left: 50%;
    transform: translateX(-50%);
    width: 40px;
    height: 4px;
    border-radius: 999px;
    background: rgba(255, 225, 125, 0.72);
  }
  .anc-drawer > .anc-notifs.anc-notifs--drawer .anc-notifs__list {
    padding-bottom: calc(var(--anc-space-lg) + env(safe-area-inset-bottom, 0px));
  }
  .anc-drawer > .anc-notifs.anc-notifs--drawer .anc-notifs__empty {
    margin-bottom: calc(var(--anc-space-md) + env(safe-area-inset-bottom, 0px));
  }

  /* ChallengeAlert clears #169 raised mobile dock and uses >= 44px controls */
  .anc-challenge-alert {
    left: var(--anc-space-sm);
    right: var(--anc-space-sm);
    max-width: calc(100vw - var(--anc-space-md));
    bottom: calc(82px + env(safe-area-inset-bottom, 0px));
    flex-wrap: wrap;
  }
  .anc-challenge-alert__actions .anc-button,
  .anc-challenge-alert__actions .anc-modal__close {
    min-height: ${tapTarget};
    min-width: ${tapTarget};
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
}

/* Portrait phone stacking (<= 640px, covering 375px-430px / 390x844 iPhones) */
@media (max-width: ${NOTIFICATIONS_COMPACT_PHONE_MAX_WIDTH}) {
  .anc-notifs-banner__row {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-sm);
  }
  .anc-notifs-banner__copy {
    flex: none;
  }
  .anc-notifs-banner__controls {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: stretch;
    gap: var(--anc-space-xs);
  }
  .anc-notifs-banner__pills {
    flex: 1 0 100%;
  }
  .anc-notifs-banner__controls .anc-button {
    flex: 1 1 136px;
    width: 100%;
  }
  .anc-notifs.anc-notifs--screen .anc-notifs__header {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-xs);
  }
  .anc-notifs.anc-notifs--screen .anc-notifs__actions {
    width: 100%;
    justify-content: stretch;
  }
  .anc-notifs.anc-notifs--screen .anc-notifs__actions .anc-button {
    width: 100%;
  }
}

@media (max-width: 359.98px) {
  .anc-notifs-banner__controls .anc-button {
    flex: 1 0 100%;
  }
  .anc-notifs.anc-notifs--screen .anc-notif__icon,
  .anc-notifs.anc-notifs--drawer .anc-notif__icon {
    width: 28px;
    height: 28px;
  }
}

@media (hover: hover) {
  .anc-notifs.anc-notifs--screen .anc-notifs__actions .anc-button--ghost:hover:not(:disabled),
  .anc-notifs.anc-notifs--drawer .anc-notifs__actions .anc-button--ghost:hover:not(:disabled) {
    background: var(--anc-color-gold-bright);
    color: ${ink};
    border-color: ${ink};
  }
  .anc-notifs.anc-notifs--drawer .anc-notifs__actions .anc-modal__close:hover:not(:disabled) {
    background: var(--anc-color-gold-bright);
  }
  .anc-notifs.anc-notifs--screen .anc-notif:hover,
  .anc-notifs.anc-notifs--drawer .anc-notif:hover {
    transform: translateY(-1px);
    box-shadow:
      inset 0 2px 0 var(--anc-color-white),
      0 4px 0 ${ink};
  }
  .anc-notifs.anc-notifs--screen .anc-notif--unread:hover,
  .anc-notifs.anc-notifs--drawer .anc-notif--unread:hover {
    box-shadow:
      inset 6px 0 0 var(--anc-color-sunlight),
      inset 0 2px 0 var(--anc-color-white),
      0 4px 0 ${ink};
  }
  .anc-notifs.anc-notifs--screen button.anc-notif__button:hover,
  .anc-notifs.anc-notifs--drawer button.anc-notif__button:hover {
    background: rgba(255, 255, 255, 0.45);
  }
}

@media (prefers-reduced-motion: reduce) {
  .anc-notifs.anc-notifs--screen .anc-notif,
  .anc-notifs.anc-notifs--drawer .anc-notif,
  .anc-notifs.anc-notifs--screen .anc-notif__button,
  .anc-notifs.anc-notifs--drawer .anc-notif__button {
    transition: none;
  }
  .anc-notifs.anc-notifs--screen .anc-notif:hover,
  .anc-notifs.anc-notifs--drawer .anc-notif:hover {
    transform: none;
  }
}
`;

let activeNotificationStyleMounts = 0;

/**
 * Injects the Notifications stylesheet into `document.head` and returns a ref-counted cleanup
 * that removes the `<style>` tag when the last signed-in shell unmounts.
 */
export function mountNotificationsScreenStyles(
  doc: Document | undefined = typeof document !== "undefined" ? document : undefined,
): () => void {
  if (!doc || !doc.head) return () => {};
  activeNotificationStyleMounts += 1;
  if (!doc.getElementById(NOTIFICATIONS_STYLE_ID)) {
    const el = doc.createElement("style");
    el.id = NOTIFICATIONS_STYLE_ID;
    el.setAttribute(STYLE_ATTR, "");
    el.textContent = notificationsScreenCss;
    doc.head.appendChild(el);
  }
  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    activeNotificationStyleMounts = Math.max(0, activeNotificationStyleMounts - 1);
    if (activeNotificationStyleMounts === 0) {
      doc.getElementById(NOTIFICATIONS_STYLE_ID)?.remove();
    }
  };
}

export function useNotificationsScreenStyles(): void {
  useIsomorphicLayoutEffect(() => mountNotificationsScreenStyles(), []);
}

/** Mounts the Daylight Shrine stylesheet for both the Notifications screen and slide-out drawer. */
export function NotificationsScreenStyles() {
  useNotificationsScreenStyles();
  return null;
}
