import { Fragment, type ReactNode } from "react";
import { Button } from "../ui-kit";
import { PvpTournament } from "./PvpTournament";

/** The pages under PvP in docs/design/screens.md: challenges first, then the tournament. */
export const PVP_PAGES = [
  { id: "challenges", label: "Challenges" },
  { id: "tournament", label: "Tournament" },
] as const;
export type PvpPage = (typeof PVP_PAGES)[number]["id"];

/**
 * A plain switch between the lobby (`children`) and the tournament, as TeamScreen does for its two pages. The
 * PvP destination keeps which page is open, so a player comes back to the tournament after a match of it.
 * How the switch looks is Jasper's to decide.
 */
export function PvpPages({ page, onPage, now, children }: { page: PvpPage; onPage: (page: PvpPage) => void; now: number; children: ReactNode }) {
  return (
    <>
      <p>
        {PVP_PAGES.map(({ id, label }) => (
          <Fragment key={id}>
            <Button variant={page === id ? "primary" : "secondary"} size="small" aria-pressed={page === id} onClick={() => onPage(id)}>
              {label}
            </Button>{" "}
          </Fragment>
        ))}
      </p>
      {page === "tournament" ? <PvpTournament now={now} /> : children}
    </>
  );
}
