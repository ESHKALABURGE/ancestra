---
date: 2027-01-01
owner: Justin
status: accepted
issues: [#604]
title: Some tasks are counted through the day
summary: A task such as 8 glasses of water is tapped bit by bit during the day, and logs itself with the last one. Only a full count gives XP and energy.
---

## Decision

A daily task may have 2 to 8 steps. Each tap is saved on the server, a tap too many can be taken back, and the last one logs the task. At the daily reset an unfinished count starts again at nothing. Water is the first such task.

## Why

Nobody wants to remember at night how many glasses it was. What it costs: seven glasses give nothing, just as an unticked task does.
