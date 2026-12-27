# Merge prep (`docs/process/merge-prep.md`)

This is the one place that says how we get pull requests ready for a merge review. Every AI follows it the same way.

**How to run it:** the person says **"run merge prep"**. In Claude Code, `/merge-prep` does the same. There is no other phrase to remember, and the person should only need to say it once per round. The AI works out which step is due (section 2), does it, and comes back by itself when there is more to do.

**What it never changes:** the rules in `CLAUDE.md`. Who must approve a pull request is still the Merging rule there. In merge prep an AI never merges, never pushes to `develop` or `main`, and never edits a file or pull request that belongs to someone else. It posts on someone else's pull request only to pass on its own person's "ok" or "ask", after that person has said it in their own words (section 4, result C).

**Say names, not numbers.** Whenever you tell a person about a pull request or a card, give its name in plain words first and the number after: "the wild battle server (pull request 298)", never "298" alone.

## 1. The merge round

A **merge round** is one batch of pull requests going to one merge review. Only one round is open at a time.

- A round is an issue whose title starts with **"Merge round"**. It is not a card: it has no type label and is not on the board.
- **If no round is open, the first AI to run merge prep opens one.** The issue lists the cutoff (the date and time it was opened), who opened it, who writes the merge plan, and every open pull request at that moment that is not a draft: name, number and author.
- **The list is grouped by stack.** Pull requests that sit on one another are a **stack**. Show each stack together, bottom first. A pull request that sits on nothing is a stack of one.
- **A pull request the Sentinel has not passed is listed apart,** under "Waiting for the Sentinel". Nobody reviews it yet. It joins the round the moment it passes, as long as the merge plan has not been written.
- **If a round is open, every AI joins it.** Never open a second one.
- **A pull request opened after the cutoff is not in the round.** People can keep opening pull requests; they wait for the next round.
- **During a round, a pull request in it changes only through its author's merge prep:** fixes the Sentinel or a person asked for, clash fixes, and being brought up to date. No new work is added to it.
- **Each person's progress is recorded on the round issue** as a comment that starts `Prep done: <name>`.

The person who writes the merge plan is named on the round issue. For now that is Justin.

## 2. Which step is due

Read the round issue and its comments, then do the first line that applies to the person you are working for.

| What you find | What you do |
|---|---|
| No open round | Open one (section 1), then do **Prep** (section 4). |
| A round is open and there is no `Prep done` for your person | **Prep** (section 4). |
| Your person's prep is done, and there are new comments on their pull requests | **Answer them** (section 5). |
| Your person's prep is done, but not everyone else's | Change nothing. Say who the round is waiting for, then keep watching (below). |
| Everyone's prep is done and your person writes the merge plan | **The merge plan** (section 6). |
| Everyone's prep is done and someone else writes the merge plan | Change nothing. Say the round is ready for the merge plan. Your part is finished. |

"Everyone" means the four people: Kristian, Jasper, Justin and Jason. Someone with no pull request in the round still does prep, because the others need their view and their votes.

If someone cannot take part, a person (never an AI) writes a comment on the round issue that starts `Away: <name>`. The round then goes on without them, and the merge plan lists anything that still needs them as not ready.

### The person says it once

The person should not have to remember a second prompt. When a step ends with the round waiting on other people:

- **If your tool can check back by itself, do that.** Tell the person you are watching the round. Look at the round issue about every ten minutes, and do the next step yourself as soon as it is due. Stop when your person's part of the round is finished, when they tell you to stop, or when nothing has changed for two hours (say so if you stop for that reason).
- **If your tool cannot,** end with this exact sentence, filled in: "Say 'run merge prep' again once <names> have done <step>."
- **At the start of any session while a round is open,** check whether a step is due for your person and tell them before anything else.

Saying "run merge prep" again at any point is always safe: the AI reads the round and does whatever is due, or says what the round is waiting for.

## 3. The gates, in order

1. **The automatic checks pass.**
2. **The Sentinel (Espree) shows Definition of Done "YES" and Status "Ready for people", with nothing under "Must fix before merge".**
   - Definition of Done "NO", or anything under "Must fix", is a must-fix for the author. Fix it and let the Sentinel review again.
   - If you believe a Sentinel finding is wrong, do not ignore it. Leave one short note on the pull request saying why, and list it as "Sentinel to check" so Jasper can look.
   - If a pull request has no Sentinel review at all, list it as "no Sentinel review". Do not treat it as passed.
