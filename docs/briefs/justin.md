# Brief: Justin, battles and systems

## Finished looks like
- A battle system as plain rules with tests: up to three per side, speed order, the player picks move and target, the server plays the wild side.
- A plain battle screen. Jasper styles it afterwards.
- Capture: a dice roll after a win, with an energy gamble that improves hidden odds.
- Breeding: any two creatures, an energy cost, a hatch timer, inheritance of five genes.
- EX progress from wins against wild creatures.
- Live PvP: challenge, agree a wager, timed turns, skipped turns, forfeit, a win and loss record.
- A tournament the group can start by hand.
- Later, once Jason's creatures exist: encounter tables per region and the first boss.

## Already decided
D-15 to D-19 (battle shape, no automation, wild groups, bosses, capture by roll), D-25 (EX), D-27 (breeding), D-29 (full heal, no items), D-33 to D-36 (live PvP, timer, wagers, tournament), D-44, D-45, D-46 (roles), D-47 (costs go in the economy file), D-48 (plain screens), D-49 (systems adapt to Jason's skills).

Build against placeholder classes and made-up skills. Do not wait for Jason's content.

## Ask them
1. Battle formula: how do stats and a skill turn into damage?
2. How are speed ties broken, and does turn order change during a fight?
3. How does the server choose moves and targets for wild creatures?
4. Capture: how does capture difficulty become a die threshold, and how much does each unit of extra energy help?
5. Breeding: how do five genes pass from two parents? Per slot, a coin flip between the parents, or something richer?
6. Hidden genes that can surface in offspring, as in Axie, or not?
7. Mutation: how often, and to what?
8. What limits breeding: a count per creature, a rising cost, a cooldown, or only energy?
9. How long is the hatch timer, and can anything shorten it?
10. EX: how many points per win, how is the gene chosen, and how is progress scaled so farming weak encounters is not the best route?
11. PvP: how long is a turn, how many skips before a forfeit, how long may a player be disconnected?
12. Tournament: what format? Round robin among four, then a final?
13. With Jason: the 2-2-1 tie-break.
14. With Kristian: the handshake between the map and the battle system.

Every energy cost goes into Jasper's economy file and must be less than one day's maximum energy.

## First tasks
1. Answer questions 1 to 3 and build the battle rules with tests, using placeholder creatures.
2. Agree question 14 with Kristian.
3. Design capture (question 4).
4. Design breeding (questions 5 to 9).
