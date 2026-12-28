// The bones of a puppet lie on top of each other. How they move is in idle.ts (standing still) and moves.ts (acting).
export const puppetCss = `
.anc-puppet[data-mirrored] { transform: scaleX(-1); }
.anc-puppet__root, .anc-puppet__limb { position: absolute; inset: 0; pointer-events: none; }
.anc-puppet :is(.anc-puppet__root, .anc-puppet__limb[data-bone]) { transition: transform 380ms ease-in-out; }
.anc-puppet[data-asleep] :is(.anc-creature__layer, .anc-creature__sparkle::before, .anc-creature__sparkle::after) { animation-play-state: paused; }

/* On the stage of a fight: the grey of a beaten creature comes when it has sunk down, not when it is hit.
   Its filter begins with the same shadow as before (fightScreenStyles.ts), or the browser would jump to it. */
.anc-b-figure--defeated .anc-b-figure__sprite-wrap { transition: filter 450ms ease-in-out 760ms, opacity 450ms ease-in-out 760ms; }

@media (prefers-reduced-motion: reduce) {
  .anc-puppet :is(.anc-puppet__root, .anc-puppet__limb[data-bone]) { transition: none; }
  .anc-b-figure--defeated .anc-b-figure__sprite-wrap { transition: none; }
}
`;
