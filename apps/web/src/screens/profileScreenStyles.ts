// The profile on one sheet, for laptop and phone (#124, #174, D-48).
import { useEffect, useLayoutEffect } from "react";
import { breakpoints, MIN_TAP_TARGET } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const tapTarget = `var(--anc-tap, ${MIN_TAP_TARGET}px)`;
export const PROFILE_STYLE_ID = "anc-profile-styles";
const STYLE_ATTR = "data-anc-profile-styles";

/** Phone breakpoint aligned with #169 AppShell (375px-430px iPhones up to tablet). */
export const PROFILE_PHONE_MAX_WIDTH = PHONE_MAX_WIDTH;

export const profileScreenCss = `
.anc-profile-page { display: grid; grid-template-columns: minmax(0, 1fr); gap: 30px; width: 100%; max-width: 940px; margin: 0 auto; }
.anc-profile { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; padding: 28px 36px 30px; }
.anc-profile__head { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 20px; }
.anc-profile__avatar { display: grid; place-items: center; width: 84px; height: 84px; border-radius: 50%; background: radial-gradient(circle at 36% 28%, #A98AE0, var(--anc-color-plum) 52%, #33205C); box-shadow: inset 0 3px 5px rgba(255, 255, 255, 0.35), inset 0 -8px 14px rgba(20, 8, 46, 0.6), 0 0 0 4px #E2B04A, 0 0 0 6px #6E4517, 0 6px 10px rgba(0, 0, 0, 0.45); color: var(--anc-color-white); font: 800 2.3rem/1 var(--anc-font-heading); text-shadow: 0 2px 3px rgba(20, 8, 46, 0.8); }
.anc-profile__name { margin: 0; overflow: hidden; color: var(--anc-heading); font: 800 2.2rem/1.2 var(--anc-font-heading); overflow-wrap: anywhere; }
.anc-profile__total { margin: 0; color: var(--anc-quiet); font-weight: 700; text-align: center; }
.anc-profile__total b { display: block; color: var(--anc-heading); font: 800 2.6rem/1 var(--anc-font-heading); }
.anc-profile__skills { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; gap: 18px; margin: 0; padding: 0; list-style: none; }
.anc-profile__skills li { display: grid; gap: 7px; min-width: 0; text-align: center; }
.anc-profile__skill-art { position: relative; display: block; aspect-ratio: 1; padding: 4px; border-radius: 22px; background: var(--anc-gold); box-shadow: 0 0 0 2px #2A180C, 0 5px 9px rgba(0, 0, 0, 0.45); }
.anc-profile__skill-art > img, .anc-profile__skill-art > .anc-skillpic { display: grid; width: 100%; height: 100%; border-radius: 18px; background: var(--anc-hole); object-fit: cover; }
.anc-profile__skill-art b { position: absolute; left: 50%; bottom: -9px; min-width: 46px; padding: 2px 10px; transform: translateX(-50%); border-radius: 12px; background: var(--anc-wood), linear-gradient(#5B3A20, #2F1B0E); box-shadow: 0 0 0 2px #C99438, 0 2px 4px rgba(0, 0, 0, 0.5); color: #FFE9B0; font: 800 1.15rem/1.3 var(--anc-font-body); }
.anc-profile__skill-name { padding-top: 7px; overflow: hidden; font: 800 1.05rem/1.3 var(--anc-font-heading); text-overflow: ellipsis; }
.anc-profile__facts { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 34px; margin: 0; }
.anc-profile__facts > div { display: flex; flex-direction: row-reverse; align-items: baseline; gap: 7px; }
.anc-profile__facts dt { color: var(--anc-quiet); font-weight: 600; }
.anc-profile__facts dd { margin: 0; font-size: 1.15rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.anc-disputed, .anc-profile__owed { margin: -8px 0 0; color: var(--anc-quiet); line-height: 1.4; text-align: center; overflow-wrap: anywhere; }
.anc-profile__owed { color: var(--anc-refused); font-weight: 700; }
/* a list: one thing on each line. Only the buttons of the list itself, not those of a sheet that one of them opens. */
.anc-profile__tools { display: grid; align-content: start; border-radius: 18px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); overflow: hidden; }
.anc-profile__tools > .anc-button.anc-button, .anc-profile__tools > .anc-phone-tools > .anc-button.anc-button { display: flex; align-items: center; justify-content: flex-start; gap: 12px; width: 100%; min-width: 0; min-height: 56px; padding: 8px 22px; border: 0; border-radius: 0; background: none; box-shadow: inset 0 -1.5px 0 var(--anc-line-soft); color: var(--anc-heading); font: 800 1.05rem/1.2 var(--anc-font-heading); text-align: left; text-shadow: none; transform: none; }
.anc-profile__tools > .anc-button.anc-button::before, .anc-profile__tools > .anc-phone-tools > .anc-button.anc-button::before { display: none; }
.anc-profile__tools > .anc-button.anc-button::after, .anc-profile__tools > .anc-phone-tools > .anc-button.anc-button::after { content: ""; position: static; width: 9px; height: 9px; margin-left: auto; transform: rotate(45deg); border: solid var(--anc-quiet); border-width: 2.5px 2.5px 0 0; border-radius: 1px; background: none; box-shadow: none; opacity: 1; }
.anc-profile__tools > .anc-phone-tools > .anc-sound-toggle.anc-button::after { display: none; }
.anc-profile__tools > .anc-button.anc-button:last-of-type { box-shadow: none; color: var(--anc-quiet); }
.anc-profile__tools > .anc-button.anc-button:last-of-type::after { display: none; }
.anc-profile__tools > .anc-button.anc-button:hover, .anc-profile__tools > .anc-phone-tools > .anc-button.anc-button:hover { background: rgba(226, 176, 74, 0.14); }
.anc-profile__tools > .anc-button.anc-button:active, .anc-profile__tools > .anc-phone-tools > .anc-button.anc-button:active { background: rgba(226, 176, 74, 0.26); }
.anc-profile__tools > .anc-button.anc-button:focus-visible, .anc-profile__tools > .anc-phone-tools > .anc-button.anc-button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: -4px; }
/* below all the buttons, so that none of them moves away from the others */
.anc-profile__tools > :is(.anc-report__said, .anc-report__text) { order: 1; margin: 12px 16px; }
.anc-profile__tools > .anc-report__said:empty { display: none; }
.anc-look { display: flex; align-items: center; justify-content: space-between; gap: 18px; min-height: 56px; padding: 6px 12px 6px 22px; box-shadow: inset 0 -1.5px 0 var(--anc-line-soft); color: var(--anc-heading); font: 800 1.05rem/1.3 var(--anc-font-heading); }
.anc-look > .anc-tabs { width: min(200px, 64%); gap: 8px; }
.anc-look > .anc-tabs > button { min-height: 40px; font-size: 0.94rem; }

/* who it is on the left, what you can open on the right */
@media (min-width: ${breakpoints.tablet}px) {
  .anc-profile:has(> .anc-profile__tools) { grid-template-columns: minmax(0, 1fr) 330px; align-items: start; column-gap: 40px; }
  .anc-profile:has(> .anc-profile__tools) > * { grid-column: 1; }
  .anc-profile:has(> .anc-profile__tools) > .anc-profile__tools { grid-column: 2; grid-row: 1 / span 3; }
  .anc-profile:has(> .anc-profile__tools) .anc-profile__skills { grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-flow: row; gap: 20px 24px; }
  .anc-profile:has(> .anc-profile__tools) .anc-profile__skill-art { width: 96px; margin: 0 auto; }
}

.anc-profile__avatar--own { position: relative; padding: 0; border: 0; color: inherit; cursor: pointer; }
.anc-profile__avatar--own:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 5px; }
.anc-profile__avatar--own:disabled { opacity: 0.6; }
.anc-face-sheet > :nth-child(2) { width: 150px; height: 150px; margin-bottom: 6px; }
.anc-face-sheet { display: grid; justify-items: center; gap: 16px; max-width: 320px; padding: 34px 26px 28px; }
.anc-face-sheet .anc-button { width: 200px; }
.anc-profile__camera { position: absolute; right: -7px; bottom: -5px; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--anc-gold); box-shadow: 0 0 0 2px #2A180C, 0 2px 4px rgba(0, 0, 0, 0.6); color: var(--anc-rim); text-shadow: none; }
.anc-profile__face-said { flex-basis: 100%; grid-column: 1 / -1; margin: 0; }

/* ---------- errors players ran into: only for who may read them ---------- */
.anc-saved-errors p { margin: 0 0 12px; }
.anc-saved-errors__list { display: grid; gap: 12px; margin: 16px 0 0; padding: 0; list-style: none; }
.anc-saved-errors__item { padding: 14px 16px; border-radius: 16px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); overflow-wrap: anywhere; }
.anc-saved-errors__title { margin: 0 0 6px; font: 800 1.05rem/1.3 var(--anc-font-heading); }
.anc-saved-errors__summary { display: flex; align-items: center; min-height: ${tapTarget}; font-weight: 700; cursor: pointer; }
.anc-saved-errors__meta { margin: 0; padding-left: 18px; font-size: 0.92rem; }

@media (max-width: ${PROFILE_PHONE_MAX_WIDTH}) {
  .anc-profile { gap: 20px; padding: 20px 16px 16px; }
  .anc-profile__head { gap: 14px; }
  .anc-profile__camera { right: -6px; bottom: -4px; width: 24px; height: 24px; }
  .anc-profile__camera svg { width: 12px; height: 12px; }
  .anc-profile__avatar { width: 62px; height: 62px; font-size: 1.7rem; box-shadow: inset 0 2px 4px rgba(255, 255, 255, 0.35), inset 0 -5px 9px rgba(20, 8, 46, 0.6), 0 0 0 3px #E2B04A, 0 0 0 4px #6E4517; }
  .anc-profile__name { font-size: 1.5rem; }
  .anc-profile__total { font-size: 0.86rem; }
  .anc-profile__total b { font-size: 1.9rem; }
  /* the six skills in one row: the pictures are the ones of the Tasks page, which names them */
  .anc-profile__skills { grid-template-columns: repeat(6, minmax(0, 1fr)); grid-auto-flow: row; gap: 8px; }
  .anc-profile__skill-art { width: 100%; max-width: 54px; margin: 0 auto 9px; padding: 2.5px; border-radius: 15px; }
  .anc-profile__skill-art > img, .anc-profile__skill-art > .anc-skillpic { border-radius: 12.5px; }
  .anc-profile__skill-art b { bottom: -10px; min-width: 32px; padding: 1px 6px; font-size: 0.92rem; }
  .anc-profile__skill-name { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .anc-profile__facts { gap: 4px 20px; font-size: 0.94rem; }
  .anc-profile__facts dd { font-size: 1.06rem; }
  .anc-disputed, .anc-profile__owed { margin-top: -8px; font-size: 0.88rem; }
  .anc-profile__tools > .anc-phone-tools { display: contents; }
  .anc-profile__tools > .anc-button.anc-button, .anc-profile__tools > .anc-phone-tools > .anc-button.anc-button, .anc-look { min-height: 52px; padding-left: 18px; font-size: 1rem; }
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

/** Mounts the stylesheet while ProfileScreen is active. */
export function ProfileScreenStyles() {
  useProfileScreenStyles();
  return null;
}
