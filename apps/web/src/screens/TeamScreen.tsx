import { useState } from "react";
import { Button, PixelIcon } from "../ui-kit";
import { useBattleScreenStyles } from "./battleScreenStyles";
import { BreedingScreen } from "./BreedingScreen";
import { CollectionScreen } from "./CollectionScreen";

/** The pages under Team in docs/design/screens.md: the roster and team first, then breeding. */
export const TEAM_PAGES = [
  { id: "roster", label: "Roster & Team" },
  { id: "breeding", label: "Breeding" },
] as const;
export type TeamPage = (typeof TEAM_PAGES)[number]["id"];

const TAB_ICONS: Record<TeamPage, "team" | "sparkle"> = {
  roster: "team",
  breeding: "sparkle",
};

/** The Team destination: Daylight Shrine carved-timber tab switch between Roster & Team and Breeding (#111, #117). */
export function TeamScreen({ startOn = "roster" }: { startOn?: TeamPage }) {
  useBattleScreenStyles();
  const [page, setPage] = useState<TeamPage>(startOn);
  return (
    <div className="anc-team-shell">
      <div className="anc-team-tabs" role="navigation" aria-label="Team pages">
        {TEAM_PAGES.map(({ id, label }) => (
          <span key={id} className="anc-team-tabs__item">
            <PixelIcon name={TAB_ICONS[id]} scale={1} />
            <Button variant={page === id ? "primary" : "secondary"} size="small" aria-pressed={page === id} onClick={() => setPage(id)}>
              {label}
            </Button>{" "}
          </span>
        ))}
      </div>
      {page === "roster" ? <CollectionScreen /> : <BreedingScreen />}
    </div>
  );
}
