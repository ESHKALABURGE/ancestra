# Capture (`docs/design/capture.md`)

**Owner:** Justin. This note holds the locked design of the capture roll and the energy gamble (settles #53).

Already fixed by the group: after a win, each wild creature that can be captured gets a dice roll against its capture difficulty; the player may spend extra energy to improve the odds; the numbers are hidden; there are no capture items (`D-19`). A boss cannot be captured, its escorts can (`D-63`). A captured creature arrives with no EX (`D-65`).

## 1. The capture step

- After a **win**, the player is shown each defeated wild creature that can be captured.
- For each one the player chooses: **try**, **try with a boost**, or **leave it**. Trying costs nothing. A boost costs energy (section 3).
- Each creature gets **one roll**. There is no second try on the same creature.
- A captured creature joins the collection fully healed and with no EX. Its parts count as discovered from then on (`D-75`).
- Every roll uses the battle's own seeded randomness (`docs/design/battle.md` section 2.2), so closing the app cannot change a result.
- A capture step left unfinished waits for the player, like an interrupted fight: **they cannot walk on until each creature has been tried or left** (Justin, #344). Leaving the rest asks "are you sure" first, and reopening the app brings them back to it. At the player's daily reset any creature not yet rolled for is left behind. The win and its EX progress stand.

## 2. From difficulty to a chance

- Every wild creature has a **capture difficulty**: one of a few named levels. Which level a creature gets, and how many levels there are, is Jason's rule (#47). This note works with whatever levels he names.
- Justin keeps one table: a **base chance** for each level. Every entry is a setting.
- **Every encounter table has a capture modifier**, set by Justin in `content/encounters/` next to its sharpness and its EX value. It raises or lowers the base chance of every creature met through that table. It is a number of points added to the chance, or taken away: a modifier of plus 20 turns a base chance of 25% into 45%, and a modifier of zero leaves it alone.
- In version 1 the modifier is used only to make the starting maps easier. Every other table leaves it neutral.
- The chance after the modifier never goes above the ceiling in section 3.
- The server draws a number; the capture succeeds if the number is under the chance.
- Boss escorts use the same table of base chances as any other wild creature (`D-63`).

The numbers, checked with a simulated season (#138): easy 35%, normal 25%, hard 17%, very hard 10%. So an ordinary creature is caught about 1 time in 3 and one with two rare parts about 1 time in 6 (`docs/decisions/2026-12-28-catching-is-rarer.md`). On the starting maps, where the modifier is plus 20, an ordinary creature is caught a little over half the time.

## 3. The energy gamble

- Before a roll, the player may add **up to three boosts** to that creature.
- Each boost closes a set share of the gap between the current chance and a **ceiling**. The ceiling is below 100%, so no amount of energy makes a capture certain.
- Each boost has its own price in energy, and each one costs more than the last.
- The energy is spent whether or not the capture succeeds. That is the gamble. So the screen asks "are you sure" before a boosted try. A plain try is free and is not asked about.
- Boosts are bought for one creature at a time. In a group of three the player decides where the energy goes.

With a ceiling of 90% and each boost closing a quarter of the gap, a hard creature goes from 17% to 35%, then 49%, then 59%.

## 4. What the player is shown

The numbers stay hidden (`D-19`). The player sees **one word** for the current chance, from four: **Slim, Fair, Good, Strong**.

- The word is worked out on the server. The browser is never sent the number.
- The word updates as boosts are added, before the player pays, so they can see whether a boost moves it.
- Which chances each word covers is a setting. How the words look is Jasper's.
- A creature that was caught can be added to the team right there with one press, if the team has room. It is never added by itself.

## 5. No bad-luck protection

A failed roll leaves nothing behind. Every roll stands on its own, whatever came before it.

This was chosen for simplicity: nothing extra is saved per player, and the gamble stays a gamble. If the playtests show that a boosted miss feels too harsh, this is the first thing to look at again (#138).

## 6. A new player's first captures

Whether a new player gets special treatment is the first-day decision (#52), and it lives in `docs/design/battle.md`. This note adds nothing for new players. The only tool it offers is the capture modifier in section 2, which is the same for every player on a map.

## 7. What costs energy

Only the boosts. Trying without a boost is free.

There are three prices, one per boost, each higher than the last. The amounts are Justin's, set in the economy file together with every other energy price (#37).

## 8. Checked for abuse

- **Closing the app to re-roll.** Closed: the roll comes from the battle's seed.
- **Pouring leftover energy into boosts before the reset.** Intended. That is what the gamble is for (`D-19`).
- **Spending a large share of a day's energy and missing.** Accepted. It is the gamble, and the ceiling and the prices keep it in proportion.
- **Farming easy captures on the starting maps.** Allowed. What can appear there is set in those maps' encounter tables (#67), and a starting map gives the lowest EX value (`D-65`).
- **Reading the odds out of the browser.** Closed: only the word is sent.
- **Buying a certain capture.** Closed by the ceiling, which the capture modifier cannot lift either.
- **Counting the same thing twice.** A creature's own difficulty and its map's modifier both move the same chance. Keeping the modifier neutral outside the starting maps stops rare creatures being made harder twice.
- **Padding and judgement calls:** none. Capture gives no XP, energy or EX, and the server does every roll.
- **Is it more than version 1 needs.** One table, three prices, four words, and one number on each encounter table. Nothing new is saved per player; one row is saved per wild creature tried (section 10).

## 9. Left out of version 1

| Left out | Why |
|---|---|
| Showing the exact percentage | The group chose hidden numbers (`D-19`). |
| Capture items | `D-19`, and items are outside version 1. |
| A second roll on the same creature | One roll keeps the gamble real. |
| Bad-luck protection | Simpler without it. Looked at again after the playtests. |
| A certain capture after a set number of misses | It would turn a rare escort into a matter of waiting. |
| Captures that always succeed for a new player | The capture modifier on the starting maps does the same job with nothing saved per player. |

## 10. What this needs from the others

- **Jason:** the capture difficulty of each wild creature as one of a few named levels (#47).
- **Jasper:** how the capture step and the four words look. The three boost prices (#37) are Justin's since 28 December.
- **Kristian:** one small table. No capture data is saved per player, but each creature gets one try (section 1), so something has to remember that the try was used. One row is saved per wild creature tried, for that fight: the fight, the player, which creature it was, how many boosts were used, the energy they cost, whether it was caught, the new creature if it was, and when. The chance and the number rolled are never saved.
