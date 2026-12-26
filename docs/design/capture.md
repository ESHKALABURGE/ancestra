# Capture (`docs/design/capture.md`)

**Owner:** Justin. This note holds the design of the capture roll and the energy gamble.

> **Draft, not decided.** Written overnight by Justin's AI as a starting point for #53. Justin chooses in the morning. Nothing here is final and nothing should be built on it yet. One part also waits on Jason: what makes a creature harder to capture (#47).

Already fixed by the group: after a win, each wild creature that can be captured gets a dice roll against its capture difficulty; the player may spend extra energy to improve the odds; the numbers are hidden; there are no capture items (`D-19`). A boss cannot be captured, its escorts can (`D-63`). A captured creature arrives with no EX (`D-65`).

## 1. The capture step

- After a **win**, the player is shown each defeated wild creature that can be captured.
- For each one the player chooses: **try**, **try with a boost**, or **leave it**. Trying costs nothing. A boost costs energy (section 3).
- Each creature gets **one roll**. There is no second try on the same creature.
- A captured creature joins the collection fully healed and with no EX. Its parts count as discovered from then on (`D-75`).
- Every roll uses the battle's own seeded randomness (`docs/design/battle.md` section 2.2), so closing the app cannot change a result.
- A capture step left unfinished waits for the player, like an interrupted fight. At the player's daily reset any creature not yet rolled for is left behind. The win and its EX progress stand.

## 2. From difficulty to a chance

- Every wild creature has a **capture difficulty**. What decides it is Jason's (#47) and is not settled. This draft assumes his rule gives each creature one of a few named levels.
- Justin keeps one table: a **base chance** for each level. Every entry is a setting.
- The server draws a number; the capture succeeds if the number is under the chance.
- Boss escorts use the same table as any other wild creature (`D-63`).

Illustration only, since the levels are Jason's: easy 60%, normal 40%, hard 25%, very hard 10%.

## 3. The energy gamble

- Before a roll, the player may add **up to three boosts** to that creature.
- Each boost closes a set share of the gap between the current chance and a **ceiling**. The ceiling is below 100%, so no amount of energy makes a capture certain.
- Each boost has its own price in energy, and each one costs more than the last.
- The energy is spent whether or not the capture succeeds. That is the gamble.
- Boosts are bought for one creature at a time. In a group of three the player decides where the energy goes.

Illustration only: with a ceiling of 90% and each boost closing a quarter of the gap, a hard creature goes from 25% to 41%, then 53%, then 62%.

## 4. What the player is shown

The numbers stay hidden (`D-19`). The player sees **one word** for the current chance, from four: **Slim, Fair, Good, Strong**.

- The word is worked out on the server. The browser is never sent the number.
- The word updates as boosts are added, before the player pays, so they can see whether a boost moves it.
- Which chances each word covers is a setting. How the words look is Jasper's.

## 5. Bad-luck protection

- When a roll **that had at least one boost** fails, the player's later rolls get a small hidden bonus. Up to three such steps can build up.
- **Any successful capture clears them.**
- A failed roll with no boost adds nothing.
- The bonus never lifts a chance above the ceiling. It is not energy, so it is not cleared at the daily reset.

It exists so that spending a real share of a day's energy and missing is not a dead loss.

## 6. A new player's first captures

A player's first two capture rolls in the starting region always succeed, with no boost offered (`docs/design/battle.md` section 7, also a draft).

## 7. Costs proposed for the economy file

Justin proposes; Jasper sets them in `content/economy.json` (`D-47`). Against the benchmark of 100 energy for a typical active day (`D-59`):

| Setting | Proposal |
|---|---|
| First boost | 5 energy |
| Second boost | 10 energy |
| Third boost | 15 energy |

All three together cost 30, well under one day's energy (`D-10`).

## 8. Checked for abuse

- **Closing the app to re-roll.** Closed: the roll comes from the battle's seed.
- **Pouring leftover energy into boosts before the reset.** Intended. That is what the gamble is for (`D-19`).
- **Building up bad-luck protection on easy creatures, then using it on a rare one.** It only builds from boosted rolls that fail, which costs energy each time, and the first capture that succeeds clears it. Easy creatures mostly succeed.
- **Reading the odds out of the browser.** Closed: only the word is sent.
- **Buying a certain capture.** Closed by the ceiling.
- **Padding, double counting, judgement calls:** none. Capture gives no XP, energy or EX, and the server does every roll.
- **Is it more than version 1 needs.** One table, three prices, four words, and one small number saved per player.

## 9. Left out of version 1

| Left out | Why |
|---|---|
| Showing the exact percentage | The group chose hidden numbers (`D-19`). |
| Capture items | `D-19`, and items are outside version 1. |
| A second roll on the same creature | One roll keeps the gamble real. |
| A certain capture after a set number of misses | It would turn a rare escort into a matter of waiting. |

## 10. What this needs from the others

- **Jason:** the capture difficulty of each wild creature as one of a few named levels (#47).
- **Jasper:** the three boost prices, and how the capture step and the four words look.
- **Kristian:** two small numbers saved per player, the bad-luck steps and the count of first captures used. That is new saved data, so it goes through the shared data shapes (#33).
