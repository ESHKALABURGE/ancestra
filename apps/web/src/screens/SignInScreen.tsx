import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { useState, type CSSProperties, type FormEvent } from "react";
import { api } from "../../../../convex/_generated/api";
import { showCrash } from "../errors/crash";
import { wordsForPlayer } from "../errors/errorReport";
import {
  Badge,
  Button,
  Card,
  CLASS_META,
  ClassBadge,
  CreatureSprite,
  DEFAULT_CLASS_PARTS,
  MUSIC_PLAYLISTS,
  PageFrame,
  PixelIcon,
  RpgInput,
  SoundToggleButton,
  useMusicState,
  useZoneMusic,
  type RootClassId,
} from "../ui-kit";
import { OnboardingStyles } from "./onboardingStyles";

const PROBLEMS: Record<string, string> = {
  USERNAME_TAKEN: "Username taken. Try another or sign in.",
  USER_NOT_FOUND: "No account with that username.",
  INVALID_CREDENTIALS: "Wrong password.",
  RATE_LIMITED: "Too many tries. Wait a moment and retry.",
  PASSWORD_TOO_SHORT: "Use at least 10 characters.",
  PASSWORD_TOO_COMMON: "Password is too common. Pick another.",
  PASSWORD_HAS_SURROUNDING_WHITESPACE: "Password cannot start or end with a space.",
  USERNAME_HAS_SURROUNDING_WHITESPACE: "Username cannot start or end with a space.",
};

const SHOWCASE_COMPANIONS: readonly { classId: RootClassId; facing: "right" | "left" }[] = [
  { classId: "emberoth", facing: "right" },
  { classId: "gravorn", facing: "right" },
  { classId: "thalune", facing: "right" },
  { classId: "zephyrn", facing: "left" },
  { classId: "noctharn", facing: "left" },
  { classId: "briaroth", facing: "left" },
];

