// The Tasks screen: tray, today or one skill, and the road. The look itself (wood, parchment, meter) is in ui-kit/softLook.ts.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const tasksScreenCss = `
.anc-tk { display: grid; gap: 32px; max-width: 1400px; margin: 0 auto; }
.anc-tk > .anc-pn { min-width: 0; }
@media (min-width: ${breakpoints.laptop}px) {
  .anc-tk { height: 100%; min-height: 560px; grid-template-columns: 390px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) 116px; }
  .anc-road { grid-column: 1 / -1; }
}

/* the tray: equal tiles, two wide */
.anc-tray {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: minmax(0, 1fr);
  gap: 22px;
  padding: 22px;
  border-radius: 22px;
  background: var(--anc-wood), linear-gradient(#5B3B25, #3A2415);
  box-shadow: inset 0 0 0 2px var(--anc-rim-gold), inset 0 0 22px rgba(0, 0, 0, 0.67), 0 0 0 5px var(--anc-rim-wood), 0 0 0 7px var(--anc-rim-dark), 0 10px 18px rgba(0, 0, 0, 0.47);
}
.anc-tile {
  position: relative;
  min-width: 0;
  min-height: 72px;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 16px;
  background: var(--anc-hole);
  color: #FBEBC4;
  box-shadow: 0 0 0 1px #1B1226, 0 0 0 3px #C08A3A, 0 4px 6px rgba(0, 0, 0, 0.53);
  cursor: pointer;
  transition: transform 160ms var(--anc-soft-ease), box-shadow 160ms;
}
.anc-tile img, .anc-skillpic { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.anc-tile::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(transparent 45%, rgba(18, 11, 7, 0.95) 86%); box-shadow: inset 0 0 0 1px rgba(255, 233, 160, 0.27); }
.anc-tile > span:not(.anc-skillpic) { position: absolute; left: 12px; bottom: 9px; z-index: 2; font: 800 1.06rem/1.3 var(--anc-font-heading); text-shadow: 0 2px 0 #000, 0 0 6px #000; }
.anc-tile > b { position: absolute; right: 12px; bottom: 6px; z-index: 2; color: #FFE34D; font: 800 1.9rem/1 var(--anc-font-heading); text-shadow: 0 2px 0 #000, 0 0 8px rgba(0, 0, 0, 0.6); }
.anc-tile[aria-pressed="true"] { box-shadow: 0 0 0 1px #1B1226, 0 0 0 4px #FFD35A, 0 0 20px #FFB93A; }
.anc-tile:active { transform: scale(0.97); }
.anc-tile:focus-visible, .anc-plate:focus-visible, .anc-tk-day:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 4px; }
.anc-tile--more { display: grid; place-items: center; cursor: default; background: rgba(0, 0, 0, 0.2); box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.8), inset 0 0 0 2px rgba(160, 113, 58, 0.33); }
.anc-tile--more::after { display: none; }
.anc-tile.anc-tile--more > span { position: static; width: min-content; color: #CBB086; font: 700 1rem/1.25 var(--anc-font-body); text-align: center; text-shadow: none; }

/* today */
.anc-tk-today { display: flex; flex-direction: column; padding: 16px 32px 14px; overflow-y: auto; }
.anc-tk-day {
  flex: 1 0 56px;
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr) 210px;
  align-items: center;
  gap: 18px;
  width: 100%;
  padding: 0;
  border: 0;
  color: inherit;
  background: linear-gradient(90deg, transparent, var(--anc-line) 12% 88%, transparent) top / 100% 1px no-repeat;
  text-align: left;
  cursor: pointer;
}
.anc-tk-today .anc-orn + .anc-tk-day { background: none; }
/* what is tapped through the day stands above the skills, as in the skill itself */
.anc-tk-today > .anc-plate { flex: none; margin: 2px 0 10px; }
.anc-tk-today > .anc-tk-logged { flex: none; margin: 5px 0 12px; }
.anc-tk-day__name { min-width: 0; color: var(--anc-heading); font: 800 1.3rem/1.25 var(--anc-font-heading); }
.anc-tk-day__name small { display: block; overflow: hidden; color: var(--anc-quiet); font: 600 1.06rem/1.3 var(--anc-font-body); text-overflow: ellipsis; white-space: nowrap; }
.anc-tk-day__energy { display: grid; gap: 5px; font: 700 1.06rem/1.3 var(--anc-font-body); }
.anc-tk-energy { display: inline-flex; align-items: center; justify-content: flex-end; gap: 4px; font-variant-numeric: tabular-nums; }
.anc-tk-energy svg { color: var(--anc-bolt); }
@media (hover: hover) { .anc-tk-day:hover .anc-tk-day__name { color: var(--anc-heading-hover); } .anc-tile:not(.anc-tile--more):hover { transform: translateY(-2px); } }

/* one skill */
.anc-tk-skill { display: flex; flex-direction: column; min-height: 0; padding: 16px 34px 18px; }
.anc-tk-skill__head { display: grid; grid-template-columns: 40px 62px minmax(0, 1fr) 240px auto; align-items: center; gap: 18px; }
.anc-tk-skill__head .anc-medal { width: 62px; height: 62px; }
.anc-tk-skill__head h2 { margin: 0; color: var(--anc-heading); font: 800 2rem/1.25 var(--anc-font-heading); }
.anc-tk-skill__xp { display: grid; gap: 4px; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
.anc-tk-back { width: 40px; height: 40px; }
.anc-map-button svg { width: 26px; height: 26px; }
.anc-map-button > span { display: none; }
.anc-tk-skill__list { flex: 1; min-height: 0; margin: 6px -14px 0; padding: 0 14px 18px; overflow-y: auto; -webkit-mask: linear-gradient(#000 calc(100% - 18px), transparent); mask: linear-gradient(#000 calc(100% - 18px), transparent); }
.anc-tk-skill__list section { display: grid; gap: 9px; }
.anc-tk-skill__list .anc-orn { margin: 10px 0 0; font-size: 1.1rem; }

/* a task is a plate you press; done is pressed in, green and ticked */
.anc-plate {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) 90px 62px;
  align-items: center;
  gap: 14px;
  width: 100%;
  height: 50px;
  padding: 0 20px 0 16px;
  border: 0;
  border-radius: 18px;
  --anc-quiet: var(--anc-quiet-raised);
  color: var(--anc-text);
  background: var(--anc-plate);
  box-shadow: var(--anc-plate-edge);
  font: 700 1.12rem/1.2 var(--anc-font-body);
  text-align: left;
  cursor: pointer;
  transition: transform 120ms var(--anc-soft-ease), box-shadow 120ms;
}
.anc-plate__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.anc-plate__xp, .anc-plate__energy { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.anc-plate__tick { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: radial-gradient(#2A180C, #4A2E1A); box-shadow: inset 0 3px 5px rgba(0, 0, 0, 0.67), 0 0 0 2px var(--anc-rim-gold); }
.anc-plate[aria-pressed="true"] { background: var(--anc-chosen); box-shadow: var(--anc-chosen-edge); }
.anc-plate[aria-pressed="true"] .anc-plate__tick { background: radial-gradient(#FFE794, #E3A02C); color: var(--anc-rim); }
.anc-plate:active:not(:disabled), .anc-plate--done { transform: translateY(3px); box-shadow: inset 0 2px 5px rgba(44, 74, 24, 0.4), 0 0 0 1.5px var(--anc-done-edge), 0 1px 0 var(--anc-done-edge); }
.anc-plate--done { cursor: default; background: var(--anc-done); color: var(--anc-done-text); }
.anc-plate--done .anc-plate__tick { background: radial-gradient(#7CC45A, #3B7A26); color: var(--anc-color-white); }
.anc-plate--shut { opacity: 0.5; cursor: default; }

.anc-plate__label small { margin-left: 10px; color: var(--anc-quiet); font: 700 0.94rem/1.2 var(--anc-font-body); }
.anc-tk-skill .anc-orn small { display: block; color: var(--anc-quiet); font: 700 0.94rem/1.25 var(--anc-font-body); text-align: center; text-transform: none; letter-spacing: 0; }
/* the ways side by side in one activity: as wide as each other, and a stud on the one you did or picked */
.anc-tk-branches { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 4px; margin-bottom: 3px; padding: 4px; border-radius: 18px; background: var(--anc-sunk-tabs); box-shadow: inset 0 1px 3px rgba(74, 42, 18, 0.35); }
.anc-tk-branches button { position: relative; min-height: 40px; padding: 2px 6px; border: 0; border-radius: 14px; background: none; color: var(--anc-quiet); font: 800 1.02rem/1.1 var(--anc-font-body); cursor: pointer; touch-action: manipulation; }
.anc-tk-branches button[aria-pressed="true"] { background: linear-gradient(#6D4A2F, #4A2E1A); color: #FFE9B0; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.4); }
.anc-tk-branches button[data-mark]::after { content: ""; position: absolute; top: 4px; right: 6px; width: 12px; height: 12px; border-radius: 50%; background: radial-gradient(circle at 35% 28%, #FFF3C4, #E3A02C 45%, #7A4A10); box-shadow: 0 0 0 1.5px #2A180C, 0 1px 2px rgba(0, 0, 0, 0.5); }
.anc-tk-branches button[data-mark="done"]::after { background: radial-gradient(circle at 35% 28%, #D9F2B8, #5BA83F 45%, #24501A); }
.anc-tk-branches button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }

/* a task that is counted through the day: a glass to tap for each, in the plate itself */
.anc-plate.anc-plate--count { grid-template-columns: 32px minmax(0, 1fr) 272px 90px 62px; cursor: default; }
.anc-plate--count .anc-plate__label small { display: block; margin: 0; }
.anc-plate--count:active:not(.anc-plate--done):not(:disabled) { transform: none; box-shadow: var(--anc-plate-edge); }
.anc-tk-paint { position: absolute; width: 0; height: 0; }
.anc-tk-row { display: flex; height: 50px; }
.anc-tk-row > span, .anc-tk-row > button { display: flex; flex: 1 1 0; min-width: 0; margin: 0; padding: 0; border: 0; border-radius: 12px; background: none; }
.anc-tk-row > button { cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.anc-tk-row > button:disabled { cursor: default; }
.anc-tk-row > button:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: -2px; }
.anc-tk-one { display: grid; flex: 1 1 0; place-items: center; min-width: 0; }
.anc-tk-one svg { width: 30px; height: 38px; overflow: visible; transition: transform 120ms var(--anc-soft-ease); }
.anc-tk-row > button:active:not(:disabled) .anc-tk-one:first-child > * { transform: scale(0.88); }
.anc-glass__body { fill: rgba(58, 32, 16, 0.3); }
.anc-glass__rim { fill: rgba(42, 24, 12, 0.45); stroke: url(#anc-glass-gold); stroke-width: 1.8; }
.anc-glass__line { fill: none; stroke: #2A180C; stroke-width: 1.3; stroke-linejoin: round; }
/* whatever is no glass is a stud */
.anc-tk-one i { width: 24px; height: 24px; border-radius: 50%; background: radial-gradient(#2A180C, #4A2E1A); box-shadow: inset 0 3px 5px rgba(0, 0, 0, 0.67), 0 0 0 2px var(--anc-rim-gold); }
.anc-tk-one i[data-full] { background: radial-gradient(circle at 35% 28%, #FFF3C4, #E3A02C 45%, #7A4A10); }
/* too little room for one line: the row goes below, as wide as the plate */
@container anc-tk-pane (max-width: 739px) {
  .anc-plate.anc-plate--count { grid-template-columns: 32px minmax(0, 1fr) auto auto; row-gap: 0; height: auto; padding-top: 7px; padding-bottom: 5px; }
  .anc-plate--count .anc-tk-row { grid-row: 2; grid-column: 1 / -1; }
}
.anc-tk-sure { max-width: 520px; padding: 22px 26px 26px; }
.anc-tk-sure h2 { margin-bottom: 14px; font-size: 1.4rem; }

/* the one goal of the skill: gold letters on wood, a rim of metal */
.anc-tk-aim {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 54px;
  margin-top: 6px;
  padding: 4px 20px 4px 10px;
  border: 0;
  border-radius: 18px;
  background: linear-gradient(#6B452B, #41281A 70%, #351F13);
  box-shadow: inset 0 0 0 2px #2A180C, inset 0 0 0 3.5px var(--anc-rim-gold), 0 3px 6px rgba(74, 42, 18, 0.4);
  color: #FFE9B0;
  font: 700 1.05rem/1.2 var(--anc-font-body);
  text-align: left;
}
.anc-tk-aim:not(:disabled) { cursor: pointer; }
.anc-tk-aim:focus-visible { outline: 3px solid var(--anc-color-gold-bright); outline-offset: 2px; }
.anc-tk-aim__label { font-family: var(--anc-font-heading); font-size: 1.2rem; color: #FFD97A; text-shadow: 0 1px 0 #1C0F07; }
.anc-tk-aim small { display: block; color: #E4CDA0; font: 700 0.94rem/1.2 var(--anc-font-body); }
.anc-tk-aim__cup { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--anc-gold); color: var(--anc-rim-dark); box-shadow: inset 0 2px 2px rgba(255, 255, 255, 0.5), 0 0 0 2px #2A180C; }
.anc-tk-aim[aria-pressed="true"] { box-shadow: inset 0 0 0 2px #2A180C, inset 0 0 0 4px #FFE17D, 0 0 16px rgba(255, 200, 80, 0.7); }
.anc-tk-aim--done .anc-tk-aim__cup { background: radial-gradient(circle at 40% 25%, #B9E296, #4C8E33 60%, #24501A); color: var(--anc-color-white); }

.anc-tk-goal { display: grid; grid-template-columns: 46px minmax(0, 1fr) 200px 90px; align-items: center; gap: 14px; min-height: 40px; padding: 0 6px; font-size: 1.12rem; font-weight: 700; }
.anc-tk-goal > span:first-child { color: var(--anc-quiet); font-variant-numeric: tabular-nums; }
.anc-tk-goal--done > span:first-child { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: radial-gradient(#7CC45A, #3B7A26); color: var(--anc-color-white); }
.anc-tk-later { margin-top: 10px; color: var(--anc-quiet); font-weight: 700; }
.anc-tk-later summary, .anc-tk-later li { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; align-items: center; justify-items: start; gap: 14px; min-height: 40px; padding: 0 6px; }
.anc-tk-later summary { cursor: pointer; list-style: none; }
.anc-tk-later summary::-webkit-details-marker { display: none; }
.anc-tk-later summary::after { content: "All"; padding: 0 12px; border-radius: 99px; box-shadow: inset 0 0 0 1.5px var(--anc-line); line-height: 28px; }
.anc-tk-later[open] summary::after { content: "Close"; }
.anc-tk-later svg { justify-self: center; }
.anc-tk-later ul { margin: 0; padding: 0; list-style: none; }
.anc-tk-later .anc-plate__label { max-width: 100%; }
.anc-tk-skill__foot { display: flex; align-items: center; justify-content: flex-end; gap: 24px; padding: 10px 6px 4px 0; }
.anc-tk-skill__foot p { flex: 1; margin: 0; color: var(--anc-quiet); font-weight: 700; line-height: 1.35; }
.anc-tk-logged { flex: 1; display: grid; gap: 8px; min-width: 0; margin: 0; padding: 0; list-style: none; font-weight: 700; }
.anc-tk-logged li { display: grid; grid-template-columns: 30px fit-content(100%) auto; justify-content: start; align-items: center; gap: 4px 12px; min-width: 0; }
.anc-tk-logged__label { min-width: 0; line-height: 1.25; overflow-wrap: anywhere; }
.anc-tk-logged .anc-plate__tick { background: radial-gradient(#7CC45A, #3B7A26); color: var(--anc-color-white); }
.anc-photo-acts { display: inline-flex; align-items: center; gap: 12px; }
.anc-photo-add { gap: 7px; white-space: nowrap; }
.anc-photo-added { display: inline-flex; align-items: center; gap: 7px; color: var(--anc-added); white-space: nowrap; }
.anc-tk-logged .anc-photo-error { grid-column: 1 / -1; color: var(--anc-said); }
.anc-tk-log { min-width: 230px; height: 54px; font-size: 1.3rem; gap: 12px; }
.anc-tk-log small { font: 800 1.06rem/1 var(--anc-font-body); }
.anc-tk-message { position: fixed; z-index: 40; left: 50%; bottom: 96px; width: max-content; max-width: calc(100vw - 40px); margin: 0; padding: 12px 20px; transform: translateX(-50%); border-radius: 16px; background: var(--anc-rim-dark); color: #FBEBC4; box-shadow: 0 0 0 2px var(--anc-rim-gold), 0 10px 18px rgba(0, 0, 0, 0.5); font-weight: 700; }

/* the road */
.anc-road { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 34px; min-height: 116px; padding: 0 28px 0 40px; }
.anc-road__line { margin-right: 50px; }
@media (min-width: ${breakpoints.laptop}px) {
  .anc-road .anc-map-button { display: flex; align-items: center; gap: 8px; width: auto; height: 48px; padding: 0 20px 0 14px; border-radius: 24px; }
  .anc-road .anc-map-button > span { display: inline; font: 800 1.06rem/1 var(--anc-font-heading); }
}
.anc-road__total { display: flex; align-items: center; gap: 16px; margin: 0; color: var(--anc-heading); font: 800 1.25rem/1.3 var(--anc-font-heading); }
.anc-road__total b { display: grid; place-items: center; width: 62px; height: 62px; border-radius: 50%; background: radial-gradient(#4A2E1A, #1F130B); box-shadow: 0 0 0 3px var(--anc-rim-gold), 0 0 0 5px #2A180C; color: #FFE34D; font-size: 1.9rem; text-shadow: 0 2px 0 #000; }
.anc-road__line { position: relative; top: -9px; }
.anc-road__line ol { margin: 0; padding: 0; list-style: none; }
.anc-road__line li { position: absolute; top: 50%; display: grid; justify-items: center; transform: translate(-50%, -26px); white-space: nowrap; font-weight: 700; }
.anc-road__line li b { display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; background: linear-gradient(#D8C7A2, #A58A5C); box-shadow: 0 0 0 2px #2A180C, 0 3px 5px rgba(0, 0, 0, 0.6); color: var(--anc-rim); font: 800 1.12rem/1 var(--anc-font-heading); }
.anc-road__line li[data-reached] b { background: var(--anc-gold); }
.anc-road__line li span:not(.anc-sr-only) { width: max-content; max-width: 104px; margin-top: 4px; font-size: 0.94rem; line-height: 1.15; text-align: center; white-space: normal; }
/* A narrow laptop or a tablet has no room for every name, so only the next stop says what it is. */
@media (max-width: 1339px) {
  .anc-road__line li { transform: translate(-50%, -20px); }
  .anc-road__line li b { width: 40px; height: 40px; }
  .anc-road__line li:not([data-next]) span:not(.anc-sr-only) { visibility: hidden; }
}
.anc-road__next { display: none; }

/* A window between a phone and a big screen leaves the open skill little room: then its words go first, and what stands
   beside them gets smaller or goes below. It asks for the room of the skill itself, not of the window. The overview has
   plates too, and asks the same. */
.anc-tk-skill, .anc-tk-today { container: anc-tk-pane / inline-size; }
@media (min-width: ${breakpoints.tablet}px) {
  @container anc-tk-pane (max-width: 640px) {
    .anc-tk-skill__head { grid-template-columns: 40px auto minmax(70px, 1fr) auto; gap: 12px; }
    .anc-tk-skill__head .anc-medal { display: none; }
    .anc-tk-skill__head h2 { font-size: 1.35rem; white-space: nowrap; }
    .anc-plate { grid-template-columns: 32px minmax(0, 1fr) auto auto; gap: 10px; height: auto; min-height: 50px; padding: 4px 14px 4px 10px; }
    .anc-plate .anc-plate__label, .anc-tk-goal .anc-plate__label, .anc-tk-later .anc-plate__label { white-space: normal; }
    .anc-tk-goal { grid-template-columns: 34px minmax(0, 1fr) 70px auto; gap: 10px; }
    .anc-tk-skill__foot { flex-direction: column; align-items: stretch; gap: 10px; }
    .anc-tk-logged li { grid-template-columns: 30px minmax(0, 1fr) auto; justify-content: stretch; }
  }
}
@media (max-width: ${breakpoints.laptop - 0.02}px) {
  .anc-tray { grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: 110px; }
}
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-tk { gap: 22px; min-height: 100%; grid-template-rows: auto minmax(0, 1fr) auto; }
  .anc-frame__main:has(> .anc-tk) { padding-bottom: 30px; }
  .anc-tray { gap: 14px; padding: 14px; grid-auto-rows: 72px; border-radius: 20px; }
  .anc-tile { border-radius: 13px; }
  .anc-tile > span:not(.anc-skillpic) { left: 8px; bottom: 5px; font-size: 0.82rem; }
  .anc-tile > b { right: 7px; top: 5px; bottom: auto; font-size: 1.4rem; }
  .anc-tile.anc-tile--more > span { font-size: 0.88rem; }
  /* with a skill open the tray is one row of pictures: the level stands in the skill itself */
  .anc-tray--strip { display: flex; gap: 10px; padding: 12px 14px; }
  .anc-tray--strip .anc-tile { flex: 1; min-height: 0; aspect-ratio: 1; max-height: 52px; }
  .anc-tray--strip .anc-tile > span:not(.anc-skillpic), .anc-tray--strip .anc-tile > b, .anc-tray--strip .anc-tile--more, .anc-tray--strip .anc-tile::after { display: none; }
  .anc-tray--strip .anc-tile:not([aria-pressed="true"]) { filter: saturate(0.55) brightness(0.72); }
  .anc-tk-today { padding: 10px 14px 6px; overflow: visible; }
  .anc-tk-day { flex-basis: 38px; grid-template-columns: 34px minmax(0, 1fr) 92px; gap: 10px; min-height: 38px; }
  .anc-tk-day__name { font-size: 1rem; line-height: 1.2; }
  .anc-tk-day__name small { font-size: 0.88rem; line-height: 1.2; }
  .anc-tk-day__energy { gap: 2px; font-size: 0.94rem; line-height: 1.2; }

  .anc-tk--one .anc-road { display: none; }
  .anc-tk--one { grid-template-rows: auto minmax(0, 1fr); height: 100%; }
  .anc-tk-skill { padding: 12px 14px; }
  .anc-tk-skill__head { grid-template-columns: 36px minmax(0, 1fr) 96px 36px; gap: 8px; }
  .anc-tk-skill__head .anc-medal { display: none; }
  .anc-tk-skill__head h2 { font-size: 1.2rem; white-space: nowrap; }
  .anc-tk-back { width: 36px; height: 36px; }
  .anc-tk-skill__xp { font-size: 0.88rem; }
  .anc-tk-skill__list { margin: 2px -8px 0; padding: 0 8px 14px; }
  .anc-tk-skill__list section { gap: 8px; }
  .anc-tk-skill__list .anc-orn { margin-top: 8px; font-size: 0.98rem; }
  .anc-plate { grid-template-columns: 27px minmax(0, 1fr) auto 46px; gap: 8px; height: auto; min-height: 46px; padding: 3px 12px 3px 10px; border-radius: 16px; font-size: 0.98rem; }
  .anc-plate.anc-plate--count { grid-template-columns: 27px minmax(0, 1fr) auto 46px; }
  .anc-plate--count .anc-tk-row { margin: 0 -6px; }
  /* a long text gets a second line, and one with a weekly count a third */
  .anc-plate .anc-plate__label { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; white-space: normal; }
  .anc-plate__tick { width: 26px; height: 26px; }
  .anc-tk-goal .anc-plate__label, .anc-tk-later .anc-plate__label { padding: 3px 0; white-space: normal; }
  .anc-tk-goal { grid-template-columns: 34px minmax(0, 1fr) 50px auto; gap: 8px; min-height: 34px; padding: 0 2px; font-size: 0.94rem; }
  .anc-tk-later summary, .anc-tk-later li { grid-template-columns: 27px minmax(0, 1fr) auto; gap: 8px; min-height: 36px; padding: 0 2px; font-size: 0.94rem; }
  .anc-tk-skill__foot { flex-direction: column; align-items: stretch; gap: 6px; padding: 6px 6px 10px; }
  .anc-tk-skill__foot p, .anc-tk-logged { font-size: 0.94rem; }
  .anc-tk-logged li { grid-template-columns: 26px minmax(0, 1fr) auto; justify-content: stretch; gap: 4px 10px; }
  .anc-tk-logged .anc-button { padding: 0 12px; }
  /* Beside "Add another" the green camera says it, and the words are only read out: what was logged needs the room. */
  .anc-photo-acts { gap: 10px; }
  .anc-photo-added:not(:last-child) > span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .anc-tk-skill__foot:has(> .anc-tk-logged) { gap: 13px; }
  /* several at once: only the camera, so each stays on one line */
  .anc-tk-logged--many { gap: 11px; }
  .anc-tk-logged--many .anc-button { width: 52px; min-height: 34px; }
  .anc-tk-logged--many .anc-photo-add > span, .anc-tk-logged--many .anc-photo-added > span { display: none; }
  .anc-tk-aim { grid-template-columns: 32px minmax(0, 1fr) auto; gap: 8px; min-height: 46px; margin-top: 2px; padding: 3px 12px 3px 8px; font-size: 0.94rem; }
  .anc-tk-aim__label { font-size: 1rem; }
  .anc-tk-aim__cup { width: 32px; height: 32px; }
  .anc-tk-branches button { min-height: 44px; padding: 2px 4px; font-size: 0.88rem; }
  .anc-plate__label small { display: block; margin: 0; font-size: 0.82rem; }
  .anc-tk-skill .anc-orn small { font-size: 0.88rem; }
  .anc-tk-log { width: 100%; height: 46px; font-size: 1.2rem; }

  .anc-road { grid-template-columns: auto minmax(0, 1fr) auto; gap: 12px; min-height: 46px; padding: 0 8px 0 18px; }
  .anc-map-button { width: 36px; height: 36px; }
  .anc-map-button svg { width: 21px; height: 21px; }
  .anc-road__total { gap: 6px; font: 700 0.98rem/1.2 var(--anc-font-body); color: inherit; white-space: nowrap; }
  .anc-road__total b { display: inline; width: auto; height: auto; background: none; box-shadow: none; color: var(--anc-heading); font: 800 1.25rem/1 var(--anc-font-heading); text-shadow: none; }
  .anc-road__line { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .anc-road__next { display: grid; grid-template-columns: minmax(20px, 1fr) auto auto; align-items: center; gap: 8px; font-size: 0.98rem; font-weight: 700; white-space: nowrap; }
  .anc-road__next b { color: var(--anc-heading); font: 800 1.25rem/1 var(--anc-font-heading); }
}
@media (prefers-reduced-motion: reduce) { .anc-tile, .anc-plate, .anc-tk-one svg { transition: none; } }
@media (max-width: 345px) {
  .anc-tile > span:not(.anc-skillpic) { left: 7px; font-size: 0.75rem; letter-spacing: -0.03em; }
  .anc-tk-skill__head { grid-template-columns: 36px minmax(0, 1fr) 76px 36px; }
  .anc-tk-skill__head h2 { font-size: 1.02rem; letter-spacing: -0.02em; }
  .anc-tk-skill__xp { font-size: 0.8rem; letter-spacing: -0.02em; }
}
`;

export function TasksScreenStyles() {
  return createElement("style", { "data-tasks-screen": "", dangerouslySetInnerHTML: { __html: tasksScreenCss } });
}
