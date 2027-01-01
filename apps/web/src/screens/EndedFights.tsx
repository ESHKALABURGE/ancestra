import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Fragment, useEffect } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button } from "../ui-kit";
import { closedEndings, watchedEndings } from "./keptIds";
import { contestWords, dayAndTime, energy, wagerOutcomeWords } from "./pvpWords";

// Tells a player once about a fight or a match that ended while they were not watching. The server says what
// ended and how, and remembers what was told (convex/toldEndings.ts). The browser remembers it too (keptIds.ts), so a
// message goes at once.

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
  const tell = useMutation(api.toldEndings.add);
  // What was watched or closed here is told to the server, so that no other phone or browser tells it again.
  const toSave = (ended ?? []).map(({ id }) => id).filter((id) => told.includes(id)).join(" ");
  useEffect(() => {
    // Without a connection it is sent again the next time the app is opened here.
    if (toSave) tell({ ids: toSave.split(" ") }).catch(() => {});
  }, [toSave, tell]);
  return ended?.filter(({ id }) => !told.includes(id));
}

/** What is told, each with a title. Several matches of a tournament are one piece of news: they often end together. */
export function endedNews(untold: readonly EndedFight[]): { id: string; title: string; lines: string[] }[] {
  const matches = untold.filter((each) => each.about === "match" && each.tournament);
  const alone = matches.length > 1 ? untold.filter((each) => !matches.includes(each)) : untold;
  const news = alone.map((each) => ({ id: each.id, title: endedTitle(each), lines: endedWords(each) }));
  return matches.length > 1 ? [{ id: matches[0].id, title: `${matches.length} of your tournament matches are over`, lines: matches.flatMap(endedWords) }, ...news] : news;
}

/** Opens over any page, one box for everything that ended and the player has not been told about. */
export function EndedFights() {
  const untold = useUntoldEndings();
  if (!untold?.length) return null;
  return (
    <div className="anc-over anc-over--said" role="dialog" aria-label="What ended while you were away">
      <section className="anc-pn anc-over__box">
        {endedNews(untold).map(({ id, title, lines }) => (
          <Fragment key={id}>
            <h2>{title}</h2>{" "}
            {lines.map((line, place) => (
              <p key={place}>{line} </p>
            ))}
          </Fragment>
        ))}
        <Button variant="primary" onClick={() => untold.forEach(({ id }) => closedEndings.add(id))}>
          Close
        </Button>
      </section>
    </div>
  );
}
