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
 * everyone else there is nothing here. Plain for now: Jasper decides how it looks (D-48).
 */
export function SavedErrors() {
  const errors = useQuery(api.errors.latest);
  const [open, setOpen] = useState(false);
  if (!errors) return null;
  return (
    <Card title="Errors players ran into">
      <p>Only the players on the server's private list can see this.</p>
      {errors.length === 0 && <p>None so far.</p>}
      {errors.length > 0 && (
        <Button variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Hide them" : `Show them (${errors.length})`}
        </Button>
      )}
      {open && <SavedErrorList errors={errors} />}
    </Card>
  );
}

export function SavedErrorList({ errors }: { errors: Shown[] }) {
  return (
    <ul>
      {errors.map((error) => (
        <li key={error.id}>
          <h3>{whatFailed(error)}</h3>
          <p>
            {error.who}, on the page "{error.page}". Last on {when.format(error.lastAt)}
            {error.times > 1 && `, ${error.times} times since ${when.format(error.firstAt)}`}.
          </p>
          <details>
            <summary>For whoever fixes it</summary>
            <ul>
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
