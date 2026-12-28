// Daylight Shrine Traveler Passport laptop and mobile phone styling for ProfileScreen (#124, #174, D-48, D-82, D-83).
import { useEffect, useLayoutEffect } from "react";
import { breakpoints, MIN_TAP_TARGET } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const ink = "var(--anc-color-ink)";
const tapTarget = `var(--anc-tap, ${MIN_TAP_TARGET}px)`;
export const PROFILE_STYLE_ID = "anc-profile-styles";
const STYLE_ATTR = "data-anc-profile-styles";

/** Phone breakpoint aligned with #169 AppShell (375px-430px iPhones up to tablet). */
export const PROFILE_PHONE_MAX_WIDTH = PHONE_MAX_WIDTH;

/** Compact portrait phone stacking breakpoint (covers <= 640px and 390x844 iPhones). */
export const PROFILE_COMPACT_PHONE_MAX_WIDTH = "640px";

export const profileScreenCss = `
/* ==========================================================================
   Traveler Shrine Passport - Laptop Daylight Shrine Layout (#124)
   ========================================================================== */
.anc-profile-shell[data-profile-theme="daylight-shrine"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-md);
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  min-width: 0;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] > .anc-card + .anc-card,
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-card + .anc-card {
  margin-top: 0;
}

/* ---- Warm Parchment Passport Crest Banner ---- */
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport {
  position: relative;
  overflow: hidden;
  border: 2px solid ${ink};
  background:
    radial-gradient(circle at 92% 14%, rgba(255, 225, 125, 0.48) 0%, transparent 46%),
    radial-gradient(circle at 8% 88%, rgba(242, 179, 61, 0.16) 0%, transparent 42%),
    linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 38%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -3px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-profile-passport__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--anc-space-sm) var(--anc-space-md);
  padding-bottom: var(--anc-space-md);
  margin-bottom: var(--anc-space-md);
  border-bottom: 2px solid rgba(30, 23, 46, 0.16);
}
.anc-profile-passport__heading {
  display: grid;
  gap: 4px;
  min-width: 0;
  flex: 1 1 280px;
}
.anc-profile-passport__eyebrow {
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
.anc-profile-passport__eyebrow .anc-icon {
  color: var(--anc-color-sunlight-deep);
}
.anc-profile-passport__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.32rem;
  font-weight: 800;
  color: ${ink};
  line-height: 1.2;
}
.anc-profile-passport__subtitle {
  margin: 0;
  font-size: 0.88rem;
  color: var(--anc-color-ink-soft);
}
.anc-profile-passport__meta {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--anc-space-sm);
}

/* What's new stands with sound and the guide on a phone, and up here on a wider screen */
.anc-phone-tools > .anc-wn-open { grid-column: 1 / -1; }

/* ---- Crisp Energy / Total Level / Disputed % Stat Plaques ---- */
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crests {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-md);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest {
  display: flex;
  align-items: center;
  gap: var(--anc-space-md);
  padding: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
  min-width: 0;
  transition: transform 110ms ease, box-shadow 110ms ease;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest--energy {
  border-left: 6px solid var(--anc-color-sunlight);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest--owed {
  border-left: 6px solid var(--anc-color-ember);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-class-emberoth-soft) 100%);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest--level {
  border-left: 6px solid var(--anc-color-plum);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest--disputed {
  border-left: 6px solid var(--anc-color-sky);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow: 0 2px 0 ${ink};
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest--energy .anc-profile-crest__icon {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest--owed .anc-profile-crest__icon {
  background: linear-gradient(180deg, var(--anc-color-ember) 0%, #8e2d20 100%);
  color: var(--anc-color-white);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest--level .anc-profile-crest__icon {
  background: linear-gradient(180deg, var(--anc-color-plum) 0%, var(--anc-color-mystery-edge) 100%);
  color: var(--anc-color-gold-bright);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest--disputed .anc-profile-crest__icon {
  background: linear-gradient(180deg, var(--anc-color-sky) 0%, #274f7d 100%);
  color: var(--anc-color-parchment-light);
}
.anc-profile-crest__body {
  min-width: 0;
  display: grid;
  gap: 2px;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest__label {
  display: block;
  font-family: var(--anc-font-pixel);
  font-size: 0.66rem;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--anc-color-ink-soft);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest__value {
  display: block;
  font-family: var(--anc-font-pixel);
  font-size: 1.32rem;
  font-weight: 700;
  color: ${ink};
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest--owed .anc-profile-crest__value {
  color: var(--anc-color-ember);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest__hint {
  display: block;
  font-size: 0.78rem;
  color: var(--anc-color-ink-soft);
}

/* ---- ProfilePanel Daylight Shrine Laptop Enhancement ---- */
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile {
  gap: var(--anc-space-md);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__head {
  padding: var(--anc-space-md) var(--anc-space-lg);
  background:
    radial-gradient(circle at 92% 20%, rgba(255, 225, 125, 0.28) 0%, transparent 45%),
    linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 42%, var(--anc-color-timber-dark) 100%);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.24),
    inset 0 -3px 0 var(--anc-color-sunlight),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__avatar {
  width: 72px;
  height: 72px;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(180deg, var(--anc-color-plum) 0%, var(--anc-color-mystery-edge) 100%);
  color: var(--anc-color-gold-bright);
  font-size: 2rem;
  text-shadow: 0 2px 0 ${ink};
  box-shadow:
    inset 0 0 0 3px var(--anc-color-sunlight),
    0 4px 0 ${ink};
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__name {
  padding: 4px var(--anc-space-md);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  font-size: 1.45rem;
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 ${ink};
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__badges {
  gap: var(--anc-space-sm);
}

/* ---- Three-Plaque Laptop Stat Grid (Disputed, Lifetime, Daily Reset) ---- */
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__grid > .anc-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 42%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -2px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__grid > .anc-disputed {
  border-top: 5px solid var(--anc-color-sunlight);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__grid > .anc-profile__record {
  border-top: 5px solid var(--anc-color-plum);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__grid > .anc-profile__reset {
  border-top: 5px solid var(--anc-color-sky);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__grid .anc-card__title {
  padding-bottom: var(--anc-space-xs);
  border-bottom: 2px dashed var(--anc-color-parchment-deep);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-disputed__value {
  font-size: 2.4rem;
  color: ${ink};
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-disputed--empty .anc-disputed__value {
  color: var(--anc-color-ink-soft);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-disputed__note {
  margin-top: auto;
  padding-top: var(--anc-space-sm);
  border-top: 1px dashed var(--anc-color-parchment-deep);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__stats {
  margin-top: var(--anc-space-xs);
  gap: var(--anc-space-sm);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__stat {
  padding: var(--anc-space-md) var(--anc-space-xs);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-parchment-deep);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__stat dt {
  font-family: var(--anc-font-pixel);
  font-size: 0.64rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__stat dd {
  font-size: 1.38rem;
  font-variant-numeric: tabular-nums;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__reset-time {
  padding: var(--anc-space-sm) var(--anc-space-md);
  margin-bottom: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-white);
  box-shadow: inset 0 2px 0 var(--anc-color-parchment-light), 0 2px 0 var(--anc-color-parchment-deep);
  font-size: 1.15rem;
}

/* ---- Five-Guild Skill Levels Ledger ---- */
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__skills {
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 35%, var(--anc-color-parchment) 100%);
  border-top: 5px solid var(--anc-color-moss);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__skills .anc-skill {
  transition: transform 110ms ease, box-shadow 110ms ease;
}

/* ---- Carved Stone Account Gatehouse ---- */
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-gatehouse {
  border-left: 6px solid var(--anc-color-timber);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-gate {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--anc-space-md);
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-gate__copy {
  margin: 0;
  font-size: 0.92rem;
  color: var(--anc-color-ink-soft);
  flex: 1 1 280px;
}
.anc-profile-empty__actions {
  margin-top: var(--anc-space-md);
}

/* ---- Private Saved Errors Ledger (<SavedErrors />, #511) ---- */
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors {
  border-left: 6px solid var(--anc-color-ember);
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__intro,
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__empty {
  margin: 0 0 var(--anc-space-sm);
  font-size: 0.88rem;
  color: var(--anc-color-ink-soft);
  overflow-wrap: anywhere;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__empty {
  margin-bottom: 0;
  font-weight: 700;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__list {
  list-style: none;
  margin: var(--anc-space-md) 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-sm);
  min-width: 0;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__item {
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 var(--anc-color-stone-shadow);
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__title {
  margin: 0 0 4px;
  font-family: var(--anc-font-heading);
  font-size: 0.96rem;
  font-weight: 800;
  color: ${ink};
  line-height: 1.3;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__when {
  margin: 0 0 var(--anc-space-xs);
  font-size: 0.84rem;
  color: var(--anc-color-ink-soft);
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__details {
  margin-top: var(--anc-space-xs);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: rgba(255, 255, 255, 0.72);
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__summary {
  display: flex;
  align-items: center;
  min-height: ${tapTarget};
  padding: var(--anc-space-xs) var(--anc-space-sm);
  font-size: 0.86rem;
  font-weight: 800;
  color: ${ink};
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__meta {
  list-style: none;
  margin: 0;
  padding: var(--anc-space-xs) var(--anc-space-sm) var(--anc-space-sm);
  border-top: 1px dashed var(--anc-color-stone-dark);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
  font-family: var(--anc-font-numeric);
  font-size: 0.78rem;
  line-height: 1.4;
  color: ${ink};
  min-width: 0;
}
.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__meta li {
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}

/* ---- Tablet & Laptop Responsive Breakpoints ---- */
@media (min-width: ${breakpoints.tablet}px) {
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crests {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (min-width: ${breakpoints.laptop}px) {
  .anc-profile-shell[data-profile-theme="daylight-shrine"] {
    gap: var(--anc-space-lg);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile {
    gap: var(--anc-space-lg);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crests {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crests--other {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* ==========================================================================
   Phone Layout for Profile Screen (#174, screens.md)
   Zero horizontal overflow at 390x844 (Passport, ProfilePanel, Disputed % meter,
   Daily reset, Skill levels, Account gatehouse, and SavedErrors), >= 44px tap
   targets, clean vertical stacking, and safe clearance above #169 bottom dock.
   ========================================================================== */
@media (max-width: ${PROFILE_PHONE_MAX_WIDTH}) {
  .anc-profile-shell[data-profile-theme="daylight-shrine"] {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    gap: var(--anc-space-sm);
    overflow-x: clip;
    padding-bottom: calc(var(--anc-space-md) + ${tapTarget} / 2 + env(safe-area-inset-bottom, 0px));
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] > *,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-card,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__grid > * {
    min-width: 0;
    max-width: 100%;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-card {
    padding: var(--anc-space-sm) var(--anc-space-md);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-card__title {
    font-size: 1.05rem;
    margin-bottom: var(--anc-space-sm);
  }

  /* Thumb-friendly >= 44px tap targets on every Profile button & details trigger */
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-button,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-button--small,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__summary {
    min-height: ${tapTarget};
    min-width: ${tapTarget};
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  /* Traveler Shrine Passport banner & crests */
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__top {
    padding-bottom: var(--anc-space-sm);
    margin-bottom: var(--anc-space-sm);
    gap: var(--anc-space-sm);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__eyebrow {
    font-size: 0.62rem;
    flex-wrap: wrap;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__title {
    font-size: 1.15rem;
    overflow-wrap: anywhere;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__subtitle {
    font-size: 0.84rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__meta {
    max-width: 100%;
    gap: var(--anc-space-xs);
  }
  .anc-profile-passport__meta .anc-wn-open { display: none; }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__meta .anc-badge {
    max-width: 100%;
    white-space: normal;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crests {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--anc-space-sm);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest {
    padding: var(--anc-space-sm) var(--anc-space-md);
    gap: var(--anc-space-sm);
    min-width: 0;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest__icon {
    width: 40px;
    height: 40px;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest__value {
    font-size: 1.18rem;
    overflow-wrap: anywhere;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest__hint {
    font-size: 0.78rem;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  /* ProfilePanel identity head with safe wrapping for long player display names */
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile {
    gap: var(--anc-space-sm);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__head {
    padding: var(--anc-space-md);
    gap: var(--anc-space-sm);
    min-width: 0;
    max-width: 100%;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__avatar {
    width: 56px;
    height: 56px;
    font-size: 1.55rem;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__who {
    flex: 1 1 auto;
    min-width: 0;
    max-width: 100%;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__name {
    font-size: 1.15rem;
    line-height: 1.22;
    padding: 3px var(--anc-space-sm);
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__badges {
    gap: var(--anc-space-xs);
    max-width: 100%;
  }

  /* Single-column Disputed % meter, Lifetime record, Daily reset & Five-Guild Skills */
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__grid {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--anc-space-sm);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-disputed__value {
    font-size: 2rem;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-disputed__bar {
    min-width: 0;
    max-width: 100%;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-disputed__detail,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-disputed__note,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__hint {
    overflow-wrap: anywhere;
    line-height: 1.4;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--anc-space-xs);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__stat {
    min-width: 0;
    padding: var(--anc-space-sm) var(--anc-space-xs);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__stat dt {
    font-size: 0.6rem;
    text-align: center;
    overflow-wrap: anywhere;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__stat dd {
    font-size: 1.18rem;
    overflow-wrap: anywhere;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__reset-time {
    padding: var(--anc-space-sm);
    font-size: 0.96rem;
    line-height: 1.35;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-skills__total {
    flex-wrap: wrap;
    padding: var(--anc-space-sm);
    margin-bottom: var(--anc-space-sm);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-skills__list {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--anc-space-sm);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-skill {
    min-width: 0;
    max-width: 100%;
    padding: var(--anc-space-sm);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-skill__head {
    min-width: 0;
    gap: var(--anc-space-xs);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-skill__name {
    min-width: 0;
    font-size: 0.96rem;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__item {
    padding: var(--anc-space-sm);
  }
}

/* Portrait phone stacking (<= 640px, covering 375px-430px / 390x844 iPhones) */
@media (max-width: ${PROFILE_COMPACT_PHONE_MAX_WIDTH}) {
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__top {
    flex-direction: column;
    align-items: stretch;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__heading {
    flex: none;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__meta {
    display: flex;
    width: 100%;
    justify-content: space-between;
    align-items: center;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-gate {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-sm);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-gate__copy {
    flex: none;
    font-size: 0.88rem;
    line-height: 1.4;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-gate .anc-button,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-empty__actions .anc-button,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__actions .anc-button,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__toggle {
    width: 100%;
  }
}

@media (max-width: 359.98px) {
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__meta {
    flex-direction: column;
    align-items: stretch;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__meta .anc-button {
    width: 100%;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__avatar {
    width: 48px;
    height: 48px;
    font-size: 1.35rem;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__stats {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (hover: hover) {
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest:hover {
    transform: translateY(-1px);
    box-shadow: inset 0 2px 0 var(--anc-color-white), 0 4px 0 var(--anc-color-stone-shadow);
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__skills .anc-skill:hover {
    transform: translateY(-1px);
    box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
  }
}

@media (prefers-reduced-motion: reduce) {
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__skills .anc-skill {
    transition: none;
  }
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crest:hover,
  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__skills .anc-skill:hover {
    transform: none;
  }
}
`;

