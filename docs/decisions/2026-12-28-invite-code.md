---
date: 2026-12-28
owner: Kristian
status: accepted
issues: [#529]
title: New players need one shared invite code
summary: Kristian sets one secret code on the live server and sends it privately. Once all four are in, it is taken away and nobody new can join.
---

## Decision

- There is one invite code, the same for everyone. Kristian sets it in the live server's private settings and sends it privately. It is never written in this repo.
- The server asks for it when somebody makes their player. A login without a player can see and change nothing.
- Once all four have joined, Kristian takes the code away. From then on nobody new gets in. If the setting is missing, that is the same.
- A test server or a laptop can be open to everyone, with the word `everyone` as the setting.

How to set it: `convex/README.md`, "The invite code".

## Why

Anyone who finds the site could join our world, our feed and our tournament. Four relatives do not need a code each, and a door that is shut when nothing is set cannot be left open by mistake.
