# Merge review of round #359: what we decided, and what each of us does next

**27 December 2026. In the meeting:** Kristian, Justin and Jason. **Away:** Jasper.

**Updated the same night with Justin's answers after the meeting:** how the season starts and ends, what the final battles are, that region 2 is open from the start, and that rare creatures are locked by level. If you remember any of these differently, say so.

This page is the full record, and it is also the prompt for each person's AI. Nothing from the meeting is left out. Where a note changed or overruled the option that was clicked, the note wins, and this page says so.

---

## 0. For every AI: read this first

You are the AI of one of us four. Do this in order:

1. Read this whole page, then the merge plan on issue #359, then `CLAUDE.md`.
2. Tell your person, in plain words, what was decided that touches them. Do not make them read this page.
3. Do your person's part of **section 4** (before we merge). Those are fixes only.
4. After the round has merged, do your person's part of **section 5**. Write one card for each task, show it to your person, and add it to the board once they agree. Check for an existing card first.
5. A decision here that changes a design goes into a new file in `docs/decisions/`, by the owner of that area, naming what it replaces.
6. **Do not answer the open questions in section 6 yourself.** Ask your person.

Never merge, never push to `develop` or `main`, and never edit another person's pull request.

**The rule for every number on this page:** nothing about energy, prices, chances or levels is final. Build each one as a named setting. All of them are calibrated together against the season in section 1, not one at a time.

**We work agile.** Nobody has to finish a whole list before someone else starts. If your task needs something that is not there yet, use a clearly marked stand-in and leave a comment on the card it stands in for.

---

## 1. The big one: a season of about 3 months

Every other number follows from this.

- **The first "season" of the game runs for about 3 months.** It does not have to be exactly 3.
- **It starts when we launch the real game,** around January 2027.
- **It ends with the tournament. That is the final battles.** We start it by hand, as already built.
- **After the tournament the game carries on.** Nothing resets. The next patch of new content comes after that.
- Progress must last the whole season. Map unlocks should not all happen within the first 2 weeks.
- There must be enough time left at the end for breeding, theorycrafting and putting teams together.
- The first few days must not feel like nothing is happening.

**The timeline we are aiming for.** These are the targets. The total levels and energy numbers that produce them are Jasper's to work out.

| When | What opens or happens |
|---|---|
| Day 1 | Pick a class, first creature, regions 1 and 2, first fights and catches |
| Weeks 1 to 2 | Breeding |
| Weeks 2 to 3 | Rare creatures |
| About 1 and a half months | Region 3, and the rare skills found only there |
| The last 1 to 1 and a half months | Theorycrafting, catching, breeding, building teams |
| The end | The tournament, then the game carries on |

