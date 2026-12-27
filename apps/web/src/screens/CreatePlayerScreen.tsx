import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Card, PageFrame } from "../ui-kit";
import { useAction } from "./useAction";

/** Shown once, to someone who has signed up but has no player yet. */
export function CreatePlayerScreen() {
  const create = useMutation(api.players.create);
  const [displayName, setDisplayName] = useState("");
  const { message, run } = useAction();
  return (
    <PageFrame title="Ancestra">
      <Card title="Make your player">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
            void run(async () => void (await create({ displayName, timeZone })));
          }}
        >
          <p>
            <label htmlFor="display-name">The name the others see</label>{" "}
            <input
              id="display-name"
              required
              maxLength={24}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </p>
          <p role="alert">{message}</p>
          <Button type="submit" variant="primary">
            Start playing
          </Button>
        </form>
      </Card>
    </PageFrame>
  );
}
