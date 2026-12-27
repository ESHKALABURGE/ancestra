import { Fragment, type ReactNode } from "react";
import { Button, PixelIcon } from "../ui-kit";
import { usePvpScreenStyles } from "./pvpScreenStyles";
import { PvpTournament } from "./PvpTournament";

/** The pages under PvP in docs/design/screens.md: challenges first, then the tournament. */
export const PVP_PAGES = [
  { id: "challenges", label: "Challenges" },
  { id: "tournament", label: "Tournament" },
] as const;
export type PvpPage = (typeof PVP_PAGES)[number]["id"];

/**
 * Carved-stone Colosseum sub-navigation switch between the Challenge Hall (`children`) and the Tournament Shrine (#131, #134).
 * The PvP destination remembers which page is open so a player returns to the tournament after a tournament match.
 */
export function PvpPages({ page, onPage, now, children }: { page: PvpPage; onPage: (page: PvpPage) => void; now: number; children: ReactNode }) {
  usePvpScreenStyles();
  return (
    <>
      <nav className="anc-pvp-subnav" aria-label="Colosseum pages">
        <span className="anc-pvp-subnav__emblem" aria-hidden="true">
          <PixelIcon name={page === "tournament" ? "crown" : "pvp"} scale={2} />
        </span>
        <p className="anc-pvp-subnav__tabs">
          {PVP_PAGES.map(({ id, label }) => (
            <Fragment key={id}>
              <Button
                className="anc-pvp-tab"
                variant={page === id ? "primary" : "secondary"}
                size="small"
                aria-pressed={page === id}
                onClick={() => onPage(id)}
              >
                {label}
              </Button>{" "}
            </Fragment>
          ))}
        </p>
      </nav>
      {page === "tournament" ? <PvpTournament now={now} /> : children}
    </>
  );
}
