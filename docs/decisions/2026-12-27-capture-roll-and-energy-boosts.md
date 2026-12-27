---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#53]
title: Capture is one roll per creature, with up to three energy boosts and a one-word hint
summary: After a win each capturable creature gets one roll. Up to three boosts, each dearer than the last, close part of the gap to a ceiling below 100%. The player sees one word (Slim, Fair, Good, Strong). No bad-luck protection. Each encounter table has a capture modifier. Full rules in docs/design/capture.md.
---

## Decision

After a win, each wild creature that can be captured gets one roll. Its chance comes from a base chance for its difficulty level (the levels are Jason's, #47), moved by a capture modifier on the encounter table it was met through. Before the roll the player may buy up to three boosts for that creature; each closes a share of the gap to a ceiling below 100% and each costs more than the last, and the energy is spent whether or not the capture lands. The player sees one word for the chance (Slim, Fair, Good or Strong), never the number. There is no bad-luck protection. In version 1 the capture modifier is used only to make the starting maps easier.

Full rules: `docs/design/capture.md`. The three boost prices are set in the economy file with every other price (#37).

## Why

It keeps capture a real gamble that energy can tilt but never buy outright, with three clear steps and one word to read. Leaving out bad-luck protection saves a number per player; it is looked at again after the playtests. The capture modifier gives new players an easier start without a special rule for them.
