// The light over a map at each time of day (dayLight.ts). Only opacity changes, so it costs a phone next to nothing.
// It lies over the tiles and the landmarks, and under the player and every notice. Panels and cards are never under it.
export const dayLightCss = `
/* The box is no layer of its own, or its colours could not multiply with the map under it. That way what is pale on the
   map stays paler than the rest, so a path can be told from the grass at night too. */
.anc-light { display: contents; }
.anc-light > * { position: absolute; z-index: 4; inset: 0; width: 100%; height: 100%; pointer-events: none; opacity: 0; transition: opacity 4s linear; }
.anc-light > i { mix-blend-mode: multiply; }
.anc-light__morning { background: linear-gradient(200deg, #FFE2B8, #FFE9DC 60%, #DDE6FF); }
.anc-light__evening { background: linear-gradient(200deg, #FFC08A, #D79AB4); }
.anc-light__night { background: radial-gradient(circle, #7F92D6, #5667B4); }

[data-light="morning"] .anc-light__morning, [data-light="evening"] .anc-light__evening, [data-light="night"] .anc-light__night, [data-light="night"] .anc-light__lamps { opacity: 1; }
[data-light="morning"] .anc-light__lamps { opacity: 0.25; }
[data-light="evening"] .anc-light__lamps { opacity: 0.75; }

/* the volcano is never quite dark: its lava lights the night */
[data-light="night"] .anc-light[data-lava] .anc-light__night { opacity: 0.8; }

/* under the ground no hour is any different: one steady light */
.anc-light[data-under] > i { opacity: 0 !important; }
.anc-light[data-under] .anc-light__lamps { opacity: 0.8 !important; }

/* the lamp a player carries */
.anc-walker__lamp { position: absolute; left: 50%; top: 50%; width: 520%; height: 520%; border-radius: 50%; background: radial-gradient(closest-side, rgba(255, 214, 140, 0.42), rgba(255, 196, 107, 0.16) 55%, transparent); opacity: 0; transform: translate(-50%, -50%); transition: opacity 4s linear; }
[data-light="evening"] .anc-walker__lamp { opacity: 0.5; }
[data-light="night"] .anc-walker__lamp { opacity: 1; }
.anc-world-viewport--locked-region .anc-walker__lamp { opacity: 0.4; }

@media (prefers-reduced-motion: reduce) { .anc-light > *, .anc-walker__lamp { transition: none; } }
`;