export function SignInScreen() {
  useZoneMusic("signin");
  const musicState = useMusicState();
  const signInTrack =
    musicState.zone === "signin" && musicState.track ? musicState.track : MUSIC_PLAYLISTS.signin[0];
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth);
  const [isNew, setIsNew] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const switchMode = (nextIsNew: boolean) => {
    setIsNew(nextIsNew);
    setProblem(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    const result = await (isNew ? signUp : signIn)({ username, password });
    if (result.status !== "error") return;
    const { userError } = result;
    // The login service never throws: this is how it hands over an error it did not expect.
    if (userError.error !== "OTHER_ERROR") return setProblem(PROBLEMS[userError.error] ?? "Something went wrong. Try again.");
    const words = wordsForPlayer(userError.cause);
    if (words === null) showCrash(userError.cause);
    else setProblem(words);
  };

  const passwordReady = password.length >= 10;

  return (
    <PageFrame
      title={
        <span className="anc-ob-wordmark">
          <span className="anc-ob-wordmark__gem" aria-hidden="true" />
          ANCESTRA
        </span>
      }
      focusMode
      fullBleed
      className="anc-ob-frame anc-ob-frame--signin"
      status={
        <div className="anc-ob-topbar-actions">
          <span className="anc-ob-header-pill anc-ob-header-pill--glass">
            <PixelIcon name="sparkle" scale={1} />
            Daylight Shrine
          </span>
          <span
            className={`anc-ob-header-pill anc-ob-header-pill--glass anc-ob-music-pill${
              musicState.muted
                ? " anc-ob-music-pill--muted"
                : musicState.playing
                  ? " anc-ob-music-pill--playing"
                  : ""
            }`}
            data-music-indicator="signin"
            data-music-track={signInTrack.title}
            title={musicState.muted ? `Theme muted: ${signInTrack.title}` : `Theme song: ${signInTrack.title}`}
            aria-label={
              musicState.muted ? `Theme song muted: ${signInTrack.title}` : `Theme song: ${signInTrack.title}`
            }
          >
            <svg
              width={12}
              height={12}
              viewBox="0 0 12 12"
              shapeRendering="crispEdges"
              aria-hidden="true"
              focusable="false"
              className="anc-ob-music-pill__icon"
            >
              <path
                fill="currentColor"
                d="M4 1h7v2H4zM4 3h1v5H4zM10 3h1v4h-1zM2 7h3v1H2zM1 8h4v2H1zM2 10h3v1H2zM8 6h3v1H8zM7 7h4v2H7zM8 9h3v1H8z"
              />
            </svg>
            <span className="anc-ob-music-pill__title">{signInTrack.title}</span>
          </span>
          <SoundToggleButton compact className="anc-ob-sound-toggle" />
        </div>
      }
    >
      <OnboardingStyles />
      <div className="anc-ob-signin-stage" data-fullbleed-signin="true">
        {/* Full-bleed edge-to-edge painted Daylight Shrine island vista */}
        <div className="anc-ob-backdrop">
          <img
            className="anc-ob-backdrop__img"
            src="/assets/ui/hero-shrine.png"
            alt="Sunlit 16-bit island shrine, coast, and volcano"
            width={960}
            height={540}
          />
          <div className="anc-ob-backdrop__glow" aria-hidden="true" />
          <div className="anc-ob-backdrop__scrim" aria-hidden="true" />
          <div className="anc-ob-backdrop__motes" aria-hidden="true">
            <span className="anc-ob-ambient-mote anc-ob-ambient-mote--1" />
            <span className="anc-ob-ambient-mote anc-ob-ambient-mote--2" />
            <span className="anc-ob-ambient-mote anc-ob-ambient-mote--3" />
            <span className="anc-ob-ambient-mote anc-ob-ambient-mote--4" />
            <span className="anc-ob-ambient-mote anc-ob-ambient-mote--5" />
            <span className="anc-ob-ambient-mote anc-ob-ambient-mote--6" />
            <span className="anc-ob-ambient-mote anc-ob-ambient-mote--7" />
            <span className="anc-ob-ambient-mote anc-ob-ambient-mote--8" />
          </div>
        </div>

        {/* Floating Daylight Shrine Foreground Over the Living World */}
        <div className="anc-ob-signin-foreground">
          <div className="anc-ob-portal">
            {/* Left / Top: Unboxed Floating Hero Title & Sunlit Feature Pills */}
            <section className="anc-ob-hero-col" aria-label="Welcome to Ancestra">
              <div className="anc-ob-hero-eyebrow">
                <PixelIcon name="sparkle" scale={1} />
                SIX ANCIENT LINEAGES
              </div>

              <div className="anc-ob-hero-crest">
                <div className="anc-ob-hero-title-row">
                  <span className="anc-ob-hero-diamond" aria-hidden="true" />
                  <p className="anc-ob-hero-title">ANCESTRA</p>
                  <span className="anc-ob-hero-diamond" aria-hidden="true" />
                </div>
                <div className="anc-ob-hero-rule" aria-hidden="true" />
                <p className="anc-ob-hero-tagline">
                  Real-life habits awaken ancient creatures across one mystical island
                </p>
              </div>

              <div className="anc-ob-pillars" aria-label="Game highlights">
                <div className="anc-ob-pillar">
                  <span className="anc-ob-pillar__icon" aria-hidden="true">
                    <PixelIcon name="tasks" scale={1} />
                  </span>
                  <span>Real tasks earn Energy</span>
                </div>
                <div className="anc-ob-pillar">
                  <span className="anc-ob-pillar__icon" aria-hidden="true">
                    <PixelIcon name="world" scale={1} />
                  </span>
                  <span>Explore a 9x9 island</span>
                </div>
                <div className="anc-ob-pillar">
                  <span className="anc-ob-pillar__icon" aria-hidden="true">
                    <PixelIcon name="pvp" scale={1} />
                  </span>
                  <span>3v3 battles &amp; breeding</span>
                </div>
              </div>
            </section>

            {/* Right / Bottom: Cohesive Frosted Warm-Parchment Shrine Portal */}
            <div className="anc-ob-auth-col">
              <div className="anc-ob-auth-shrine">
                <div className="anc-ob-mode-switch" role="group" aria-label="Account mode">
                  <button
                    type="button"
                    className={`anc-ob-mode-btn${!isNew ? " anc-ob-mode-btn--active" : ""}`}
                    aria-pressed={!isNew}
                    onClick={() => switchMode(false)}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    className={`anc-ob-mode-btn${isNew ? " anc-ob-mode-btn--active" : ""}`}
                    aria-pressed={isNew}
                    onClick={() => switchMode(true)}
                  >
                    I am new here
                  </button>
                </div>

                <Card
                  title={isNew ? "Create an account" : "Sign in"}
                  tone="highlight"
                  className="anc-ob-auth-card"
                >
                  <p className="anc-ob-auth-intro">
                    {isNew
                      ? "Claim your seal and awaken your first creature."
                      : "Return to the shrine and pick up today's run."}
                  </p>

                  <form className="anc-ob-auth-form" onSubmit={(event) => void submit(event)}>
                    <RpgInput
                      id="username"
                      label="Username"
                      autoComplete="username"
                      autoCapitalize="none"
                      placeholder="Your username"
                      required
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                    />

                    <RpgInput
                      id="password"
                      label="Password"
                      type="password"
                      autoComplete={isNew ? "new-password" : "current-password"}
                      placeholder={isNew ? "10+ characters" : "Your password"}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />

                    {isNew && (
                      <div className="anc-ob-password-guide">
                        <div className="anc-ob-password-meter">
                          <strong>Password rule</strong>
                          <Badge tone={passwordReady ? "success" : "neutral"}>
                            {passwordReady ? "Ready" : `${password.length}/10`}
                          </Badge>
                        </div>
                        <p>10+ characters. No email reset yet, so save it safely.</p>
                      </div>
                    )}

                    <p role="alert" className="anc-ob-alert">
                      {problem}
                    </p>

                    <div className="anc-ob-auth-actions">
                      <Button type="submit" variant="primary" fullWidth disabled={signingIn || signingUp}>
                        {isNew ? "Create account" : "Sign in"}
                      </Button>
                    </div>

                    {isNew && (
                      <div className="anc-ob-auth-footer">
                        <Button variant="ghost" size="small" onClick={() => switchMode(false)}>
                          I already have an account
                        </Button>
                      </div>
                    )}
                  </form>
                </Card>
              </div>
            </div>
          </div>

          {/* Bottom Horizon Guardian Ribbon: The First Six */}
          <section className="anc-ob-horizon-ribbon" aria-label="Ancient creature showcase">
            <div className="anc-ob-horizon-head">
              <span className="anc-ob-horizon-label">
                <PixelIcon name="team" scale={1} />
                THE FIRST SIX
              </span>
              <span className="anc-ob-horizon-sub">5 genes · 150 parts</span>
            </div>

            <div className="anc-ob-horizon-track">
              {SHOWCASE_COMPANIONS.map(({ classId, facing }) => {
                const meta = CLASS_META[classId];
                const guardianStyle = {
                  "--anc-ob-tile-soft": meta.softBg,
                  "--anc-ob-tile-accent": meta.color,
                } as CSSProperties;
                return (
                  <div key={classId} className="anc-ob-horizon-guardian" style={guardianStyle}>
                    <div className="anc-ob-horizon-sprite">
                      <span className="anc-ob-horizon-aura" aria-hidden="true" />
                      <span className="anc-ob-horizon-shadow" aria-hidden="true" />
                      <CreatureSprite
                        classId={classId}
                        parts={DEFAULT_CLASS_PARTS[classId]}
                        scale={1}
                        facing={facing}
                        animate="idle"
                        label={`${meta.name} guardian`}
                      />
                    </div>
                    <ClassBadge classId={classId} size="sm" />
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </PageFrame>
  );
}
