import { useState } from "react";
import { BreedingScreen } from "./BreedingScreen";
import { CollectionScreen } from "./CollectionScreen";
import type { OwnCreature } from "./CreatureLook";
import { FamilyTree } from "./FamilyTree";
import { FamilyTreeStyles } from "./familyTreeStyles";
import { TeamPage } from "./TeamPage";
import { TeamScreenStyles } from "./teamScreenStyles";

/** The pages under Team in docs/design/screens.md: the three that fight, everything you own, and breeding. */
export const TEAM_PAGES = [
  { id: "team", label: "Team" },
  { id: "collection", label: "Collection" },
  { id: "breeding", label: "Breeding" },
] as const;
export type TeamPageId = (typeof TEAM_PAGES)[number]["id"];

/** The Team destination: three pages behind one row of tabs (#111, #117). A family tree opens over any of them. */
export function TeamScreen({ startOn = "team" }: { startOn?: TeamPageId }) {
  const [page, setPage] = useState<TeamPageId>(startOn);
  const [picking, setPicking] = useState(false);
  const open = (to: TeamPageId, toPick = false) => {
    setPage(to);
    setPicking(toPick);
  };
  const [family, setFamily] = useState<OwnCreature["id"] | null>(null);
  return (
    <>
      {family !== null && <FamilyTree creatureId={family} onLeave={() => setFamily(null)} />}
      {/* The page stays as it was behind the tree: the same creature in front, and the same two picked. */}
      <div className="anc-team" data-page={page} hidden={family !== null}>
        <TeamScreenStyles />
        <FamilyTreeStyles />
        <nav className="anc-tabs anc-team__tabs" aria-label="Team pages">
          {TEAM_PAGES.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={page === id} onClick={() => open(id)}>
              {label}
            </button>
          ))}
        </nav>
        {page === "team" ? (
          <TeamPage onCollection={() => open("collection", true)} onFamily={setFamily} />
        ) : page === "collection" ? (
          <CollectionScreen onFamily={setFamily} onPicked={picking ? () => open("team") : undefined} />
        ) : (
          <BreedingScreen onFamily={setFamily} />
        )}
      </div>
    </>
  );
}
