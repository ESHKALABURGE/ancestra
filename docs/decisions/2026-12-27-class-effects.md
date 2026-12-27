---
date: 2026-12-27
owner: Jason
status: accepted
issues: [#195]
title: Each class has one small built-in effect on top of its bonus
summary: Emberoth deals more damage when badly hurt, Gravorn starts with a shield, Thalune sometimes cleanses its team, Zephyrn starts faster, Noctharn sometimes poisons and Briaroth sometimes slows. A Wanderyn has none. Only three kinds of class effect are allowed.
---

## Decision

Each of the six classes has one built-in effect as well as its class bonus. It works by itself and is the same size with 3, 4 or 5 matching parts.

- **Emberoth, Flare Up:** deals 20% more damage while below half of its Health.
- **Gravorn, Standing Stones:** starts each battle with a small Shield.
- **Thalune, Clear Water:** its hits have a 20% chance to Cleanse one creature on its team.
- **Zephyrn, Tailwind:** starts each battle 15% faster for a few turns.
- **Noctharn, Venom Touch:** its hits have a 40% chance to add a small poison.
- **Briaroth, Snagging Vines:** its hits have a 50% chance to slow the target by 20%.
- **Wanderyn:** none.

Only three kinds are allowed: more damage while something is true of the creature itself, a chance to add one effect from the menu when it hits, and starting each battle with one effect from the menu on itself. Nothing happens outside the creature's own turn, apart from the start of the battle.

The full rules are in `docs/design/creatures.md` section 3.4. The sizes are starting numbers, to be tuned after playing (#138).

## Why

It gives each class more personality without giving players anything more to press. In rough computer-played team fights the classes stayed as even as before, and the effects added very little to what is on screen. The trade-off is six more things to build, explain and balance, and a Wanderyn falls slightly further behind.
