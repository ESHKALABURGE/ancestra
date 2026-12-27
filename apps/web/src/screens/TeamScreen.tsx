import { Fragment, useState } from "react";
import { Button } from "../ui-kit";
import { BreedingScreen } from "./BreedingScreen";
import { CollectionScreen } from "./CollectionScreen";

/** The pages under Team in docs/design/screens.md: the roster and team first, then breeding. */
export const TEAM_PAGES = [
  { id: "roster", label: "Roster & Team" },
  { id: "breeding", label: "Breeding" },
] as const;
export type TeamPage = (typeof TEAM_PAGES)[number]["id"];

/** The Team destination: a plain switch between its two pages. How the switch looks is Jasper's to decide. */
export function TeamScreen({ startOn = "roster" }: { startOn?: TeamPage }) {
  const [page, setPage] = useState<TeamPage>(startOn);
  return (
    <>
      <p>
        {TEAM_PAGES.map(({ id, label }) => (
          <Fragment key={id}>
            <Button variant={page === id ? "primary" : "secondary"} size="small" aria-pressed={page === id} onClick={() => setPage(id)}>
              {label}
            </Button>{" "}
          </Fragment>
        ))}
      </p>
      {page === "roster" ? <CollectionScreen /> : <BreedingScreen />}
    </>
  );
}
