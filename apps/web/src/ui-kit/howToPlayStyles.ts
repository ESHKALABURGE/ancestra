// Standalone Daylight Shrine & Stone (D-82) styles for the Traveler's Field Guide (#526).
// Kept separate from styles.ts to prevent merge conflicts across parallel UI workstreams.
import { breakpoints } from "./tokens";

const ink = "var(--anc-color-ink)";

export const howToPlayCss = `
/* ==========================================================================
   StatusBar Guide Trigger (? / Guide) (#526)
   ========================================================================== */
.anc-guide-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: var(--anc-tap);
  min-width: var(--anc-tap);
  padding: 0 8px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.78), inset 0 -2px 0 var(--anc-color-sunlight-deep), 0 2px 0 ${ink};
  font-family: var(--anc-font-body);
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: transform 60ms steps(1), box-shadow 60ms steps(1), background 80ms ease;
}
.anc-guide-btn__icon {
  display: block;
  flex-shrink: 0;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
.anc-guide-btn__label {
  display: none;
}
.anc-guide-btn:active {
  transform: translateY(2px);
  box-shadow: none;
}
.anc-guide-btn:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}
.anc-guide-btn[aria-expanded="true"] {
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-gold-bright) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 1px 0 ${ink};
  transform: translateY(1px);
}

@media (hover: hover) {
  .anc-guide-btn:hover {
    background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-gold-bright) 100%);
    border-color: ${ink};
  }
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-guide-btn {
    padding: 0 10px;
  }
  .anc-guide-btn__label {
    display: inline;
  }
}

/* ==========================================================================
   Traveler's Field Guide Modal ("How to Play") (#526, D-82)
   ========================================================================== */
.anc-guide-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
  background: rgba(30, 23, 46, 0.76);
  overscroll-behavior: contain;
}

.anc-guide {
  width: 100%;
  max-width: 640px;
  max-height: calc(100dvh - 20px);
  display: flex;
  flex-direction: column;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 6px 0 ${ink};
  overflow: hidden;
  overscroll-behavior: contain;
  animation: anc-guide-pop 140ms ease-out;
}

@keyframes anc-guide-pop {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.anc-guide__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: 10px 12px;
  background: linear-gradient(
    180deg,
    var(--anc-color-timber-light) 0%,
    var(--anc-color-timber) 28%,
    var(--anc-color-timber-dark) 100%
  );
  color: var(--anc-color-parchment-light);
  border-bottom: 2px solid ${ink};
  box-shadow: inset 0 -2px 0 var(--anc-color-sunlight);
  flex-shrink: 0;
}

.anc-guide__heading-group {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  min-width: 0;
}

.anc-guide__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-guide__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: 0.02em;
  text-shadow: 0 2px 0 ${ink};
}

.anc-guide__subtitle {
  margin: 2px 0 0;
  font-family: var(--anc-font-body);
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--anc-color-gold-bright);
  line-height: 1.2;
}

.anc-guide__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--anc-tap);
  min-height: var(--anc-tap);
  padding: 0;
  flex-shrink: 0;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 ${ink};
  cursor: pointer;
  transition: transform 60ms steps(1), box-shadow 60ms steps(1);
}
.anc-guide__close:active {
  transform: translateY(2px);
  box-shadow: none;
}
.anc-guide__close:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}

.anc-guide__tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 8px 10px;
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  border-bottom: 2px solid ${ink};
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);
  flex-shrink: 0;
}

.anc-guide__tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: var(--anc-tap);
  padding: 6px 6px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment-deep) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.72), 0 2px 0 ${ink};
  font-family: var(--anc-font-body);
  font-size: 0.75rem;
  font-weight: 800;
  line-height: 1.15;
  text-align: center;
  cursor: pointer;
  transition: transform 60ms steps(1), box-shadow 60ms steps(1), background 80ms ease;
}
.anc-guide__tab[aria-selected="true"] {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), inset 0 -2px 0 var(--anc-color-sunlight-deep), 0 1px 0 ${ink};
  transform: translateY(1px);
}
.anc-guide__tab:active {
  transform: translateY(2px);
  box-shadow: none;
}
.anc-guide__tab:focus-visible {
  outline: 3px solid var(--anc-color-sky);
  outline-offset: 2px;
}

.anc-guide__tab-num {
  display: none;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  line-height: 1;
}

.anc-guide__panel {
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1 1 auto;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.anc-guide__loop {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding: 8px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5);
}

.anc-guide__loop-step {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: ${ink};
  font-size: 0.76rem;
  font-weight: 800;
  line-height: 1.15;
}

.anc-guide__loop-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  border: 2px solid ${ink};
  border-radius: 999px;
  background: var(--anc-color-sunlight);
  color: ${ink};
  font-family: var(--anc-font-numeric);
  font-size: 0.7rem;
  font-weight: 900;
}

.anc-guide__tips {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.anc-guide__tip {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  align-items: start;
  gap: 10px;
  padding: 9px 10px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 var(--anc-color-stone-shadow);
}

.anc-guide__tip--mystery {
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-class-noctharn-soft) 100%);
}

.anc-guide__tip-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment) 0%, var(--anc-color-parchment-deep) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.7);
}

.anc-guide__tip--mystery .anc-guide__tip-icon {
  background: linear-gradient(180deg, var(--anc-color-mystery-edge) 0%, var(--anc-color-mystery-bg) 100%);
  color: var(--anc-color-gold-bright);
  box-shadow: inset 0 0 0 1px var(--anc-color-gold-border);
}

.anc-guide__tip-content {
  min-width: 0;
}

.anc-guide__tip-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 3px;
}

.anc-guide__tip-title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 0.9rem;
  font-weight: 800;
  line-height: 1.2;
  color: ${ink};
}

.anc-guide__tip-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 6px;
  border: 1.5px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-deep);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  line-height: 1.2;
  white-space: nowrap;
}

.anc-guide__tip-body {
  margin: 0;
  font-family: var(--anc-font-body);
  font-size: 0.86rem;
  font-weight: 600;
  line-height: 1.38;
  color: ${ink};
}

.anc-guide-q-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  margin: 0 1px;
  border: 2px solid var(--anc-color-gold-border);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-mystery-bg);
  color: var(--anc-color-gold-bright);
  font-family: var(--anc-font-pixel);
  font-size: 0.72rem;
  font-weight: 800;
  line-height: 1;
  vertical-align: middle;
}

.anc-guide__circle {
  padding: 8px 10px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.55);
}

.anc-guide__circle-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.anc-guide__circle-title {
  margin: 0;
  font-family: var(--anc-font-pixel);
  font-size: 0.64rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: ${ink};
}

.anc-guide__circle-note {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-guide__circle-chain {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px;
}

.anc-guide__circle-item {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.anc-guide__circle-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 5px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  color: var(--anc-color-white);
  font-family: var(--anc-font-body);
  font-size: 0.7rem;
  font-weight: 800;
  line-height: 1.1;
  white-space: nowrap;
}

.anc-guide__circle-pill--thalune { background: var(--anc-color-class-thalune); }
.anc-guide__circle-pill--emberoth { background: var(--anc-color-class-emberoth); }
.anc-guide__circle-pill--briaroth { background: var(--anc-color-class-briaroth); }
.anc-guide__circle-pill--gravorn { background: var(--anc-color-class-gravorn); }
.anc-guide__circle-pill--zephyrn { background: var(--anc-color-class-zephyrn); }
.anc-guide__circle-pill--noctharn { background: var(--anc-color-class-noctharn); }

.anc-guide__circle-arrow {
  font-family: var(--anc-font-pixel);
  font-size: 0.65rem;
  font-weight: 800;
  color: ${ink};
}

.anc-guide__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: 8px 12px;
  border-top: 2px solid ${ink};
  background: var(--anc-color-parchment-deep);
  flex-shrink: 0;
}

.anc-guide__progress {
  font-family: var(--anc-font-pixel);
  font-size: 0.66rem;
  font-weight: 700;
  color: ${ink};
  white-space: nowrap;
}

.anc-guide__actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

@media (hover: hover) {
  .anc-guide__close:hover {
    background: var(--anc-color-white);
  }
  .anc-guide__tab:not([aria-selected="true"]):hover {
    background: var(--anc-color-parchment-light);
  }
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-guide-backdrop {
    padding: var(--anc-space-lg);
  }
  .anc-guide__header {
    padding: 12px 16px;
  }
  .anc-guide__title {
    font-size: 1.2rem;
  }
  .anc-guide__tabs {
    gap: 8px;
    padding: 10px 16px;
  }
  .anc-guide__tab {
    font-size: 0.84rem;
    padding: 8px 10px;
  }
  .anc-guide__tab-num {
    display: inline-flex;
  }
  .anc-guide__panel {
    padding: 14px 16px;
    gap: 10px;
  }
  .anc-guide__loop {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  .anc-guide__tip {
    grid-template-columns: 42px minmax(0, 1fr);
    padding: 11px 12px;
  }
  .anc-guide__tip-icon {
    width: 42px;
    height: 42px;
  }
  .anc-guide__tip-title {
    font-size: 0.96rem;
  }
  .anc-guide__tip-body {
    font-size: 0.9rem;
  }
  .anc-guide__footer {
    padding: 10px 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .anc-guide,
  .anc-guide-btn,
  .anc-guide__close,
  .anc-guide__tab {
    animation: none;
    transition: none;
  }
}
`;
