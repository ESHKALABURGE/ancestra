import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { useState, type CSSProperties, type FormEvent } from "react";
import { api } from "../../../../convex/_generated/api";
import {
  Badge,
  Button,
  Card,
  CLASS_META,
  ClassBadge,
  CreatureSprite,
  DEFAULT_CLASS_PARTS,
  PageFrame,
  PixelIcon,
  RpgInput,
  type RootClassId,
} from "../ui-kit";
import { OnboardingStyles } from "./onboardingStyles";

const PROBLEMS: Record<string, string> = {
  USERNAME_TAKEN: "That username is taken. Try another, or sign in instead.",
  USER_NOT_FOUND: "There is no account with that username.",
  INVALID_CREDENTIALS: "That password is not right.",
  RATE_LIMITED: "Too many tries. Wait a little and try again.",
  PASSWORD_TOO_SHORT: "Use a password of at least 10 characters.",
  PASSWORD_TOO_COMMON: "That password is too easy to guess. Use another.",
  PASSWORD_HAS_SURROUNDING_WHITESPACE: "The password cannot start or end with a space.",
  USERNAME_HAS_SURROUNDING_WHITESPACE: "The username cannot start or end with a space.",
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
    if (result.status === "error") {
      setProblem(PROBLEMS[result.userError.error] ?? "Something went wrong. Please try again.");
    }
  };

  const passwordReady = password.length >= 10;

  return (
    <PageFrame
      title="Ancestra"
      focusMode
      className="anc-ob-frame"
      status={
        <span className="anc-ob-header-pill">
          <PixelIcon name="sparkle" scale={1} />
          Daylight Shrine
        </span>
      }
    >
      <OnboardingStyles />
      <div className="anc-ob-shell anc-ob-signin">
        <div className="anc-ob-portal">
          {/* Left / Top: Daylight Shrine Hero Vista & Animated Creature Showcase */}
          <section className="anc-ob-hero-col" aria-label="Welcome to Ancestra">
            <div className="anc-ob-hero-monument">
              <div className="anc-ob-hero-stage">
                <img
                  className="anc-ob-hero-img"
                  src="/assets/ui/hero-shrine.png"
                  alt="Sunlit 16-bit pixel-art island vista with an ancient mossy stone shrine, turquoise coast, and smoking volcano"
                  width={960}
                  height={540}
                />
                <div className="anc-ob-hero-vignette" aria-hidden="true" />
                <div className="anc-ob-hero-ribbon">
                  <PixelIcon name="sparkle" scale={1} />
                  SUNLIT ISLAND · SIX ANCIENT LINEAGES
                </div>
                <div className="anc-ob-hero-crest">
                  <div className="anc-ob-hero-title-row">
                    <span className="anc-ob-hero-diamond" aria-hidden="true" />
                    <p className="anc-ob-hero-title">ANCESTRA</p>
                    <span className="anc-ob-hero-diamond" aria-hidden="true" />
                  </div>
                  <p className="anc-ob-hero-tagline">
                    Real-life habits awaken ancient creatures across one mystical island
                  </p>
                </div>
              </div>
            </div>

            <div className="anc-ob-parade-panel" aria-label="Ancient creature showcase">
              <div className="anc-ob-parade-head">
                <span className="anc-ob-parade-label">
                  <PixelIcon name="team" scale={1} />
                  FIRST-SIX GUARDIANS
                </span>
                <span className="anc-ob-parade-sub">5 modular genes · 150 distinct parts</span>
              </div>

              <div className="anc-ob-parade-grid">
                {SHOWCASE_COMPANIONS.map(({ classId, facing }) => {
                  const meta = CLASS_META[classId];
                  const tileStyle = { "--anc-ob-tile-soft": meta.softBg } as CSSProperties;
                  return (
                    <div key={classId} className="anc-ob-parade-tile" style={tileStyle}>
                      <div className="anc-ob-parade-sprite">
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

              <div className="anc-ob-pillars">
                <div className="anc-ob-pillar">
                  <span className="anc-ob-pillar__icon" aria-hidden="true">
                    <PixelIcon name="tasks" scale={1} />
                  </span>
                  <span>Tick real habits for daily Energy</span>
                </div>
                <div className="anc-ob-pillar">
                  <span className="anc-ob-pillar__icon" aria-hidden="true">
                    <PixelIcon name="world" scale={1} />
                  </span>
                  <span>Explore a 9×9 pixel island world</span>
                </div>
                <div className="anc-ob-pillar">
                  <span className="anc-ob-pillar__icon" aria-hidden="true">
                    <PixelIcon name="pvp" scale={1} />
                  </span>
                  <span>3v3 tactical fights &amp; breeding</span>
                </div>
              </div>
            </div>
          </section>

          {/* Right / Bottom: Tactile Parchment Sign-In / Create-Account Shrine Card */}
          <div className="anc-ob-auth-col">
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

            <Card title={isNew ? "Create an account" : "Sign in"} tone="highlight">
              <p className="anc-ob-auth-intro">
                {isNew
                  ? "Claim your traveler's seal to step onto the island and awaken your first creature."
                  : "Step through the sunlit stone arch and pick up today's adventure."}
              </p>

              <form className="anc-ob-auth-form" onSubmit={(event) => void submit(event)}>
                <RpgInput
                  id="username"
                  label="Username"
                  autoComplete="username"
                  autoCapitalize="none"
                  placeholder="Traveler username"
                  required
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                />

                <RpgInput
                  id="password"
                  label="Password"
                  type="password"
                  autoComplete={isNew ? "new-password" : "current-password"}
                  placeholder={isNew ? "At least 10 characters" : "Enter your password"}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />

                {isNew && (
                  <div className="anc-ob-password-guide">
                    <div className="anc-ob-password-meter">
                      <strong>Shrine Seal Guidance</strong>
                      <Badge tone={passwordReady ? "success" : "neutral"}>
                        {passwordReady ? "10+ chars ready" : `${password.length} / 10 chars`}
                      </Badge>
                    </div>
                    <p>
                      Use at least 10 characters. A forgotten password cannot be reset by email yet, so keep it safe.
                    </p>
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
    </PageFrame>
  );
}
