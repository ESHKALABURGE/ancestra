// How a creature stands still: it breathes, its tail, cloak and arms sway, and it blinks (docs/design/art-rig.md §4).
// `rotate`, `scale` and `translate` belong to standing still. `transform` belongs to what it does (Puppet.tsx), so one
// goes on under the other. Every number that differs from body to body comes from NATURES (bodyJoints.ts).
export const puppetCss = `
.anc-puppet[data-mirrored] { transform: scaleX(-1); }
.anc-puppet__root, .anc-puppet__limb { position: absolute; inset: 0; pointer-events: none; }
.anc-puppet__root { animation: anc-puppet-breath var(--breath) ease-in-out calc(var(--step) * -9s) infinite alternate; }
.anc-puppet[data-floats] > .anc-puppet__root { animation: anc-puppet-breath var(--breath) ease-in-out calc(var(--step) * -9s) infinite alternate, anc-puppet-float var(--float) ease-in-out calc(var(--step) * -13s) infinite alternate; }
.anc-puppet__limb[data-bone] { --late: 0; animation: anc-puppet-sway calc(var(--breath) * var(--slow, 1)) ease-in-out calc((var(--step) * 9 + var(--late)) * -1s) infinite alternate; }
.anc-puppet__limb[data-bone="head"] { --sway: var(--head); --late: 0.4; }
.anc-puppet__limb[data-bone="armLeft"] { --sway: var(--arms); --late: 0.7; }
.anc-puppet__limb[data-bone="armRight"] { --sway: calc(var(--arms) * -0.8); --late: 0.5; }
.anc-puppet__limb[data-bone="mantle"] { --sway: var(--mantle); --slow: 1.35; --late: 0.2; }
.anc-puppet__limb[data-bone="tail"] { --sway: var(--tail); --slow: 1.2; --late: 1.1; }
.anc-puppet__limb[data-bone="crown"], .anc-puppet__limb[data-bone="eyes"] { animation: none; }
.anc-puppet__limb[data-blinks] { animation: anc-puppet-blink calc(4.2s + var(--step) * 3s) linear calc(var(--step) * -17s) infinite; }

/* Dizzy: the head goes round slowly. Tired: it breathes fast. Down: it is quiet. */
.anc-puppet[data-stance="stunned"] { --head: 9deg; --arms: 3deg; }
.anc-puppet[data-stance="stunned"] [data-bone="head"] { --slow: 0.7; }
.anc-puppet[data-stance="stunned"] [data-blinks], .anc-puppet[data-stance="down"] :is(.anc-puppet__root, .anc-puppet__limb) { animation: none; }
.anc-puppet[data-stance="weary"] > .anc-puppet__root { animation-duration: calc(var(--breath) * 0.55); }
.anc-puppet :is(.anc-puppet__root, .anc-puppet__limb[data-bone]) { transition: transform 380ms ease-in-out; }
.anc-puppet[data-asleep] :is(.anc-puppet__root, .anc-puppet__limb, .anc-creature__layer, .anc-creature__sparkle::before, .anc-creature__sparkle::after) { animation-play-state: paused; }

/* On the stage of a fight: the grey of a beaten creature comes when it has sunk down, not when it is hit. */
.anc-b-figure--defeated .anc-b-figure__sprite-wrap { transition: filter 450ms ease-in-out 760ms, opacity 450ms ease-in-out 760ms; }

@keyframes anc-puppet-breath { from { scale: 1 1; } to { scale: calc(1 - var(--deep) * 0.35) calc(1 + var(--deep)); } }
@keyframes anc-puppet-float { from { translate: calc(var(--side) * -1) 0; } to { translate: var(--side) var(--up); } }
@keyframes anc-puppet-sway { from { rotate: calc(var(--sway) * -0.5); } to { rotate: calc(var(--sway) * 0.5); } }
@keyframes anc-puppet-blink { 0%, 95.4%, 100% { scale: 1 1; } 97.2%, 98.2% { scale: 1 0.15; } }

@media (prefers-reduced-motion: reduce) {
  .anc-puppet :is(.anc-puppet__root, .anc-puppet__limb, .anc-puppet__limb[data-bone], .anc-puppet__limb[data-blinks]) { animation: none; transition: none; }
  .anc-b-figure--defeated .anc-b-figure__sprite-wrap { transition: none; }
}
`;
