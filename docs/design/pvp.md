# Live PvP

**Owner:** Justin. This note holds the locked design for live matches between players. Decisions are logged in `DECISIONS.md`; this file holds the detail.

Already fixed by the group: PvP is live, with both players online (`D-33`). A turn that times out is skipped, and repeated skips or a long disconnect forfeit (`D-34`). There is no entry cost; both players agree an energy wager, capped per match and per day, and winnings expire at the daily reset (`D-35`).

A PvP match uses the same battle rules as a wild fight (`docs/design/battle.md`). Only what differs is written here. The wager caps themselves are Jasper's and are agreed in #62.

## 1. Timers, skips and reconnects (`D-72`, settles #60)

### 1.1 The turn timer

- Each creature's turn has **30 seconds**. The timer starts when that turn begins. It is one setting.
- If it runs out, that creature's turn is skipped (`D-34`). A skipped turn counts as a turn taken for the turn-order guardrail (`docs/design/battle.md` section 1.2).

### 1.2 Forfeiting

- **Three of a player's turns in a row timing out forfeits the match.** The count is per player, across all their creatures.
- One real move sets the count back to zero.
- A player may also forfeit on purpose at any time.
- A forfeit is a loss. The other player wins and takes the wager.
- If both players are away, whoever reaches three skips first forfeits.

### 1.3 Dropped connections

A disconnect gets no special treatment. The match lives on the server and its timers keep running.

- A player who drops can rejoin at any time and carries on from the current state.
- If they do not return, their turns time out and the rule in 1.2 ends the match.
- There is no pause and no extra time (`D-34` puts extra-time requests after version 1).

### 1.4 Checked for abuse

- **Stalling.** The most a player can take is 30 seconds a turn. Using the whole timer every turn is allowed.
- **Dropping the connection to dodge a loss.** It ends in a forfeit, which is a loss and pays the wager.
- **Skipping on purpose to manipulate turn order.** A skip only costs the skipper a turn.

### 1.5 Expected to be tuned after playing

The 30 seconds, and the count of three.

## 2. Challenges, wagers and the draft (`D-73`, settles #61)

### 2.1 Who can be challenged

Any other player who is **online** and **not already** in a fight, a draft or another challenge. A player has at most one challenge open at a time.

### 2.2 The challenge

A challenge names two things:

- **The size:** 1v1, 2v2 or 3v3. Both players bring exactly that many creatures. A size can only be offered if both players own enough creatures.
- **A wager** in energy. Zero is always allowed.

A wager can never be more than the per-match cap, either player's energy at that moment, or what either player has left of the daily cap (`D-35`, #62).

### 2.3 Answering

The challenged player may:

- **accept,**
- **decline,** or
- **counter** with a different wager.

A counter goes back to the other player, who has the same three choices, and so on until someone accepts or declines.

- Only the wager can be countered. The size stays as first offered.
- An offer with no answer after **60 seconds** lapses.
- Declining or letting an offer lapse has no penalty and leaves no record.

### 2.4 When a challenge is accepted

Both wagers are **held** at once, so that energy cannot be spent elsewhere. From this moment leaving is a forfeit.

### 2.5 The draft

Each player picks from their own creatures. The server flips a coin to decide who is player A, and shows the result to both.

| Size | Pick order |
|---|---|
| 1v1 | Both pick in secret at the same time. The two creatures are revealed together. |
| 2v2 | A, B, B, A |
| 3v3 | A, B, B, A, A, B |

- Each pick has **60 seconds**. In 1v1 both players have the same 60 seconds.
- In 2v2 and 3v3 a pick is shown to the other player as soon as it is made.
- A player sees only the creatures the other has picked, never their whole collection.
- **Missing a pick, or leaving during the draft, is a forfeit.** No pick is ever made for a player (`D-16`).

When the last pick is made the match begins.

### 2.6 After the match

- The winner receives both wagers when the match ends. Like all energy, winnings expire at the winner's own next daily reset (`D-35`, `D-78`).
- Each player has their own reset time (`D-78`). There is no special rule for matches that cross a reset: the basic rules apply.
- Every finished match, forfeits and zero-wager matches included, counts on both players' win and loss record.
- PvP gives no EX (`D-25`) and no capture. Creatures heal fully afterwards (`D-29`).

### 2.7 Checked for abuse

- **Wagering leftover energy just before your own reset.** With personal reset times, energy that is about to expire can be staked against energy that is not. Known and accepted for version 1 (Justin, 27 December). The wager caps (#62) limit how much is at stake, and it can be closed later with one setting that blocks wagers shortly before a player's reset.

- **Seeing the other team, disliking it, and leaving.** Closed: the wager is held on acceptance and leaving during the draft forfeits it.
- **Always picking last.** The coin flip decides who is A, and the snake order gives A the last pick in 2v2 and B the last pick in 3v3.
- **Waiting to be challenged so as to pick second.** Closed: the pick order does not depend on who challenged.
- **Passing energy to another player by losing on purpose.** Limited by the per-match and per-day caps (`D-35`); the numbers are #62.
- **Spending wagered energy during the match.** Closed: it is held.
- **Trading wins to pad a record.** Possible, and accepted: the record is only for bragging. Tournament results are kept separately (#64).
- **Pestering someone with challenges.** One open challenge at a time, and an ignored one lapses after a minute.

### 2.8 Left out of version 1

| Left out | Why |
|---|---|
| Uneven matches (3 against 1) | The challenge names one size for both. |
| Blind picking at every size | A 3v3 picked blind is a guess; a draft makes team choice part of the match. |
| Seeing the other player's whole collection | Keeps surprises for later matches. |
| Banning an opponent's creature | More than version 1 needs. |
| Pausing for a dropped connection | The timers already forgive about a minute and a half. |
