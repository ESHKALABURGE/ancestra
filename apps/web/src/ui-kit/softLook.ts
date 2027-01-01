// The shared soft look: wood, parchment and gold with round corners. Loaded after kitCss, so it softens every screen
// that uses the kit, and it holds the pieces the screens build from: panel, sheet, tray, plate, medal, meter.
// What changes between the cream and the dark look is a role (looks.ts). The rest is Jasper's tokens (tokens.ts), or a
// shade of wood between two of them.
import { looksCss } from "./looks";
import { breakpoints } from "./tokens";
import { PHONE_MAX_WIDTH } from "./styles";
import { picture } from "./pictures";

const noise = (size: string, frequency: string, octaves: number, seed: number, matrix: string) => {
  const [w, h] = size.split("x");
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'%3E%3Cfilter id='n' x='0' y='0' width='1' height='1'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='${octaves}' seed='${seed}' stitchTiles='stitch'/%3E%3CfeColorMatrix values='${matrix}'/%3E%3C/filter%3E%3Crect width='${w}' height='${h}' filter='url(%23n)'/%3E%3C/svg%3E")`;
};

/** The three places a page can stand in. The painting of the place shows behind every page. */
export const PLACE_IDS = ["wakeshore", "cinderback", "underglow"] as const;
export type PlaceId = (typeof PLACE_IDS)[number];

const places = PLACE_IDS.map(
  (id) => `.anc-frame[data-place="${id}"] { --anc-place: url("${picture(`/assets/battle/bg-${id}.png`)}"); }`,
).join("\n");

/** A few small stars, for the sky of a painting. */
const stars = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 260' preserveAspectRatio='xMidYMin slice' fill='%23FFF6DC'%3E${[
  [60, 40, 1.6], [150, 118, 1.1], [232, 62, 2], [318, 150, 1], [402, 34, 1.3], [476, 96, 1.7], [566, 52, 1.1], [640, 134, 1.4], [716, 28, 1.9], [802, 84, 1.1], [884, 146, 1.6], [952, 44, 1.2], [1040, 104, 2], [1130, 58, 1.3],
]
  .map(([x, y, r]) => `%3Ccircle cx='${x}' cy='${y}' r='${r}' opacity='${r > 1.5 ? 0.95 : 0.65}'/%3E`)
  .join("")}%3C/svg%3E")`;

/**
 * The time of day over a painting: `--anc-sky` is its light and `--anc-stars` its stars, always one layer each. By day
 * there is neither. Which it is stands on <html> as `data-light` (screens/dayLight.ts). Under the ground no hour differs, and the
 * PvP arena looks the same to both players.
 */
const NO_LIGHT = "linear-gradient(transparent, transparent)";
const lightCss = `
:root { --anc-sky: ${NO_LIGHT}; --anc-stars: ${NO_LIGHT}; }
:root[data-light="morning"] { --anc-sky: linear-gradient(rgba(255, 176, 120, 0.34), rgba(255, 206, 150, 0.14) 60%, rgba(120, 150, 220, 0.12)); }
:root[data-light="evening"] { --anc-sky: linear-gradient(rgba(255, 112, 40, 0.46), rgba(168, 62, 92, 0.36) 60%, rgba(70, 34, 84, 0.42)); }
:root[data-light="night"] { --anc-sky: linear-gradient(rgba(8, 12, 48, 0.76), rgba(14, 20, 64, 0.56) 60%, rgba(10, 12, 44, 0.6)); --anc-stars: ${stars}; }
:root[data-light="night"] .anc-frame[data-place="cinderback"], :root[data-light="night"] .anc-b-shell[data-backdrop-id="cinderback"] { --anc-sky: linear-gradient(rgba(22, 8, 40, 0.62), rgba(70, 16, 22, 0.3) 55%, rgba(150, 48, 10, 0.24)); --anc-stars: ${NO_LIGHT}; }
.anc-frame[data-place="underglow"], .anc-b-shell[data-backdrop-id="underglow"], .anc-b-shell:not([data-backdrop-id]) { --anc-sky: ${NO_LIGHT}; --anc-stars: ${NO_LIGHT}; }`;

