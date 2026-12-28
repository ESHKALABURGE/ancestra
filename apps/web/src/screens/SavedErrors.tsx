import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Card } from "../ui-kit";
import { when } from "./when";

type Shown = NonNullable<FunctionReturnType<typeof api.errors.latest>>[number];

/** What broke, in one line. */
export const whatFailed = ({ part, serverFunction }: Pick<Shown, "part" | "serverFunction">) =>
  part === "server" ? `The server failed while running ${serverFunction ?? "something"}` : part === "connection" ? "The connection failed" : "The page broke";

/**
 * The errors players ran into (#511). The server sends them only to the players named in its private setting, so for
 * everyone else there is nothing here. Styled inside the Daylight Shrine profile ledger (#174, D-48).
 */
export function SavedErrors() {
  const errors = useQuery(api.errors.latest);
  const [open, setOpen] = useState(false);
  if (!errors) return null;
  return (
    <Card tone="stone" className="anc-saved-errors" title="Errors players ran into">
      <p className="anc-saved-errors__intro">Only the players on the server's private list can see this.</p>
      {errors.length === 0 && <p className="anc-saved-errors__empty">None so far.</p>}
      {errors.length > 0 && (
        <Button variant="secondary" className="anc-saved-errors__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Hide them" : `Show them (${errors.length})`}
        </Button>
      )}
      {open && <SavedErrorList errors={errors} />}
    </Card>
  );
}

export function SavedErrorList({ errors }: { errors: Shown[] }) {
  return (
    <ul className="anc-saved-errors__list">
      {errors.map((error) => (
        <li key={error.id} className="anc-saved-errors__item">
          <h3 className="anc-saved-errors__title">{whatFailed(error)}</h3>
          <p className="anc-saved-errors__when">
            {error.who}, on the page "{error.page}". Last on {when.format(error.lastAt)}
            {error.times > 1 && `, ${error.times} times since ${when.format(error.firstAt)}`}.
          </p>
          <details className="anc-saved-errors__details">
            <summary className="anc-saved-errors__summary">For whoever fixes it</summary>
            <ul className="anc-saved-errors__meta">
              <li>Kind: {error.kind}</li>
              {error.names?.words && <li>It said: {error.names.words}</li>}
              {error.names?.map && <li>Where: {error.names.map}</li>}
              {error.names && error.names.skillIds.length > 0 && <li>Skills in the team: {error.names.skillIds.join(", ")}</li>}
              {error.fightId && <li>Fight or match: {error.fightId}</li>}
              {error.requestId && <li>Request: {error.requestId}</li>}
              {error.siteVersion && <li>Website version: {error.siteVersion}</li>}
              {error.places.map((place, index) => (
                <li key={index}>{place}</li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}