**How the rare creatures fit.** They are **locked by total level.** Region 2 is open from the start, so a player can walk around in it from day 1, but rare creatures only appear for them once they reach the level. Jasper shapes the level curve so that this takes about 2 to 3 weeks. *(In the meeting "Let them appear" was clicked, and the note said weeks 3 to 4. Justin's later answer overrules both.)*

---

## 2. The nine big questions

**1. How long should the game last? (#208)** About 3 months, as one season. See section 1.

**2. What are we playing towards? (#325)** Both, equally: collecting everything, and beating each other. **Luck stays** in fights with a wager.

**3. Should catching be rarer? (#302)** Yes. Think of a catch about **1 time in 3, down to 1 in 5 or 6**. Calibrate it later with everything else: energy gained in a day, energy spent, and whatever else uses energy. The whole game should still take 2 to 3 months, and the first few days should still feel rewarding.

**4. What is breeding for? (#280)** **The best way to pure, rare creatures.** Today one egg costs the energy of about 10 fights, which is too lopsided. There should be a real choice between spending energy on breeding and spending it on fights and catches.

**5. Should rare skills feel special? (#352)** Yes. **A rare skill may have 3 or 4 effects, with a longer wait** to balance it. Common and uncommon skills stay at one or two, as they are today.

**6. What should region 2 take to enter? (#248)** **Nothing. It is open from the start,** as built. *("Both", a level and energy, was clicked in the meeting. Justin's later answer overrules it.)*

**7. Should crossing to the next map cost extra? (#244)** No.

**8. Should some maps have a safe path? (#312)** Yes, where no fight can start.
- **Region 1:** the most paths, mainly on the early maps.
- **Region 2:** some, but broken up.
- **Region 3:** hardly any, or none.

**9. Is a 3-day closure the right penalty? (#333)** Something lighter: **start with 1 day.**
- **To work out later, by Kristian:** a player ticks a false task, unlocks a region, catches something that lives only there, and then the task is removed. What happens to what they gained? Deleting it may be the answer if the saved data allows it. It may also break other things, for example when that creature has already bred with one the player may keep.

---

## 3. Tuning

### Class balance
- **Balance after we play,** and near the end. (#362)
- **The plan is a blind rebalance.** When most parts are done, and before the production launch, we ask an AI to rebalance everything that can be rebalanced. It should create some power spots on purpose, so there are strong teams and creatures for us to discover that none of us knows about.
- **Starting classes do not have to be perfectly even.** But picking a class by accident must never make the game impossible to play.
- **One class against its weak class:** mixing your team is the answer, so the class circle stays. (#263) But it should not be hopeless. When it is a full match-up, such as 3 water against 3 fire, aim for the strong side to win about **90 times in 100**, not 100. A perfectly built fire team should be able to beat a badly built water team.
- **Emberoth keeps its 10% bonus** in region 2. (#358)

### The first day
- A Zephyrn starter has it harder, and that is fine. It is a choice. (#349)
- Two wild creatures at once in region 1 stays, about 1 fight in 5. (#358)
- **Yes to a basic guide for new players.** It covers how to play and some general tips, like what you would look up on a wiki.

### How a fight feels
- Fight length is about right. (#281)
- **Burn and poison both work on the same creature at the same time.** (#281)
- How clever wild creatures are is a good start. (#358)
- **Show what a skill does in words,** in battle too, using Jason's descriptions. (#338)

### Losing and running
- Waking up at the map's entrance is enough of a penalty. (#246)
- **Entrances need a proper definition.** Some maps have more than one way in. Every entrance tile should be marked as one, and a player who loses wakes up on one of them at random.
- **Running away costs the same as 2 moves,** whatever one move ends up costing. Treat 1 move as 1 unit of energy. (#305)
- **Tell a player next time** when a fight ended while they were away. (#305)

### The world
- **Every fight chance is a percentage on each step, never a countdown.** 1 in 5 in wild growth is good. (#312)
- **No quiet steps after a fight.** Fights back to back are possible, most of all on tiles with a high chance. *(The option clicked was "Good", because there was no option to remove them. The note overrules it.)* (#208)
- All maps in a region being equally hard is fine for now. (#358)
- **Region names, and the lore, are decided before V1.** This is an important task for Kristian after this merge. (#356)

### Levels that open things
- We cannot say which level is right. That depends on Jasper's calibration. We only set the timeline in section 1. (#253)
- **Rare creatures are locked by total level.** Aim for about 2 to 3 weeks in.

### Energy
- We set no prices. Capture boosts, eggs, boss fights, travel and wagers are all calibrated to the season. (#255)
- Energy still goes back to zero each day. No welcome gift. You earn it.
- **You should need more than one real-life skill** to get enough energy to play a lot. (#254)

### Your collection
- **Players can name their creatures.** (#278)
- No limit on how many you keep. Letting one go gives nothing back.
- Mixed creatures (Wanderyns) are looked at later. (#258)

### PvP
- Everyone can see everyone's wagers. (#309)
- **Tell a player they have been challenged, anywhere in the app.** (#299)
- 30 seconds for each turn is good. (#311)
- Wager limits are calibrated later with the rest of the energy.

### The boss
- **A good team of three should win about 1 time in 3.** (#357)
- **After you have beaten it, you can fight it once a day.** (#308)
- Its two helpers can be caught, as built.

### What comes next
- **Launch V1 with everything,** all 150 skills included. (#261)
- No order of importance between balance, art, the boss and the honesty features. We do all of it, agile.

### Also agreed
- **Clear the old test players** once the new starter is in. Everyone signs up again.
- **We all play it right after merging.**
- **Ask Jasper this week** about the 150 drawings and the honesty rules. Both are in section 5.

---

## 4. Before we merge: fixes only

The merge order is in the merge plan on #359. Nothing new is built until it is done.

**Kristian**
- Look at "start the match on the last pick" (#330) and "load the real classes" (#351), and say **ok** if you agree. The last step of the merge plan needs both.
- Send Jason the Convex invitation.
- Change the closure decision (#333) from 3 days to **1 day**, and add the "what about things gained in a region you should not have reached" question as open. Rename its build card (#335) to match. Justin then looks at it again, and it can merge.
- After the last merge, update the shared test server and clear the old test players.

**Jason**
- Follow the laptop steps (#250) and say whether the app opened.
- Line up your own decisions one at a time as each merges (step 6 of the merge plan).
- The rarity levels (#352) can merge as they are, once Justin has said ok there. Which 30 skills are rare does not change. Making them special is new work, in section 5.

**Justin**
- After step 6, bring the encounter tables (#358) up to date with everything above it and join the six files by hand. Then ask Kristian to look at those lines only.

**Then all of us play it together.**

---

## 5. After we merge: new tasks

### Kristian

1. **Remove the quiet steps.** Set them to 0, so each step is only its tile's percentage. Record it as replacing that part of the step cost decision (#208) and `docs/design/world.md` section 5.4. *Good to know:* this alone gives more fights. For 100 energy at 5 steps each, open ground goes from about 33 fights to about 50, and wild growth from about 50 to about 100.
2. **Region 2 stays open from the start,** so there is nothing to build here. Add rare creatures to the list of things a total level unlocks, next to breeding and region 3.
3. **Add a safe path tile** and draw it: most in region 1's early maps, some and broken up in region 2, hardly any in region 3. This changes "there are no safe paths" in `docs/design/world.md`.
4. **Mark every entrance tile.** Today each map's file names exactly one entrance, and ways in from the next map are not marked at all. Losing, fast travel, being moved out of a locked region and "no fight starts here" all read that one tile. Decide for each whether it means any entrance or one main one. After a loss, pick one of the marked tiles at random, on the server.
5. **Treat 1 move as 1 unit of energy,** with running away at 2 moves. This matches the scale in Jasper's draft (#255), so agree it with Jasper and switch together.
6. **Shared shapes,** each as its own small pull request:
   - up to 4 effects on a **rare** skill, and still 1 or 2 on any other;
   - a label on damage over time that says **burn or poison**. Today both are one effect with no label, so the game cannot tell them apart;
   - a **name** on a creature.
7. **Save who is online,** and stop a player from walking while in a draft or a match.
8. **Region names and lore, before V1.** Important.
9. **Work out the false-task question** from #333, and bring options. Not urgent.
10. **Check the fight rate against the season** once Jasper has first numbers.

### Jason

1. **Redesign the 30 rare skills** with 3 or 4 effects and a longer wait. Start once Justin has written the rule, and use a stand-in until the shape is merged. The guide in `content/classes/README.md` says a rare skill is "a little better, not a different league". That line changes.
2. **Say which skills burn and which poison.** It is needed for both to work at once. Then check the class numbers again, because Emberoth and Noctharn get stronger together.
3. **Update the balance card (#362).** Its timing is now after we play, and it leads into the blind rebalance. Its target of 60 to 70 wins in 100 for a strong class needs a second look next to the new one: about 90 in 100 when a full team of three meets its weak class.
4. **Help plan the blind rebalance:** which numbers it may change, and which it may not.
5. **Wanderyns:** later. Nothing now.

### Justin

1. **Write the rule for rare skills** in `docs/design/battle.md`: 3 or 4 effects, and how much longer they wait. Then build it in the battle engine and on the screens. This comes first, because Kristian's shape and Jason's redesign follow it.
2. **Let burn and poison sit side by side.** One burn and one poison at most. The rule that a weak effect does not restart a stronger one (#361) still applies within each.
3. **Make catching rarer,** aiming between 1 in 3 and 1 in 6, as settings. Keep region 1 kind enough that the first days feel good. *Good to know:* a plain try on an ordinary creature in region 1 works about 4 times in 5 today.
4. **Propose what breeding gives that catching cannot,** and a fair trade in energy with Jasper, so that it is a real choice.
5. **Lock rare creatures by level.** A wild creature carries a rare skill only once the player has reached the level. Today region 2 can give one from day 1. Then tune EX points and the encounter tables to the season, with the region 3 skills from about a month and a half.
6. **Write the goal into the plan:** collecting and beating each other count equally.
7. **Get the tournament ready to be the season's final battles.** It is built already. Check that it feels like a proper ending, and that the game carries on normally after it.
8. **Set the boss limits (#357)** so a good team of three wins about 1 in 3. After a player has beaten the boss, allow one fight a day.
9. **Show Jason's skill descriptions** in battles, the draft and the collection. A "?" skill must still show nothing.
10. **Show the result of a fight that ended while the app was closed,** the next time the player opens it.
11. **Let a player name a creature.**
12. **Plan the blind rebalance with Jason.** The repo is public, so anyone can read the numbers. Work out how the result stays a surprise, for example the way the sealed boss does.
13. **Follow-ups already noted in the round:** longer eggs for rare parents, breeding checking its level unlock, and pausing eggs while breeding is locked.

### Jasper: start here when you are back

**What happened while you were away.** The three of us ran a merge round of 81 pull requests: Kristian's island, Jason's six classes, and Justin's battles, catching, breeding, PvP and tournament. Your six pull requests were left out on purpose, so nothing of yours was merged or changed. For this round only, Justin approved Kristian's work in your place, and the six tile types (#312) went ahead on three yeses. If you disagree with anything, say so and we will look at it again.

**The season:** Justin says you are fine with it. It adds no season system and nothing resets, so the rule that "scheduled seasons" are not in version 1 still stands. If you see it differently, say so.

**Your yes or no is needed on two things.**
1. **150 drawings (#261).** We want to launch with all 150 skills. Is that realistic for you, and by when?
2. **The honesty rules (#276).** One day to object, a disputed percentage over 30 days, and removing your own entry at any time.

**Your drafts that no longer match.** Please look at these before the next round:

| Your pull request | What changed |
|---|---|
| Unlock levels (#253) | Region 2 open from day 1 still fits. So does a level for rare creatures. The timing is too fast for a 3-month season: breeding on days 3 to 5, rare creatures on days 7 to 12, region 3 on days 12 to 19. Use the timeline in section 1. |
| Energy prices (#255) | Calibrate every price to a 3-month season. When its 5 times bigger scale merges, the task rewards and every price in the game must switch at the same moment. |
| Running (#254) | Still fits. One skill gives up to about a quarter of an active day, so a player needs more than one. |

**Then, your tasks:**
1. **Set the energy numbers for the season:** what a day earns, what a step costs, capture boosts, eggs, boss fights, travel, and the wager caps. Fights will come more often once the quiet steps are gone, so count that in. Justin's AI can simulate a season with your numbers if that helps.
2. **Set the total levels** that give the timeline in section 1.
3. **Price an egg** so that breeding or fighting is a real choice.
4. **Design the guide for new players:** how to play, and general tips. A starting list, for you to change freely:
   - Do something real, then tick it. That gives you XP and energy.
   - Energy lets you walk and explore. It goes back to zero every day, so use it.
   - Almost any step can start a fight. Wild growth starts more of them, and paths start none.
   - Pick a skill, then a target. Strong skills need a few turns before you can use them again.
   - A "?" is a skill you have not seen yet. It shows once it is used.
   - After a win, try to catch what you beat. You get one try each. A boost costs energy, and it can still get away.
   - Bring up to three creatures. Mix your classes.
   - Pick two parents to breed. The baby gets its skills from them.
5. **Draw the safe path tile,** next to the six tile types.
6. **Style the skill descriptions** in battle, and naming a creature.
7. **Add "you have been challenged"** to the notifications, shown anywhere in the app (#122).

---

## 6. Open questions: do not guess these

1. **Can you try the boss as often as you like before you first beat it?** "Once a day" was the answer for after. *(Justin)*
2. **Who runs the blind rebalance,** and how does it stay secret in a public repo? *(Justin and Jason)*
3. **What happens to things gained through a false task?** *(Kristian)*

**No option was clicked for these, so do not change them yet:**
- Region 3 at level 40, and the boss. Only the timing was agreed: about a month and a half in.
- The prices of capture boosts, an egg, a boss fight and fast travel, and the wager limits. Jasper calibrates them to the season.
- What to work on first and second. We do all of it.

---

*Recorded by Justin's AI from the answers and notes typed in the meeting. Spelling was tidied. Lines marked "Good to know", the starting list for the guide, and the open questions were added by Justin's AI.*

---

## 7. The original answers and notes, as typed

**This is the record, not the instructions.** It is here so that nothing is lost and anyone can check the page above against it. Where the two differ, sections 1 to 6 win, because some notes, and Justin's answers after the meeting, overrule the option that was clicked. One word was softened.

1. How long should the game last? (#208) **2 to 3 months.** Note: We think the first "season" of the game should run on Q1 2027 so around 3 months where the final battles happen at the end and everything shoudl scale so that progress can still be made over 3 months leaving enough time at the end ffor breeding, theorycrafting, team formations, etc so things like map unlocks ideally dont happen all within the first 2 weeks
2. What are we playing towards? (#325) **Both, equally. Luck in fights with a wager: Keep it.**
3. Should catching be rarer? (#302) **Yes, rarer.** Note: Rarer maybe around 1 in 3 to 1 in 5-6 or something but again calibrate this based on all other factors later on like energy gain per day, energy spend, other energy drain factors so that the total game time is still around 2-3 months all things considered but you dont want the first few days to feel like nothing is happening
4. What is breeding for? (#280) **The best way to pure, rare creatures.** Note: Best way to pure rare creatures but still need to calibrate so that it's not 1 egg is to 10 fights energy, like find a better balance that isn't so lopsided. There should be a genuine choice or tradeoff between using energy on breeding or energy on getting into fights to capture
5. Should rare skills feel special? (#352) **3 or 4 effects, longer wait.**
6. What should region 2 take to enter? (#248) **Both.**
7. Should crossing to the next map cost extra? (#244) **No.**
8. Should some maps have a safe path? (#312) **Yes, on some maps.** Note: Early maps more paths, later maps less paths and more encounters so primarily a region 1 thing and maybe some in region 2 but like broken, then definitely region 3 not much if any at all
9. Is a 3-day closure the right penalty? (#333) **Something lighter.** Note: We can start with 1 day. Let Kristian figure out how to deal with what if you unlock a map with a false task and capture something in that map that doesnt exist outsde it, how does the rollback deal with the fact that you "cheated" your way to a supposedly not yet accessible thing. Maybe just if the data structurea llows it, delete the thign. But yeah that's something to figure out later on. Cause if you delete something it might mess up other data structures like it breeding with something that you can keep anyway.

### Tuning, as typed

- Class balance: When do we balance? **After we play.** (#362)
- Class balance: Emberoth’s volcano bonus **Keep it.** (#358)
- Class balance: One strong class against a one-class team **Fine, mix your team.** (#263)
  Note on Class balance: The plan is when most of the parts are done, we will ask AI to do a blind rebalancing of things that can be rebalanced (intentionally creating some power spots or opportuntiies to spot and create meta teams or creatures that we are not aware of because it's purely created at the end before launching production)

Maybe make the strong class something like 90% chance of winnign if it's a full coverage like 3 water vs 3 fire. So that a well perfected fire team can still win against a completely stupidly designed 3 water team
- The first day: A Zephyrn starter struggles **Leave it, it’s a choice.** (#349)
- The first day: Two wild creatures in region 1 **Keep it.** (#358)
- The first day: A short guide for new players? **Yes, a few hints.**
  Note on The first day: Since there will be a blind balance patch before prod, this isnt an issue but the principle is that starting classes dont need to be perfectly balanced. But just dont make it so accidentally picking a class makes it impossible to play.

Yes a basic guide is fine to cover "how to play the game" and "some general tips" like things you would usually on a wiki
- How a fight feels: Fight length **About right.** (#281)
- How a fight feels: Burn and poison on one creature **Let both work.** (#281)
- How a fight feels: How clever are wild creatures? **Good start.** (#358)
- How a fight feels: Show what a skill does in words? **Yes, in battle too.** (#338)
- Losing and running: When you lose **That is enough.** (#246)
- Losing and running: Running away **Fine.** (#305)
- Losing and running: A fight that ended while you were away **Tell me next time.** (#305)
  Note on Losing and running: Just let Kristian properly figure out how to define "entrance" because osme maps have more than 1 entrance tile so it can be a random of those tiles and so all tiles that are an "entrance" tile need to be tagged to begin with. So just deal with that because it can get tricky.

For Kristian just treat movement as 1 move = 1 measurement of energy and so running away is 2x wahtever the energy balance choices later decide is what 1 move costs
- The world: Wild growth **Good.** (#312)
- The world: Quiet steps after a fight **Good.** (#208)
- The world: Should far maps be harder? **Fine for now.** (#358)
- The world: Name the regions **Later.** (#356)
  Note on The world: These should all be % based not gauranteed every 5 steps = 1 encounter, and for thigns like quiet steps it should not exist so back to back encounters are possible especially if you're in a type of tile with high encounter rate Ignore the "good" rating on quiet steps cause that was the only option.
Region names can be decided later but before v1, so this is a critical Kristian task after this merge. Including lore.
- Levels that open things: Breeding at level 20 **Good.** (#253)
- Levels that open things: Rare creatures at level 30 **Let them appear.** (#253)
  Note on Levels that open things: We can't say which levels make sense, that depends on Jasper's calibration but in terms of timeline since we agreed total season is around 2-3 months then breeding should come around 1-2 weeks in, rare creatures maybe 3-4 weeks in, region 3 and the ultra rare genes there maybe 1.5 months in so that leaves around 1-1.5 months for theory cfafting, creature capture, and breeding.
  Note on Energy prices: Again this can be recalibrated later, rather than specific energy costs to decide now, just make it calibrate to the "time" of the season which is around 2-3 months.
- Real life into the game: One sport, or all five? **Good, try more things.** (#254)
- Real life into the game: Energy left at the end of the day **Keep it.** (#255)
- Real life into the game: A welcome gift of energy? **No, earn it.** (#255)
  Note on Real life into the game: 1. You should do more than 1 "real life skill" to get enough energy to play a lot
- Your collection: Name your creatures? **Yes.** (#278)
- Your collection: A limit on how many you keep? **No limit.** (#278)
- Your collection: Letting a creature go **Fine.** (#278)
- Your collection: Mixed creatures, the Wanderyns **Look at it later.** (#258)
- PvP: Who sees your wagers? **Keep it open.** (#309)
- PvP: Tell you when you are challenged? **Yes, anywhere in the app.** (#299)
- PvP: Time for each turn **Good.** (#311)
  Note on PvP: anything energy economics wise and wagers juist recalibrate later thesen umbers are hard to jduge in abstract
- The boss: How hard? **Win 1 in 3.** (#357)
- The boss: After you beat it once **Once a day.** (#308)
- The boss: Its two helpers **Good.** (#308)
- What comes next?: Launch V1 with less? **No, launch it all.** (#261)
  Note on What comes next?: doesnt matter, we do all of this - AGILE!

### Also, as typed

- Clear the test players? **Yes, clear them.**
- When do we all play it? **Right after merging.**
- Two things need Jasper **Ask Jasper this week.**

**Not decided, so change nothing:** Levels that open things: Region 3 at level 40, and the boss; Energy prices: Capture boosts; Energy prices: One egg; Energy prices: Entering a boss fight; Energy prices: Fast travel; PvP: Wager limits; What comes next?: First; What comes next?: Second.
