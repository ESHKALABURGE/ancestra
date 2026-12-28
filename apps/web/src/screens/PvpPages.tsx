import type { ReactNode } from "react";
import { PvpHallStyles } from "./pvpHallStyles";
import { PvpRecord } from "./PvpRecord";
import { PvpTournament } from "./PvpTournament";

/** The pages under PvP in docs/design/screens.md: challenges first, then the tournament, then the record. */
export const PVP_PAGES = [
  { id: "challenges", label: "Challenge" },
  { id: "tournament", label: "Tournament" },
  { id: "record", label: "Record" },
] as const;
export type PvpPage = (typeof PVP_PAGES)[number]["id"];

/**
 * One sheet with three pages (#131, #134): `children` are the challenges. The PvP destination remembers which page is
 * open, so a player returns to the tournament after a tournament match. `lookedAt` is whose record was open last.
 */
export function PvpPages({ page, onPage, now, lookedAt, onMap, children }: { page: PvpPage; onPage: (page: PvpPage) => void; now: number; lookedAt?: string | null; onMap?: (playerId: string) => void; children: ReactNode }) {
  return (
    <div className="anc-pn anc-pv">
      <PvpHallStyles />
      <nav className="anc-tabs" aria-label="PvP pages">
        {PVP_PAGES.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={page === id} onClick={() => onPage(id)}>
            {label}
          </button>
        ))}
      </nav>
      {page === "tournament" ? <PvpTournament now={now} /> : page === "record" ? <PvpRecord startWith={lookedAt} onMap={onMap} /> : children}
    </div>
  );
}