let activeProfileStyleMounts = 0;

/**
 * Injects the ProfileScreen stylesheet into `document.head` and returns a ref-counted cleanup
 * that removes the `<style>` tag when the last ProfileScreen unmounts.
 */
export function mountProfileScreenStyles(doc: Document | undefined = typeof document !== "undefined" ? document : undefined): () => void {
  if (!doc || !doc.head) return () => {};
  activeProfileStyleMounts += 1;
  if (!doc.getElementById(PROFILE_STYLE_ID)) {
    const el = doc.createElement("style");
    el.id = PROFILE_STYLE_ID;
    el.setAttribute(STYLE_ATTR, "");
    el.textContent = profileScreenCss;
    doc.head.appendChild(el);
  }
  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    activeProfileStyleMounts = Math.max(0, activeProfileStyleMounts - 1);
    if (activeProfileStyleMounts === 0) {
      doc.getElementById(PROFILE_STYLE_ID)?.remove();
    }
  };
}

export function useProfileScreenStyles(): void {
  useIsomorphicLayoutEffect(() => mountProfileScreenStyles(), []);
}

/** Mounts the Daylight Shrine Traveler Passport stylesheet cleanly while ProfileScreen is active. */
export function ProfileScreenStyles() {
  useProfileScreenStyles();
  return null;
}
