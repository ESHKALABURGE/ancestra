// The first page: the team stands on the painting of the place it is in, and the skills of today and one button below.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const homeScreenCss = `
.anc-frame__main:has(.anc-home) { overflow: hidden; }
.anc-home { position: relative; display: grid; grid-template-rows: minmax(0, 1fr) auto; height: 100%; overflow: hidden; }
.anc-home__team { position: relative; min-height: 0; }
/* All three are drawn at nearly the same size. The one in front only stands nearer. */
.anc-home__one { --anc-fig: 480; position: absolute; left: 50%; bottom: 0; display: block; padding: 0; border: 0; background: none; transform: translateX(-50%); cursor: pointer; }
.anc-home__one::before { content: ""; position: absolute; left: 20%; right: 20%; bottom: 3%; height: 7%; border-radius: 50%; background: radial-gradient(closest-side, rgba(0, 0, 0, 0.55), transparent); }
.anc-home__one .anc-fig { position: relative; pointer-events: none; }
.anc-home__one[data-place="0"] { --anc-fig: 560; z-index: 2; bottom: -34px; }
.anc-home__one[data-place="1"] { left: 19%; }
.anc-home__one[data-place="2"] { left: 81%; }
.anc-home__team[data-size="2"] .anc-home__one[data-place="0"] { left: 65%; }
.anc-home__team[data-size="2"] .anc-home__one[data-place="1"] { left: 30%; }
.anc-home__one:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: -8px; border-radius: 28px; }
@media (hover: hover) { .anc-home__one:hover { filter: brightness(1.08); } }
.anc-home__bar { position: relative; z-index: 3; display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; padding: 46px 48px 30px; background: linear-gradient(transparent, rgba(13, 8, 6, 0.9)); }
.anc-home__today { display: flex; gap: 18px; padding: 0; border: 0; border-radius: 24px; background: none; cursor: pointer; }
.anc-home__today .anc-medal { width: 68px; height: 68px; border-radius: 50%; }
.anc-home__today .anc-medal__in { border-radius: 50%; }
.anc-home__today:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 8px; }
.anc-home__bar > .anc-button { width: 300px; min-height: 68px; font-size: 1.62rem; }

@media (min-width: ${breakpoints.tablet}px) and (max-width: ${breakpoints.laptop + 175.98}px) {
  .anc-home__one { --anc-fig: 360; }
  .anc-home__one[data-place="0"] { --anc-fig: 420; }
}
@media (min-width: ${breakpoints.tablet}px) and (max-height: 759.98px) {
  .anc-home__one { --anc-fig: 360; }
  .anc-home__one[data-place="0"] { --anc-fig: 420; }
}
@media (min-width: ${breakpoints.tablet}px) and (max-width: ${breakpoints.laptop - 0.02}px) {
  .anc-home__today { gap: 10px; }
  .anc-home__today .anc-medal { width: 54px; height: 54px; }
  .anc-home__bar { padding: 40px 24px 24px; }
  .anc-home__bar > .anc-button { width: 230px; }
}

/* On a phone one stands behind and two in front, so all three fit next to each other. */
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-home__one, .anc-home__one[data-place="0"] { --anc-fig: 252; }
  .anc-home__one[data-place="0"] { z-index: 1; left: 52%; bottom: calc(50% - 86px); }
  .anc-home__one[data-place="1"] { z-index: 2; left: 25%; bottom: -26px; }
  .anc-home__one[data-place="2"] { z-index: 2; left: 78%; bottom: -26px; }
  .anc-home__team[data-size="1"] .anc-home__one { --anc-fig: 350; left: 50%; bottom: 0; }
  .anc-home__team[data-size="2"] .anc-home__one[data-place="0"] { left: 66%; }
  .anc-home__team[data-size="2"] .anc-home__one[data-place="1"] { left: 32%; }
  /* the painting comes nearer, so the ground reaches up to the one behind */
  .anc-frame:has(.anc-home) { background-size: 100% 34%, auto, auto, auto 160%; }
  .anc-home__bar { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; padding: 40px 20px 34px; }
  .anc-home__today { justify-content: space-between; gap: 6px; }
  .anc-home__today .anc-medal { width: min(50px, calc((100vw - 70px) / 6)); height: auto; aspect-ratio: 1; padding: 2px; }
  .anc-home__bar > .anc-button { width: 100%; min-height: 58px; font-size: 1.38rem; }
}
@media (max-width: ${PHONE_MAX_WIDTH}) and (max-height: 640px) {
  .anc-home__one, .anc-home__one[data-place="0"] { --anc-fig: 206; }
  .anc-home__team[data-size="1"] .anc-home__one { --anc-fig: 270; }
  .anc-home__bar { gap: 14px; padding: 24px 20px 26px; }
}
`;

export function HomeScreenStyles() {
  return createElement("style", { "data-home-screen": "", dangerouslySetInnerHTML: { __html: homeScreenCss } });
}
