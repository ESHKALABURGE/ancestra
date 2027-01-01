# Live PvP

**Owner:** Justin. This note holds the locked design for live matches between players. Decisions are logged in `DECISIONS.md`; this file holds the detail.

Already fixed by the group: PvP is live, with both players online (`D-33`). A turn that times out is skipped, and repeated skips or a long disconnect forfeit (`D-34`). There is no entry cost; both players agree an energy wager, capped per match and per day, and winnings expire at the daily reset (`D-35`).

A PvP match uses the same battle rules as a wild fight (`docs/design/battle.md`). Only what differs is written here. The wager caps themselves are Jasper's and are agreed in #62.

## 1. Timers, skips and reconnects (`D-72`, settles #60)

### 1.1 The turn timer

- Each creature's turn has **30 seconds**. The timer starts when that turn begins. It is one setting.
- **The first turn's timer starts 1.9 seconds later,** when both players have seen who goes first (`docs/design/battle.md` section 1.5). Nobody loses time to that sign, and a player who skips it may move at once.
- If it runs out, that creature's turn is skipped (`D-34`). A skipped turn counts as a turn taken for the turn-order guardrail (`docs/design/battle.md` section 1.2). The creature gains its normal 2 mana, but not the 2 more that Rest gives.

### 1.2 Forfeiting

- **Three of a player's turns in a row timing out forfeits the match.** The count is per player, across all their creatures.
- One real move sets the count back to zero.
- A player may also forfeit on purpose at any time. The screen asks "are you sure" first, as it does before leaving a draft or conceding a tournament match.
- A forfeit is a loss. The other player wins and takes the wager.
- If both players are away, whoever reaches three skips first forfeits.
- **A player who cannot bring a full team forfeits,** in every kind of match.
- **If both players forfeit at the same moment, nobody wins.** Each of them has a loss, and each gets their own wager back.

### 1.3 Dropped connections

A disconnect gets no special treatment. The match lives on the server and its timers keep running.

- A player who drops can rejoin at any time and carries on from the current state.
- If they do not return, their turns time out and the rule in 1.2 ends the match.
- There is no pause and no extra time (`D-34` puts extra-time requests after version 1).

### 1.4 Checked for abuse

- **Stalling.** The most a player can take is 30 seconds a turn. Using the whole timer every turn is allowed.
- **Dropping the connection to dodge a loss.** It ends in a forfeit, which is a loss and pays the wager.
- **Skipping on purpose to manipulate turn order.** A skip only costs the skipper a turn, and resting on purpose gives more mana.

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
- **Both players see every creature the other can still pick**, and every pick: its class, its stats and its skill cards. A skill you have not met stays a "?". In 1v1 the other player's list does not change when they have picked, so it does not give the pick away.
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
| Banning an opponent's creature | More than version 1 needs. |
| Pausing for a dropped connection | The timers already forgive about a minute and a half. |

## 3. The tournament (settles #64)

Already fixed by the group: version 1 has a tournament that is started by hand when the group chooses, and is never scheduled (`D-36`). It is the point the whole game leads to (`D-01`).

### 3.1 The format: everyone plays everyone, then a final

- A tournament has **two to four entrants**.
- **Group stage:** each entrant plays every other entrant once. Four entrants play six matches; three play three.
- **Final:** the top two play one more match for the title. With two entrants there is only the final.
- A win is worth one point.
- The final is a single match. That is one setting; best of three is the obvious later change.

### 3.2 Starting one

- Any player can open a tournament. They name the **size** (1v1, 2v2 or 3v3), which is used for every match.
- The other players join. A player can only join if they own enough creatures for that size. The player who opened it starts it once at least one other player has joined. That player cannot leave it, only cancel it.
- Only one tournament runs at a time.
- A tournament can be cancelled when more than half of its entrants agree. With only two entrants, either one can cancel it. A cancelled tournament has no champion.

### 3.3 Playing the matches

- A tournament match is an ordinary live match: the same battle rules, timers, draft and forfeits as sections 1 and 2. **It starts when both of its players have pressed Ready on the tournament screen, within a minute of each other** (the same minute a challenge waits for its answer). One player alone can never start it, so nobody can win because the other was away and missed a pick.
- **There is no energy wager.** Energy resets every day and a tournament runs over several, so a prize pool could not be held.
- There is no deadline for a match. A player may concede a match that has not been played; it counts as a forfeit, in the tournament and on both players' ordinary win and loss record.
- Teams are drafted fresh for every match (section 2), from whatever each player owns at that moment. Players can go on capturing and breeding while a tournament runs.
- A player who cannot field a full team when a match starts, for example after releasing creatures, forfeits that match.
- If nobody wins a match because both players forfeit at the same moment, a group match gives neither a point and is not played again. A match of the final is played again.
- A tournament match also counts on both players' ordinary win and loss record.

### 3.4 Standings and ties

Players are ranked by points. Ties are broken in this order:

1. If exactly two players are tied, the result of the match between them.
2. **Knockout difference** across the group stage: creatures knocked out, minus own creatures knocked out. A forfeit counts as losing every creature.
3. A coin flip by the server, shown to everyone.

### 3.5 After the tournament

- The champion is recorded. Past tournaments, with their final standings, are kept for good.
- There is no prize in energy, EX or creatures. How the title is shown is Jasper's.

### 3.6 Checked for abuse

- **Losing on purpose to choose a final opponent.** Possible. Accepted among four relatives.
- **One player never plays, and the tournament hangs.** The other entrants can cancel it (section 3.2), or wait. There is no clock (`D-36`).
- **Padding a record.** A tournament match has no wager and gives no EX (`D-25`).
- **Double counting and judgement calls:** none. The server works out the standings.
- **Is it more than version 1 needs.** It reuses live matches as they are. The new parts are a list of entrants, a table of results and a tie ladder.

### 3.7 Left out of version 1

| Left out | Why |
|---|---|
| A knockout bracket | With four players, two of them would play only one match. |
| A best-of-three final | One setting; easy to add once ordinary matches work. |
| A prize pool | Energy cannot be held across days. |
| Seeding, and locked teams for the whole tournament | More rules than four players need. |
| Watching other players' matches live | A screen of its own. |
| Scheduled seasons | Outside version 1. |
