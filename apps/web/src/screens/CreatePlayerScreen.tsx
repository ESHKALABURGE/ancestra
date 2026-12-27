import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Card, PageFrame } from "../ui-kit";
import { useAction } from "./useAction";

export type Starter = FunctionReturnType<typeof api.players.create>;

/** Shown once, to someone who has signed up but has no player yet. `onMade` gets the creature they were given. */
export function CreatePlayerScreen({ onMade }: { onMade: (starter: Starter) => void }) {
  const classes = useQuery(api.players.starterChoices);
  const [classId, setClassId] = useState("");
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
            void run(async () => onMade(await create({ displayName, resetTime, timeZone, classId })));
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
          <fieldset>
            <legend>Your first creature</legend>
            <p>
              Pick a class. You get one creature of it, and its five skills are a surprise. <strong>You can only pick once.</strong>
            </p>
            {classes === undefined && <p>Loading…</p>}
            {classes?.map(({ id, name, theme }) => (
              <p key={id}>
                <label>
                  <input type="radio" name="class" required value={id} checked={classId === id} onChange={() => setClassId(id)} />{" "}
                  <strong>{name}</strong>: {theme}
                </label>
              </p>
            ))}
          </fieldset>
          <p role="alert">{message}</p>
          <Button type="submit" variant="primary">
            Make my player
          </Button>
        </form>
      </Card>
    </PageFrame>
  );
}
