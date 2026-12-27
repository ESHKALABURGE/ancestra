// Stylesheet dedicated to the Daylight Shrine onboarding flow:
// SignInScreen, CreatePlayerScreen, and StarterScreen (#387, D-82, D-83).
// All classes use the `.anc-ob-` prefix so they never collide with ui-kit or other screens.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";

const ink = "var(--anc-color-ink)";

export const onboardingCss = `
/* ==========================================================================
   Onboarding Shared Frame & Carved Shrine Primitives
   ========================================================================== */
.anc-frame.anc-ob-frame {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  grid-template-areas: "header" "main";
}

.anc-ob-header-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-ob-shell {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  display: grid;
  gap: var(--anc-space-lg);
}

.anc-ob-shell--medium {
  max-width: 1060px;
}

.anc-ob-shell--ceremony {
  max-width: 920px;
}

.anc-ob-alert {
  margin: var(--anc-space-sm) 0;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-left: 6px solid var(--anc-color-ember);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #FFF5F2 0%, #FCE5DD 100%);
  color: var(--anc-color-ember);
  font-size: 0.9rem;
  font-weight: 800;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 rgba(30, 23, 46, 0.25);
}

.anc-ob-alert:empty {
  display: none;
  margin: 0;
  padding: 0;
  border: 0;
}

/* ==========================================================================
   1. SignInScreen — Daylight Shrine Portal & Hero Showcase
   ========================================================================== */
.anc-ob-portal {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-lg);
  align-items: start;
}

.anc-ob-hero-col {
  display: grid;
  gap: var(--anc-space-md);
  min-width: 0;
}

.anc-ob-hero-monument {
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 22%, var(--anc-color-timber-dark) 100%);
  padding: 6px;
  box-shadow:
    inset 0 2px 0 rgba(255, 225, 125, 0.35),
    inset 0 -3px 0 rgba(30, 23, 46, 0.55),
    0 6px 0 var(--anc-color-stone-shadow);
  overflow: hidden;
}

.anc-ob-hero-stage {
  position: relative;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  overflow: hidden;
  background: var(--anc-color-timber-dark);
  box-shadow: inset 0 0 0 2px rgba(242, 179, 61, 0.45);
}

.anc-ob-hero-img {
  display: block;
  width: 100%;
  height: auto;
  min-height: 180px;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  object-position: center 45%;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}

.anc-ob-hero-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 42% 18%, rgba(255, 225, 125, 0.24) 0%, transparent 56%),
    linear-gradient(
      180deg,
      rgba(30, 23, 46, 0.24) 0%,
      rgba(30, 23, 46, 0) 24%,
      rgba(30, 23, 46, 0) 50%,
      rgba(30, 23, 46, 0.68) 78%,
      rgba(30, 23, 46, 0.92) 100%
    );
}

.anc-ob-hero-ribbon {
  position: absolute;
  top: var(--anc-space-sm);
  left: var(--anc-space-sm);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.94);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-ob-hero-crest {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: var(--anc-space-md) var(--anc-space-md) var(--anc-space-sm);
  display: grid;
  gap: 4px;
}

.anc-ob-hero-title-row {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
}

.anc-ob-hero-title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: clamp(1.75rem, 4.2vw, 2.65rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0.12em;
  color: var(--anc-color-gold-bright);
  text-shadow:
    0 3px 0 ${ink},
    2px 0 0 ${ink},
    -2px 0 0 ${ink},
    0 -1px 0 ${ink},
    0 0 18px rgba(242, 179, 61, 0.55);
}

.anc-ob-hero-diamond {
  width: 8px;
  height: 8px;
  flex: none;
  background: var(--anc-color-sunlight);
  border: 2px solid ${ink};
  transform: rotate(45deg);
  box-shadow: 0 1px 0 ${ink};
}

.anc-ob-hero-tagline {
  margin: 0;
  max-width: 52ch;
  color: var(--anc-color-parchment-light);
  font-family: var(--anc-font-body);
  font-size: clamp(0.88rem, 1.8vw, 1rem);
  font-weight: 700;
  line-height: 1.35;
  text-shadow: 0 2px 0 ${ink}, 0 1px 4px rgba(30, 23, 46, 0.9);
}

.anc-ob-parade-panel {
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -3px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
  padding: var(--anc-space-sm) var(--anc-space-md) var(--anc-space-md);
  display: grid;
  gap: var(--anc-space-sm);
}

.anc-ob-parade-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  border-bottom: 2px solid var(--anc-color-parchment-deep);
  padding-bottom: var(--anc-space-xs);
}

.anc-ob-parade-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--anc-font-pixel);
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--anc-color-timber-dark);
  letter-spacing: 0.03em;
}

.anc-ob-parade-sub {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-ob-parade-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--anc-space-sm);
}

.anc-ob-parade-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  padding: var(--anc-space-xs) var(--anc-space-xs) var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    radial-gradient(circle at 50% 42%, var(--anc-ob-tile-soft, var(--anc-color-parchment-light)) 0%, var(--anc-color-parchment-light) 74%),
    var(--anc-color-parchment-light);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -6px 0 rgba(142, 132, 115, 0.28),
    0 2px 0 var(--anc-color-stone-shadow);
  overflow: hidden;
}

.anc-ob-parade-sprite {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 96px;
}

.anc-ob-pillars {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-xs);
}

.anc-ob-pillar {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  padding: 6px var(--anc-space-sm);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.8);
  font-size: 0.8rem;
  font-weight: 700;
  color: ${ink};
}

.anc-ob-pillar__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-sunlight);
  color: ${ink};
  box-shadow: 0 2px 0 ${ink};
}

/* Auth Portal Shrine Card */
.anc-ob-auth-col {
  display: grid;
  gap: var(--anc-space-sm);
  min-width: 0;
}

.anc-ob-mode-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 4px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-timber-dark) 0%, var(--anc-color-timber) 100%);
  box-shadow: inset 0 2px 0 rgba(30, 23, 46, 0.45), 0 3px 0 var(--anc-color-stone-shadow);
}

.anc-ob-mode-btn {
  min-height: var(--anc-tap);
  padding: var(--anc-space-xs) var(--anc-space-sm);
  border: 2px solid transparent;
  border-radius: var(--anc-radius-sm);
  background: transparent;
  color: var(--anc-color-parchment-light);
  font-family: var(--anc-font-pixel);
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-shadow: 0 1px 0 ${ink};
  cursor: pointer;
  transition: transform 60ms steps(1), background-color 60ms steps(1);
}

.anc-ob-mode-btn--active {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 65%, var(--anc-color-sunlight-deep) 100%);
  color: ${ink};
  border-color: ${ink};
  text-shadow: none;
  box-shadow:
    inset 0 2px 0 var(--anc-color-parchment-light),
    inset 0 -2px 0 var(--anc-color-gold-border),
    0 2px 0 ${ink};
}

.anc-ob-mode-btn:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}

.anc-ob-auth-intro {
  margin: 0 0 var(--anc-space-md);
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--anc-color-ink-soft);
}

.anc-ob-auth-form {
  display: grid;
  gap: var(--anc-space-md);
}

.anc-ob-auth-form .anc-input {
  width: 100%;
}

.anc-ob-auth-form .anc-field + .anc-field {
  margin-top: 0;
}

.anc-ob-password-guide {
  display: grid;
  gap: 6px;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid var(--anc-color-stone-dark);
  border-left: 4px solid var(--anc-color-sunlight-deep);
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.85);
  font-size: 0.84rem;
  color: var(--anc-color-ink-soft);
}

.anc-ob-password-guide p {
  margin: 0;
}

.anc-ob-password-meter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
}

.anc-ob-auth-actions {
  display: grid;
  gap: var(--anc-space-sm);
}

.anc-ob-auth-footer {
  display: flex;
  justify-content: center;
  padding-top: var(--anc-space-xs);
  border-top: 2px dashed var(--anc-color-parchment-deep);
}

@media (min-width: 560px) {
  .anc-ob-parade-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .anc-ob-pillars {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-ob-portal {
    grid-template-columns: minmax(0, 1.32fr) minmax(350px, 420px);
    gap: var(--anc-space-xl);
  }
}

/* ==========================================================================
   2. CreatePlayerScreen — Two-Stage Visual Quest Scroll & First-Six Grid
   ========================================================================== */
.anc-ob-quest-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-md);
  flex-wrap: wrap;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 24%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-parchment-light);
  box-shadow: inset 0 2px 0 rgba(255, 225, 125, 0.25), 0 4px 0 var(--anc-color-stone-shadow);
}

.anc-ob-quest-banner__copy {
  display: grid;
  gap: 2px;
}

.anc-ob-quest-banner__kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  color: var(--anc-color-gold-bright);
  letter-spacing: 0.04em;
}

.anc-ob-quest-banner__text {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--anc-color-parchment-light);
}

.anc-ob-steps {
  display: flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-ob-step {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(30, 23, 46, 0.35);
  color: var(--anc-color-parchment);
  font-family: var(--anc-font-pixel);
  font-size: 0.66rem;
  font-weight: 700;
}

.anc-ob-step--done {
  background: var(--anc-color-moss);
  color: var(--anc-color-white);
}

.anc-ob-step--active {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 1px 0 var(--anc-color-white);
}

.anc-frame .anc-ob-fieldset {
  margin: 0;
  padding: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, rgba(246, 231, 193, 0.72) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-parchment-deep);
}

.anc-frame .anc-ob-fieldset + .anc-ob-fieldset {
  margin-top: var(--anc-space-lg);
}

.anc-frame .anc-ob-fieldset:disabled {
  opacity: 0.8;
}

.anc-frame .anc-ob-legend {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  font-family: var(--anc-font-heading);
  font-weight: 800;
  font-size: 1rem;
  letter-spacing: 0.03em;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-ob-identity-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-md);
  margin-top: var(--anc-space-sm);
}

.anc-ob-subpanel {
  display: grid;
  gap: var(--anc-space-sm);
  align-content: start;
  padding: var(--anc-space-md);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  box-shadow: inset 0 2px 0 var(--anc-color-white);
}

.anc-ob-subpanel .anc-input {
  width: 100%;
}

.anc-ob-traveler-preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-xs) var(--anc-space-sm);
  border: 2px dashed var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment);
}

.anc-ob-traveler-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-sm);
  min-width: 0;
}

.anc-ob-traveler-crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: 999px;
  background: linear-gradient(180deg, var(--anc-color-plum) 0%, var(--anc-color-mystery-edge) 100%);
  color: var(--anc-color-white);
  font-family: var(--anc-font-heading);
  font-weight: 800;
  font-size: 1rem;
  box-shadow: 0 2px 0 ${ink};
}

.anc-ob-traveler-name {
  font-family: var(--anc-font-heading);
  font-weight: 800;
  color: ${ink};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.anc-ob-clock-row {
  display: flex;
  align-items: flex-end;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
}

.anc-ob-clock-input {
  flex: 1 1 150px;
}

.anc-ob-tz-plaque {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: var(--anc-tap);
  padding: 4px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  color: ${ink};
  font-size: 0.82rem;
  font-weight: 800;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5);
}

.anc-ob-clock-note {
  margin: 0;
  padding: var(--anc-space-xs) var(--anc-space-sm);
  border-left: 4px solid var(--anc-color-sunlight-deep);
  background: rgba(234, 211, 160, 0.45);
  border-radius: 0 var(--anc-radius-sm) var(--anc-radius-sm) 0;
  font-size: 0.85rem;
  color: ${ink};
}

.anc-ob-ancestor-intro {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  margin: var(--anc-space-xs) 0 var(--anc-space-md);
}

.anc-ob-ancestor-intro p {
  margin: 0;
  font-size: 0.92rem;
}

.anc-ob-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-xl);
  border: 2px dashed var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-family: var(--anc-font-pixel);
  font-size: 0.82rem;
  color: var(--anc-color-ink-soft);
}

/* Visual 6-Class Ancestor Grid */
.anc-ob-class-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-md);
}

.anc-ob-class-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -3px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
  cursor: pointer;
  transition: transform 80ms steps(2), box-shadow 80ms steps(2), border-color 80ms steps(2);
}

.anc-frame .anc-ob-class-card__radio {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 20px;
  height: 20px;
  margin: 0;
  opacity: 0;
  pointer-events: none;
}

.anc-ob-class-card:focus-within {
  outline: 3px solid var(--anc-color-sky);
  outline-offset: 2px;
}

.anc-ob-class-card--selected {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 45%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 0 0 3px var(--anc-color-sunlight),
    0 6px 0 ${ink};
  transform: translateY(-2px);
}

.anc-ob-class-card--locked {
  cursor: default;
}

.anc-ob-class-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-xs);
}

.anc-ob-class-card__seal {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-stone-light);
  color: var(--anc-color-ink-soft);
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  font-weight: 700;
}

.anc-ob-class-card--selected .anc-ob-class-card__seal {
  border-color: ${ink};
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: 0 2px 0 ${ink};
}

.anc-ob-class-card__stage {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
  padding: 4px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    radial-gradient(circle at 50% 44%, var(--anc-ob-class-soft, var(--anc-color-parchment-light)) 0%, var(--anc-color-parchment-light) 74%),
    var(--anc-color-parchment-light);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.75),
    inset 0 -10px 0 rgba(107, 98, 83, 0.16);
  overflow: hidden;
}

.anc-ob-class-card--selected .anc-ob-class-card__stage {
  border-color: var(--anc-color-gold-border);
  background:
    radial-gradient(circle at 50% 42%, rgba(255, 225, 125, 0.5) 0%, var(--anc-ob-class-soft, var(--anc-color-parchment-light)) 58%, var(--anc-color-parchment-light) 100%);
  box-shadow:
    inset 0 0 0 2px rgba(242, 179, 61, 0.55),
    inset 0 -10px 0 rgba(163, 106, 18, 0.18);
}

.anc-ob-class-card__plinth {
  position: absolute;
  left: 24%;
  right: 24%;
  bottom: 12px;
  height: 12px;
  border: 0;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(30, 23, 46, 0.28) 0%, rgba(30, 23, 46, 0.1) 58%, transparent 74%);
  pointer-events: none;
}

.anc-ob-class-card__body {
  display: grid;
  gap: 4px;
  flex: 1;
}

.anc-ob-class-card__title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-ob-class-card__name {
  font-family: var(--anc-font-heading);
  font-size: 1.08rem;
  font-weight: 800;
  color: ${ink};
}

.anc-ob-class-card__role {
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  font-weight: 700;
  color: var(--anc-ob-class-color, var(--anc-color-timber));
}

.anc-ob-class-card__theme {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--anc-color-ink-soft);
}

.anc-ob-class-card__matchup {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
  padding-top: 6px;
  border-top: 2px dashed var(--anc-color-parchment-deep);
  font-size: 0.74rem;
  font-weight: 800;
  color: var(--anc-color-ink-soft);
}

.anc-ob-match-up {
  color: var(--anc-color-moss);
}

.anc-ob-match-down {
  color: var(--anc-color-ember);
}

/* Dramatic Carved Confirmation Banner */
.anc-ob-submit-bar {
  margin-top: var(--anc-space-lg);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-md);
  flex-wrap: wrap;
  padding: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5), 0 3px 0 var(--anc-color-stone-shadow);
}

.anc-ob-submit-summary {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  font-size: 0.88rem;
  font-weight: 700;
  color: ${ink};
}

.anc-ob-confirm-banner {
  margin-top: var(--anc-space-lg);
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 20%, var(--anc-color-timber-dark) 100%);
  padding: 6px;
  box-shadow:
    inset 0 2px 0 rgba(255, 225, 125, 0.4),
    0 6px 0 ${ink};
}

.anc-ob-confirm-inner {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-md);
  align-items: center;
  padding: var(--anc-space-md);
  border: 2px solid var(--anc-color-sunlight);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 45%, var(--anc-color-parchment) 100%);
}

.anc-ob-confirm-preview {
  display: flex;
  align-items: center;
  gap: var(--anc-space-md);
  flex-wrap: wrap;
}

.anc-ob-confirm-medallion {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 104px;
  height: 104px;
  flex: none;
  border: 2px solid var(--anc-color-gold-border);
  border-radius: var(--anc-radius-sm);
  background: radial-gradient(circle at 50% 45%, rgba(255, 225, 125, 0.45) 0%, var(--anc-color-parchment-light) 75%);
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight), 0 3px 0 ${ink};
}

.anc-ob-confirm-copy {
  flex: 1 1 240px;
  display: grid;
  gap: var(--anc-space-xs);
}

.anc-ob-confirm-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--anc-font-pixel);
  font-size: 0.7rem;
  color: var(--anc-color-ember);
  letter-spacing: 0.04em;
}

.anc-ob-confirm-alert {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.05rem;
  color: ${ink};
}

.anc-ob-confirm-facts {
  display: flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-ob-confirm-actions {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
}

@media (hover: hover) {
  .anc-ob-class-card:not(.anc-ob-class-card--locked):hover {
    transform: translateY(-2px);
    border-color: var(--anc-color-gold-border);
    box-shadow:
      inset 0 2px 0 var(--anc-color-white),
      0 0 0 2px rgba(242, 179, 61, 0.55),
      0 6px 0 var(--anc-color-stone-shadow);
  }
}

@media (min-width: 620px) {
  .anc-ob-class-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-ob-identity-grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
  }
  .anc-ob-confirm-inner {
    grid-template-columns: 1fr auto;
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-ob-class-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

/* ==========================================================================
   3. StarterScreen — Ceremonial Sunlit Shrine Pedestal & 5 Skill Relics
   ========================================================================== */
.anc-ob-ceremony-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  margin-bottom: var(--anc-space-md);
}

.anc-ob-ceremony-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--anc-font-pixel);
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--anc-color-gold-border);
  letter-spacing: 0.04em;
}

.anc-ob-pedestal-frame {
  position: relative;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 20%, var(--anc-color-timber-dark) 100%);
  padding: 6px;
  box-shadow:
    inset 0 2px 0 rgba(255, 225, 125, 0.4),
    0 6px 0 var(--anc-color-stone-shadow);
  margin-bottom: var(--anc-space-lg);
}

.anc-ob-pedestal-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--anc-space-lg) var(--anc-space-xs) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    radial-gradient(circle at 50% 40%, rgba(255, 240, 175, 0.85) 0%, var(--anc-ob-starter-soft, var(--anc-color-parchment-light)) 46%, var(--anc-color-parchment-deep) 100%);
  overflow: hidden;
  text-align: center;
}

.anc-ob-sunbeams {
  position: absolute;
  inset: -40%;
  pointer-events: none;
  background: repeating-conic-gradient(
    from 0deg at 50% 48%,
    rgba(255, 225, 125, 0.24) 0deg 12deg,
    transparent 12deg 24deg
  );
  opacity: 0.85;
  animation: anc-ob-rays-pulse 4s steps(4) infinite;
}

.anc-ob-aura-sparkles {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.anc-ob-mote {
  position: absolute;
  width: 6px;
  height: 6px;
  background: var(--anc-color-ex-gleam);
  box-shadow:
    6px 0 0 var(--anc-color-white),
    -6px 0 0 var(--anc-color-white),
    0 6px 0 var(--anc-color-white),
    0 -6px 0 var(--anc-color-white);
  animation: anc-ob-mote-twinkle 1.6s steps(4) infinite;
}

.anc-ob-mote--1 { top: 18%; left: 16%; animation-delay: 0s; }
.anc-ob-mote--2 { top: 24%; right: 18%; animation-delay: 0.45s; }
.anc-ob-mote--3 { top: 52%; left: 11%; animation-delay: 0.9s; }
.anc-ob-mote--4 { top: 48%; right: 12%; animation-delay: 1.25s; }

.anc-ob-pedestal-sprite-wrap {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.anc-ob-pedestal-sprite {
  position: relative;
  z-index: 2;
  filter: drop-shadow(0 6px 0 rgba(30, 23, 46, 0.25));
}

.anc-ob-pedestal-plinth {
  position: relative;
  z-index: 1;
  margin-top: -38px;
  width: min(300px, 92%);
  display: grid;
  justify-items: center;
}

.anc-ob-pedestal-top {
  width: 86%;
  height: 16px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm) var(--anc-radius-sm) 0 0;
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.7), inset 0 -2px 0 var(--anc-color-sunlight);
}

.anc-ob-pedestal-base {
  width: 100%;
  height: 22px;
  border: 2px solid ${ink};
  border-top: 0;
  border-radius: 0 0 var(--anc-radius-sm) var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-stone) 0%, var(--anc-color-stone-dark) 100%);
  box-shadow: 0 4px 0 ${ink};
}

.anc-ob-pedestal-meta {
  position: relative;
  z-index: 2;
  margin-top: var(--anc-space-md);
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: 0 var(--anc-space-sm);
}

.anc-ob-pedestal-badges {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-ob-pedestal-lead {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 700;
  color: ${ink};
}

.anc-ob-skills-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  margin-bottom: var(--anc-space-sm);
}

.anc-ob-skills-heading__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--anc-font-heading);
  font-size: 1rem;
  font-weight: 800;
  color: ${ink};
}

.anc-ob-skill-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-sm);
}

.anc-ob-skill-card {
  display: grid;
  gap: var(--anc-space-xs);
  align-content: start;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 4px 0 0 var(--anc-ob-starter-color, var(--anc-color-sunlight)),
    0 3px 0 var(--anc-color-stone-shadow);
}

.anc-ob-skill-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
}

.anc-ob-skill-card__slot-wrap {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-sm);
}

.anc-ob-skill-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-ob-starter-color, var(--anc-color-timber));
  color: var(--anc-color-white);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.25), 0 2px 0 ${ink};
}

.anc-ob-skill-card__slot {
  font-family: var(--anc-font-pixel);
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.anc-ob-skill-card__name {
  display: block;
  font-family: var(--anc-font-heading);
  font-size: 1rem;
  font-weight: 800;
  color: ${ink};
  line-height: 1.2;
}

.anc-ob-skill-card__hint {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 2px 6px;
  border: 1px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-deep);
  color: ${ink};
  white-space: nowrap;
}

.anc-ob-skill-card__desc {
  margin: 2px 0 0;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--anc-color-ink-soft);
  line-height: 1.4;
}

.anc-ob-ceremony-footer {
  margin-top: var(--anc-space-lg);
  padding: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment-deep) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--anc-space-sm);
  text-align: center;
}

.anc-ob-ceremony-footer__note {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-button.anc-ob-hero-cta {
  min-width: min(280px, 100%);
  min-height: 52px;
  padding: var(--anc-space-sm) var(--anc-space-xl);
  font-family: var(--anc-font-heading);
  font-size: 1.12rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  border-width: 3px;
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -3px 0 var(--anc-color-gold-border),
    0 4px 0 ${ink};
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-ob-skill-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .anc-ob-skill-card {
    grid-column: span 2;
  }
  .anc-ob-skill-card:nth-child(4),
  .anc-ob-skill-card:nth-child(5) {
    grid-column: span 3;
  }
}

@keyframes anc-ob-rays-pulse {
  0%, 100% { opacity: 0.65; }
  50% { opacity: 0.95; }
}

@keyframes anc-ob-mote-twinkle {
  0%, 100% { transform: scale(0.5); opacity: 0; }
  45% { transform: scale(1); opacity: 1; }
  80% { transform: scale(0.85); opacity: 0.7; }
}

@media (prefers-reduced-motion: reduce) {
  .anc-ob-sunbeams,
  .anc-ob-mote {
    animation: none;
  }
  .anc-ob-class-card,
  .anc-ob-mode-btn {
    transition: none;
  }
}
`;

/** Mounts the scoped onboarding stylesheet. Safe fixed CSS built from design tokens. */
export function OnboardingStyles() {
  return createElement("style", {
    "data-ancestra-onboarding": "",
    dangerouslySetInnerHTML: { __html: onboardingCss },
  });
}