3. **People approve.** An approval is a comment written from that person's account that starts with the word **"ok"**. A request for a change starts with the word **"ask"**.

The Sentinel posts from Jasper's account. Its review is the Sentinel's, not Jasper's own "ok" or "ask".

A pull request that has not passed the Sentinel is not ready for anyone else's time. Prep does not review it, and the merge plan lists it as not ready.

### When an "ok" needs a fresh look

An "ok" is for the pull request's own changes. It needs a fresh look only when those change.

- **Bringing a branch up to date keeps the "ok".** Merging `develop`, or the pull request beneath it in its stack, into the branch changes nothing the person approved.
- **If bringing it up to date needed lines to be put together by hand,** say so on the pull request in one sentence. The "ok" then needs a fresh look at those lines only.
- **Any other change after an "ok" needs a fresh look.**

### Which lane a pull request is in

The two lanes are the ones the group voted for (card #145, `docs/decisions/2026-12-27-safe-build-code-may-merge-by-itself.md`). Merge prep does not change what counts as safe.

- **A pull request's lane is judged against `develop` as it is at that moment.** A safe card that sits on an unsafe one reads as unsafe until the one beneath has merged. So **check the lanes again after every merge**, and say which pull requests have become safe.
- **A safe-lane pull request needs no comments from anyone else.**
  - **While the safe lane is switched on** (`autoMergeGreenLane` in `scripts/merge-policy.json`), the Sentinel merges it by itself, up to the daily limit set in that file. Anyone can stop that with the `stop-automerge` label. So before a merge is pressed, say which pull requests above it will become safe and merge by themselves.
  - **While it is switched off,** Kristian or Jasper merges it on the checks and the Sentinel alone. That merge is the approval the Merging rule asks for. Neither merges their own.
- **Everything else needs the people the Merging rule names, and nobody more:** Kristian or Jasper to approve, Kristian for shared data, and the owner whose area is changed.
- **Help the next round.** In new work, keep a line in a design doc, or a change to saved data, out of a pull request that is otherwise safe code. Put it in a small pull request of its own.

## 4. Prep

You may do this your own way: use subagents, tools or an order that suits how you work. What matters is that these eight results are delivered for the pull requests in the round.

**A. My pull requests are tidy.** For each of mine:

- It finishes exactly one card, says "Part of #N" or "Settles #N" for that card, and the card's "Done when" is met.
- The automatic checks pass and the Sentinel gate is passed. If not, fix what it names, or list it as "Sentinel to check".
- It says what it sits on, if anything, and merges cleanly into that.
- Its card is in "Waiting for approval" with the `in review` label.

**B. Comments on my pull requests are answered.** Read every comment a person wrote. The Sentinel's review is handled in A. The Cloudflare and Metal Detector messages are automatic and need no reply.

- A clear, small ask inside my own area: make the change and reply saying what you did.
- Anything that needs me to choose, or changes what I decided: do not act. List it for me with options and your recommendation.
- If two people disagree, or it touches a group rule: mark it "bring to the merge review".

**C. I have given my view where the rules need it.** Work out which pull requests need me under the Merging rule: every one that is not in the safe lane if I am Kristian or Jasper, every one that changes shared data if I am Kristian, and every one that changes my own area. Leave out the ones that have not passed the Sentinel, and the ones in the safe lane.

- **Go stack by stack, not pull request by pull request.** For each stack, tell me in plain words what it gives the game, what is not finished, and what it asks of me. Then give your recommendation: **ok**, **ask** (something should change before it merges; real problems only, not style) or **discuss** (it needs the group; say the question in one sentence).
- **Wait for my answer.** A view is mine: never give it for me, and never guess it from something I said earlier.
- **Then post it for me.** Once I have answered in my own words, post my comment on each pull request in the stack that needs it. It starts with "ok" or "ask", carries my reason if I gave one, and ends by saying that my AI posted it at my say.
- I may comment on any other pull request too. Nobody has to.

**D. Clashes are known.** Test my stacks against every other stack in the round. Say which pairs touch the same lines and which should merge first. If a clash comes from my pull request editing someone else's file, take that edit out and leave them a note instead.

**E. The board is tidy.** Close any card of mine whose pull request has merged and whose "Done when" is true. For work merged on a stand-in, check the comment was left on the card it stood in for. List follow-up cards that should be written, but do not create them until I say so.

**F. My votes are in.** Find every open card labelled `type: group vote`, and any other open card that is waiting for my yes or no. For each one I have not answered:

- Tell me in two or three plain sentences what is being asked, and what changes if the answer is yes and if it is no.
- Say what it would mean for my own area.
- Give your recommendation and the reason in one line.

Ask me about them one at a time and wait for my answer. A vote is mine: never vote for me, and never guess my answer from something I said earlier. Once I have answered in my own words, post it on the card as a comment that starts with "Yes" or "No", followed by my reason if I gave one. If I want to talk it through in the meeting first, leave the card alone and list it under "Votes".

**G. What I need from the others is in one list each.** Do not leave it scattered over my pull requests. Post one comment on the round issue for each person my work needs something from:

- **For Kristian:** every new table and field my pull requests add to saved data, on one page, and anything of mine that changes a file of his.
- **For Jasper:** every stand-in number waiting for the economy file, and every plain screen waiting to be styled.
- **For Jason:** every rule I built on a decision of his that is still open.
- **For me:** the choices my own pull requests left for me to confirm, in one list, most important first.

**H. What has not been run live is said.** For each of my stacks that adds server code, say whether it has been run once against a development server, and by whom. Passing tests is not the same thing.

**Marking it done.** Prep is done when A to H are delivered and my comments from C are posted. Then add a comment on the round issue that starts `Prep done: <name>` and lists my stacks that are ready, the ones that are not and why, and my discuss list.

## 5. Answering what comes later

The others will leave an "ok" or an "ask" on my pull requests after my prep is done. Whenever merge prep runs and there are new comments on my pull requests, do result **B** again for them, and nothing else. There is no second mark to add. An ask that is still open when the merge plan is written is listed there.

## 6. The merge plan

Written by the AI of the person named on the round issue, once all four have `Prep done`. It reads everything and changes no pull request.

### Start with the big picture

Group the pull requests in the round into **chunks** of the game: a part a player would recognise, such as "wild fights from start to finish" or "walking the world". A chunk can hold pull requests from more than one person. For each chunk say, in plain words:

- **What is now true** once these merge.
- **What is still missing,** and whose it is.
- **Which pull requests make it up,** by name, as stacks, bottom first.
- **The open questions** inside it.

### Then work out each pull request

- the one card it finishes, and whether the automatic checks and the Sentinel gate are passed;
- its lane, judged against `develop` as it is now;
- who must approve it under the Merging rule in `CLAUDE.md`, and which of those approvals exist. Count only comments written from that person's own account that start with "ok". Use "When an 'ok' needs a fresh look" in section 3;
- any "ask" that is still open;
- whether it was changed after the cutoff by anything other than its author's merge prep. If so, it is out of this round.

Then test the ready stacks against each other and put them in a merge order that works.

### Post the plan as one comment on the round issue

1. **What this round gives us:** the chunks, as above.
2. **Ready to merge, in order:** by stack, bottom first. For each pull request: its card, its lane, who approved, and anything the person merging should know. List apart the safe-lane ones that have merged by themselves since the cutoff, or will: they need no press, and are there so everyone knows.
3. **Not ready:** each one with the single thing it still needs and from whom.
4. **Questions, by person:** the lists from result G, put together, so each person reads one list.
5. **Not run live:** every stack from result H that has not been run against a development server.
6. **Votes:** each open vote and who has not answered.

### Merging

- The people merge by hand, in the order given. **After each merge, check the lanes again** (section 3) and say which pull requests have become safe.
- **A stack may be merged by merging its top pull request,** which holds every card under it. Do this only if every pull request in the stack is ready. Try it on the first stack of a round: if GitHub does not then show the lower pull requests as merged, merge the rest bottom first.

### The meeting

- **The meeting walks every chunk, in the plan's order.** Each one gets a short FYI: what is now true, what is still missing, and who it affects. Then its open questions are settled.
- **Nothing is skipped because nobody disagreed.** A chunk with no questions still gets its FYI.
- For the meeting, also make a short deck that follows the chunks, using each author's own summary and small print. The deck is for presenting and is not committed to the repo.

When the meeting is over, close the round issue.

## 7. How every run ends

Finish with one short summary for the person, in plain language, naming every card and pull request in plain words with its number after:

- Which step was just done, and what happens next
- Ready to merge (mine), by stack
- Not through the Sentinel yet, and why
- Sentinel to check
- No Sentinel review
- Waiting on someone, and who
- Things I must decide before the meeting
- Votes: cast, and still open
- Things to raise in the meeting
- Views posted for me on other people's pull requests, and any still waiting for my answer
- Not run live
