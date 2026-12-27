---
date: 2026-12-27
owner: Jason
status: accepted
issues: [#18]
title: Five creature stats, one bonus per class that grows with purity, and a lowest Speed
summary: Every creature has Health, Attack, Defense, Speed and Luck. Each class has one bonus - Emberoth Attack, Gravorn Defense, Thalune healing its team from the damage it deals, Zephyrn Speed, Noctharn Luck, Briaroth Health - and it grows evenly at 3, 4 and 5 matching parts. A Wanderyn has none. Speed can never drop below half of a creature's normal Speed.
---

## Decision

Every creature has five stats: **Health, Attack, Defense, Speed and Luck**. Luck is the chance of a lucky hit, which does one and a half times normal damage; without a bonus it is 1 hit in 10.

Each class has one bonus: Emberoth Attack, Gravorn Defense, Thalune heals its most hurt teammate (itself included) for a share of the damage it deals, Zephyrn Speed, Noctharn Luck, Briaroth Health. With 3 matching parts a creature gets half the bonus, with 4 the full bonus, and with 5 one and a half times. A Wanderyn gets none.

No effect can push a creature below half of its own normal Speed.

The sizes are in `docs/design/creatures.md` section 3. They are starting numbers, to be tuned after playing.

## Why

One clear bonus makes each class easy to remember, and even steps reward breeding a pure creature without making it unbeatable. Luck adds exciting moments, at the cost of some losses to chance and one more number to balance.
