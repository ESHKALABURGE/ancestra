// What's new: one sheet with a large picture, the notes with a picture, the other notes as lines, and the earlier versions. The look itself is in ui-kit/softLook.ts.
import { createElement } from "react";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const whatsNewCss = `
.anc-wn { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; max-width: 860px; padding: 0 0 28px; font-size: 1.06rem; line-height: 1.4; }
.anc-wn__top { height: 250px; overflow: hidden; border-radius: 22px 22px 0 0; box-shadow: 0 3px 0 var(--anc-color-sunlight), 0 5px 0 var(--anc-rim-dark); }
.anc-wn__top img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center 26%; }
.anc-wn__top .anc-skillpic { height: 100%; background: var(--anc-hole); }
.anc-wn > header { display: grid; gap: 4px; padding: 0 32px; text-align: center; }
.anc-over .anc-wn h2 { padding: 0; font-size: 1.8rem; text-wrap: balance; }

.anc-wn ul { margin: 0; list-style: none; }
.anc-wn__notes { display: flex; flex-wrap: wrap; justify-content: center; gap: 26px 24px; padding: 0 32px; }
.anc-wn-note { display: grid; align-content: start; gap: 18px; width: calc((100% - 48px) / 3); }
.anc-wn-note__pic { position: relative; display: block; aspect-ratio: 16 / 10; padding: 3px; border-radius: 16px; background: var(--anc-gold); box-shadow: 0 0 0 1.5px var(--anc-rim-dark), 0 4px 7px rgba(0, 0, 0, 0.4); }
.anc-wn-note__pic > span { display: block; width: 100%; height: 100%; overflow: hidden; border-radius: 13px; background: var(--anc-hole); }
.anc-wn-note__pic img { display: block; width: 100%; height: 100%; object-fit: cover; }
.anc-wn-note__pic .anc-skillpic { width: 100%; height: 100%; }
.anc-wn-note h3 { margin: 0 0 2px; color: var(--anc-heading); font: 800 1.12rem/1.3 var(--anc-font-heading); }
/* on the lower edge of the picture, where the gems of a skill card are */
.anc-wn-kind { position: absolute; left: 50%; bottom: -9px; transform: translateX(-50%); padding: 1px 9px 2px; border-radius: 99px; background: linear-gradient(var(--anc-color-gold-bright), var(--anc-color-sunlight)); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.4), 0 0 0 1.5px var(--anc-rim-dark); color: var(--anc-color-ink); font-size: 0.8rem; font-weight: 800; }
.anc-wn-kind[data-kind="better"] { background: var(--anc-color-moss); color: var(--anc-color-white); }
.anc-wn-kind[data-kind="balance"] { background: var(--anc-color-plum); color: var(--anc-color-white); }
.anc-wn-kind[data-kind="fixed"] { background: var(--anc-color-timber); color: var(--anc-color-white); }
.anc-wn__notes:empty { display: none; }
.anc-wn__lines { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 28px; padding: 4px 32px 0; }
.anc-wn__lines li { display: grid; grid-template-columns: auto minmax(0, 1fr); align-content: start; align-items: center; gap: 3px 10px; }
.anc-wn__lines h3 { margin: 0; color: var(--anc-heading); font: 800 1.06rem/1.3 var(--anc-font-heading); }
.anc-wn__lines p { grid-column: 1 / -1; margin: 0; }
.anc-wn__lines .anc-wn-kind { position: static; transform: none; }

.anc-wn__earlier { padding: 6px 32px 0; }
.anc-wn__earlier .anc-orn { margin-bottom: 6px; font-size: 1.12rem; }
.anc-wn details + details { background: linear-gradient(90deg, transparent, var(--anc-line) 6% 94%, transparent) top / 100% 1px no-repeat; }
.anc-wn summary { display: grid; grid-template-columns: 52px minmax(0, 1fr) auto 18px; align-items: center; gap: 12px; min-height: var(--anc-tap); padding: 4px 6px; border-radius: 14px; font-weight: 700; list-style: none; cursor: pointer; touch-action: manipulation; }
.anc-wn summary::-webkit-details-marker { display: none; }
.anc-wn summary:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-wn summary > b { color: var(--anc-heading); font: 800 1.12rem/1.3 var(--anc-font-heading); }
.anc-wn summary time { color: var(--anc-quiet); }
.anc-wn summary .anc-chevron { width: 16px; height: 16px; color: var(--anc-quiet); }
.anc-wn details[open] .anc-chevron { transform: rotate(90deg); }
.anc-wn details > ul { display: grid; gap: 8px; padding: 2px 6px 14px 70px; }
.anc-wn__done { justify-self: center; min-width: 200px; }
@media (hover: hover) { .anc-wn summary:hover { background: var(--anc-field-hover); } }

@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-wn { gap: 18px; padding-bottom: 22px; font-size: 1rem; }
  .anc-wn__top { height: 170px; }
  .anc-wn > header, .anc-wn__notes { padding: 0 16px; }
  .anc-wn__lines { grid-template-columns: minmax(0, 1fr); padding: 0 16px; }
  .anc-wn__earlier { padding: 6px 16px 0; }
  .anc-over .anc-wn h2 { font-size: 1.25rem; }
  .anc-wn__notes { gap: 26px; }
  .anc-wn-note { grid-template-columns: 108px minmax(0, 1fr); align-items: center; gap: 14px; width: 100%; }
  .anc-wn-note__pic { aspect-ratio: 1; padding: 2.5px; }
  .anc-wn-note h3 { font-size: 1.06rem; }
  .anc-wn summary { grid-template-columns: 40px minmax(0, 1fr) 16px; gap: 0 8px; }
  .anc-wn summary time { grid-area: 2 / 2; font-size: 0.9rem; font-weight: 600; }
  .anc-wn summary .anc-chevron { grid-area: 1 / 3 / 3 / 4; }
  .anc-wn details > ul { padding-left: 54px; }
}
`;

export function WhatsNewStyles() {
  return createElement("style", { "data-whats-new": "", dangerouslySetInnerHTML: { __html: whatsNewCss } });
}
