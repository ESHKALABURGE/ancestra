// Dedicated Zero-Scroll Ceremonial Starter Reveal stylesheet (#487, D-75, D-82).
// Scoped cleanly via `.anc-ob-frame--starter` and `.anc-sr-*` so SignInScreen and
// CreatePlayerScreen keep their natural scrollable onboarding layout untouched.
import { createElement } from "react";
import { breakpoints } from "../ui-kit";

const ink = "var(--anc-color-ink)";

export const starterScreenCss = `
/* ==========================================================================
   Zero-Scroll Frontier Ceremonial Starter Reveal (#487)
   ========================================================================== */
.anc-frame.anc-ob-frame--starter {
  overflow-x: hidden;
}

.anc-frame.anc-ob-frame--starter .anc-frame__main {
  padding: var(--anc-space-sm) var(--anc-space-md) var(--anc-space-md);
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.anc-sr-viewport {
  width: 100%;
  max-width: 1260px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-md);
  min-width: 0;
}

/* Top ~48% Stage: Carved Timber & Gilded Brass Daylight Shrine Monument */
.anc-sr-viewport .anc-ob-pedestal-frame {
  margin-bottom: 0;
  padding: 5px;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(
    180deg,
    var(--anc-color-timber-light) 0%,
    var(--anc-color-timber) 24%,
    var(--anc-color-timber-dark) 100%
  );
  box-shadow:
    inset 0 2px 0 rgba(255, 225, 125, 0.45),
    inset 0 -3px 0 rgba(30, 23, 46, 0.55),
    0 6px 0 var(--anc-color-stone-shadow);
  min-width: 0;
}

.anc-sr-viewport .anc-ob-pedestal-stage {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  gap: var(--anc-space-md);
  padding: var(--anc-space-md) var(--anc-space-md) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    radial-gradient(
      ellipse 62% 72% at 50% 34%,
      rgba(255, 248, 206, 0.96) 0%,
      rgba(255, 225, 125, 0.42) 32%,
      var(--anc-ob-starter-soft, var(--anc-color-parchment-light)) 64%,
      var(--anc-color-parchment-deep) 100%
    );
  box-shadow: inset 0 0 0 2px rgba(242, 179, 61, 0.42);
  overflow: hidden;
  text-align: center;
  min-width: 0;
}

/* Sunlit Shrine Stone Archway Silhouette & Radiance Halo (always centered behind dais) */
.anc-sr-archway {
  position: absolute;
  inset: -6px 0 -10px;
  pointer-events: none;
  z-index: 0;
}

.anc-sr-archway::before {
  content: "";
  position: absolute;
  left: 50%;
  top: 8px;
  bottom: 0;
  width: min(318px, 94%);
  transform: translateX(-50%);
  border: 3px solid rgba(163, 106, 18, 0.52);
  border-bottom: 0;
  border-radius: 164px 164px 0 0;
  background: radial-gradient(
    ellipse 74% 68% at 50% 42%,
    rgba(255, 250, 218, 0.9) 0%,
    rgba(242, 179, 61, 0.26) 55%,
    transparent 84%
  );
  box-shadow:
    inset 0 0 0 4px rgba(255, 225, 125, 0.26),
    0 0 36px rgba(242, 179, 61, 0.36);
}

.anc-sr-archway::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 2px;
  width: 14px;
  height: 14px;
  transform: translateX(-50%) rotate(45deg);
  border: 2px solid ${ink};
  background: var(--anc-color-gold-bright);
  box-shadow: 0 2px 0 rgba(30, 23, 46, 0.45);
}

.anc-sr-viewport .anc-ob-sunbeams {
  z-index: 0;
  inset: -45%;
  background: repeating-conic-gradient(
    from 0deg at 50% 44%,
    rgba(255, 225, 125, 0.28) 0deg 10deg,
    transparent 10deg 22deg
  );
}

.anc-sr-viewport .anc-ob-aura-sparkles {
  z-index: 1;
}

.anc-sr-viewport .anc-ob-mote--5 {
  top: 14%;
  left: 34%;
  animation-delay: 0.25s;
}

.anc-sr-viewport .anc-ob-mote--6 {
  top: 64%;
  right: 28%;
  animation-delay: 1.05s;
}

/* Pedestal Column: Crisp 16-Bit Scale-3 Creature Sprite + Stone/Brass Dais */
.anc-sr-dais-col {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  padding-top: 8px;
  min-width: 0;
}

.anc-sr-viewport .anc-ob-pedestal-sprite-wrap {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: anc-sr-reveal-rise 360ms steps(4) both;
}

.anc-sr-viewport .anc-ob-pedestal-sprite {
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  filter: drop-shadow(0 7px 0 rgba(30, 23, 46, 0.28));
}

.anc-sr-viewport .anc-ob-pedestal-plinth {
  margin-top: -42px;
  width: min(272px, 86%);
}

.anc-sr-viewport .anc-ob-pedestal-top {
  height: 14px;
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-stone-light) 35%, var(--anc-color-stone) 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.8),
    inset 0 -2px 0 var(--anc-color-sunlight),
    0 0 18px rgba(242, 179, 61, 0.42);
}

.anc-sr-viewport .anc-ob-pedestal-base {
  height: 18px;
}

.anc-sr-spotlight-pill {
  margin-top: 8px;
  min-height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 2px 10px;
  border: 2px solid ${ink};
  border-radius: 999px;
  background: rgba(251, 243, 222, 0.94);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 rgba(30, 23, 46, 0.32);
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.anc-sr-spotlight-pill--idle {
  border-color: rgba(110, 74, 46, 0.45);
  background: rgba(251, 243, 222, 0.72);
  color: var(--anc-color-ink-soft);
  box-shadow: none;
}

/* Right Chronicle Column: Header, Badges, Lineage Lore Plaque & Hero CTA */
.anc-sr-chronicle-col {
  position: relative;
  z-index: 2;
  display: grid;
  gap: var(--anc-space-sm);
  align-content: center;
  justify-items: center;
  min-width: 0;
}

.anc-sr-eyebrow-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-sr-pills {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.anc-sr-title-block {
  display: grid;
  gap: 4px;
  justify-items: center;
  min-width: 0;
}

.anc-sr-title-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
}

.anc-sr-class-title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: clamp(1.75rem, 4.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1.02;
  letter-spacing: 0.09em;
  color: ${ink};
  text-shadow:
    0 2px 0 var(--anc-color-gold-bright),
    0 3px 0 rgba(30, 23, 46, 0.16);
}

.anc-sr-first-caption {
  margin: 0;
  font-size: 0.88rem;
  font-weight: 800;
  color: var(--anc-color-timber-dark);
}

/* Warm Parchment Official Lineage Lore Plaque */
.anc-sr-lore-plaque {
  width: 100%;
  text-align: left;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-left: 5px solid var(--anc-ob-starter-color, var(--anc-color-sunlight));
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(
    180deg,
    #FFFDF6 0%,
    var(--anc-color-parchment-light) 56%,
    var(--anc-color-parchment) 100%
  );
  box-shadow:
    inset 0 0 0 1px rgba(242, 179, 61, 0.45),
    inset 0 2px 0 var(--anc-color-white),
    0 3px 0 var(--anc-color-stone-shadow);
  display: grid;
  gap: 6px;
  min-width: 0;
}

.anc-sr-lore-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
  padding-bottom: 4px;
  border-bottom: 1px dashed var(--anc-color-stone-dark);
}

.anc-sr-lore-kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--anc-color-timber-dark);
  text-transform: uppercase;
}

.anc-sr-matchups {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  font-size: 0.74rem;
  font-weight: 800;
}

.anc-sr-match-up {
  color: var(--anc-color-moss);
}

.anc-sr-match-down {
  color: var(--anc-color-ember);
}

.anc-sr-lore-text {
  margin: 0;
  font-family: var(--anc-font-body);
  font-size: 0.92rem;
  font-weight: 700;
  line-height: 1.42;
  color: ${ink};
}

/* Primary Action Row right inside the Summoning Stage */
.anc-sr-cta-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--anc-space-md);
  flex-wrap: wrap;
  padding-top: 2px;
}

.anc-sr-viewport .anc-button.anc-ob-hero-cta {
  min-width: min(232px, 100%);
  min-height: 48px;
  padding: var(--anc-space-xs) var(--anc-space-lg);
  font-family: var(--anc-font-heading);
  font-size: 1.05rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  border-width: 3px;
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -3px 0 var(--anc-color-gold-border),
    0 4px 0 ${ink};
}

.anc-sr-cta-hint {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
  max-width: 34ch;
  line-height: 1.3;
}

/* Bottom ~46% Deck: 5 Collectible Full-Text Lore SkillCards */
.anc-sr-deck-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  min-height: 0;
  overflow: visible;
}

.anc-sr-deck-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  padding: 5px var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
  flex: none;
}

.anc-sr-deck-head-left {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  min-width: 0;
}

.anc-sr-deck-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--anc-font-heading);
  font-size: 0.94rem;
  font-weight: 800;
  color: ${ink};
  white-space: nowrap;
}

.anc-sr-deck-lead {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-sr-deck-head-right {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-sr-deck-tip {
  font-family: var(--anc-font-pixel);
  font-size: 0.58rem;
  font-weight: 700;
  color: var(--anc-color-timber);
  letter-spacing: 0.03em;
}

/* Mobile-first Horizontal Snap-Scroll Card Strip (0px Horizontal Page Overflow!) */
.anc-ob-skill-hand {
  list-style: none;
  margin: 0;
  padding: 12px 4px 10px;
  display: flex;
  gap: var(--anc-space-sm);
  overflow-x: auto;
  overflow-y: visible;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.anc-ob-skill-slot {
  flex: 0 0 min(296px, 84vw);
  scroll-snap-align: center;
  display: flex;
  min-width: 0;
}

/* Full-Text Inspector Lore SkillCard Refinements with Dedicated Origin Plaque (#487, #501) */
.anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card {
  width: 100%;
  max-width: 312px;
  flex: 0 0 auto;
  min-height: 0;
  height: auto !important;
  max-height: none !important;
  margin: 0 auto;
  padding: 6px;
}

.anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__inner {
  gap: 5px;
  height: auto;
  flex: 1 0 auto;
}

.anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__art {
  flex: 0 0 auto;
  aspect-ratio: 4 / 3;
  width: 100%;
  height: auto;
  min-height: 0;
}

.anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__body {
  flex: 0 0 auto;
  justify-content: flex-start;
  padding: 6px 8px;
  min-height: 0;
}

.anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__desc {
  display: block;
  -webkit-line-clamp: unset;
  line-clamp: unset;
  overflow: visible;
  font-size: 0.8rem;
  line-height: 1.34;
}

.anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__origin {
  flex: 0 0 auto;
}

/* Tablet Layout (768px - 1023px) */
@media (min-width: ${breakpoints.tablet}px) {
  .anc-sr-viewport .anc-ob-pedestal-stage {
    grid-template-columns: minmax(276px, 0.9fr) minmax(0, 1.35fr);
    gap: var(--anc-space-lg);
    padding: var(--anc-space-md) var(--anc-space-lg);
    text-align: left;
  }

  .anc-sr-viewport .anc-ob-pedestal-stage {
    background:
      radial-gradient(
        ellipse 48% 82% at 24% 48%,
        rgba(255, 248, 206, 0.96) 0%,
        rgba(255, 225, 125, 0.44) 34%,
        var(--anc-ob-starter-soft, var(--anc-color-parchment-light)) 66%,
        var(--anc-color-parchment-deep) 100%
      );
  }

  .anc-sr-viewport .anc-ob-sunbeams {
    background: repeating-conic-gradient(
      from 0deg at 28% 48%,
      rgba(255, 225, 125, 0.26) 0deg 10deg,
      transparent 10deg 22deg
    );
  }

  .anc-sr-chronicle-col {
    justify-items: start;
  }

  .anc-sr-eyebrow-row,
  .anc-sr-title-row,
  .anc-sr-cta-row {
    justify-content: flex-start;
  }

  .anc-sr-title-block {
    justify-items: start;
  }
}

/* Desktop Zero-Scroll 100dvh Ceremonial Showcase (1024px+ & 1280x800 / 1440x900) */
@media (min-width: ${breakpoints.laptop}px) {
  .anc-ob-skill-hand {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    grid-template-rows: minmax(0, auto);
    gap: var(--anc-space-md);
    align-items: stretch;
    align-content: start;
    overflow: visible;
    scroll-snap-type: none;
    padding: 12px 6px 10px;
    flex: 1 1 0;
    min-height: 0;
  }

  .anc-ob-skill-slot {
    flex: initial;
    width: 100%;
    height: auto;
    align-items: flex-start;
    min-height: 0;
  }

  .anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card {
    max-width: none;
    min-height: 0;
    height: auto !important;
    max-height: none !important;
  }

  .anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__art {
    flex: 0 0 auto;
    aspect-ratio: 4 / 3;
    width: 100%;
    height: auto;
    min-height: 0;
  }
}

@media (min-width: ${breakpoints.laptop}px) and (min-height: 780px) {
  .anc-frame.anc-ob-frame--starter {
    height: 100vh;
    height: 100dvh;
    max-height: 100dvh;
    overflow: hidden;
  }
}

@media (min-width: ${breakpoints.laptop}px) and (min-height: 680px) {
  .anc-frame.anc-ob-frame--starter .anc-frame__header {
    padding: 6px var(--anc-space-lg);
  }

  .anc-frame.anc-ob-frame--starter .anc-frame__main {
    padding: 8px var(--anc-space-lg) 14px;
    min-height: 0;
    overflow: visible;
  }

  .anc-sr-viewport {
    flex: 0 0 auto;
    min-height: 0;
    height: auto;
    grid-template-rows: auto auto;
    align-content: start;
    gap: 10px;
  }

  .anc-sr-viewport .anc-ob-pedestal-frame {
    display: flex;
    min-height: 0;
  }

  .anc-sr-viewport .anc-ob-pedestal-stage {
    flex: 1 1 auto;
    min-height: 0;
    padding: 8px var(--anc-space-xl) 10px;
    grid-template-columns: minmax(256px, 0.72fr) minmax(0, 1.54fr);
  }

  .anc-sr-dais-col {
    padding-top: 0;
  }

  .anc-sr-viewport .anc-ob-pedestal-sprite-wrap {
    margin-top: -54px;
  }

  .anc-sr-viewport .anc-ob-pedestal-sprite {
    transform: scale(0.76);
    transform-origin: center bottom;
    margin-bottom: -10px;
  }

  .anc-sr-viewport .anc-ob-pedestal-plinth {
    margin-top: -28px;
    width: min(224px, 84%);
  }

  .anc-sr-spotlight-pill {
    margin-top: 2px;
  }

  .anc-sr-chronicle-col {
    gap: 6px;
  }

  .anc-sr-lore-plaque {
    padding: 7px 12px;
  }

  .anc-sr-lore-text {
    font-size: clamp(0.82rem, 1.12vh, 0.92rem);
    line-height: 1.36;
  }

  .anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__inner {
    height: auto;
    flex: 1 0 auto;
    overflow: visible;
  }

  .anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__art {
    flex: 0 0 auto;
    aspect-ratio: 4 / 3;
    width: 100%;
    height: auto;
    min-height: 0;
  }

  .anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__desc {
    font-size: clamp(0.68rem, 1.04vh, 0.76rem);
    line-height: 1.26;
  }

  .anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__body {
    min-height: 0;
    padding: 5px 7px;
  }

  .anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__origin {
    padding: 5px 7px;
    gap: 2px;
  }

  .anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__origin-text {
    font-size: clamp(0.66rem, 1.02vh, 0.74rem);
    line-height: 1.28;
  }
}

@media (max-width: 767px) {
  .anc-frame.anc-ob-frame--starter .anc-frame__main {
    padding: var(--anc-space-sm) var(--anc-space-sm) var(--anc-space-lg);
  }

  .anc-sr-deck-tip {
    display: none;
  }
}

@keyframes anc-sr-reveal-rise {
  0% {
    opacity: 0;
    transform: translateY(10px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .anc-sr-viewport .anc-ob-pedestal-sprite-wrap,
  .anc-sr-viewport .anc-ob-sunbeams,
  .anc-sr-viewport .anc-ob-mote {
    animation: none;
  }
}
`;

/** Mounts the scoped Zero-Scroll Ceremonial Starter Reveal stylesheet. Safe static CSS built from design tokens. */
export function StarterScreenStyles() {
  return createElement("style", {
    "data-ancestra-starter-ceremony": "",
    dangerouslySetInnerHTML: { __html: starterScreenCss },
  });
}
