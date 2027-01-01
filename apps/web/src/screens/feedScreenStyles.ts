// The Feed: one sheet with a row for each entry, and one entry in full. The look itself is in ui-kit/softLook.ts.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const feedScreenCss = `
.anc-fd { max-width: 1000px; margin: 0 auto; padding: 18px 34px 22px; }
.anc-fd h2 { margin: 0; padding: 10px 0 8px; color: var(--anc-heading); font: 800 1.35rem/1.35 var(--anc-font-heading); }
.anc-fd section + section h2 { padding-top: 22px; }
.anc-fd ol { margin: 0; padding: 0; list-style: none; }
.anc-fd li { display: grid; grid-template-columns: minmax(0, 1fr) 88px; align-items: start; column-gap: 6px; background: linear-gradient(90deg, transparent, var(--anc-line) 6% 94%, transparent) top / 100% 1px no-repeat; }

.anc-fd-row { display: grid; grid-template: "medal who task xp more" minmax(54px, auto) / 38px 240px minmax(0, 1fr) auto 30px; align-items: center; column-gap: 16px; width: 100%; margin: 0; padding: 0 6px; border: 0; border-radius: 14px; background: none; color: inherit; font: 700 1.12rem/1.3 var(--anc-font-body); text-align: left; }
button.anc-fd-row { cursor: pointer; touch-action: manipulation; }
button.anc-fd-row:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
/* who did it, with the skill in the corner */
.anc-fd-row__pic { position: relative; grid-area: medal; width: 38px; height: 38px; }
.anc-fd-row__pic .anc-who { width: 100%; height: 100%; font-size: 1.05rem; }
.anc-fd-row__pic .anc-medal { position: absolute; right: -7px; bottom: -5px; width: 22px; height: 22px; padding: 1.5px; border-radius: 7px; }
.anc-fd-row__pic .anc-medal__in { border-radius: 6px; }
.anc-fd-row__task { grid-area: task; min-width: 0; overflow-wrap: anywhere; }
.anc-fd-row__who { grid-area: who; min-width: 0; overflow: hidden; color: var(--anc-quiet); text-overflow: ellipsis; white-space: nowrap; }
.anc-fd-row__said .anc-who { width: 26px; height: 26px; font-size: 0.8rem; }
.anc-fd-row__xp { grid-area: xp; white-space: nowrap; font-variant-numeric: tabular-nums; }
.anc-fd-row__more { grid-area: more; color: var(--anc-quiet); font-weight: 900; letter-spacing: 1px; text-align: right; }
.anc-fd-row__said { grid-column: 3 / -1; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; padding: 0 0 10px; color: var(--anc-said); font-size: 1rem; }
.anc-fd-row__said > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.anc-fd-row--removed .anc-fd-row__task { text-decoration: line-through; opacity: 0.6; }
@media (hover: hover) { button.anc-fd-row:hover { background: var(--anc-field-hover); } button.anc-fd-row:hover .anc-fd-row__more { color: var(--anc-heading); } }

.anc-fd-entry { display: grid; gap: 16px; max-width: 560px; padding: 28px 32px; font-size: 1.12rem; line-height: 1.4; }
.anc-fd-entry__head { display: grid; grid-template-columns: 62px minmax(0, 1fr); align-items: center; gap: 16px; padding-right: 44px; }
.anc-fd-entry__head .anc-medal { width: 62px; height: 62px; }
.anc-over .anc-fd-entry__head h2 { padding: 0; font-size: 1.5rem; }
.anc-fd-entry__gave { display: flex; gap: 22px; font-weight: 800; }
.anc-fd-entry__gave > span { display: inline-flex; align-items: center; gap: 5px; }
.anc-fd-entry__gave svg { color: var(--anc-bolt); }
.anc-fd-talk { display: grid; gap: 10px; justify-items: start; }
.anc-fd-talk > p { max-width: 88%; padding: 10px 16px; border-radius: 18px 18px 18px 5px; background: var(--anc-objected); overflow-wrap: anywhere; }
.anc-fd-talk > p.anc-fd-talk__reply { justify-self: end; border-radius: 18px 18px 5px 18px; background: var(--anc-answered); }
.anc-fd-talk b { display: block; color: var(--anc-heading); font-size: 1rem; }
.anc-fd-entry > .anc-button, .anc-fd-talk > .anc-button { justify-self: start; min-width: 150px; }

/* taking the whole log back stands apart from everything above it */
.anc-fd-entry__remove { margin-top: 6px; padding-top: 20px; background: linear-gradient(90deg, transparent, var(--anc-line) 6% 94%, transparent) top / 100% 1px no-repeat; }
.anc-fd-entry__remove > .anc-button { min-width: 150px; }

