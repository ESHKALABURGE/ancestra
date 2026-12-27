---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#56]
title: Breeding: five breeds per creature, five nests, and a hatch timer of one to three days
summary: A creature can breed five times. Mutation chance rises with the parents' breed count as well as with low purity. A player has five nests. An egg hatches in 24 to 72 hours, longer the rarer the parents' genes. Creatures can be released for nothing. Full rules in docs/design/breeding-ex.md section 3.
---

## Decision

Each creature can be a parent five times in its life; the count is saved and shown. The mutation chance of `D-64` gains a second input: it rises the more the two parents have already bred, on top of rising for less pure parents. A player has five nests, each holding one egg, and can breed whenever one is free. An egg hatches after 24 to 72 real hours, longer the rarer the two parents' genes, with the time shown before paying; nothing shortens it. A player can release a creature for nothing in return, but not their last one. Breeding costs energy, and the amount is set in the economy file with every other price (#37).

Full rules: `docs/design/breeding-ex.md` section 3. This adds to `D-64` and replaces none of it.

## Why

A cap stops one perfect pair being bred for ever, as in the games this is modelled on, and the rising mutation chance makes a creature's later offspring less predictable. Five nests keep breeding from being a once-a-day chore, and a longer wait for rare parents keeps rare genes from spreading too fast. Every number is a setting.
