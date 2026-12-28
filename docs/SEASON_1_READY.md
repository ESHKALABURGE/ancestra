# Ready for Season 1 (`docs/SEASON_1_READY.md`)

**The target:** the real game opens on **1 January 2027**. It is a date to aim for, not a deadline: if something below is not done, above all the art, the date moves and the list does not. The seed generator (`docs/design/season-seed.md`) runs before the opening. There is no long test season first, only a short trial (below). We find what is left while we play, and fix it with small patches all through Season 1.

**The line:** when everything marked **Seed** is true, the generator runs. When everything marked **Opening** is true too, the game opens. Do the Seed lines first.

Every line has one owner and its cards. Whether a card is finished is on the board, not here (`D-58`).

## Justin: real life, battles and the seed

| Before | Done when | Cards |
|---|---|---|
| Seed | No trial values are left in battles and breeding. For example, every egg takes 24 hours today, and rare parents should make it longer | #519 |
| Seed | Region 2 has a practice boss, and the boss limits are set | #505, #357 |
| Seed | The battle, capture and breeding numbers are tuned, with fights played by the computer and what we have seen so far | #138 |
| Seed | All four have agreed on the rules that feed the generator | #507 |
| Seed | Skills, maps and wild creatures can be sealed like the boss | #520 |
| Seed | The generator and its automatic check work: it has made one throwaway world on the test site, rare art included, and an AI has played that world from sign-up to tournament with nothing left that blocks the launch | #518 |
| Opening | The five skills and the quests are in the game with their real tasks, XP and energy | #14, #16, #76, #77, #78, #79, #80, #81, #82, #83, #84, #89, #502 |
| Opening | The agreed unlock levels and the disputed percentage work | #503, #504 |
| Opening | The XP, energy and cost numbers are checked together once the real tasks are in | #137 |

## Jasper: everything a player sees

| Before | Done when | Cards |
|---|---|---|
| Seed | The style of the creatures is decided and written down, and the seven bodies are drawn in it | #523 |
| Seed | All 150 body parts are drawn in that style. The card pictures keep the style they have | #524 |
| Seed | The recipe for the rare art is written in that style, and Jasper has tried it on the practice world | #525 |
| Seed | The screens draw the world the server sends, with nothing about it written into them | #522 |
| Seed | The map tiles are drawn | #294 |
| Opening | The breeding, notifications and profile screens are finished on a laptop | #117, #122, #123, #124 |
| Opening | Every screen is finished on a phone | #169, #170, #171, #172, #173, #174, #175, #176 |
| Opening | The error page is designed, for laptop and phone | #510 |
| Opening | Fights have simple, smooth animations in the new style, one for each of the 13 skill effects | #537 |
| Opening | A skill's origin shows on its card | #501 |
| Opening | A new player can read a short guide on how to play | #526 |
| Opening | The theme song plays on the sign-in screen, and the live screens have their sounds and music | #494, #527 |
| Opening | Every skill has its own animation that fits its class, body part and story, and fights show who hits whom | #565 |

**The art is Jasper's call.** The order of Jasper's Seed lines, and what the seed needs from them, is in `docs/design/season-seed.md` section 5.

## Kristian: the live game

| Before | Done when | Cards |
|---|---|---|
| Seed, and before the trial | The live site works with its own database. It has its own key for sealed files, not a copy of the test site's, and a safe backup of that key | #141 |
| Seed | The fight rate fits a 3-month season | #380 |
| Opening | The live game is backed up every day, stored pictures included, and a backup has been brought back | #382 |
| Opening | No XP, energy or cost number is written outside the economy file | #139 |
| Opening, and before the trial | A crash shows an error page instead of a blank screen, and an error on the live site is saved privately so that we can fix it | #509, #511 |
| Opening | Players see when their energy resets | #528 |
| Opening, and before the trial | Only people we invite can sign up on the live site | #529 |

## Jason: creatures

| Before | Done when | Cards |
|---|---|---|
| Seed | A skill can carry its origin story | #500 |
| Seed | Jason has agreed on the rules for the generated skills, together with the others | #507 |

## A short trial on the live site

Kristian asked for it: the four of us play today's practice world on the live site while the Seed lines are finished.

- **It starts** when Kristian's lines marked "before the trial" are done.
- **It ends** when the secret world is ready to go live. Kristian empties the live database once, and everyone starts fresh.
- **It never holds up the seed or the opening.** If the Seed lines are done early, the trial is shorter, or skipped.
- **Problems we find** follow the card lock: one that blocks the opening gets a card, the rest is backlog.

## Good to have, but Season 1 does not wait for it

The test server updating itself (#506) and the laptop steps (#74). They are on the list, so their owners may build them.

## The card lock

The cards are locked to this list since 28 December 2026, when all four agreed on it. **Every card on this list has the `v1` label on GitHub, and so has every pull request for one. Until Season 1 is open, a pull request without it is not merged.** The rules for new cards, the backlog and owners are in `CLAUDE.md`, under "The cards add up to version 1".

## What is frozen, and when

**The generator needs fixed ground.** It builds a world that fits the exact rules of that moment, and tests it with thousands of fights. If a rule changes between the seed and the opening, that world may be unfair or broken, and nobody would notice, because nobody has seen it.

| When | What is frozen |
|---|---|
| From the card lock until the seed runs | No new features. Only this list is finished |
| From the seed run until Season 1 opens | How fights, creatures, maps and energy prices work, and the style, sizes and attachment points of the creature art. Repairs, and the Opening lines above, go on |
| While Season 1 is open | Nothing is frozen for good. Small patches go in all the time, each one tested first. A patch that touches fights, creatures or maps also passes the generator's check against the sealed world |

## After the line

The AI generates the Season 1 world and seals it, it goes on the live site, and all four sign up. "Season 1" is only a name: calling the first world "Season 0" is fine too, if the group prefers that.
