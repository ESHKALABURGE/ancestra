import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Card, PageFrame } from "../ui-kit";
import { useAction } from "./useAction";

/** Shown once, to someone who has signed up but has no player yet. */
export function CreatePlayerScreen() {
  const create = useMutation(api.players.create);
  const [displayName, setDisplayName] = useState("");
  const [resetTime, setResetTime] = useState("");
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const { message, run } = useAction();
  return (
    <PageFrame title="Ancestra">
      <Card title="Make your player">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => void (await create({ displayName, resetTime, timeZone })));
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
          <p>
            <label htmlFor="reset-time">Your day resets at</label>{" "}
            <input
              id="reset-time"
              type="time"
              required
              value={resetTime}
              onChange={(event) => setResetTime(event.target.value)}
            />{" "}
            in the time zone {timeZone}
          </p>
          <p>
            At this time every day your energy goes back to zero and your daily tasks open again. Pick an hour when you are
            normally asleep. <strong>You cannot change it later.</strong>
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
