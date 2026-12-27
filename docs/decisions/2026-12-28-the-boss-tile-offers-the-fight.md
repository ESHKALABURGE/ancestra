---
date: 2026-12-28
owner: Kristian
status: accepted
issues: [#381]
title: The boss's tile offers the fight, and never forces it
summary: Stepping onto the boss's tile shows the fight and its price. The player presses Fight or walks on for free. While no boss is ready, the tile does nothing.
---

## Decision

- Stepping onto the boss's tile **offers** the fight and says what it costs. The player presses Fight, or walks on and pays nothing.
- A player without enough energy is told so there, before anything starts.
- Pressing Fight opens the fight, charges the price and starts the battle in one step.
- While no boss is ready, the tile is like any other tile: no offer and no error.

The full rules are in [`docs/design/world.md`](../design/world.md) section 2.2.

## Why

A boss fight costs energy on every attempt (`D-63`, `D-81`), so nobody should be pulled into one by a step. A fight that opened before the boss was ready would also leave a player stuck, because nobody can walk on during a fight.
