# Merge prep (`docs/process/merge-prep.md`)

This is the one place that says how we get pull requests ready for a merge review. Every AI follows it the same way.

**How to run it:** the person says **"run merge prep"**. In Claude Code, `/merge-prep` does the same. There is no other phrase to remember, and the person should only need to say it once per round. The AI works out which step is due (section 2), does it, and comes back by itself for the later steps when the others have done theirs.

**What it never changes:** the rules in `CLAUDE.md`. Who must approve a pull request is still the Merging rule there. In merge prep an AI never merges, never pushes to `develop` or `main`, never edits a file or pull request that belongs to someone else, and never posts on someone else's pull request.

## 1. The merge round

A **merge round** is one batch of pull requests going to one merge review. Only one round is open at a time.

- A round is an issue whose title starts with **"Merge round"**. It is not a card: it has no type label and is not on the board.
- **If no round is open, the first AI to run merge prep opens one.** The issue lists the cutoff (the date and time it was opened), who opened it, who writes the merge plan, and every open pull request at that moment that is not a draft: number, title and author.
- **If a round is open, every AI joins it.** Never open a second one.
- **A pull request opened after the cutoff is not in the round.** People can keep opening pull requests; they wait for the next round.
- **During a round, a pull request in it changes only through its author's merge prep:** fixes the Sentinel or a person asked for, and clash fixes. No new work is added to it.
- **Each person's progress is recorded on the round issue** as a comment that starts with one of two marks: `Housekeeping done: <name>` or `Replies done: <name>`.

The person who writes the merge plan is named on the round issue. For now that is Justin.

## 2. Which step is due

Read the round issue and its comments, then do the first line that applies to the person you are working for.

| What you find | What you do |
|---|---|
| No open round | Open one (section 1), then do **Housekeeping** (section 4). |
| A round is open and there is no `Housekeeping done` for your person | **Housekeeping** (section 4). |
| Your person's housekeeping is done, but not everyone else's | Change nothing. Say who the round is waiting for, then keep watching (below). |
| Everyone's housekeeping is done and there is no `Replies done` for your person | **Replies** (section 5). |
| Your person's replies are done, but not everyone else's | Change nothing. Say who the round is waiting for, then keep watching (below). |
| Everyone's replies are done and your person writes the merge plan | **The merge plan** (section 6). |
| Everyone's replies are done and someone else writes the merge plan | Change nothing. Say the round is ready for the merge plan. Your part is finished. |

"Everyone" means the four people: Kristian, Jasper, Justin and Jason. Someone with no pull request in the round still does housekeeping, because the others need their view and their votes.

If someone cannot take part, a person (never an AI) writes a comment on the round issue that starts `Away: <name>`. The round then goes on without them, and the merge plan lists anything that still needs them as not ready.

### The person says it once

The person should not have to remember a second prompt. When a step ends with the round waiting on other people, or on your own person pasting comments:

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
3. **People approve.** An approval is a comment written by that person that starts with the word **"ok"**. A request for a change starts with the word **"ask"**. If a pull request changes after an "ok", that "ok" needs a fresh look.

The Sentinel posts from Jasper's account. Its review is the Sentinel's, not Jasper's own "ok" or "ask".

A pull request that has not passed the Sentinel is not ready for anyone else's time. Housekeeping does not review it, and the merge plan lists it as not ready.

## 4. Housekeeping

You may do this your own way: use subagents, tools or an order that suits how you work. What matters is that these six results are delivered for the pull requests in the round.

**A. My pull requests are tidy.** For each of mine:

- It finishes exactly one card, says "Part of #N" or "Settles #N" for that card, and the card's "Done when" is met.
- The automatic checks pass and the Sentinel gate is passed. If not, fix what it names, or list it as "Sentinel to check".
- It merges cleanly into `develop`.
- Its card is in "Waiting for approval" with the `in review` label.

**B. Comments on my pull requests are answered.** Read every comment a person wrote. The Sentinel's review is handled in A. The Cloudflare and Metal Detector messages are automatic and need no reply.

