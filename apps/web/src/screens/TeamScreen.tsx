import { useState } from "react";
import { BreedingScreen } from "./BreedingScreen";
import { CollectionScreen } from "./CollectionScreen";
import { TeamPage } from "./TeamPage";
import { TeamScreenStyles } from "./teamScreenStyles";

/** The pages under Team in docs/design/screens.md: the three that fight, everything you own, and breeding. */
export const TEAM_PAGES = [
  { id: "team", label: "Team" },
  { id: "collection", label: "Collection" },
  { id: "breeding", label: "Breeding" },
] as const;
export type TeamPageId = (typeof TEAM_PAGES)[number]["id"];

/** The Team destination: three pages behind one row of tabs (#111, #117). */
export function TeamScreen({ startOn = "team" }: { startOn?: TeamPageId }) {
  const [page, setPage] = useState<TeamPageId>(startOn);
  return (
    <div className="anc-team" data-page={page}>
      <TeamScreenStyles />
      <nav className="anc-tabs anc-team__tabs" aria-label="Team pages">
        {TEAM_PAGES.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={page === id} onClick={() => setPage(id)}>
            {label}
          </button>
        ))}
      </nav>
      {page === "team" ? <TeamPage onCollection={() => setPage("collection")} /> : page === "collection" ? <CollectionScreen /> : <BreedingScreen />}
    </div>
  );
}
