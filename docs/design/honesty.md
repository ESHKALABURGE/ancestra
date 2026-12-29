# Honesty (`docs/design/honesty.md`)

**Owner:** Jason proposes, all four confirm. This note holds the details of the honesty system (settles #119).

Already fixed by the group: everyone sees every ticked task in one shared feed. Any other player can object with a reason, the player who ticked it can reply, and the objector can withdraw. Only the player who ticked a task can remove it (`D-11`). Each profile shows a disputed percentage, which is only for show (`D-12`). New objections and replies appear in the notifications pane (`D-13`).

## 1. Which tasks can be objected to, and for how long

- **Every ticked task** can be objected to: daily, weekly, monthly and quests.
- **From the moment it is ticked until the end of the next day.** The days are those of the player who ticked it, by their own reset time (`D-78`).
- **After that, nobody can start a new objection.** One that is already open stays open. It can still be answered or withdrawn, and the task can still be removed.
- Each of the other three players can have one open objection on the same task.

**Example:** a player's day resets at 4:00 in the morning. They tick a run on Monday evening. The others can object until 4:00 on Wednesday morning.

## 2. How the disputed percentage is counted

**Disputed tasks ÷ all tasks counted, for tasks ticked in the last 30 days**, rounded to the nearest whole number.

| What happened to the task | Counted | Disputed |
|---|---|---|
| Nobody objected | Yes | No |
| It has an open objection, with or without a reply | Yes | Yes |
| Every objection to it was withdrawn | Yes | No |
| Removed while an objection was open | Yes | Yes |
| Removed with no objection open | No | No |

- **A task counts once**, however many players objected to it.
- **The 30 days are the player's own days**, today included. A task stops counting 30 days after it was ticked, even if its objection is still open.
- **With no tasks to count**, the profile shows no percentage instead of 0%.
- **It is only for show.** It never changes XP, energy or what a player can do.

**Example:** in the last 30 days a player ticked 40 tasks. One has an open objection, one was removed while an objection was open, and one had an objection that was withdrawn. Two of the 40 are disputed, so the profile shows **5%**.

## 3. Removing a task

- **The player who ticked a task can remove it at any time**, however old it is. Nobody else can.
- **The feed shows that it was removed** (#121).
- **Changing a tick to a bigger task on the same day is not removing it** (`docs/design/economy.md` section 3.1). It stays the same entry, and an objection to it stays open.
- A removed task cannot be brought back. If its day is not over, the player can tick the same task again. That is a new entry, which can be objected to like any other.

**What removing takes back:**

| | What happens |
|---|---|
| **XP** | All the XP the task gave is taken away |
| **Levels and unlocks** | If that drops the player below an unlock, it switches off until the XP is earned back. Nothing already made is lost (`D-14`, `docs/design/world.md` section 3) |
| **Energy not yet spent** | Taken away at once |
| **Energy already spent** | Owed, and comes off the energy the player earns next (`D-68`, `docs/design/world.md` section 3.3) |
| **Weekly tasks, monthly tasks and quests** | Only XP and the unlocks that depend on it, because they never give energy (`D-52`) |

**Example:** a task gave 20 energy, and the player has 5 of it left. Removing it takes the 5 away, and 15 is owed. The task's XP is taken away too.

**There is one extra penalty**, only when the removal locks the region the player is standing in. The group voted for it, and Kristian decides what it is (`docs/decisions/2026-12-27-penalty-when-removing-a-task-locks-your-region.md`).

**How you hear of it.** A small call tells you when somebody objected to an entry of yours, on any page and after a fight. The bell keeps every objection you have not answered, however old the entry is, and every reply to an objection of yours.

## 4. Checked for abuse

- **Removing a task to hide a dispute:** closed. It still counts as disputed.
- **Ticking, spending, then removing:** closed by owed energy.
- **Removing and ticking again to lose an objection:** the first entry still counts as disputed, and the new one can be objected to.
- **Objecting to everything to annoy someone:** possible, but it only changes a number that is for show, and it fades after 30 days.
- **Waiting out the clock:** possible. A player who does not look at the feed until two days later has missed the chance to object. That is the price of a short limit.

## 5. Not decided here

- The penalty when a removal locks the player's region (Kristian).
- How the feed, the objection screens and the profile look (Jasper).
- The one-day limit and the 30 days should be settings, so they can change after playing (#138).
