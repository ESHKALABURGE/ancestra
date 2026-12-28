import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, ClassEmblemIcon, getClassMeta, isCreatureClassId, PageFrame, RpgInput, SoundToggleButton, picture } from "../ui-kit";
import { ClassFigure } from "./ClassFigure";
import { OnboardingStyles } from "./onboardingStyles";
import { Over } from "./Over";
import { useAction } from "./useAction";

export type Starter = FunctionReturnType<typeof api.players.create>;

/** An hour when nearly everybody sleeps, so a player who does not care has nothing to fill in. */
const DAY_STARTS_AT = "04:00";

/** Shown once, to someone who has signed up but has no player yet. `onMade` gets the creature they were given. */
export function CreatePlayerScreen({ onMade }: { onMade: (starter: Starter) => void }) {
  const classes = useQuery(api.players.starterChoices);
  const [classId, setClassId] = useState("");
  const joining = useQuery(api.players.joining);
  const [inviteCode, setInviteCode] = useState("");
  const create = useMutation(api.players.create);
  const [displayName, setDisplayName] = useState("");
  const [resetTime, setResetTime] = useState(DAY_STARTS_AT);
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  // Neither the class nor the reset time can be changed later, so the first press only asks.
  const [asking, setAsking] = useState(false);
  const { message, run } = useAction();

  const chosen = classes?.find(({ id }) => id === classId);
  const meta = chosen && isCreatureClassId(chosen.id) ? getClassMeta(chosen.id) : null;

  return (
    <PageFrame title="Ancestra" focusMode fullBleed className="anc-ob-frame" status={<SoundToggleButton compact />}>
      <OnboardingStyles />
      <img className="anc-ob-painting" src={picture("/assets/battle/bg-wakeshore.png")} alt="" />
      <div className="anc-ob-shade" aria-hidden="true" />
      <form
        className="anc-ob-stage anc-ob-create"
        aria-label="Make your player"
        onSubmit={(event) => {
          event.preventDefault();
          setAsking(true);
        }}
      >
        <h2 className="anc-ob-title">Choose your first creature</h2>
        {classes ? (
          <fieldset className="anc-ob-choices" disabled={asking}>
            <legend>Your first creature. You can only pick once.</legend>
            {classes.map(({ id, name, theme }) => (
              <label key={id} className="anc-ob-choice" data-class-choice={id}>
                <input type="radio" name="class" required value={id} checked={classId === id} onChange={() => setClassId(id)} />
                <ClassFigure classId={id} name={name} still={classId !== "" && classId !== id} />
                <b>{name}</b> <span className="anc-sr-only">{theme}</span>
              </label>
            ))}
          </fieldset>
        ) : (
          <p className="anc-loading">Loading…</p>
        )}
        <div className="anc-pn anc-ob-who">
          <div className="anc-ob-about">
            {chosen ? (
              <>
                <h2>
                  {isCreatureClassId(chosen.id) && <ClassEmblemIcon classId={chosen.id} size={28} />} {chosen.name}
                </h2>
                <p>
                  {meta && `${meta.role}.`}
                  {meta?.strongAgainst && ` Strong against ${getClassMeta(meta.strongAgainst).name}, weak against ${getClassMeta(meta.weakAgainst ?? meta.strongAgainst).name}.`}
                </p>
                <p className="anc-quiet anc-ob-about__story">{chosen.theme}</p>
              </>
            ) : (
              <p className="anc-quiet">Press one to read what it is good at. Its five skills are a surprise.</p>
            )}
          </div>
          <fieldset className="anc-ob-fields" disabled={asking}>
            <RpgInput id="display-name" label="Your name" required maxLength={24} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
            <RpgInput id="reset-time" label="Your day starts at" type="time" required value={resetTime} onChange={(event) => setResetTime(event.target.value)} />
            {joining === "code" && (
              <RpgInput
                id="invite-code"
                label="Your invite code"
                required
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={inviteCode}
                onChange={(event) => setInviteCode(event.target.value)}
              />
            )}
            <p className="anc-quiet">Tasks and energy start again at that time ({timeZone}). Pick an hour when you sleep.</p>
          </fieldset>
          <p role="alert" className="anc-ob-alert">
            {message ?? (joining === "closed" ? "New players cannot join right now." : null)}
          </p>
          <Button type="submit" variant="primary">
            Make my player
          </Button>
        </div>
      </form>
      {asking && chosen && (
        <Over label="Are you sure?" onClose={() => setAsking(false)}>
          <div className="anc-ob-sure">
            <ClassFigure classId={chosen.id} name={chosen.name} />
            <h2>{chosen.name} for good?</h2>
            <p role="alert">
              You are {displayName.trim()} and your day starts at {resetTime}. The time and your first creature cannot be changed later.
            </p>
            <div className="anc-ask__answers">
              <Button
                variant="primary"
                onClick={() => {
                  setAsking(false);
                  void run(async () => onMade(await create({ displayName, resetTime, timeZone, classId, ...(joining === "code" ? { inviteCode } : {}) })));
                }}
              >
                Yes, for good
              </Button>
              <Button onClick={() => setAsking(false)}>No, go back</Button>
            </div>
          </div>
        </Over>
      )}
    </PageFrame>
  );
}
