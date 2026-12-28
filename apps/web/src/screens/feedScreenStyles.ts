// The Feed: one sheet with a row for each entry, and one entry in full. The look itself is in ui-kit/softLook.ts.
import { createElement } from "react";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const feedScreenCss = `
.anc-fd { max-width: 1000px; margin: 0 auto; padding: 18px 34px 22px; }
.anc-fd h2 { margin: 0; padding: 10px 0 8px; color: var(--anc-heading); font: 800 1.35rem/1.35 var(--anc-font-heading); }
.anc-fd section + section h2 { padding-top: 22px; }
.anc-fd ol { margin: 0; padding: 0; list-style: none; }
.anc-fd li { background: linear-gradient(90deg, transparent, var(--anc-line) 6% 94%, transparent) top / 100% 1px no-repeat; }

.anc-fd-row { display: grid; grid-template: "medal who task xp more" minmax(54px, auto) / 38px 240px minmax(0, 1fr) auto 30px; align-items: center; column-gap: 16px; width: 100%; margin: 0; padding: 0 6px; border: 0; border-radius: 14px; background: none; color: inherit; font: 700 1.12rem/1.3 var(--anc-font-body); text-align: left; }
button.anc-fd-row { cursor: pointer; touch-action: manipulation; }
button.anc-fd-row:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-fd-row .anc-medal { grid-area: medal; width: 38px; height: 38px; padding: 2px; border-radius: 11px; }
.anc-fd-row .anc-medal__in { border-radius: 9px; }
.anc-fd-row__task { grid-area: task; min-width: 0; overflow-wrap: anywhere; }
.anc-fd-row__who { grid-area: who; min-width: 0; overflow: hidden; color: var(--anc-quiet); text-overflow: ellipsis; white-space: nowrap; }
.anc-fd-row__xp { grid-area: xp; white-space: nowrap; font-variant-numeric: tabular-nums; }
.anc-fd-row__more { grid-area: more; color: var(--anc-quiet); font-weight: 900; letter-spacing: 1px; text-align: right; }
.anc-fd-row__said { grid-column: 3 / -1; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; padding: 0 0 10px; color: #8A3518; font-size: 1rem; }
.anc-fd-row__said > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.anc-fd-row--removed .anc-fd-row__task { text-decoration: line-through; opacity: 0.6; }
@media (hover: hover) { button.anc-fd-row:hover { background: rgba(255, 255, 255, 0.45); } button.anc-fd-row:hover .anc-fd-row__more { color: var(--anc-heading); } }

.anc-fd-entry { display: grid; gap: 16px; max-width: 560px; padding: 28px 32px; font-size: 1.12rem; line-height: 1.4; }
.anc-fd-entry__head { display: grid; grid-template-columns: 62px minmax(0, 1fr); align-items: center; gap: 16px; padding-right: 44px; }
.anc-fd-entry__head .anc-medal { width: 62px; height: 62px; }
.anc-over .anc-fd-entry__head h2 { padding: 0; font-size: 1.5rem; }
.anc-fd-entry__gave { display: flex; gap: 22px; font-weight: 800; }
.anc-fd-entry__gave > span { display: inline-flex; align-items: center; gap: 5px; }
.anc-fd-entry__gave svg { color: #A8640F; }
.anc-fd-talk { display: grid; gap: 10px; justify-items: start; }
.anc-fd-talk > p { max-width: 88%; padding: 10px 16px; border-radius: 18px 18px 18px 5px; background: #F3D3BC; overflow-wrap: anywhere; }
.anc-fd-talk > p.anc-fd-talk__reply { justify-self: end; border-radius: 18px 18px 5px 18px; background: #DCEBB8; }
.anc-fd-talk b { display: block; color: var(--anc-heading); font-size: 1rem; }
.anc-fd-entry > .anc-button, .anc-fd-talk > .anc-button { justify-self: start; min-width: 150px; }

@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-fd { padding: 8px 14px 12px; }
  .anc-fd h2 { padding: 8px 0 6px; font-size: 1.12rem; }
  .anc-fd section + section h2 { padding-top: 12px; }
  .anc-fd-row { grid-template: "medal task xp more" auto "medal who xp more" auto / 34px minmax(0, 1fr) auto 20px; column-gap: 10px; min-height: 50px; padding: 5px 0; align-content: center; font-size: 1rem; line-height: 1.2; }
  .anc-fd-row .anc-medal { width: 34px; height: 34px; }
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
