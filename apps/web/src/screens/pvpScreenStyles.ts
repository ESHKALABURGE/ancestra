// Sunlit 16-Bit Daylight Shrine Colosseum stylesheet & pure visual helpers for PvP, Tournament, and Profile screens (#131, #134, #124).
// Uses only ui-kit design tokens and static sprite/skill visual lookups — zero game rules or content imports.
import { useEffect } from "react";
import {
  breakpoints,
  CREATURE_PART_SLOTS,
  DEFAULT_CLASS_PARTS,
  isRootClassId,
  lookupSkillVisual,
  type CreaturePartSlot,
  type CreatureSpritePart,
  type RootClassId,
} from "../ui-kit";
import { isHiddenCard, type HiddenCard } from "./matchWords";

const STYLE_ATTR = "data-anc-pvp-styles";
const ink = "var(--anc-color-ink)";

/** Daylight Shrine Colosseum stylesheet for PvP Lobby, Draft, Match, Record, Tournament, and Traveler Profile. */
export const pvpScreenCss = `
/* ==========================================================================
   Colosseum Shared Shell, Toast & Section Rhythm
   ========================================================================== */
.anc-pvp-shell {
  display: grid;
  gap: var(--anc-space-md);
  max-width: 1080px;
  margin: 0 auto;
}
.anc-pvp-shell .anc-card + .anc-card {
  margin-top: 0;
}
.anc-pvp-loading {
  text-align: center;
  padding: var(--anc-space-xl);
  font-family: var(--anc-font-pixel);
  font-size: 0.9rem;
  color: var(--anc-color-ink-soft);
}
.anc-pvp-status-toast {
  margin: 0;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 4px 0 0 var(--anc-color-sunlight), 0 2px 0 var(--anc-color-stone-shadow);
  font-weight: 700;
  color: ${ink};
}
.anc-pvp-status-toast:empty {
  display: none;
}
.anc-pvp-muted {
  margin: 0;
  color: var(--anc-color-ink-soft);
}
.anc-pvp-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: var(--anc-space-sm) 0 0;
}
.anc-pvp-note {
  margin: var(--anc-space-xs) 0 0;
  font-size: 0.88rem;
  color: var(--anc-color-ink-soft);
}

/* ==========================================================================
   Carved-Stone Colosseum Sub-Navigation (PvpPages)
   ========================================================================== */
.anc-pvp-subnav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    repeating-linear-gradient(90deg, rgba(107, 98, 83, 0.08) 0 24px, transparent 24px 48px),
    linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 22%, var(--anc-color-timber-dark) 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 225, 125, 0.25),
    inset 0 -3px 0 var(--anc-color-sunlight),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-pvp-subnav__emblem {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 ${ink};
  flex: none;
}
.anc-pvp-subnav__tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--anc-space-sm);
  margin: 0;
  flex: 1;
}
.anc-pvp-tab {
  font-family: var(--anc-font-pixel);
  font-size: 0.78rem;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  padding: var(--anc-space-xs) var(--anc-space-md);
}
.anc-pvp-tab[aria-pressed="false"] {
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  color: ${ink};
}
.anc-pvp-tab[aria-pressed="true"] {
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -3px 0 var(--anc-color-gold-border),
    0 3px 0 ${ink};
}

/* ==========================================================================
   Colosseum Challenge Hall (PvpLobby)
   ========================================================================== */
.anc-pvp-hall-grid {
  display: grid;
  gap: var(--anc-space-md);
  grid-template-columns: 1fr;
}
.anc-pvp-offers-grid {
  display: grid;
  gap: var(--anc-space-md);
  grid-template-columns: 1fr;
}
@media (min-width: ${breakpoints.tablet}px) {
  .anc-pvp-hall-grid {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    align-items: start;
  }
  .anc-pvp-offers-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
}

.anc-pvp-notice-strip {
  display: flex;
  align-items: flex-start;
  gap: var(--anc-space-sm);
  margin: 0 0 var(--anc-space-md);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-size: 0.88rem;
  color: var(--anc-color-ink-soft);
}
.anc-pvp-roster {
  display: grid;
  gap: var(--anc-space-sm);
}
.anc-pvp-duelist {
  display: flex;
  align-items: flex-start;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 4px 0 0 var(--anc-color-moss), 0 2px 0 var(--anc-color-parchment-deep);
}
.anc-pvp-duelist--busy {
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 4px 0 0 var(--anc-color-stone-shadow), 0 2px 0 var(--anc-color-stone-dark);
  opacity: 0.92;
}
.anc-pvp-duelist__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 100%);
  color: var(--anc-color-gold-bright);
  box-shadow: 0 2px 0 ${ink};
}
.anc-pvp-duelist--ready .anc-pvp-duelist__crest {
  background: linear-gradient(180deg, var(--anc-color-moss) 0%, #2B5722 100%);
  color: var(--anc-color-parchment-light);
}
.anc-pvp-duelist__body {
  min-width: 0;
  flex: 1;
}
.anc-pvp-duelist__line {
  margin: 0;
  font-size: 0.92rem;
}
.anc-pvp-duelist__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--anc-space-xs);
  margin-top: var(--anc-space-xs);
}

/* Challenge Offer Card & Gold Wager Seal */
.anc-pvp-offer {
  display: grid;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-pvp-offer--action {
  border-color: var(--anc-color-gold-border);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 3px 0 var(--anc-color-gold-border);
}
.anc-pvp-offer--lapsed {
  background: var(--anc-color-stone-light);
  opacity: 0.85;
}
.anc-pvp-offer__headline {
  margin: 0;
  font-weight: 800;
  font-size: 0.98rem;
  color: ${ink};
}
.anc-pvp-offer__timer-box {
  display: grid;
  gap: var(--anc-space-xs);
  padding: var(--anc-space-xs) var(--anc-space-sm);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment);
}
.anc-pvp-offer__timer-box--urgent {
  border-color: var(--anc-color-ember);
  background: var(--anc-color-class-emberoth-soft);
}
.anc-pvp-offer__timer {
  margin: 0;
  font-size: 0.86rem;
  font-weight: 700;
}
.anc-pvp-offer__seals {
  display: flex;
  flex-wrap: wrap;
  gap: var(--anc-space-xs);
  align-items: center;
}
.anc-pvp-offer__cost {
  margin: 0;
  font-size: 0.88rem;
  color: var(--anc-color-ink-soft);
}
.anc-pvp-counter-box {
  display: grid;
  gap: var(--anc-space-xs);
  padding: var(--anc-space-sm);
  border: 2px dashed var(--anc-color-timber-light);
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.72);
}
.anc-pvp-counter-box p {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-xs);
  font-size: 0.88rem;
}

/* Tactile Parchment Challenge Form (styles inputs without adding attributes to <input>) */
.anc-pvp-form {
  display: grid;
  gap: var(--anc-space-md);
}
.anc-pvp-field {
  margin: 0;
  display: grid;
  gap: var(--anc-space-xs);
}
.anc-pvp-field label {
  font-family: var(--anc-font-heading);
  font-size: 0.9rem;
  font-weight: 800;
  color: ${ink};
}
.anc-pvp-field__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-sm);
}
.anc-pvp-field select,
.anc-pvp-field input[type="number"],
#pvp-wager,
#pvp-counter-wager,
#pvp-player,
#pvp-size,
#tournament-size {
  box-sizing: border-box;
  min-height: var(--anc-tap);
  padding: var(--anc-space-xs) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: ${ink};
  font-family: var(--anc-font-body);
  font-size: 0.95rem;
  font-weight: 700;
  box-shadow: inset 0 2px 0 rgba(30, 23, 46, 0.14), 0 2px 0 rgba(255, 255, 255, 0.45);
}
#pvp-wager,
#pvp-counter-wager {
  width: 112px;
  font-family: var(--anc-font-numeric);
  font-variant-numeric: tabular-nums;
}
.anc-pvp-limits__lines {
  display: grid;
  gap: var(--anc-space-xs);
}
.anc-pvp-limits__lines p {
  margin: 0;
  font-size: 0.9rem;
}
.anc-pvp-limits__meter {
  margin-top: var(--anc-space-sm);
}

/* ==========================================================================
   Duelist Record Banner & Win/Loss Shield Crests (PvpRecord)
   ========================================================================== */
.anc-pvp-record__summary {
  margin: 0 0 var(--anc-space-md);
  font-size: 0.95rem;
}
.anc-pvp-crests {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--anc-space-sm);
  margin-bottom: var(--anc-space-md);
}
.anc-pvp-crest {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment-deep) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 ${ink};
  text-align: center;
}
.anc-pvp-crest--win {
  background: linear-gradient(180deg, #E8F5E1 0%, #CEE8C2 100%);
  border-color: var(--anc-color-moss);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 #264D1E;
}
.anc-pvp-crest--loss {
  background: linear-gradient(180deg, #FDECE7 0%, #F5D2C7 100%);
  border-color: var(--anc-color-ember);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 #7C281C;
}
.anc-pvp-crest--gold {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  border-color: var(--anc-color-gold-border);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-gold-border);
}
.anc-pvp-crest__num {
  font-family: var(--anc-font-pixel);
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.1;
  color: ${ink};
}
.anc-pvp-crest__label {
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--anc-color-ink-soft);
}
.anc-pvp-record__rivals {
  display: grid;
  gap: var(--anc-space-xs);
  margin-bottom: var(--anc-space-md);
}
.anc-pvp-rival-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--anc-space-sm);
  margin: 0;
  padding: var(--anc-space-xs) var(--anc-space-md);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
}
.anc-pvp-record__heading {
  margin: var(--anc-space-md) 0 var(--anc-space-xs);
  font-family: var(--anc-font-heading);
  font-size: 1rem;
  border-bottom: 2px solid var(--anc-color-parchment-deep);
  padding-bottom: 2px;
}
.anc-pvp-record__list {
  margin: 0;
  padding-left: 1.35rem;
  display: grid;
  gap: var(--anc-space-xs);
}
.anc-pvp-record__item {
  padding: var(--anc-space-xs) var(--anc-space-sm);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-size: 0.88rem;
}
.anc-pvp-record__item--win {
  border-left: 5px solid var(--anc-color-moss);
}
.anc-pvp-record__item--loss {
  border-left: 5px solid var(--anc-color-ember);
}

/* ==========================================================================
   Countdown Bar (Shared across Offers, Draft & Match Turn Timer)
   ========================================================================== */
.anc-pvp-clock-track {
  height: 10px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-stone-light);
  overflow: hidden;
}
.anc-pvp-clock-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--anc-color-sunlight) 0%, var(--anc-color-gold-bright) 100%);
  transition: width 250ms steps(6);
}
.anc-pvp-clock-fill--urgent {
  background: linear-gradient(90deg, var(--anc-color-ember) 0%, #E85D2A 100%);
}

/* ==========================================================================
   Tactical Head-to-Head Draft Board (PvpDraft)
   ========================================================================== */
.anc-pvp-draft-banner__meta {
  display: grid;
  gap: var(--anc-space-xs);
  margin-bottom: var(--anc-space-sm);
}
.anc-pvp-draft-banner__meta p {
  margin: 0;
  font-size: 0.92rem;
}
.anc-pvp-draft-order-pips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: var(--anc-space-xs) 0;
}
.anc-pvp-order-pip {
  width: 18px;
  height: 10px;
  border: 2px solid ${ink};
  border-radius: 2px;
  background: var(--anc-color-stone-light);
}
.anc-pvp-order-pip--yours {
  background: var(--anc-color-moss);
}
.anc-pvp-order-pip--theirs {
  background: var(--anc-color-ember);
}
.anc-pvp-order-pip--active {
  box-shadow: 0 0 0 2px var(--anc-color-gold-bright);
  transform: translateY(-1px);
}
.anc-pvp-draft-callout {
  display: grid;
  gap: var(--anc-space-xs);
  padding: var(--anc-space-sm) var(--anc-space-md);
  margin: var(--anc-space-sm) 0;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-gold-border);
}
.anc-pvp-draft-callout--waiting {
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-pvp-draft-callout p {
  margin: 0;
}
.anc-pvp-forfeit-row {
  margin: var(--anc-space-md) 0 0;
  padding-top: var(--anc-space-sm);
  border-top: 2px dashed var(--anc-color-stone-dark);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-sm);
  font-size: 0.86rem;
  color: var(--anc-color-ink-soft);
}

.anc-pvp-draft-teams {
  display: grid;
  gap: var(--anc-space-md);
  grid-template-columns: 1fr;
}
@media (min-width: ${breakpoints.tablet}px) {
  .anc-pvp-draft-teams {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
}
.anc-pvp-draft-side--yours {
  border-top: 5px solid var(--anc-color-moss);
}
.anc-pvp-draft-side--theirs {
  border-top: 5px solid var(--anc-color-ember);
}
.anc-pvp-draft-pool {
  display: grid;
  gap: var(--anc-space-md);
  grid-template-columns: 1fr;
}
@media (min-width: ${breakpoints.tablet}px) {
  .anc-pvp-draft-pool {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.anc-pvp-draft-pedestals {
  display: grid;
  gap: var(--anc-space-sm);
}

/* Individual Creature Pedestal Card in Draft (Grid Areas preserve exact DOM order for tests) */
.anc-pvp-draft-creature {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  grid-template-areas:
    "art head"
    "art class"
    "parts parts"
    "mystery mystery";
  gap: var(--anc-space-xs) var(--anc-space-md);
  align-items: start;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-pvp-draft-creature__art {
  grid-area: art;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    radial-gradient(ellipse at 50% 84%, rgba(107, 98, 83, 0.34) 0%, transparent 62%),
    linear-gradient(180deg, #DCEEF5 0%, var(--anc-color-parchment-light) 58%, var(--anc-color-stone-light) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
  overflow: hidden;
}
.anc-pvp-draft-creature__head {
  grid-area: head;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-xs);
  font-family: var(--anc-font-heading);
  font-size: 1.05rem;
}
.anc-pvp-draft-creature__class {
  grid-area: class;
  display: flex;
  align-items: center;
  gap: var(--anc-space-xs);
}
.anc-pvp-parts-list {
  grid-area: parts;
  margin: var(--anc-space-xs) 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4px;
}
.anc-pvp-part-row {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 4px var(--anc-space-sm);
  border: 1px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment);
  font-size: 0.82rem;
  line-height: 1.35;
}
.anc-pvp-part-row--ex {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(90deg, rgba(255, 225, 125, 0.45) 0%, var(--anc-color-parchment-light) 100%);
}
.anc-pvp-part-row__icon {
  margin-top: 2px;
  color: var(--anc-color-timber);
}
.anc-pvp-mystery-tray {
  grid-area: mystery;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: var(--anc-space-xs);
}
.anc-pvp-empty-slots {
  display: flex;
  gap: var(--anc-space-sm);
  margin-top: var(--anc-space-sm);
}
.anc-pvp-empty-slot {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 40px;
  border: 2px dashed var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: rgba(207, 198, 180, 0.3);
}
.anc-pvp-empty-slot--secret {
  border-style: solid;
  border-color: var(--anc-color-sunlight);
  background: linear-gradient(180deg, var(--anc-color-mystery-edge) 0%, var(--anc-color-mystery-bg) 100%);
  color: var(--anc-color-ex-gleam);
  box-shadow: inset 0 0 0 2px ${ink};
}

/* ==========================================================================
   Live 16-Bit Colosseum Battle Arena (PvpMatch)
   ========================================================================== */
.anc-pvp-arena-stage {
  position: relative;
  display: grid;
  gap: var(--anc-space-md);
  grid-template-columns: 1fr;
  padding: var(--anc-space-md);
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    radial-gradient(ellipse at 50% 0%, rgba(255, 225, 125, 0.48) 0%, transparent 55%),
    linear-gradient(180deg, #CFE4EE 0%, #E9E2CC 38%, #D9C9A5 70%, #C6B28B 100%);
  box-shadow:
    inset 0 3px 0 rgba(255, 255, 255, 0.65),
    inset 0 -4px 0 var(--anc-color-stone-shadow),
    0 5px 0 ${ink};
  overflow: hidden;
}
.anc-pvp-arena-stage::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(90deg, rgba(107, 98, 83, 0.1) 1px, transparent 1px),
    linear-gradient(180deg, rgba(107, 98, 83, 0.1) 1px, transparent 1px);
  background-size: 32px 32px;
}
@media (min-width: ${breakpoints.tablet}px) {
  .anc-pvp-arena-stage {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
}
.anc-pvp-arena-vfx-layer {
  position: absolute;
  inset: 0;
  z-index: 6;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
}
.anc-pvp-arena-vfx {
  height: 100%;
  min-height: 120px;
}
.anc-pvp-team-card {
  position: relative;
  z-index: 2;
  background: rgba(251, 243, 222, 0.9);
}
.anc-pvp-team-card--yours {
  border-top: 5px solid var(--anc-color-moss);
}
.anc-pvp-team-card--theirs {
  border-top: 5px solid var(--anc-color-ember);
}
.anc-pvp-fighters {
  display: grid;
  gap: var(--anc-space-sm);
}
.anc-pvp-fighter {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  grid-template-areas:
    "sprite head"
    "sprite hp"
    "sprite effects"
    "class class"
    "skills skills"
    "mystery mystery";
  gap: 4px var(--anc-space-sm);
  align-items: start;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-pvp-fighter--acting {
  border-color: var(--anc-color-gold-border);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 0 0 2px var(--anc-color-gold-bright),
    0 3px 0 ${ink};
}
.anc-pvp-fighter--targetable {
  border-color: var(--anc-color-ember);
  box-shadow: 0 0 0 2px var(--anc-color-ember), 0 3px 0 ${ink};
}
.anc-pvp-fighter--defeated {
  background: var(--anc-color-stone-light);
  opacity: 0.72;
}
.anc-pvp-fighter--defeated .anc-pvp-fighter__sprite {
  filter: grayscale(0.9) contrast(0.9);
}
.anc-pvp-fighter__sprite {
  grid-area: sprite;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    radial-gradient(ellipse at 50% 84%, rgba(30, 23, 46, 0.24) 0%, transparent 60%),
    linear-gradient(180deg, #D5EAF2 0%, var(--anc-color-parchment-light) 64%, #D2C3A3 100%);
  overflow: hidden;
}
.anc-pvp-fighter__head {
  grid-area: head;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-xs);
  font-family: var(--anc-font-heading);
  font-size: 0.96rem;
}
.anc-pvp-fighter__hp {
  grid-area: hp;
}
.anc-pvp-fighter__effects {
  grid-area: effects;
  margin: 0;
  font-size: 0.8rem;
  color: var(--anc-color-ink-soft);
}
.anc-pvp-fighter__class {
  grid-area: class;
  display: flex;
  align-items: center;
  gap: var(--anc-space-xs);
}
.anc-pvp-fighter__skills {
  grid-area: skills;
  margin: var(--anc-space-xs) 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4px;
}

/* Turn Command Deck & Elemental Move Cards */
.anc-pvp-turn-banner {
  display: grid;
  gap: var(--anc-space-sm);
}
.anc-pvp-turn-crest {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-gold-border);
}
.anc-pvp-turn-crest--theirs {
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-pvp-turn-crest__body {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 4px;
}
.anc-pvp-turn-crest__body p {
  margin: 0;
}
.anc-pvp-timeout-strip {
  margin: 0;
  padding: var(--anc-space-xs) var(--anc-space-sm);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment);
  font-size: 0.84rem;
  color: var(--anc-color-ink-soft);
}
.anc-pvp-moves-grid {
  display: grid;
  gap: var(--anc-space-sm);
  grid-template-columns: 1fr;
}
@media (min-width: ${breakpoints.tablet}px) {
  .anc-pvp-moves-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.anc-pvp-move-card {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-left-width: 6px;
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: 0 3px 0 var(--anc-color-stone-shadow);
  font-size: 0.88rem;
}
.anc-pvp-move-card--disabled {
  background: var(--anc-color-stone-light);
  opacity: 0.78;
}
.anc-pvp-move-card--ex {
  border-color: var(--anc-color-gold-border);
  box-shadow: inset 0 0 0 1px var(--anc-color-ex-gleam), 0 3px 0 var(--anc-color-gold-border);
}
.anc-pvp-move-card--emberoth { border-left-color: var(--anc-color-class-emberoth); }
.anc-pvp-move-card--gravorn { border-left-color: var(--anc-color-class-gravorn); }
.anc-pvp-move-card--thalune { border-left-color: var(--anc-color-class-thalune); }
.anc-pvp-move-card--zephyrn { border-left-color: var(--anc-color-class-zephyrn); }
.anc-pvp-move-card--noctharn { border-left-color: var(--anc-color-class-noctharn); }
.anc-pvp-move-card--briaroth { border-left-color: var(--anc-color-class-briaroth); }
.anc-pvp-move-card--plain { border-left-color: var(--anc-color-timber); }

.anc-pvp-move-card__top {
  display: flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}
.anc-pvp-move-card__desc {
  color: var(--anc-color-ink-soft);
  line-height: 1.35;
}
.anc-pvp-target-box {
  display: grid;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-md);
  border: 2px solid var(--anc-color-ember);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-class-emberoth-soft);
}
.anc-pvp-target-box p {
  margin: 0;
}

/* Turn Order Ribbon & Match Chronicle */
.anc-pvp-order-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--anc-space-xs);
  margin: 0;
  padding: 0;
  list-style: none;
}
.anc-pvp-order-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-size: 0.84rem;
  font-weight: 700;
}
.anc-pvp-order-chip--now {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  box-shadow: 0 2px 0 ${ink};
}
.anc-pvp-chronicle ol {
  margin: 0;
  padding-left: 1.5rem;
  display: grid;
  gap: 4px;
  max-height: 280px;
  overflow-y: auto;
}
.anc-pvp-chronicle li {
  padding: 4px var(--anc-space-sm);
  border-bottom: 1px solid var(--anc-color-parchment-deep);
  font-size: 0.88rem;
}
.anc-pvp-chronicle li:last-child {
  border-bottom: 0;
}
.anc-pvp-result-card--win {
  background: linear-gradient(180deg, var(--anc-color-white) 0%, #FFF6D6 45%, var(--anc-color-parchment) 100%);
}
.anc-pvp-result-card--loss {
  border-left: 6px solid var(--anc-color-ember);
}

/* ==========================================================================
   Grand Season Championship Shrine (PvpTournament)
   ========================================================================== */
.anc-pvp-tourney-banner {
  background:
    radial-gradient(circle at 92% 18%, rgba(255, 225, 125, 0.35) 0%, transparent 45%),
    linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
}
.anc-pvp-tourney-rules {
  display: flex;
  gap: var(--anc-space-md);
  align-items: flex-start;
}
.anc-pvp-tourney-crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 ${ink};
}
.anc-pvp-tourney-rules__text {
  display: grid;
  gap: var(--anc-space-xs);
}
.anc-pvp-tourney-rules__text p {
  margin: 0;
  font-size: 0.9rem;
}

/* Champion Trophy Plaque */
.anc-pvp-champion-plaque {
  background:
    radial-gradient(circle at 50% 0%, rgba(255, 225, 125, 0.55) 0%, transparent 60%),
    linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 45%, var(--anc-color-parchment-deep) 100%);
}
.anc-pvp-champion-plaque__inner {
  display: flex;
  align-items: center;
  gap: var(--anc-space-md);
}
.anc-pvp-trophy {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber-dark) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-gold-bright), 0 3px 0 ${ink};
}

/* Carved Parchment Standings Table (preserves bare <tr> and bare text <td> for tests!) */
.anc-pvp-table-wrap {
  width: 100%;
  overflow-x: auto;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  box-shadow: 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-pvp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
  font-variant-numeric: tabular-nums;
}
.anc-pvp-table thead th {
  padding: var(--anc-space-sm) var(--anc-space-sm);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-parchment-light);
  font-family: var(--anc-font-heading);
  font-size: 0.8rem;
  font-weight: 800;
  text-align: left;
  border-bottom: 2px solid ${ink};
  border-right: 1px solid rgba(255, 225, 125, 0.22);
  white-space: nowrap;
}
.anc-pvp-table thead th:last-child {
  border-right: 0;
}
.anc-pvp-table tbody tr {
  background: var(--anc-color-parchment-light);
}
.anc-pvp-table tbody tr:nth-child(even) {
  background: var(--anc-color-parchment);
}
.anc-pvp-table tbody td {
  padding: var(--anc-space-sm);
  border-top: 1px solid var(--anc-color-ink);
  border-right: 1px solid rgba(30, 23, 46, 0.16);
  color: ${ink};
}
.anc-pvp-table tbody td:last-child {
  border-right: 0;
}
.anc-pvp-rank-cell {
  font-family: var(--anc-font-pixel);
  font-weight: 700;
  text-align: center;
  width: 52px;
}
.anc-pvp-rank-1 {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 0 0 2px var(--anc-color-gold-border);
}
.anc-pvp-rank-2 {
  background: linear-gradient(180deg, #F4F1EC 0%, #CFCAC0 100%);
  color: ${ink};
  box-shadow: inset 0 0 0 2px var(--anc-color-stone-shadow);
}
.anc-pvp-rank-3 {
  background: linear-gradient(180deg, #F0C69A 0%, #C98B56 100%);
  color: ${ink};
  box-shadow: inset 0 0 0 2px var(--anc-color-timber);
}
.anc-pvp-player-cell {
  font-weight: 800;
  font-family: var(--anc-font-heading);
}
.anc-pvp-points-cell {
  font-family: var(--anc-font-pixel);
  font-weight: 700;
}
.anc-pvp-table-notes {
  margin-top: var(--anc-space-sm);
  padding: var(--anc-space-xs) var(--anc-space-sm);
  border-left: 4px solid var(--anc-color-sunlight-deep);
  background: rgba(251, 243, 222, 0.72);
  font-size: 0.84rem;
  color: var(--anc-color-ink-soft);
}
.anc-pvp-table-notes p {
  margin: 2px 0;
}

/* Tournament Fixture Cards */
.anc-pvp-fixtures {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: var(--anc-space-sm);
}
.anc-pvp-fixture {
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-pvp-fixture--yours {
  border-left: 6px solid var(--anc-color-sunlight);
}
.anc-pvp-fixture--final {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, #FFF6D6 100%);
  box-shadow: inset 0 0 0 1px var(--anc-color-sunlight), 0 3px 0 var(--anc-color-gold-border);
}
.anc-pvp-fixture--live {
  border-left: 6px solid var(--anc-color-sky);
}
.anc-pvp-fixture--done {
  background: var(--anc-color-stone-light);
}
.anc-pvp-fixture__head {
  margin: 0;
  font-size: 0.94rem;
}
.anc-pvp-fixture__badges {
  display: flex;
  flex-wrap: wrap;
  gap: var(--anc-space-xs);
  margin-top: var(--anc-space-xs);
}
.anc-pvp-choice-row {
  margin: var(--anc-space-sm) 0 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-sm);
  font-size: 0.88rem;
}
.anc-pvp-past-entry {
  display: grid;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-md);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
}
.anc-pvp-past-entry + .anc-pvp-past-entry {
  margin-top: var(--anc-space-md);
}
.anc-pvp-past-entry__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 0.96rem;
}

/* ==========================================================================
   Traveler Shrine Passport (ProfileScreen)
   ========================================================================== */
.anc-profile-shell {
  display: grid;
  gap: var(--anc-space-md);
  max-width: 720px;
  margin: 0 auto;
}
.anc-profile-shell .anc-card + .anc-card {
  margin-top: 0;
}
.anc-profile-passport {
  background:
    radial-gradient(circle at 90% 12%, rgba(255, 225, 125, 0.42) 0%, transparent 48%),
    linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 40%, var(--anc-color-parchment) 100%);
}
.anc-profile-header {
  display: flex;
  align-items: center;
  gap: var(--anc-space-md);
  flex-wrap: wrap;
  margin-bottom: var(--anc-space-md);
}
.anc-profile-seal {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  flex: none;
  border: 3px solid ${ink};
  border-radius: 999px;
  background: linear-gradient(180deg, var(--anc-color-plum) 0%, var(--anc-color-mystery-edge) 100%);
  color: var(--anc-color-gold-bright);
  font-family: var(--anc-font-heading);
  font-size: 2rem;
  font-weight: 800;
  text-shadow: 0 2px 0 ${ink};
  box-shadow:
    inset 0 0 0 3px var(--anc-color-sunlight),
    0 4px 0 ${ink};
}
.anc-profile-identity {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 4px;
}
.anc-profile-name {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.45rem;
  font-weight: 800;
  color: ${ink};
}
.anc-profile-subtitle {
  margin: 0;
  font-size: 0.88rem;
  color: var(--anc-color-ink-soft);
}
.anc-profile-crests {
  display: grid;
  gap: var(--anc-space-md);
  grid-template-columns: 1fr;
}
@media (min-width: ${breakpoints.tablet}px) {
  .anc-profile-crests {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.anc-profile-crest {
  display: flex;
  align-items: center;
  gap: var(--anc-space-md);
  padding: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 ${ink};
}
.anc-profile-crest--energy {
  border-left: 6px solid var(--anc-color-sunlight);
}
.anc-profile-crest--level {
  border-left: 6px solid var(--anc-color-plum);
}
.anc-profile-crest__icon {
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
.anc-profile-crest--energy .anc-profile-crest__icon {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
}
.anc-profile-crest--level .anc-profile-crest__icon {
  background: linear-gradient(180deg, var(--anc-color-plum) 0%, var(--anc-color-mystery-edge) 100%);
  color: var(--anc-color-gold-bright);
}
.anc-profile-crest__label {
  display: block;
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--anc-color-ink-soft);
}
.anc-profile-crest__value {
  display: block;
  font-family: var(--anc-font-pixel);
  font-size: 1.35rem;
  font-weight: 700;
  color: ${ink};
  line-height: 1.2;
}
.anc-profile-crest__hint {
  display: block;
  font-size: 0.78rem;
  color: var(--anc-color-ink-soft);
}
.anc-profile-gate {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--anc-space-md);
}
.anc-profile-gate__copy {
  margin: 0;
  font-size: 0.9rem;
  color: var(--anc-color-ink-soft);
  flex: 1 1 240px;
}

.anc-pvp-arena-stage > .anc-card + .anc-card { margin-top: 0; }
@media (prefers-reduced-motion: reduce) {
  .anc-pvp-clock-fill {
    transition: none;
  }
}
`;

