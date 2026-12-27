# Who is online

**Owner:** Kristian. How the game knows that a player is there (card #376). Only a player who is online can be challenged (`D-33`, [pvp.md](pvp.md) section 2.1).

## The rule

- A player is **online while the game is open and on screen**. Every **30 seconds** their browser sends the server a small signal with nothing in it. The server knows who sent it from the sign-in, and when from its own clock.
- A player whose last signal is **75 seconds** old counts as **away**. That covers a closed page, a switch to another app or tab, a locked phone and a lost connection. They are online again the moment they come back.
- 75 seconds is two signals and a bit, so one lost signal does not make a player look away.
- Both numbers are settings in `convex/presenceSettings.ts`.

## What it changes

- **Sending a challenge** needs the other player to be online. So does **accepting** one: the player who made the offer may have left since. The offer stays until it lapses, and can be accepted if they come back in time.
- **A tournament match** is reached by the same check, so a player can press Ready only while the other is online.
- **A draft or a match that has begun changes nothing.** A dropped connection gets no special treatment there ([pvp.md](pvp.md) section 1.3).

The server checks the last signal against its clock each time, whatever the screen shows.

## Kept light

Two small tables, each with one row for each player. The time of the last signal is in one that no screen reads. The other says only online or away, is written only when that changes, and is what the screens read. So a signal never makes anybody's screen load again. While a player is online the server keeps one timer for them, and it marks them away when their signals stop.

| Four players | Signals a day, one small write each | Server timers a day |
|---|---|---|
| Two hours each on screen | About 960 | About 480 |
| All four on screen day and night, the most there can be with one tab each | About 11,500 | About 5,800 |

The first is about 43,000 calls a month and the second about 520,000. The free plan allows 1 million a month.

## Checked for abuse

- **Pretending to be somebody else:** closed. A signal names nobody, so it always counts for whoever is signed in.
- **Leaving the game open to look online:** possible, and harmless. An offer nobody answers lapses after a minute at no cost.
- **Hiding to avoid a challenge:** allowed. Declining one costs nothing either.
