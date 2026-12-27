---
date: 2026-12-27
owner: Jason
status: accepted
issues: [#25]
replaces: D-22 (only the part giving a class to a creature with two matching parts)
title: A class needs three matching parts; anything less is a Wanderyn
summary: A creature belongs to one of the six classes when at least three of its five parts come from that class. With two or fewer from every class it is a Wanderyn, which stays plain, with no bonus, penalty or effect. A creature's class still sets its bonus, and purity is still the share of matching parts (5 of 5 is 100%).
---

## Decision

- **Three or more** of a creature's five parts from one class: the creature belongs to that class.
- **Two or fewer** from every class: the creature is a **Wanderyn**. That covers the splits 2-2-1, 2-1-1-1 and 1-1-1-1-1.
- A Wanderyn stays plain: no class bonus, no penalty and no effect of its own.

This changes one part of `D-22`, which gave a creature the class most of its five skills belong to: a creature with only two parts from its leading class (2-1-1-1) used to take that class and is now a Wanderyn. The rest of `D-22` stays: the class sets the stat bonus, and purity is the share of matching parts (5 of 5 is 100%).

Full rule in `docs/design/creatures.md` section 1.3.

## Why

Three of five is a true majority, so there is never a tie and the same five parts always give the same class. A plain Wanderyn keeps matching parts worth chasing and adds no new rule to balance. The trade-off is that a mixed creature gets no reward for being mixed.