/** Injects the Colosseum stylesheet into document.head once in browser environments (never mutates SSR HTML). */
export function ensurePvpScreenStyles(): void {
  if (typeof document === "undefined" || !document.head) return;
  if (document.head.querySelector(`style[${STYLE_ATTR}]`)) return;
  const el = document.createElement("style");
  el.setAttribute(STYLE_ATTR, "");
  el.textContent = pvpScreenCss;
  document.head.appendChild(el);
}

/** React hook that guarantees the Daylight Shrine Colosseum stylesheet is loaded in the browser without affecting SSR markup. */
export function usePvpScreenStyles(): void {
  useEffect(() => {
    ensurePvpScreenStyles();
  }, []);
}

/** Resolves a skill's root elemental class from static visual lookup, falling back safely to the creature's class or emberoth. */
export function resolveSkillElement(skillId: string, fallbackClassId?: string | null): RootClassId {
  const visual = lookupSkillVisual(skillId);
  if (visual) return visual.classId;
  if (fallbackClassId && isRootClassId(fallbackClassId)) return fallbackClassId;
  return "emberoth";
}

function defaultPartFor(classId: string | null | undefined, slot: CreaturePartSlot): CreatureSpritePart {
  const root: RootClassId = classId && isRootClassId(classId) ? classId : "emberoth";
  const found = DEFAULT_CLASS_PARTS[root].find((part) => part.part === slot);
  return found ?? { part: slot, skillId: `${root}-${slot}`, classId: root };
}

