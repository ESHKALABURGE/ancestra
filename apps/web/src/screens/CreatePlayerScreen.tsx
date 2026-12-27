import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState, type CSSProperties } from "react";
import { api } from "../../../../convex/_generated/api";
import {
  Badge,
  Button,
  Card,
  CLASS_META,
  ClassBadge,
  CreatureSprite,
  DEFAULT_CLASS_PARTS,
  getClassMeta,
  initialOf,
  isRootClassId,
  PageFrame,
  PixelIcon,
  RpgInput,
} from "../ui-kit";
import { OnboardingStyles } from "./onboardingStyles";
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
  // Neither the class nor the reset time can be changed later, so the first press only asks.
  const [asking, setAsking] = useState(false);
  const { message, run } = useAction();

  const selectedChoice = classes?.find(({ id }) => id === classId);
  const className = selectedChoice?.name;
  const selectedParts = isRootClassId(classId) ? DEFAULT_CLASS_PARTS[classId] : [];
  const identityReady = displayName.trim().length > 0 && resetTime.length > 0;
  const ancestorReady = classId.length > 0;

  return (
    <PageFrame
      title="Ancestra"
      focusMode
      className="anc-ob-frame"
      status={
        <span className="anc-ob-header-pill">
          <PixelIcon name="region" scale={1} />
          Traveler Charter
        </span>
      }
    >
      <OnboardingStyles />
      <div className="anc-ob-shell anc-ob-shell--medium anc-ob-create">
        <div className="anc-ob-quest-banner">
          <div className="anc-ob-quest-banner__copy">
            <span className="anc-ob-quest-banner__kicker">
              <PixelIcon name="sparkle" scale={1} />
              SHRINEMASTER CHARTER · ONE-TIME RITE
            </span>
            <p className="anc-ob-quest-banner__text">
              Inscribe your traveler name, set your daily shrine clock, and call one of the First Six.
            </p>
          </div>
          <div className="anc-ob-steps" aria-label="Setup steps">
            <span className={`anc-ob-step${identityReady ? " anc-ob-step--done" : " anc-ob-step--active"}`}>
              I · Identity
            </span>
            <span
              className={`anc-ob-step${
                ancestorReady ? " anc-ob-step--done" : identityReady ? " anc-ob-step--active" : ""
              }`}
            >
              II · Ancestor
            </span>
            <span className={`anc-ob-step${asking ? " anc-ob-step--active" : ""}`}>III · Seal</span>
          </div>
        </div>

        <Card title="Make your player">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setAsking(true);
            }}
          >
            {/* Stage 1: Traveler Identity & Daily Reset Shrine Clock */}
            <fieldset className="anc-ob-fieldset" disabled={asking}>
              <legend className="anc-ob-legend">
                <PixelIcon name="tasks" scale={1} />
                About you
              </legend>

              <div className="anc-ob-identity-grid">
                <div className="anc-ob-subpanel">
                  <RpgInput
                    id="display-name"
                    label="The name the others see"
                    required
                    maxLength={24}
                    placeholder="e.g. Sunwalker"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                  />
                  <div className="anc-ob-traveler-preview">
                    <span className="anc-ob-traveler-chip">
                      <span className="anc-ob-traveler-crest" aria-hidden="true">
                        {initialOf(displayName || "A")}
                      </span>
                      <span className="anc-ob-traveler-name">{displayName.trim() || "Your traveler crest"}</span>
                    </span>
                    <Badge tone="neutral">{displayName.length} / 24</Badge>
                  </div>
                </div>

                <div className="anc-ob-subpanel">
                  <div className="anc-ob-clock-row">
                    <div className="anc-ob-clock-input">
                      <RpgInput
                        id="reset-time"
                        label="Your day resets at"
                        type="time"
                        required
                        value={resetTime}
                        onChange={(event) => setResetTime(event.target.value)}
                      />
                    </div>
                    <span className="anc-ob-tz-plaque">
                      <PixelIcon name="world" scale={1} />
                      <span>in the time zone {timeZone}</span>
                    </span>
                  </div>
                  <p className="anc-ob-clock-note">
                    At this time every day your energy goes back to zero and your daily tasks open again. Pick an hour
                    when you are normally asleep. <strong>You cannot change it later.</strong>
                  </p>
                </div>
              </div>
            </fieldset>

            {/* Stage 2: Visual 6-Class First-Six Ancestor Grid */}
            <fieldset className="anc-ob-fieldset" disabled={asking}>
              <legend className="anc-ob-legend">
                <PixelIcon name="sparkle" scale={1} />
                Your first creature
              </legend>

              <div className="anc-ob-ancestor-intro">
                <p>
                  Pick a class. You get one creature of it, and its five skills are a surprise.{" "}
                  <strong>You can only pick once.</strong>
                </p>
                <Badge tone="energy">6 Ancestral Lineages</Badge>
              </div>

              {classes === undefined && (
                <p className="anc-ob-loading">
                  <PixelIcon name="sparkle" scale={1} />
                  Loading…
                </p>
              )}

              {classes && (
                <div className="anc-ob-class-grid">
                  {classes.map(({ id, name, theme }) => {
                    const meta = getClassMeta(id);
                    const parts = isRootClassId(id) ? DEFAULT_CLASS_PARTS[id] : [];
                    const selected = classId === id;
                    const cardStyle = {
                      "--anc-ob-class-color": meta.color,
                      "--anc-ob-class-soft": meta.softBg,
                    } as CSSProperties;

                    return (
                      <label
                        key={id}
                        style={cardStyle}
                        data-class-choice={id}
                        data-selected={selected ? "true" : "false"}
                        className={`anc-ob-class-card${selected ? " anc-ob-class-card--selected" : ""}${
                          asking ? " anc-ob-class-card--locked" : ""
                        }`}
                      >
                        <input
                          className="anc-ob-class-card__radio"
                          type="radio"
                          name="class"
                          required
                          value={id}
                          checked={selected}
                          onChange={() => setClassId(id)}
                        />

                        <div className="anc-ob-class-card__head">
                          <ClassBadge classId={id} showElement />
                          <span className="anc-ob-class-card__seal" aria-hidden="true">
                            {selected ? (
                              <>
                                <PixelIcon name="sparkle" scale={1} />
                                CHOSEN
                              </>
                            ) : (
                              "PICK"
                            )}
                          </span>
                        </div>

                        <div className="anc-ob-class-card__stage">
                          <span className="anc-ob-class-card__plinth" aria-hidden="true" />
                          <CreatureSprite
                            classId={id}
                            parts={parts}
                            scale={2}
                            animate="idle"
                            label={`${name} starter preview`}
                          />
                        </div>

                        <div className="anc-ob-class-card__body">
                          <div className="anc-ob-class-card__title-row">
                            <strong className="anc-ob-class-card__name">{name}</strong>
                            <span className="anc-ob-class-card__role">{meta.role}</span>
                          </div>
                          <p className="anc-ob-class-card__theme">{theme}</p>
                        </div>

                        {(meta.strongAgainst || meta.weakAgainst) && (
                          <div className="anc-ob-class-card__matchup">
                            {meta.strongAgainst && (
                              <span className="anc-ob-match-up">
                                Strong vs {CLASS_META[meta.strongAgainst].name}
                              </span>
                            )}
                            {meta.weakAgainst && (
                              <span className="anc-ob-match-down">
                                Weak vs {CLASS_META[meta.weakAgainst].name}
                              </span>
                            )}
                          </div>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </fieldset>

            <p role="alert" className="anc-ob-alert">
              {message}
            </p>

            {/* Stage 3: Dramatic Carved Confirmation Banner or Submit Strip */}
            {asking ? (
              <div className="anc-ob-confirm-banner">
                <div className="anc-ob-confirm-inner">
                  <div className="anc-ob-confirm-preview">
                    {classId && (
                      <div className="anc-ob-confirm-medallion">
                        <CreatureSprite
                          classId={classId}
                          parts={selectedParts}
                          scale={1}
                          animate="idle"
                          label={`${className ?? classId} seal preview`}
                        />
                      </div>
                    )}
                    <div className="anc-ob-confirm-copy">
                      <span className="anc-ob-confirm-kicker">
                        <PixelIcon name="sparkle" scale={1} />
                        IRREVERSIBLE SHRINE SEAL
                      </span>
                      <p role="alert" className="anc-ob-confirm-alert">
                        <strong>
                          {className}, for good? You cannot pick again, and your day will always reset at {resetTime}.
                        </strong>
                      </p>
                      <div className="anc-ob-confirm-facts">
                        {displayName.trim() && <Badge tone="neutral">{displayName.trim()}</Badge>}
                        {classId && <ClassBadge classId={classId} size="sm" showElement />}
                        {resetTime && (
                          <Badge tone="energy">
                            Resets {resetTime} · {timeZone}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="anc-ob-confirm-actions">
                    <Button
                      variant="primary"
                      onClick={() => {
                        setAsking(false);
                        void run(async () => onMade(await create({ displayName, resetTime, timeZone, classId })));
                      }}
                    >
                      Yes, make my player
                    </Button>
                    <Button onClick={() => setAsking(false)}>No, go back</Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="anc-ob-submit-bar">
                <div className="anc-ob-submit-summary">
                  {classId ? (
                    <>
                      <span>Selected ancestor:</span>
                      <ClassBadge classId={classId} showElement />
                    </>
                  ) : (
                    <span>Choose your name, daily reset hour, and one of the First Six to continue.</span>
                  )}
                </div>
                <Button type="submit" variant="primary">
                  Make my player
                </Button>
              </div>
            )}
          </form>
        </Card>
      </div>
    </PageFrame>
  );
}
