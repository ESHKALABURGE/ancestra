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
   How to play: one sheet with tabs (the sheet and the tabs are the shared ones in softLook.ts)
   ========================================================================== */
.anc-guide { box-sizing: border-box; display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto; gap: 22px; max-width: 820px; max-height: calc(100dvh - 20px); padding: 26px 34px 28px; }
.anc-guide__tabs > button { min-height: var(--anc-tap); }
/* the tabs next to each other, also on a phone */
@media (max-width: 480px) { .anc-guide .anc-guide__tabs { grid-auto-columns: auto; gap: 5px; } .anc-guide .anc-guide__tabs > button { padding-inline: 7px; font-size: 0.8rem; white-space: nowrap; } }
@media (max-width: 379px) { .anc-guide .anc-guide__tabs { gap: 3px; } .anc-guide .anc-guide__tabs > button { padding-inline: 5px; font-size: 0.72rem; } }
.anc-guide__panel { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.anc-guide__tips { display: grid; margin: 0; padding: 0; list-style: none; }
.anc-guide__tips li { display: grid; grid-template-columns: 72px minmax(0, 1fr); align-items: center; gap: 20px; min-height: 92px; padding: 14px 4px; }
.anc-guide__tips li + li { border-top: 1.5px solid var(--anc-line-soft); }
.anc-guide__crest, .anc-guide__stone { display: grid; place-items: center; width: 56px; height: 56px; border-radius: 50%; background: radial-gradient(circle at 38% 26%, #7A5A3C, #2B190D 76%); box-shadow: inset 0 3px 6px rgba(0, 0, 0, 0.6), 0 0 0 3px #C58F3B, 0 0 0 5px #3A2210, 0 5px 8px rgba(0, 0, 0, 0.4); color: #FFE3A0; }
.anc-guide__tips p { font-size: 1.18rem; font-weight: 700; line-height: 1.35; }
.anc-guide__crest > .anc-guide__mark { position: static; transform: none; }
.anc-guide__crest > .anc-mana { --anc-mana: 40px; }
.anc-guide__dots { display: grid; justify-items: center; gap: 5px; }
.anc-guide__dots .anc-aim { position: static; transform: none; padding: 3.5px; }
.anc-guide__dots .anc-aim > i { width: 8px; height: 8px; }
.anc-guide__ex { padding: 2px 9px; border-radius: 8px; background: linear-gradient(#FFDC7A, #E59A25); color: #3A2010; font: 800 1rem/1.4 var(--anc-font-heading); }
.anc-guide__gems { display: flex; gap: 4px; }
.anc-guide__gems i { width: 10px; height: 10px; transform: rotate(45deg); background: #FFE88F; box-shadow: inset -2px -2px 0 #C47A12, 0 0 0 1.5px #3A2210; }
.anc-guide__panel:has(> .anc-guide__card) { display: grid; grid-template-columns: 290px minmax(0, 1fr); align-items: center; gap: 22px 34px; }
.anc-guide__panel:has(> .anc-guide__card) > .anc-guide__key { grid-column: 1 / -1; }
.anc-guide__panel:has(> .anc-guide__card) .anc-guide__tips li { min-height: 78px; padding: 10px 4px; }
.anc-guide__panel:has(> .anc-guide__card) .anc-guide__tips p { font-size: 1.06rem; }
.anc-guide__card { position: relative; width: 264px; margin: 16px auto 12px; }
.anc-guide__card .anc-skill-card { width: 100%; }
.anc-guide__card .anc-skill-card__desc { font-size: 1.05rem; }
.anc-guide__key { padding: 20px 24px 18px; border-radius: 22px; background: linear-gradient(#5B4028, #33200F); box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.6); color: #F6E3BC; }
.anc-guide__key ul { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 11px 14px; margin: 0; padding: 0; list-style: none; font: 700 1rem/1.2 var(--anc-font-body); }
.anc-guide__key li { display: grid; grid-template-columns: 24px minmax(0, 1fr); align-items: center; gap: 8px; }
.anc-guide__key li svg { width: 24px; height: 24px; }
.anc-guide__q { font: 800 2rem/1 var(--anc-font-heading); }
.anc-guide__crest img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
.anc-guide__crest img[src$=".svg"] { width: 64%; height: 64%; object-fit: contain; }
.anc-guide__crest > .anc-guide__creature { grid-area: 1 / 1; width: 100%; height: 100%; overflow: hidden; border-radius: 50%; background: var(--anc-color-parchment-deep); }
.anc-guide__creature img { border-radius: 0; object-position: 50% 4%; transform: scale(2.1); transform-origin: 50% 10%; }
.anc-guide__crest > .anc-guide__creature + .anc-guide__creature { width: 72%; height: 72%; transform: translate(62%, 36%); box-shadow: 0 0 0 2px var(--anc-color-gold-bright), 0 0 0 3.5px var(--anc-color-ink); }
.anc-guide__circle { margin-top: 8px; padding: 16px 18px 12px; border-radius: 22px; background: linear-gradient(#5B4028, #33200F); box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.6); color: #F6E3BC; text-align: center; }
.anc-guide__circle ol { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); margin: 0; padding: 0; list-style: none; font: 700 0.94rem/1.3 var(--anc-font-body); }
.anc-guide__circle li { position: relative; display: grid; justify-items: center; gap: 10px; }
.anc-guide__circle li + li::before { content: ""; position: absolute; left: -6px; top: 21px; width: 12px; height: 12px; transform: rotate(45deg); border: solid #E8B95A; border-width: 3px 3px 0 0; }
.anc-guide__circle [data-class="thalune"] .anc-guide__stone { background: radial-gradient(circle at 38% 26%, #7FC3E6, var(--anc-color-class-thalune) 45%, #0C2A40); }
.anc-guide__circle [data-class="emberoth"] .anc-guide__stone { background: radial-gradient(circle at 38% 26%, #F0906A, var(--anc-color-class-emberoth) 45%, #42100A); }
.anc-guide__circle [data-class="briaroth"] .anc-guide__stone { background: radial-gradient(circle at 38% 26%, #9CCB78, var(--anc-color-class-briaroth) 45%, #14300E); }
.anc-guide__circle [data-class="gravorn"] .anc-guide__stone { background: radial-gradient(circle at 38% 26%, #C2B49E, var(--anc-color-class-gravorn) 45%, #2B241C); }
.anc-guide__circle [data-class="zephyrn"] .anc-guide__stone { background: radial-gradient(circle at 38% 26%, #A5E6DE, var(--anc-color-class-zephyrn) 45%, #0C3834); }
.anc-guide__circle [data-class="noctharn"] .anc-guide__stone { background: radial-gradient(circle at 38% 26%, #A98BE0, var(--anc-color-class-noctharn) 45%, #1D1038); }
.anc-guide__circle .anc-guide__stone { color: var(--anc-color-white); }
.anc-guide__go { display: grid; justify-items: center; }
.anc-guide__go .anc-button { min-width: 220px; min-height: 50px; }

@media (max-width: ${breakpoints.tablet - 0.02}px) {
  .anc-guide { gap: 14px; padding: 18px 16px 18px; }
  .anc-guide__panel:has(> .anc-guide__card) { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .anc-guide__key { padding: 16px 12px 14px; }
  .anc-guide__card { width: min(250px, 72vw); }
  .anc-guide__key ul { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px 10px; width: 100%; font-size: 0.94rem; }
  .anc-guide__tips li { grid-template-columns: 64px minmax(0, 1fr); gap: 14px; min-height: 84px; padding: 9px 6px; }
  .anc-guide__crest, .anc-guide__stone { width: 42px; height: 42px; box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.6), 0 0 0 2px #C58F3B, 0 0 0 3.5px #3A2210; }
    .anc-guide__tips p { font-size: 1.06rem; }
  .anc-guide__circle { padding: 10px 2px 8px; font-size: 0.88rem; }
  .anc-guide__circle ol { font-size: 0.75rem; letter-spacing: -0.02em; }
  .anc-guide__circle li { gap: 7px; }
  .anc-guide__circle li + li::before { left: -4px; top: 17px; width: 7px; height: 7px; border-width: 2px 2px 0 0; }
}
@media (max-width: 374px) {
  .anc-guide { gap: 10px; }
  .anc-guide__tips li { grid-template-columns: 50px minmax(0, 1fr); min-height: 60px; padding: 6px 2px; }
  .anc-guide__tips p { font-size: 0.98rem; line-height: 1.25; }
  .anc-guide__circle ol { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 0; }
}
`;
