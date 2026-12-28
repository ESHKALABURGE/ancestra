// The Feed: one sheet with a row for each entry, and one entry in full. The look itself is in ui-kit/softLook.ts.
import { createElement } from "react";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const feedScreenCss = `
.anc-fd { max-width: 1000px; margin: 0 auto; padding: 18px 34px 22px; }
.anc-fd h2 { margin: 0; padding: 10px 0 8px; color: var(--anc-heading); font: 800 1.35rem/1.35 var(--anc-font-heading); }
.anc-fd section + section h2 { padding-top: 22px; }
.anc-fd ol { margin: 0; padding: 0; list-style: none; }
.anc-fd li { display: grid; grid-template-columns: minmax(0, 1fr) 44px; align-items: start; column-gap: 6px; background: linear-gradient(90deg, transparent, var(--anc-line) 6% 94%, transparent) top / 100% 1px no-repeat; }

.anc-fd-row { display: grid; grid-template: "medal who task xp more" minmax(54px, auto) / 38px 240px minmax(0, 1fr) auto 30px; align-items: center; column-gap: 16px; width: 100%; margin: 0; padding: 0 6px; border: 0; border-radius: 14px; background: none; color: inherit; font: 700 1.12rem/1.3 var(--anc-font-body); text-align: left; }
button.anc-fd-row { cursor: pointer; touch-action: manipulation; }
button.anc-fd-row:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-fd-row .anc-medal { grid-area: medal; width: 38px; height: 38px; padding: 2px; border-radius: 11px; }
.anc-fd-row .anc-medal__in { border-radius: 9px; }
.anc-fd-row__task { grid-area: task; min-width: 0; overflow-wrap: anywhere; }
.anc-fd-row__who { grid-area: who; min-width: 0; overflow: hidden; color: var(--anc-quiet); text-overflow: ellipsis; white-space: nowrap; }
.anc-fd-row__xp { grid-area: xp; white-space: nowrap; font-variant-numeric: tabular-nums; }
.anc-fd-row__more { grid-area: more; color: var(--anc-quiet); font-weight: 900; letter-spacing: 1px; text-align: right; }
.anc-fd-row__said { grid-column: 3 / -1; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; padding: 0 0 10px; color: var(--anc-said); font-size: 1rem; }
.anc-fd-row__said > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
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

/* the photo of an entry: a camera at the end of its row, gold once there is one, and the photo in the opened entry */
.anc-photo-mark { display: grid; place-items: center; width: 44px; height: 54px; margin: 0; padding: 0; border: 0; background: none; color: var(--anc-quiet); cursor: pointer; touch-action: manipulation; }
.anc-photo-mark__in { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--anc-gold); box-shadow: 0 0 0 1.5px var(--anc-rim-dark), 0 2px 4px rgba(0, 0, 0, 0.35); color: var(--anc-rim); }
.anc-photo-mark--add .anc-photo-mark__in { background: none; box-shadow: inset 0 0 0 1.5px var(--anc-line); color: var(--anc-quiet); }
.anc-photo-mark:disabled { opacity: 0.5; cursor: default; }
.anc-photo-mark:focus-visible { outline: 0; }
.anc-photo-mark:focus-visible .anc-photo-mark__in { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-photo-error { color: var(--anc-said); font-weight: 700; }
.anc-fd li > .anc-photo-error { grid-column: 1 / -1; padding: 0 6px 10px 60px; }
.anc-photo { display: grid; gap: 14px; }
.anc-photo__frame { display: grid; place-items: center; overflow: hidden; border-radius: 16px; background: var(--anc-hole); box-shadow: 0 0 0 1px #1B1226, 0 0 0 3px #C08A3A, 0 4px 6px rgba(0, 0, 0, 0.4); color: #FBEBC4; }
.anc-photo__frame:not(:has(img)) { min-height: 200px; }
.anc-photo__frame img { display: block; max-width: 100%; max-height: min(52vh, 460px); }
.anc-photo__change { display: flex; flex-wrap: wrap; gap: 12px; }
.anc-photo__change > .anc-button { gap: 8px; }
@media (hover: hover) { .anc-photo-mark--add:hover .anc-photo-mark__in { color: var(--anc-heading); box-shadow: inset 0 0 0 1.5px var(--anc-heading); } }

@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-fd { padding: 8px 14px 12px; }
  .anc-fd h2 { padding: 8px 0 6px; font-size: 1.12rem; }
  .anc-fd section + section h2 { padding-top: 12px; }
  .anc-fd-row { grid-template: "medal task xp more" auto "medal who xp more" auto / 34px minmax(0, 1fr) auto 16px; column-gap: 8px; min-height: 50px; padding: 5px 0; align-content: center; font-size: 1rem; line-height: 1.2; }
  .anc-fd-row .anc-medal { width: 34px; height: 34px; }
  .anc-fd li { grid-template-columns: minmax(0, 1fr) 40px; align-items: center; column-gap: 2px; }
  .anc-fd li:has(.anc-fd-row__said) { align-items: start; }
  .anc-photo-mark { width: 40px; height: 50px; }
  .anc-photo-mark__in { width: 30px; height: 30px; }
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