export const softLookCss = `${looksCss}
${lightCss}
:root {
  --anc-grain: ${noise("320x320", ".45 .5", 3, 4, "0 0 0 0 .38 0 0 0 0 .22 0 0 0 0 .08 0 0 0 .55 -.2")};
  --anc-wood: ${noise("600x200", ".006 .16", 4, 9, "0 0 0 0 .1 0 0 0 0 .05 0 0 0 0 .02 0 0 0 1.5 -.55")};
  --anc-gold: linear-gradient(#FFE9A0, #D99A2B 45%, #8A5512 55%, #F2C355);
  --anc-place: url("${picture("/assets/battle/bg-wakeshore.png")}");
  --anc-rim: #3A2010;
  --anc-rim-dark: #24150C;
  --anc-rim-wood: #5A3822;
  --anc-rim-gold: #D9A13F;
  --anc-hole: radial-gradient(circle at 50% 35%, #6D4A2F, #2D1B10);
  --anc-gem-size: 11px;
  --anc-soft-ease: cubic-bezier(0.23, 1, 0.32, 1);
}
${places}

/* ---------- the frame: wood on top and at the side, the place you are in behind the page ---------- */
html:has(.anc-frame), body:has(.anc-frame) { background-color: var(--anc-rim-dark); }
.anc-frame {
  height: 100vh;
  height: 100dvh;
  min-height: 0;
  overflow: hidden;
  background: var(--anc-stars) center top / 100% 34% no-repeat, var(--anc-sky), var(--anc-veil), var(--anc-place) center bottom / cover no-repeat var(--anc-color-timber-dark);
}
.anc-frame__main { min-height: 0; overflow-x: hidden; overflow-y: auto; overflow-x: clip; }
.anc-frame__header {
  flex-wrap: nowrap;
  min-height: 60px;
  z-index: 20;
  padding: 0 max(28px, env(safe-area-inset-right, 0px)) 3px max(24px, env(safe-area-inset-left, 0px));
  padding-top: env(safe-area-inset-top, 0px);
  background: var(--anc-wood), linear-gradient(#8A5A35, var(--anc-color-timber) 22%, #432A19);
  box-shadow: inset 0 2px 0 rgba(255, 225, 125, 0.28), inset 0 -3px 0 var(--anc-color-sunlight), 0 3px 0 rgba(0, 0, 0, 0.33);
}
.anc-frame__title { margin-right: auto; font-size: 1.5rem; line-height: 1.4; letter-spacing: 0; text-shadow: 0 2px 0 var(--anc-color-ink); }
.anc-frame__home { flex: none; margin-right: 14px; width: 40px; height: 40px; }
.anc-frame__status, .anc-status { flex-wrap: nowrap; }
.anc-status { gap: 10px; }

/* one pill to read, round buttons to press */
.anc-status__energy {
  height: 38px;
  gap: 6px;
  margin-right: 4px;
  padding: 0 14px 0 10px;
  border: 2px solid var(--anc-color-ink);
  border-radius: 99px;
  background: linear-gradient(var(--anc-color-gold-bright), var(--anc-color-sunlight));
  color: var(--anc-color-ink);
  white-space: nowrap;
}
.anc-status__energy--owed { background: linear-gradient(#CF523E, var(--anc-color-ember)); color: var(--anc-color-white); }
.anc-status .anc-status__energy .anc-badge {
  padding: 0;
  border: 0;
  background: none;
  box-shadow: none;
  color: inherit;
  font-family: var(--anc-font-body);
  font-size: 1.1rem;
  text-shadow: none;
}
.anc-status__energy .anc-status__label { ${"position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0);"} }
.anc-status__num { font-family: var(--anc-font-body); }
.anc-status__energy .anc-status__reset { display: grid; align-content: center; gap: 0; min-height: 0; padding: 0; border: 0; background: none; box-shadow: none; color: var(--anc-color-timber-dark); font: 700 0.875rem/1.15 var(--anc-font-body); text-align: left; }
.anc-status__energy .anc-status__reset > * { line-height: 1.15; }
.anc-status__energy .anc-status__reset[data-ends] > :first-child { color: #8A1F0E; font-weight: 800; }
.anc-status__energy--owed .anc-status__reset { color: var(--anc-color-white); }
.anc-status .anc-iconbtn, .anc-status .anc-chip, .anc-status .anc-guide-btn, .anc-status .anc-status__sound {
  width: var(--anc-tap);
  height: var(--anc-tap);
  min-width: var(--anc-tap);
  min-height: var(--anc-tap);
  padding: 0;
  border: 2px solid var(--anc-color-ink);
  border-radius: 50%;
  background: linear-gradient(var(--anc-color-parchment-light), var(--anc-color-parchment-deep));
  box-shadow: 0 2px 0 var(--anc-color-ink);
}
.anc-status .anc-guide-btn__label, .anc-status .anc-status__sound .anc-sound-toggle__label, .anc-status .anc-chip__name { display: none; }
.anc-status .anc-status__sound { color: var(--anc-color-ink); }
.anc-status .anc-status__sound svg { flex: none; width: 22px; height: 22px; }
.anc-status .anc-sound-toggle--muted { color: var(--anc-color-ink-soft); background: var(--anc-color-stone); }
.anc-status .anc-chip { border-color: var(--anc-color-parchment-light); background: var(--anc-color-plum); box-shadow: 0 0 0 2px var(--anc-color-ink); }
.anc-status .anc-chip__avatar { width: 100%; height: 100%; border: 0; background: none; font-size: 1.1rem; }
.anc-status [aria-current="page"], .anc-status [aria-expanded="true"] { box-shadow: 0 0 0 3px var(--anc-color-gold-bright); }
.anc-iconbtn__count { top: -4px; right: -6px; border-radius: 99px; font-family: var(--anc-font-body); font-size: 0.8rem; font-weight: 800; }

/* the menu: carved wood, the open page glows */
.anc-nav { background: var(--anc-wood), linear-gradient(#64412A, #3F2717); }
.anc-nav__button, .anc-nav__button[aria-current="page"] {
  border: 0;
  border-radius: 16px;
  background: none;
  box-shadow: none;
  color: #D9C39A;
  font-weight: 400;
  font-size: 0.8rem;
  text-transform: uppercase;
  text-shadow: 0 2px 0 var(--anc-color-ink);
}
.anc-nav__button[aria-current="page"] { color: var(--anc-color-gold-bright); background: radial-gradient(closest-side, rgba(255, 207, 90, 0.33), transparent); }
.anc-nav__button[aria-current="page"] .anc-nav__icon { filter: drop-shadow(0 0 6px #FFB93A); }
@media (hover: hover) {
  .anc-nav__button:not([aria-current="page"]):hover { background: rgba(255, 225, 125, 0.1); color: var(--anc-color-white); }
}
@media (min-width: ${breakpoints.laptop}px) {
  .anc-frame { grid-template-columns: 88px minmax(0, 1fr); }
  .anc-frame--focus, .anc-frame--sidebar-collapsed { grid-template-columns: minmax(0, 1fr); }
  .anc-frame__nav { background: var(--anc-wood), linear-gradient(#64412A, #3F2717); box-shadow: inset -3px 0 0 var(--anc-color-sunlight-deep); }
  .anc-nav { gap: 6px; padding: 10px 6px; background: none; }
  .anc-nav__button { flex-direction: column; justify-content: center; gap: 4px; min-height: 72px; padding: 4px; font-size: 0.8rem; }
  .anc-sidebar-controls { padding: 8px 8px 0; }
  .anc-sidebar-toggle { justify-content: center; min-height: 32px; padding: 0; border: 0; border-radius: 99px; background: rgba(30, 23, 46, 0.28); }
  .anc-sidebar-toggle .anc-sidebar-toggle__label { ${"position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0);"} }
  .anc-sidebar-toggle__key { display: none; }
  .anc-sidebar-expand { border-radius: 99px; background: var(--anc-wood), linear-gradient(#8A5A35, var(--anc-color-timber-dark)); }
}
.anc-frame__main { padding: 30px 48px 38px; }

/* ---------- panel: parchment in a wooden rim ---------- */
.anc-pn, .anc-card {
  border: 0;
  border-radius: 22px;
  color: var(--anc-text);
  background: var(--anc-grain), radial-gradient(130% 130% at 50% 40%, var(--anc-paper) 55%, var(--anc-paper-edge));
  background-blend-mode: var(--anc-grain-mix), normal;
  box-shadow: inset 0 0 26px rgba(122, 74, 26, 0.27), inset 0 0 0 2px rgba(192, 138, 58, 0.8), 0 0 0 5px var(--anc-rim-wood), 0 0 0 7px var(--anc-rim-dark), 0 10px 18px rgba(0, 0, 0, 0.47);
}
.anc-card {
  padding: 20px 24px;
  /* a thinner rim than the big panel: cards stand close together on the older screens */
  box-shadow: inset 0 0 26px rgba(122, 74, 26, 0.27), inset 0 0 0 2px rgba(192, 138, 58, 0.8), 0 0 0 3px var(--anc-rim-wood), 0 0 0 4.5px var(--anc-rim-dark), 0 6px 12px rgba(0, 0, 0, 0.4);
}
.anc-card + .anc-card { margin-top: 24px; }
/* a card inside a card is only a quiet field, never a second rim */
.anc-card .anc-card, .anc-field { padding: 14px 16px; border-radius: 16px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); }
.anc-card .anc-card + .anc-card { margin-top: 12px; }
.anc-card__title, .anc-orn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--anc-heading);
  font-family: var(--anc-font-heading);
  font-size: 1.35rem;
  font-weight: 800;
  line-height: 1.35;
  letter-spacing: 0;
  text-align: center;
}
.anc-card__title { margin-bottom: 14px; }
.anc-card__title::before, .anc-card__title::after, .anc-orn::before, .anc-orn::after {
  content: "";
  flex: 1;
  min-width: 12px;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--anc-line));
}
.anc-card__title::after, .anc-orn::after { background: linear-gradient(-90deg, transparent, var(--anc-line)); }

/* ---------- sheet: one piece of parchment that rises over the place ---------- */
.anc-sheet {
  position: relative;
  padding: 26px 48px 30px;
  border-radius: 50% 50% 0 0 / 34px 34px 0 0;
  color: var(--anc-text);
  background: var(--anc-grain), radial-gradient(120% 140% at 50% 30%, var(--anc-paper) 50%, var(--anc-paper-edge));
  background-blend-mode: var(--anc-grain-mix), normal;
  box-shadow: inset 0 3px 0 #F6D384, 0 0 0 6px var(--anc-rim-wood), 0 0 0 8px var(--anc-rim-dark), 0 -12px 30px rgba(0, 0, 0, 0.53);
}

/* ---------- buttons ---------- */
.anc-button {
  border: 0;
  border-radius: 99px;
  font-family: var(--anc-font-heading);
  background: var(--anc-wood), linear-gradient(#7A5030, var(--anc-color-timber-dark));
  color: #FBEBC4;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.2), 0 0 0 2px var(--anc-rim-dark), 0 0 0 3.5px #A0713A, 0 5px 8px rgba(0, 0, 0, 0.4);
  transition: transform 120ms var(--anc-soft-ease), box-shadow 120ms, filter 120ms;
}
.anc-button--primary {
  background: linear-gradient(var(--anc-color-gold-bright), var(--anc-color-sunlight) 60%, var(--anc-color-sunlight-deep));
  color: var(--anc-color-ink);
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.4);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.6), inset 0 -3px 0 rgba(0, 0, 0, 0.13), 0 0 0 2px var(--anc-rim), 0 0 0 3.5px var(--anc-rim-gold), 0 5px 8px rgba(0, 0, 0, 0.4);
}
.anc-button--danger { background: linear-gradient(#CF523E, var(--anc-color-ember) 75%, #8C2B1E); color: var(--anc-color-white); }
.anc-button--ghost { background: none; box-shadow: none; color: var(--anc-heading); text-shadow: none; }
.anc-button:active:not(:disabled) { transform: translateY(2px) scale(0.98); }
.anc-button:disabled { opacity: 1; background: var(--anc-wood), #4A3324; color: #D6C09A; text-shadow: none; box-shadow: inset 0 3px 6px rgba(0, 0, 0, 0.53), 0 0 0 3px var(--anc-rim-dark); }
.anc-button--ghost:disabled { background: none; box-shadow: none; color: var(--anc-quiet); }

/* tabs: equal pills, the open one is gold */
/* the picture a player chose, in any round frame that stands for them */
.anc-faceimg { display: block; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
.anc-tabs { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 12px; }
.anc-tabs > button {
  min-width: 0;
  min-height: var(--anc-tap);
  padding: 0 8px;
  border: 0;
  border-radius: 99px;
  background: var(--anc-wood), linear-gradient(#64412A, #432A19);
  color: #E9D3A5;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 0 0 2px var(--anc-rim-dark), 0 3px 5px rgba(0, 0, 0, 0.47);
  font: 800 1rem/1.2 var(--anc-font-heading);
  cursor: pointer;
}
.anc-tabs > button[aria-pressed="true"], .anc-tabs > button[aria-selected="true"], .anc-tabs > button[aria-current="page"] {
  background: linear-gradient(var(--anc-color-gold-bright), var(--anc-color-sunlight) 65%, var(--anc-color-sunlight-deep));
  color: var(--anc-color-ink);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.6), 0 0 0 2px var(--anc-rim), 0 0 0 3.5px var(--anc-rim-gold);
}

/* ---------- fields to type in ---------- */
.anc-frame input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), .anc-frame select, .anc-frame textarea,
.anc-app input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), .anc-app select, .anc-app textarea,
.anc-page input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), .anc-page select, .anc-page textarea {
  border: 0;
  border-radius: 14px;
  background: var(--anc-input);
  color: var(--anc-text);
  box-shadow: inset 0 2px 5px var(--anc-input-shade), inset 0 0 0 1.5px var(--anc-line);
  /* 16px or more: below that, Safari on iPhone zooms in on the field and the page stays wider than the phone. */
  font-size: 1rem;
}
.anc-frame fieldset, .anc-app fieldset, .anc-page fieldset { border: 0; border-radius: 16px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); }

/* ---------- meter ---------- */
.anc-meter { display: block; height: 12px; padding: 2px; overflow: hidden; border-radius: 9px; background: #2A180C; box-shadow: inset 0 2px 3px #000, 0 1px 0 rgba(255, 255, 255, 0.33); }
.anc-meter > i { display: block; height: 100%; border-radius: 9px; background: linear-gradient(#FFF0A8, var(--anc-color-sunlight) 55%, #B8741A); transition: width 300ms var(--anc-soft-ease); }
.anc-meter--xp > i { background: linear-gradient(#B99AF0, var(--anc-color-plum) 60%, #4B3280); }
.anc-meter > i[style*="width:0%"], .anc-meter > i[style*="width: 0%"] { display: none; }
@media (prefers-reduced-motion: reduce) { .anc-meter > i, .anc-button { transition: none; } }

.anc-phone-tools { display: none; }
/* a round gold button with an arrow or a cross */
.anc-round { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--anc-gold); box-shadow: 0 0 0 2px var(--anc-rim-dark), 0 3px 5px rgba(0, 0, 0, 0.4); color: var(--anc-rim); cursor: pointer; }
.anc-round:active { transform: scale(0.95); }
.anc-round:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 4px; }
.anc-chevron { display: block; width: 50%; height: 50%; }
.anc-quiet { color: var(--anc-quiet); }

/* ---------- rarity: a metal border, and one more gem for each level ---------- */
.anc-rarity { --anc-metal: #8A6A48; position: absolute; inset: 0; z-index: 3; border-radius: inherit; box-shadow: inset 0 0 0 2px var(--anc-metal); pointer-events: none; }
.anc-rarity[data-level="1"] { --anc-metal: #B5773B; --anc-gem: #E2A05C; --anc-gem-dark: #7A4618; }
.anc-rarity[data-level="2"] { --anc-metal: #CBD3DE; --anc-gem: #EEF3FA; --anc-gem-dark: #7C899B; box-shadow: inset 0 0 0 3px var(--anc-metal), inset 0 0 0 4px rgba(30, 23, 46, 0.45); }
.anc-rarity[data-level="3"], .anc-rarity[data-level="4"] { --anc-metal: #FFD35A; --anc-gem: #FFE88F; --anc-gem-dark: #C47A12; box-shadow: inset 0 0 0 3px var(--anc-metal), inset 0 0 0 4px rgba(30, 23, 46, 0.45), 0 0 14px 2px rgba(255, 194, 58, 0.75); }
.anc-rarity[data-level="4"] { box-shadow: inset 0 0 0 4px var(--anc-metal), inset 0 0 0 5px rgba(30, 23, 46, 0.45), 0 0 20px 5px rgba(255, 194, 58, 0.9); }
.anc-rarity > span { position: absolute; left: 50%; bottom: calc(var(--anc-gem-size) * -0.35); display: flex; gap: calc(var(--anc-gem-size) * 0.42); transform: translateX(-50%); }
.anc-rarity i { width: var(--anc-gem-size); height: var(--anc-gem-size); transform: rotate(45deg); border-radius: 2px; background: linear-gradient(135deg, #FFF 8%, var(--anc-gem) 32% 52%, var(--anc-gem-dark)); box-shadow: 0 0 0 1.5px #1E172E; }

/* ---------- something open over the page ---------- */
.anc-over { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; padding: 20px; overflow-y: auto; background: rgba(18, 11, 7, 0.72); }
.anc-over__box { position: relative; width: 100%; }
.anc-over__close { position: absolute; z-index: 9; right: 18px; top: 16px; }
.anc-over h2 { margin: 0; padding-right: 50px; color: var(--anc-heading); font: 800 2rem/1.25 var(--anc-font-heading); }
.anc-over p { margin: 0; }
.anc-over--said { align-content: center; gap: 20px; }
.anc-over--said .anc-over__box { display: grid; justify-items: center; gap: 14px; max-width: 460px; padding: 26px 30px 28px; text-align: center; line-height: 1.45; }
.anc-over--said h2 { padding: 0; font-size: 1.5rem; }
.anc-over--said .anc-button { min-width: 200px; margin-top: 4px; }
.anc-over p:empty { display: none; }

/* ---------- a medal: the painting of a real-life skill, small ---------- */
.anc-medal { position: relative; display: block; flex: none; width: 52px; height: 52px; padding: 3px; border-radius: 15px; background: var(--anc-gold); box-shadow: 0 3px 5px rgba(0, 0, 0, 0.67), 0 0 0 1.5px #2A180C; }
.anc-medal__in { position: relative; display: block; width: 100%; height: 100%; overflow: hidden; border-radius: 12px; background: var(--anc-hole); }
.anc-medal__in img { display: block; width: 100%; height: 100%; object-fit: cover; }
.anc-medal--off { background: linear-gradient(#A79A83, #5D5140); }
.anc-medal--off .anc-medal__in { filter: grayscale(1) brightness(0.62) contrast(0.9); }
.anc-medal__tick { position: absolute; right: -5px; bottom: -4px; display: grid; place-items: center; width: 22px; height: 22px; border: 2px solid var(--anc-color-parchment-light); border-radius: 50%; background: #4E8F38; color: var(--anc-color-white); }
.anc-skillpic { display: grid; place-items: center; color: var(--anc-color-gold-bright); }
.anc-skillpic svg { width: 50%; height: auto; }
.anc-medal .anc-skillpic { width: 100%; height: 100%; }

/* ---------- nothing here yet, and still loading ---------- */
.anc-note { place-self: center; display: grid; gap: 16px; justify-items: center; width: fit-content; max-width: 100%; margin: 0 auto; padding: 26px 36px; font-size: 1.12rem; text-align: center; }
.anc-note p { margin: 0; }
.anc-loading { place-self: center; display: grid; gap: 12px; justify-items: center; width: fit-content; margin: 60px auto; padding: 22px 36px; font-size: 1.12rem; font-weight: 700; animation: anc-loading-in 200ms 250ms both; }
.anc-loading > span { display: flex; gap: 10px; }
.anc-loading i { width: 14px; height: 14px; border-radius: 50%; background: var(--anc-gold); box-shadow: 0 0 0 1.5px var(--anc-rim-dark); animation: anc-loading-dot 900ms ease-in-out infinite alternate; }
.anc-loading i:nth-child(2) { animation-delay: 200ms; }
.anc-loading i:nth-child(3) { animation-delay: 400ms; }
@keyframes anc-loading-in { from { opacity: 0; } }
@keyframes anc-loading-dot { from { transform: translateY(4px); opacity: 0.5; } to { transform: translateY(-4px); } }
@media (prefers-reduced-motion: reduce) { .anc-loading i { animation: none; } }

/* ---------- a question before something is sent: the words, then the two answers side by side ---------- */
.anc-ask { display: grid; gap: 12px; width: 100%; padding: 16px; border-radius: 16px; background: var(--anc-field); box-shadow: inset 0 0 0 1.5px var(--anc-line); font-weight: 600; line-height: 1.4; text-align: left; }
.anc-ask strong, .anc-ask label { font-weight: 700; }
.anc-ask input { width: 100%; min-height: var(--anc-tap); padding: 0 14px; font: 600 1rem/1.2 var(--anc-font-body); }
.anc-ask__answers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.anc-ask__answers .anc-button { width: 100%; }

/* ---------- phone ---------- */
@media (max-width: ${PHONE_MAX_WIDTH}) {
  /* The frame is pinned to the part of the screen Safari leaves free, so the page itself never scrolls: not sideways,
     not under the camera, and never behind Safari's own bar. Only the main area moves. */
  html:has(.anc-frame), body:has(.anc-frame) { height: 100%; overflow: hidden; overscroll-behavior: none; }
  .anc-frame { position: fixed; top: 0; left: 0; width: 100%; max-width: 100vw; height: 100vh; height: 100dvh; height: 100svh; }
  .anc-frame__header {
    min-height: calc(52px + env(safe-area-inset-top, 0px));
    gap: 8px;
    padding: env(safe-area-inset-top, 0px) max(12px, env(safe-area-inset-right, 0px)) 3px max(12px, env(safe-area-inset-left, 0px));
  }
  .anc-frame__title { flex: 1 1 auto; font-size: 1.2rem; }
  .anc-frame__home { width: 34px; height: 34px; margin-right: 2px; }
  .anc-frame:has(.anc-notifs--page) .anc-frame__home { display: none; }
  .anc-status { gap: 6px; }
  .anc-status__energy { flex-direction: row; height: 34px; margin: 0; padding: 0 10px 0 8px; gap: 5px; }
  .anc-status .anc-status__energy .anc-badge { font-size: 1rem; }
  .anc-status__energy .anc-status__reset { font-size: 0.8rem; }
  .anc-status__energy .anc-status__reset[data-ends] { font-size: 0.75rem; }
  .anc-status .anc-iconbtn, .anc-status .anc-chip { width: 40px; height: 40px; min-width: 40px; min-height: 40px; }
  .anc-status .anc-status__guide, .anc-status .anc-status__sound { display: none; }
  .anc-phone-tools { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 24px; }
  .anc-frame__main { padding: 20px 19px calc(20px + var(--anc-tap) / 2); }
  .anc-card { padding: 14px 16px; }
  .anc-medal { width: 34px; height: 34px; padding: 2px; border-radius: 10px; }
  .anc-medal__in { border-radius: 8px; }
  .anc-medal__tick { width: 17px; height: 17px; border-width: 1.5px; }
  .anc-medal__tick svg { width: 9px; height: 9px; }
  .anc-over { padding: 16px 16px 30px; }
  .anc-over h2 { font-size: 1.35rem; }
  .anc-over__close { right: 10px; top: 10px; }
  .anc-ask { padding: 14px 12px; }
  .anc-ask__answers { gap: 10px; }
  .anc-ask__answers .anc-button { padding: 0 6px; font-size: 0.94rem; line-height: 1.15; }
  .anc-card__title, .anc-orn { font-size: 1.1rem; }
  .anc-nav { padding: 5px 5px calc(5px + env(safe-area-inset-bottom, 0px)); border-top: 2px solid var(--anc-color-ink); }
  .anc-nav__button { min-height: 50px; padding: 0; font-size: 0.75rem; }
  .anc-nav__button--featured[aria-current="page"] { background: none; }
  .anc-nav__button--featured .anc-nav__icon { border: 0; background: var(--anc-gold); box-shadow: 0 0 0 3px #3F2717, 0 0 0 5px var(--anc-color-sunlight-deep), 0 5px 6px rgba(0, 0, 0, 0.53); }
  .anc-nav__button--featured[aria-current="page"] .anc-nav__icon { background: radial-gradient(#5A3A22, var(--anc-rim-dark)); color: var(--anc-color-gold-bright); filter: none; }
  .anc-sheet { padding: 22px 18px 16px; border-radius: 50% 50% 0 0 / 26px 26px 0 0; box-shadow: inset 0 3px 0 #F6D384, 0 0 0 4px var(--anc-rim-wood), 0 0 0 6px var(--anc-rim-dark), 0 -10px 24px rgba(0, 0, 0, 0.53); }
  .anc-tabs { gap: 9px; }
  .anc-tabs > button { font-size: 0.94rem; min-height: 40px; }
  .anc-meter { height: 10px; }
  /* A finger gets more than the eye: 44px, whatever the size of the button. */
  :where(.anc-frame__home, .anc-round) { position: relative; }
  .anc-frame__home::after, .anc-round::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; }
}
/* The narrowest phones: words get smaller before they are cut off. */
@media (max-width: 374px) {
  .anc-frame__title { font-size: 1.06rem; }
  .anc-tabs { gap: 7px; }
  .anc-tabs > button { padding: 0 2px; font-size: 0.86rem; }
}
@media (max-width: 345px) {
  .anc-frame__title { font-size: 0.94rem; letter-spacing: -0.02em; }
  .anc-tabs { grid-auto-columns: minmax(min-content, 1fr); }
  .anc-tabs > button { font-size: 0.77rem; letter-spacing: -0.02em; }
}

/* world, fights and the like fill the whole area; a page that ends in a sheet stands on the bottom edge */
.anc-frame--full-bleed .anc-frame__main { padding: 0; }
`;