/* the photos of an entry: a camera at the end of its row, or up to two small pictures, and the whole photos in the opened entry */
.anc-photo-mark { display: flex; justify-content: flex-end; align-items: center; gap: 8px; min-width: 44px; height: 54px; margin: 0; padding: 0 4px 0 0; border: 0; background: none; color: var(--anc-quiet); cursor: pointer; touch-action: manipulation; }
.anc-photo-mark__in { display: grid; place-items: center; flex: none; width: 38px; height: 38px; overflow: hidden; border-radius: 10px; background: var(--anc-gold); box-shadow: 0 0 0 1.5px var(--anc-rim-gold), 0 0 0 2.5px var(--anc-rim-dark), 0 2px 4px rgba(0, 0, 0, 0.35); color: var(--anc-rim); }
.anc-photo-mark__in img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 20%; }
.anc-photo-mark--add .anc-photo-mark__in { width: 32px; height: 32px; margin-right: 3px; border-radius: 50%; background: none; box-shadow: inset 0 0 0 1.5px var(--anc-line); color: var(--anc-quiet); }
.anc-photo-mark:disabled { opacity: 0.5; cursor: default; }
.anc-photo-mark:focus-visible { outline: 0; }
.anc-photo-mark:focus-visible .anc-photo-mark__in { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-photo-error { color: var(--anc-said); font-weight: 700; }
.anc-fd li > .anc-photo-error { grid-column: 1 / -1; padding: 0 6px 10px 60px; }
.anc-photo { display: grid; gap: 18px; }
.anc-photo__one { display: grid; align-content: start; gap: 14px; min-width: 0; }
.anc-photo__frame { display: grid; place-items: center; width: 100%; overflow: hidden; margin: 0; padding: 0; border: 0; border-radius: 16px; background: var(--anc-hole); box-shadow: 0 0 0 1px var(--anc-rim-dark), 0 0 0 3px var(--anc-rim-gold), 0 4px 6px rgba(0, 0, 0, 0.4); color: var(--anc-color-parchment); font: inherit; }
button.anc-photo__frame { cursor: zoom-in; touch-action: manipulation; }
button.anc-photo__frame:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 5px; }
.anc-photo__frame:not(:has(img)) { min-height: 200px; }
/* whole, never cut: a tall one is as high as there is room for */
.anc-photo__frame img { display: block; max-width: 100%; max-height: min(56vh, 520px); }
.anc-photo__change { display: flex; flex-wrap: wrap; gap: 12px; }
.anc-photo__change > .anc-button { gap: 8px; }
@media (min-width: ${breakpoints.tablet}px) {
  .anc-fd-entry:has(.anc-photo--two) { max-width: 860px; }
  .anc-photo--two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .anc-photo--two > :not(.anc-photo__one) { grid-column: 1 / -1; }
}
.anc-photo-full { position: fixed; inset: 0; z-index: 90; display: grid; justify-items: center; align-items: safe center; overflow: auto; overscroll-behavior: contain; padding: max(16px, env(safe-area-inset-top, 0px)) 0 16px; background: rgba(12, 8, 6, 0.94); cursor: zoom-out; }
.anc-photo-full img { display: block; max-width: min(100%, 900px); height: auto; cursor: auto; touch-action: pan-x pan-y pinch-zoom; }
.anc-photo-full__close { position: fixed; z-index: 1; right: 16px; top: max(16px, env(safe-area-inset-top, 0px)); }
@media (hover: hover) { .anc-photo-mark--add:hover .anc-photo-mark__in { color: var(--anc-heading); box-shadow: inset 0 0 0 1.5px var(--anc-heading); } }

