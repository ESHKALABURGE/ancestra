// Daylight Shrine laptop styling for NotificationsScreen & NotificationsDrawer (#124, D-13, D-48, D-82).
import { useEffect, useLayoutEffect } from "react";
import { breakpoints } from "../ui-kit";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const ink = "var(--anc-color-ink)";
export const NOTIFICATIONS_STYLE_ID = "anc-notifications-styles";
const STYLE_ATTR = "data-anc-notifications-styles";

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
