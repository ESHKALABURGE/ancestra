// Standalone Daylight Shrine 16-bit styles for bespoke 27-map landmarks and ambient atmosphere (#479).
import { useEffect } from "react";

const STYLE_ATTR = "data-anc-world-landmarks-styles";

export const worldLandmarkCss = `
.anc-wl-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
  display: grid;
  grid-template-columns: repeat(15, minmax(0, 1fr));
  grid-template-rows: repeat(15, minmax(0, 1fr));
  overflow: hidden;
  user-select: none;
}

.anc-wl-cell {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  min-width: 0;
  min-height: 0;
  pointer-events: none;
  transition: opacity 180ms ease;
}

.anc-wl-cell--under-player {
  opacity: 0.45;
}

.anc-wl-sprite-wrap {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  transform-origin: 50% 82%;
  pointer-events: none;
}

.anc-wl-svg {
  width: 100%;
  height: 100%;
  display: block;
  image-rendering: pixelated;
  shape-rendering: crispEdges;
  overflow: visible;
}

/* Sprite-level micro-animations (16-bit environmental life) */
.anc-wl-anim-flicker {
  transform-box: fill-box;
  transform-origin: center;
  animation: anc-wl-kf-flicker 1.9s steps(3, end) infinite;
}

.anc-wl-anim-shimmer {
  animation: anc-wl-kf-shimmer 2.8s ease-in-out infinite;
}

.anc-wl-anim-sway {
  transform-box: fill-box;
  transform-origin: top center;
  animation: anc-wl-kf-sway 3.6s ease-in-out infinite;
}

.anc-wl-anim-rise {
  animation: anc-wl-kf-rise 3.1s ease-out infinite;
}

.anc-wl-anim-pulse {
  animation: anc-wl-kf-pulse 3.4s ease-in-out infinite;
}

@keyframes anc-wl-kf-flicker {
  0%, 100% { opacity: 0.96; transform: scale(1); }
  33% { opacity: 0.72; transform: scale(0.95); }
  66% { opacity: 1; transform: scale(1.06); }
}

@keyframes anc-wl-kf-shimmer {
  0%, 100% { opacity: 0.48; }
  50% { opacity: 0.96; }
}

@keyframes anc-wl-kf-sway {
  0%, 100% { transform: rotate(-4deg); }
  50% { transform: rotate(4.5deg); }
}

@keyframes anc-wl-kf-rise {
  0% { opacity: 0.15; transform: translateY(2px); }
  35% { opacity: 0.72; transform: translateY(-0.5px); }
  100% { opacity: 0; transform: translateY(-3.5px); }
}

@keyframes anc-wl-kf-pulse {
  0%, 100% { opacity: 0.65; }
  50% { opacity: 1; }
}

/* Ambient atmosphere tint & pure-CSS particle layer */
.anc-wl-ambient {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 5;
  overflow: hidden;
  user-select: none;
}

.anc-wl-ambient__tint {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.anc-wl-ambient__field {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.anc-wl-particle {
  position: absolute;
  pointer-events: none;
  will-change: transform, opacity;
}

/* Wakeshore particles */
.anc-wl-particle--sea_petals {
  width: 5px;
  height: 4px;
  border-radius: 1px 3px 1px 3px;
  background: #FFE8CC;
  box-shadow: 0 0 0 1px rgba(242, 179, 61, 0.35);
  animation: anc-wl-kf-petal var(--anc-p-dur, 9s) linear var(--anc-p-delay, 0s) infinite;
}

.anc-wl-particle--gull_shadows {
  width: 14px;
  height: 5px;
  border-top: 2px solid rgba(30, 23, 46, 0.17);
  border-radius: 50% 50% 0 0;
  box-shadow: 11px 1px 0 -1px rgba(30, 23, 46, 0.14);
  animation: anc-wl-kf-gull var(--anc-p-dur, 14s) linear var(--anc-p-delay, 0s) infinite;
}

.anc-wl-particle--mist_wisps {
  width: 54px;
  height: 12px;
  border-radius: 999px;
  background: radial-gradient(ellipse at center, rgba(244, 250, 255, 0.38) 0%, rgba(214, 238, 246, 0) 72%);
  animation: anc-wl-kf-mist var(--anc-p-dur, 13s) ease-in-out var(--anc-p-delay, 0s) infinite;
}

/* Cinderback particles */
.anc-wl-particle--rising_embers {
  width: 3px;
  height: 3px;
  background: #FFBC42;
  box-shadow: 0 0 4px 1px rgba(255, 107, 43, 0.65);
  animation: anc-wl-kf-ember var(--anc-p-dur, 7.5s) ease-out var(--anc-p-delay, 0s) infinite;
}

.anc-wl-particle--ash_drift {
  width: 4px;
  height: 2px;
  background: rgba(236, 224, 214, 0.56);
  box-shadow: 0 0 2px rgba(30, 23, 46, 0.35);
  animation: anc-wl-kf-ash var(--anc-p-dur, 10s) linear var(--anc-p-delay, 0s) infinite;
}

.anc-wl-particle--heat_shimmer {
  width: 48px;
  height: 9px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(255, 152, 72, 0), rgba(255, 198, 128, 0.24), rgba(255, 152, 72, 0));
  animation: anc-wl-kf-heat var(--anc-p-dur, 6.5s) ease-in-out var(--anc-p-delay, 0s) infinite;
}

/* Underglow particles */
.anc-wl-particle--spore_fireflies {
  width: 4px;
  height: 4px;
  border-radius: 1px;
  background: #8CF5CE;
  box-shadow: 0 0 6px 1px rgba(94, 234, 212, 0.72);
  animation: anc-wl-kf-spore var(--anc-p-dur, 8.5s) ease-in-out var(--anc-p-delay, 0s) infinite;
}

.anc-wl-particle--crystal_motes {
  width: 4px;
  height: 4px;
  background: #D8B4FE;
  transform: rotate(45deg);
  box-shadow: 0 0 5px 1px rgba(125, 211, 252, 0.65);
  animation: anc-wl-kf-mote var(--anc-p-dur, 7.2s) ease-in-out var(--anc-p-delay, 0s) infinite;
}

.anc-wl-particle--cavern_droplets {
  width: 2px;
  height: 7px;
  border-radius: 1px;
  background: linear-gradient(180deg, rgba(147, 197, 253, 0.12) 0%, rgba(186, 230, 253, 0.8) 100%);
  animation: anc-wl-kf-droplet var(--anc-p-dur, 4.6s) linear var(--anc-p-delay, 0s) infinite;
}

@keyframes anc-wl-kf-petal {
  0% { opacity: 0; transform: translate3d(-12px, -10px, 0) rotate(0deg); }
  15% { opacity: 0.78; }
  85% { opacity: 0.72; }
  100% { opacity: 0; transform: translate3d(54px, 68px, 0) rotate(220deg); }
}

@keyframes anc-wl-kf-gull {
  0% { opacity: 0; transform: translate3d(-24px, 14px, 0) scale(0.92); }
  18% { opacity: 0.75; }
  82% { opacity: 0.7; }
  100% { opacity: 0; transform: translate3d(96px, -26px, 0) scale(1.06); }
}

@keyframes anc-wl-kf-mist {
  0%, 100% { opacity: 0.14; transform: translate3d(-18px, 0, 0); }
  50% { opacity: 0.52; transform: translate3d(26px, -6px, 0); }
}

@keyframes anc-wl-kf-ember {
  0% { opacity: 0; transform: translate3d(0, 18px, 0) scale(0.7); }
  20% { opacity: 0.92; }
  75% { opacity: 0.76; }
  100% { opacity: 0; transform: translate3d(14px, -54px, 0) scale(1.1); }
}

@keyframes anc-wl-kf-ash {
  0% { opacity: 0; transform: translate3d(-14px, -6px, 0); }
  18% { opacity: 0.65; }
  80% { opacity: 0.55; }
  100% { opacity: 0; transform: translate3d(48px, 34px, 0); }
}

@keyframes anc-wl-kf-heat {
  0%, 100% { opacity: 0.08; transform: translate3d(0, 8px, 0) scaleX(0.92); }
  50% { opacity: 0.44; transform: translate3d(4px, -12px, 0) scaleX(1.12); }
}

@keyframes anc-wl-kf-spore {
  0%, 100% { opacity: 0.22; transform: translate3d(0, 0, 0) scale(0.85); }
  30% { opacity: 0.95; transform: translate3d(10px, -12px, 0) scale(1.12); }
  65% { opacity: 0.72; transform: translate3d(-8px, -20px, 0) scale(0.95); }
}

@keyframes anc-wl-kf-mote {
  0%, 100% { opacity: 0.18; transform: translate3d(0, 4px, 0) rotate(45deg) scale(0.7); }
  50% { opacity: 0.92; transform: translate3d(6px, -10px, 0) rotate(45deg) scale(1.15); }
}

@keyframes anc-wl-kf-droplet {
  0% { opacity: 0; transform: translate3d(0, -14px, 0); }
  18% { opacity: 0.78; }
  85% { opacity: 0.68; }
  100% { opacity: 0; transform: translate3d(0, 56px, 0); }
}

/* Compact Daylight Shrine sector pill badge with accessible subtitle tooltip */
.anc-wl-sector-tag {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 4px 10px 4px 8px;
  border: 2px solid var(--anc-color-ink, #1E172E);
  border-radius: 999px;
  background: linear-gradient(
    180deg,
    var(--anc-color-parchment-light, #FBF3DE) 0%,
    var(--anc-color-parchment, #F6E7C1) 100%
  );
  color: var(--anc-color-ink, #1E172E);
  box-shadow:
    inset 0 1px 0 var(--anc-color-gold-bright, #FFE17D),
    0 2px 0 var(--anc-color-stone-shadow, #6B6253);
  font-family: var(--anc-font-heading, "Cinzel", Georgia, serif);
  font-size: 0.78rem;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: 0.02em;
  cursor: default;
  outline: none;
}

.anc-wl-sector-tag:focus-visible {
  box-shadow:
    0 0 0 2px var(--anc-color-gold-bright, #FFE17D),
    0 0 0 4px var(--anc-color-ink, #1E172E);
}

.anc-wl-sector-tag--region-1 {
  border-color: var(--anc-color-ink, #1E172E);
}

.anc-wl-sector-tag--region-2 {
  background: linear-gradient(180deg, #FBF0DF 0%, #F2D7B4 100%);
  box-shadow:
    inset 0 1px 0 #FFD49A,
    0 2px 0 var(--anc-color-timber-dark, #4B301D);
}

.anc-wl-sector-tag--locked-region {
  background: linear-gradient(180deg, #EFE9FA 0%, #DFD4F2 100%);
  box-shadow:
    inset 0 1px 0 #D8F5FA,
    0 2px 0 var(--anc-color-mystery-edge, #392A54);
}

.anc-wl-sector-tag__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex: none;
}

.anc-wl-sector-tag__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.anc-wl-sector-tag__tip {
  position: absolute;
  left: 50%;
  top: calc(100% + 6px);
  transform: translateX(-50%) translateY(-2px);
  z-index: 20;
  width: max-content;
  max-width: min(260px, 78vw);
  padding: 6px 10px;
  border: 2px solid var(--anc-color-ink, #1E172E);
  border-radius: var(--anc-radius-sm, 4px);
  background: var(--anc-color-parchment-light, #FBF3DE);
  color: var(--anc-color-ink-soft, #4A3F5C);
  box-shadow:
    inset 0 1px 0 var(--anc-color-white, #FFFFFF),
    0 3px 0 rgba(30, 23, 46, 0.35);
  font-family: var(--anc-font-body, "Nunito", system-ui, sans-serif);
  font-size: 0.76rem;
  font-weight: 700;
  line-height: 1.35;
  text-align: center;
  white-space: normal;
  opacity: 0;
  pointer-events: none;
  transition: opacity 150ms ease, transform 150ms ease;
}

.anc-wl-sector-tag:hover .anc-wl-sector-tag__tip,
.anc-wl-sector-tag:focus-visible .anc-wl-sector-tag__tip {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .anc-wl-cell,
  .anc-wl-sector-tag__tip {
    transition: none !important;
  }

  .anc-wl-anim-flicker,
  .anc-wl-anim-shimmer,
  .anc-wl-anim-sway,
  .anc-wl-anim-rise,
  .anc-wl-anim-pulse,
  .anc-wl-particle {
    animation: none !important;
  }

  .anc-wl-particle {
    opacity: 0.35;
  }
}
`;

export function useWorldLandmarkStyles(): void {
  useEffect(() => {
    if (typeof document === "undefined" || !document.head) return;
    if (document.head.querySelector(`style[${STYLE_ATTR}]`)) return;
    const el = document.createElement("style");
    el.setAttribute(STYLE_ATTR, "");
    el.textContent = worldLandmarkCss;
    document.head.appendChild(el);
  }, []);
}