- A clear, small ask inside my own area: make the change and reply saying what you did.
- Anything that needs me to choose, or changes what I decided: do not act. List it for me with options and your recommendation.
- If two people disagree, or it touches a group rule: mark it "bring to the merge review".

**C. I have a view on everyone else's pull requests.** Only for those that have passed the Sentinel gate. Read the change (open the preview if it has one) and put it in one group:

- **OK:** draft a comment starting with "ok". Say whether my comment is required by the rules or just helpful.
- **ASK:** something should change before it merges. Draft a comment starting with "ask". Real problems only, not style.
- **DISCUSS:** it needs the group. Say the question in one sentence.

Do not post on other people's pull requests. Show me the drafts and I will paste them. List the ones you skipped because they have not passed the Sentinel.

**D. Clashes are known.** Test my pull requests against every other one in the round. Say which pairs touch the same lines and which should merge first. If a clash comes from my pull request editing someone else's file, take that edit out and leave them a note instead.

**E. The board is tidy.** Close any card of mine whose pull request has merged and whose "Done when" is true. For work merged on a stand-in, check the comment was left on the card it stood in for. List follow-up cards that should be written, but do not create them until I say so.

**F. My votes are in.** Find every open card labelled `type: group vote`, and any other open card that is waiting for my yes or no. For each one I have not answered:

- Tell me in two or three plain sentences what is being asked, and what changes if the answer is yes and if it is no.
- Say what it would mean for my own area.
- Give your recommendation and the reason in one line.

Ask me about them one at a time and wait for my answer. A vote is mine: never vote for me, and never guess my answer from something I said earlier. Once I have answered in my own words, post it on the card as a comment that starts with "Yes" or "No", followed by my reason if I gave one. If I want to talk it through in the meeting first, leave the card alone and list it under "Votes".

**Marking it done.** Housekeeping is done when every pull request in the round that passed the Sentinel has my "ok" or "ask" on it, or is on my discuss list. Check that my pasted comments are there. Then add a comment on the round issue that starts `Housekeeping done: <name>` and lists my pull requests that are ready, the ones that are not and why, and my discuss list. If my comments are not pasted yet, say which are missing and do not add the mark. Check again when you next look at the round.

## 5. Replies

The others have now left their "ok" and "ask" comments on my pull requests. Do result **B** again for every comment written since my housekeeping, and nothing else.

Then add a comment on the round issue that starts `Replies done: <name>` and lists any ask I did not act on and why, and anything marked "bring to the merge review".

## 6. The merge plan

Written by the AI of the person named on the round issue, once all four have both marks. It reads everything and changes no pull request.

For each pull request in the round, work out:

- the one card it finishes, and whether the automatic checks and the Sentinel gate are passed;
- who must approve it under the Merging rule in `CLAUDE.md`, and which of those approvals exist. Count only comments written from that person's own account that start with "ok". An "ok" older than the pull request's last change does not count; list it as "needs a fresh look";
- any "ask" that is still open;
- whether it was changed after the cutoff by anything other than its author's merge prep. If so, it is out of this round.

Then test the ready ones against each other and put them in a merge order that works.

Post the plan as one comment on the round issue:

1. **Ready to merge, in order:** one table with the pull request, its card, who approved, and anything the person merging should know.
2. **Not ready:** each one with the single thing it still needs and from whom.
3. **To discuss in the meeting:** each item as one question, with who raised it.
4. **Votes:** each open vote and who has not answered.

For the meeting, also make a short deck of the decisions in the round, using each author's own summary and small print. The deck is for presenting and is not committed to the repo.

The people merge by hand, in the order given. When the meeting is over, close the round issue.

## 7. How every run ends

Finish with one short summary for the person, in plain language, with card and pull request numbers on everything:

- Which step was just done, and what happens next
- Ready to merge (mine)
- Not through the Sentinel yet, and why
- Sentinel to check
- No Sentinel review
- Waiting on someone, and who
- Things I must decide before the meeting
- Votes: cast, and still open
- Things to raise in the meeting
- Comments for me to paste on other people's pull requests
