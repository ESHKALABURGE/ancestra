# Ready for Season 1 (`docs/SEASON_1_READY.md`)

**The line:** when everything below is true, the seed generator runs (`docs/design/season-seed.md`) and Season 1 can open.

Every line has one owner and its cards. **New** means it has no card yet: the card is made once all four have agreed on this list. Whether a card is finished is on the board, not here (`D-58`).

## Justin: real life, battles and the seed

| Done when | Cards |
|---|---|
| The five skills and the quests are in the game with their real tasks, XP and energy | #14, #16, #76, #77, #78, #79, #80, #81, #82, #83, #84, #89, #502 |
| The agreed unlock levels and the disputed percentage work | #503, #504 |
| Region 2 has a practice boss, and the boss limits are set | #505, #357 |
| No trial values are left in battles and breeding. For example, every egg takes 24 hours today, and rare parents should make it longer | **New** |
| The numbers are tuned after we have played | #137, #138 |
| Skills, maps and wild creatures can be sealed like the boss | **New** |
| The generator and its automatic check work: it has made one throwaway world on the test site, rare art included, and an AI has played that world from sign-up to tournament with nothing left that blocks the launch | **New** |
| All four have agreed on the rules that feed the generator | #507 |

## Jasper: everything a player sees

| Done when | Cards |
|---|---|
| The tasks, breeding, notifications and profile screens are finished on a laptop | #87, #117, #122, #123, #124 |
| Every screen is finished on a phone | #169, #170, #171, #172, #173, #174, #175, #176 |
| The map tiles are drawn, and a skill's origin shows on its card | #294, #501 |
| The error page is designed, for laptop and phone | #510 |
| The screens draw the world the server sends, with nothing about it written into them | **New** |
| The recipe for the rare art is written and tried | **New** |
| A new player can read a short guide on how to play (agreed in the merge review of 27 December) | **New** |

## Kristian: the live game

| Done when | Cards |
|---|---|
| The live site works with its own database, and the key for sealed files is on it | #141 |
| The live game is backed up every day, stored pictures included, and a backup has been brought back | #382 |
| The fight rate fits a 3-month season | #380 |
| No XP, energy or cost number is written outside the economy file | #139 |
| A crash shows an error page instead of a blank screen, and an error on the live site is saved privately so that we can fix it | #509, #511 |

## Jason: creatures

| Done when | Cards |
|---|---|
| A skill can carry its origin story | #500 |
| Jason has agreed on the rules for the generated skills, together with the others | #507 |

## Good to have, but Season 1 does not wait for it

The theme song (#494), the test server updating itself (#506) and the laptop steps (#74).

## The card lock

It starts once all four have agreed on this list and the new cards are made.

- **A new card is made only if Season 1 cannot open without it:** the game breaks, progress is lost, someone can cheat, a secret leaks, or a line above cannot be finished. It says which of these it is.
- **Everything else is backlog.** Anyone may add a backlog card at any time, with the `backlog` label, no owner and nobody assigned. This includes follow-ups that other rules ask for.
- **Nobody starts a backlog card until Season 1 is open:** no code, no art and no pull request. Talking about it on the card is fine. If your cards are finished, help with someone else's.
- **Splitting a card** is fine when the work is already on this list.
- **Every version 1 card has one owner, who is also the one person assigned to it on GitHub.** This includes the cards where all four decide together: the owner prepares it and makes sure it gets settled.
- **Playing together needs no card.** We keep playing on the test site.

## Why nothing else changes in the meantime

**The generator needs fixed ground.** It builds a world that fits the exact rules of that moment, and tests it with thousands of fights. If a rule changes later, that world may be unfair or broken, and nobody would notice, because nobody has seen it.

| When | What is frozen |
|---|---|
| From the card lock until the seed runs | No new features. Only this list is finished, the last tuning of the numbers included |
| From the seed run until Season 1 opens | Nothing that changes how fights, creatures, maps or energy work. Only repairs of things that are broken |
| While Season 1 is open | Screens and other safe work may change. A change to how fights, creatures or maps work has to pass the generator's check against the sealed world first, or it waits for a next world |

## After the line

The AI generates the Season 1 world and seals it, it goes on the live site, and all four sign up.
