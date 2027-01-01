# The Season 1 art

**Jasper's.** All art is Jasper's call, and so is how it gets made. This file says what Season 1 needs, and Season 1 opens when Jasper's side says the art is done.

## What Season 1 needs

This comes from a look at all art, effects and music in the game, not only the creature cards.

### Not secret, can be made any time: 10 pictures

| What | How many | Today |
|---|---|---|
| The real-life skills: Cooking, Golf, Running, Strength, Survival, Tennis | 6 | Stand-ins in `apps/web/src/screens/skillArtPlaceholder/`, only 360 by 270. They show on Tasks, the profile, the feed, the family records and the skill trees |
| The water glass on Tasks, full and empty | 2 | Drawn in code by Justin's AI (`Glass` in `TasksScreen.tsx`, in #608) |
| The card of the plain attack | 1 | `skill-cards/common/plain-attack.png`, in the old small size |
| The world map picture of Underglow | 1 | Blue and purple caves, while the story, the map tiles and the fight there all show lava |

### Secret, once the list is ready: 137 pictures

| What | How many |
|---|---|
| A card for every skill: 48 common, 24 uncommon, 24 rare and 4 ultra | 100 |
| A card for every skill only the boss has: 4 for the boss, 4 for its awakened version | 8 |
| A body part for each rare and ultra skill | 28 |
| The boss itself. The awakened one is the same picture with a light round it | 1 |

### A suggestion from Justin: make water and wind easy to tell apart

Thalune (water) and Zephyrn (wind) look too much alike today. Both are slim figures in blue-green, and even their fight effects have nearly the same colour. Justin would love to know at a glance which one is which, in the bodies, the body parts, the effects and the new cards.

What to change, and how much, is Jasper's call. The body parts sit on fixed points of the body (`docs/design/art-rig.md`), so a new body shape may ask for new parts too.

### Animation and sound

- Every class skill already gets an effect and a sound that fit its class, body part and what it does.
- **The ultra skills have no effect or sound of their own yet.** They belong to no class, so they would get the general ones.
- The boss's own skills borrow those of a class.

### Already there, nothing needed as far as we can see

Apart from Thalune and Zephyrn: the body parts of the common and uncommon skills, the bodies and the effect pictures. Also the 3 fight places, the other 2 world map pictures, the map tiles, the sign-in picture and the 12 pieces of music. If Jasper sees it differently, that is Jasper's call.

**What Justin hopes for:** you look at a card and feel what the skill does. None looks basic, and no two look alike. Some of today's do, such as Dusk Claws and Seed Husk, or Dew Trail and Stream Tail.

## Why now, and what changed

- **The skills come first, and the art is made for them.** Until now a skill had to fit a picture that was already there.
- A creature has **four parts**: crown, arms, mantle and tail. The eyes belong to the body and carry no skill.
- Each class has four skills for each part: two common, one uncommon, one rare. The four **ultra** skills belong to no class.
- On a phone the art now fills the whole card, about twice as wide as today's 280 by 210 pictures. The name and the numbers stand over the bottom of it.

## When

The skills are written in one secret run, so that nobody in the family knows them before they play. **Right after it, a locked list of every secret picture, with what each skill is and does, is ready for Jasper's side.** It is announced on the pull request of this file. Everything after that is Jasper's side, from start to end.

Because nobody may be spoiled, Jasper included, the secret pictures go into the private storage of the game and not on GitHub. `docs/design/season-seed.md` section 4 explains how the secret works.

## Good to know

- This is about art, animation and sound. Screens, layout and rules are finished for Season 1, as far as we know.
- `docs/design/season-seed.md` and the art recipe still describe five parts and 150 skills. Where they differ, this file is newer.
- Four parts, the water glass and the new fight screen come with #608 and #609, which are not merged yet.
- Questions are welcome on the pull request at any time.
