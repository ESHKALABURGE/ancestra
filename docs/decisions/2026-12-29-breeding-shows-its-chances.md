---
date: 2026-12-29
owner: Justin
status: proposed
issues: [#507]
title: Before breeding, a player can see what the egg could get and how likely that is
summary: After picking two creatures, a player can open "What could hatch" and see for every part what the egg could get, in pictures with whole percents, how likely a mutation is, and which class and purity it could have. A skill the player has not discovered stays a question mark. Until now only one word, Low, Medium or High, was shown.
---

## Decision

- **The chances are shown as whole percents**, for each part and for the class of the egg. The page itself keeps the one word for the mutation chance, and the percents are behind one button.
- **They come from the same rules that breed the egg.** Nothing about an egg that already exists is ever sent.
- **What a mutation could bring is one number for each part.** The skills the player has discovered are shown as pictures, everything else as one "?". How many skills that is, or whether one of them is rare, is never said.
- **Catching stays hidden** (`D-19`): there it is still one word.

Full rules: `docs/design/breeding-ex.md` section 3.2.

## Why

The parents are visible, so half of this could be worked out by hand already. Seeing it at once makes picking a pair a real choice instead of a guess. The price is that breeding keeps a little less of its mystery.