/** Builds layered CreatureSprite parts from a draft creature (using default physical parts for hidden "?" opponent skills per D-75). */
export function partsForDraftCreature(creature: {
  classId: string | null;
  parts: readonly (HiddenCard | { part: CreaturePartSlot; skillId: string; ex: boolean })[];
}): CreatureSpritePart[] {
  const fallbackRoot: RootClassId = creature.classId && isRootClassId(creature.classId) ? creature.classId : "emberoth";
  return creature.parts.map((entry): CreatureSpritePart => {
    if (isHiddenCard(entry)) return defaultPartFor(creature.classId, entry.part);
    const info = lookupSkillVisual(entry.skillId);
    return {
      part: entry.part,
      skillId: entry.skillId,
      classId: info?.classId ?? fallbackRoot,
      ex: entry.ex,
    };
  });
}

/** Builds layered CreatureSprite parts from a live match creature's skills (preserving physical silhouette for undiscovered skills). */
export function partsForMatchCreature(creature: {
  classId: string;
  skills: readonly (HiddenCard | { part: CreaturePartSlot | null; skillId: string; ex: boolean })[];
}): CreatureSpritePart[] {
  const fallbackRoot: RootClassId = isRootClassId(creature.classId) ? creature.classId : "emberoth";
  const bySlot = new Map<CreaturePartSlot, CreatureSpritePart>();
  for (const card of creature.skills) {
    if (isHiddenCard(card)) {
      if (!bySlot.has(card.part)) bySlot.set(card.part, defaultPartFor(creature.classId, card.part));
      continue;
    }
    if (card.part === null) continue;
    const info = lookupSkillVisual(card.skillId);
    bySlot.set(card.part, {
      part: card.part,
      skillId: card.skillId,
      classId: info?.classId ?? fallbackRoot,
      ex: card.ex,
    });
  }
  return CREATURE_PART_SLOTS.map((slot) => bySlot.get(slot) ?? defaultPartFor(creature.classId, slot));
}

/** Display-only percentage (0..100) for a countdown clock progress strip. Never makes game decisions. */
export function countdownPercent(until: number | null, totalSeconds: number, now: number): number {
  if (until === null || totalSeconds <= 0) return 0;
  const remaining = Math.max(0, until - now);
  return Math.min(100, Math.max(0, (remaining / (totalSeconds * 1000)) * 100));
}
