---
date: 2026-12-27
owner: Jason
status: accepted
issues: [#181]
title: Each class is strong against one class and weak against another, in a circle
summary: Thalune beats Emberoth, which beats Briaroth, then Gravorn, Zephyrn, Noctharn and back to Thalune. The strong class deals 15% more damage to the weak one, and the weak class deals 13% less back. It uses the class of the two creatures, not of the skill. A Wanderyn is never strong or weak.
---

## Decision

The six classes make a circle, each strong against the next: **Thalune, Emberoth, Briaroth, Gravorn, Zephyrn, Noctharn, and back to Thalune.**

The advantage works both ways. The strong class deals **15% more** damage to the weak class, and the weak class deals **13% less** damage to the strong class. It uses the class of the attacking creature and the class of the creature being hit, never the class of the skill. A Wanderyn is never strong or weak.

The full rule is in `docs/design/creatures.md` section 1.5. The sizes are starting numbers, to be tuned after playing (#138).

## Why

It makes choosing a team matter and is easy to remember. In rough computer-played fights, the strong class won about 7 in 10 one against one when it worked both ways, which was the goal, and about 6 in 10 when only the strong class gained. The trade-off is that the strong class is helped twice in the same fight, so a team made of only one class can be badly beaten.