/* whose entries, of what, and in which order: one carved shelf of round buttons, always in reach */
.anc-fd-bar { position: sticky; z-index: 5; top: -16px; display: flex; align-items: center; gap: 12px; max-width: 1000px; margin: 0 auto 16px; padding: 9px 16px; border-radius: 99px; background: var(--anc-wood), linear-gradient(var(--anc-color-timber), var(--anc-color-timber-dark)); box-shadow: inset 0 1px 0 rgba(255, 225, 125, 0.3), 0 0 0 2px var(--anc-rim-gold), 0 0 0 4px var(--anc-rim-dark), 0 6px 12px rgba(0, 0, 0, 0.4); }
.anc-fd-bar__group { display: contents; }
.anc-fd-bar i { flex: none; width: 2px; height: 28px; border-radius: 2px; background: rgba(0, 0, 0, 0.35); box-shadow: 1px 0 0 rgba(255, 225, 125, 0.16); }
.anc-pick { position: relative; display: grid; place-items: center; flex: 0 1 44px; min-width: 0; aspect-ratio: 1; margin: 0; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--anc-color-parchment); cursor: pointer; touch-action: manipulation; transition: opacity 160ms var(--anc-soft-ease), transform 160ms var(--anc-soft-ease); }
.anc-pick:active { transform: scale(0.94); }
.anc-pick:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-pick .anc-who, .anc-pick .anc-medal { width: 82%; height: 82%; }
.anc-pick .anc-medal, .anc-pick .anc-medal__in { border-radius: 50%; }
.anc-pick .anc-medal { padding: 2px; }
.anc-pick__sign { display: grid; place-items: center; width: 82%; height: 82%; border-radius: 50%; background: var(--anc-hole); box-shadow: 0 0 0 1.5px var(--anc-rim-gold), 0 0 0 3px var(--anc-rim-dark); }
.anc-pick__all { grid-template-columns: 1fr 1fr; gap: 1px; overflow: hidden; }
.anc-pick__all > * { display: grid; width: 100%; height: 100%; min-height: 0; object-fit: cover; }
.anc-pick__sign svg { transition: transform 200ms var(--anc-soft-ease); }
.anc-pick[data-turned] .anc-pick__sign svg { transform: scaleY(-1); }
/* once one of a kind is chosen, the others step back */
.anc-fd-bar [data-chosen] .anc-pick[aria-pressed="false"] { opacity: 0.45; }
.anc-pick[aria-pressed="true"] .anc-who, .anc-pick[aria-pressed="true"] .anc-medal, .anc-pick[aria-pressed="true"] .anc-pick__sign, .anc-pick--skill[data-set] .anc-medal { box-shadow: 0 0 0 3px var(--anc-color-gold-bright), 0 0 0 4.5px var(--anc-rim-dark), 0 0 14px 4px rgba(255, 211, 90, 0.55); }
.anc-pick[aria-pressed="true"] .anc-pick__sign { background: var(--anc-gold); color: var(--anc-rim); }
.anc-pick--skill, .anc-pick--back { display: none; }
.anc-fd-bar > .anc-round { flex: none; margin-left: auto; }
.anc-fd-more { min-height: 44px; margin: 0; color: var(--anc-quiet); text-align: center; }
.anc-fd[aria-busy="true"] { opacity: 0.6; }
@media (prefers-reduced-motion: reduce) { .anc-pick, .anc-pick__sign svg { transition: none; } }

@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-fd { padding: 8px 14px 12px; }
  .anc-fd h2 { padding: 8px 0 6px; font-size: 1.12rem; }
  .anc-fd section + section h2 { padding-top: 12px; }
  .anc-fd-row { grid-template: "medal task xp more" auto "medal who xp more" auto / 34px minmax(0, 1fr) auto 16px; column-gap: 13px; min-height: 50px; padding: 5px 0; align-content: center; font-size: 1rem; line-height: 1.2; }
  .anc-fd-row__pic { width: 34px; height: 34px; }
  .anc-fd-row__pic .anc-medal { width: 20px; height: 20px; }
  .anc-fd-row__said .anc-who { width: 22px; height: 22px; font-size: 0.72rem; }
  .anc-fd li { grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 4px; }
  .anc-fd li:has(.anc-fd-row__said) { align-items: start; }
  .anc-photo-mark { min-width: 40px; height: 50px; gap: 8px; padding-right: 3px; }
  .anc-photo-mark__in { width: 32px; height: 32px; border-radius: 9px; }
  .anc-photo-mark--add .anc-photo-mark__in { width: 30px; height: 30px; }
  /* everything on one shelf: the skills wait behind one button, and take the shelf while one is chosen */
  .anc-fd-bar { top: -10px; gap: 6px; margin: 0 2px 12px; padding: 5px 8px; }
  .anc-fd-bar i { display: none; }
  .anc-pick { flex-basis: 42px; }
  .anc-pick .anc-who { font-size: 1rem; }
  .anc-pick--skill, .anc-fd-bar--skills .anc-pick--back { display: grid; }
  .anc-fd-bar:not(.anc-fd-bar--skills) .anc-fd-bar__group--skills, .anc-fd-bar--skills > :not(.anc-fd-bar__group--skills) { display: none; }
  .anc-fd-bar--skills { justify-content: space-between; }
  .anc-fd-bar > .anc-round { width: 40px; height: 40px; }
  .anc-fd li > .anc-photo-error { padding: 0 0 8px 44px; font-size: 0.88rem; }
  .anc-fd-row__who { align-self: start; font-size: 0.88rem; font-weight: 600; }
  .anc-fd-row__said { grid-column: 2 / -1; padding: 4px 0 2px; font-size: 0.88rem; }
  .anc-fd-entry { gap: 12px; padding: 18px 16px; font-size: 1rem; }
  .anc-fd-entry__head { grid-template-columns: 50px minmax(0, 1fr); gap: 12px; }
  .anc-fd-entry__head .anc-medal { width: 50px; height: 50px; }
  .anc-over .anc-fd-entry__head h2 { font-size: 1.2rem; }
}
`;

export function FeedScreenStyles() {
  return createElement("style", { "data-feed-screen": "", dangerouslySetInnerHTML: { __html: feedScreenCss } });
}
