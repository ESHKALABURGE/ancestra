import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { Button } from "../ui-kit";
import { closedEndings, watchedEndings } from "./keptIds";
import { contestWords, dayAndTime, energy, wagerOutcomeWords } from "./pvpWords";

// Tells a player once about a fight or a match that ended while they were not watching. The server says what
// ended and how. The browser only remembers which endings it has shown (keptIds.ts).

export type EndedFight = NonNullable<FunctionReturnType<typeof api.fights.endedWithoutYou>>[number];

/** What to call one ended fight. */
export function endedTitle(ended: EndedFight): string {
  if (ended.about === "fight") return `Your ${ended.kind} fight ended`;
  return `Your ${ended.tournament ? "tournament match" : "match"} against ${ended.contest.opponent.displayName} is over`;
}

/** How it ended and what it gave or cost, as the server said it. */
export function endedWords(ended: EndedFight): string[] {
  if (ended.about === "fight") {
    return [
      "It was still going at your daily reset, so it ended as a loss. You woke up at the entrance of the map you were on.",
      ended.entryEnergy > 0
        ? `Entering it cost you ${energy(ended.entryEnergy)}, which is not given back.`
        : "Losing it cost you no energy.",
      `It ended on ${dayAndTime(ended.endedAt)}.`,
    ];
  }
  const { contest } = ended;
  if (ended.tournament) return [contestWords(contest, { yours: true, wager: false })];
  const winner = contest.forfeitedBy.length > 1 ? null : contest.result === "win" ? "you" : "them";
  return [contestWords(contest, { yours: true }), wagerOutcomeWords(contest.wager, winner, contest.opponent.displayName)];
}

/** The endings the player has neither watched nor closed. Undefined until the server has answered. */
export function useUntoldEndings(): EndedFight[] | undefined {
  const ended = useQuery(api.fights.endedWithoutYou);
  const told = [...watchedEndings.useIds(), ...closedEndings.useIds()];
  return ended?.filter(({ id }) => !told.includes(id));
}

/** Opens over any page, one box for each ending the player has not been told about. */
export function EndedFights() {
  const untold = useUntoldEndings();
  if (!untold?.length) return null;
  return (
    <div className="anc-over anc-over--said" role="dialog" aria-label="What ended while you were away">
      {untold.map((each) => (
        <section key={each.id} className="anc-pn anc-over__box">
          <h2>{endedTitle(each)}</h2>{" "}
          {endedWords(each).map((line) => (
            <p key={line}>{line} </p>
          ))}
          <Button variant="primary" onClick={() => closedEndings.add(each.id)}>
            Close
          </Button>
        </section>
      ))}
    </div>
  );
}
