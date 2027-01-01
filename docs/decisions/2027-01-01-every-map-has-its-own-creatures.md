---
date: 2027-01-01
owner: Justin
status: accepted
issues: [#605]
replaces: 2026-12-27-encounter-tables.md (only that a region has the same creatures on all its maps)
title: Every map is home to two classes, with skills of its own
summary: Each map of a region is home to two classes, and the world map says which. Most creatures there are of those classes, and each map has its own common, uncommon and rare skills that turn up there much more often than elsewhere. Nothing tells a player that a map hides a rare skill.
---

## Decision

- **Two classes live on every map.** Three creatures in four are of one of them. The rest can be of any class. The world map shows the two, for every region that is open.
- **Skills have a home too.** A skill turns up much more often on the map that is its home. On any other map of the region it is seldom seen, but not impossible.
- **A rare skill hides on one map.** A creature there has it 3.5 times in 100. Anywhere else in the region it is well under 1 in 100.
- **Nobody is told about rare skills.** No map shows that one is there. A player finds out by meeting it.
- **In shallow water** there are still only Thalune, with the Thalune skills that are at home on that map.

Who lives where is in `homes` of each table in `content/encounters/`. What is there now stands in for the real world, which is secret.

## Why

Every map of a region had the same creatures, so it made no difference where anybody went. Now a player who wants something has a place to look for it, and something to tell the others.
