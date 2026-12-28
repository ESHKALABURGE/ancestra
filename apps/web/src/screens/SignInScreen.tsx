import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { useState, type FormEvent } from "react";
import { api } from "../../../../convex/_generated/api";
import { showCrash } from "../errors/crash";
import { wordsForPlayer } from "../errors/errorReport";
import {
  Button,
  CLASS_META,
  MUSIC_PLAYLISTS,
  PageFrame,
  RpgInput,
  SoundToggleButton,
  useMusicState,
  useZoneMusic,
  type RootClassId,
  picture,
} from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { ClassFigure } from "./ClassFigure";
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

const THE_SIX: readonly RootClassId[] = ["emberoth", "gravorn", "thalune", "zephyrn", "noctharn", "briaroth"];

/** Signing in, or making an account: the island, the six classes, and one sheet. */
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

  return (
    <PageFrame
      title="Ancestra"
      focusMode
      fullBleed
      className="anc-ob-frame anc-ob-frame--signin"
      status={
        <div className="anc-ob-bar">
          <span
            className={cx("anc-ob-music-pill", musicState.muted ? "anc-ob-music-pill--muted" : musicState.playing && "anc-ob-music-pill--playing")}
            data-music-indicator="signin"
            data-music-track={signInTrack.title}
            aria-label={`${musicState.muted ? "Theme song muted" : "Theme song"}: ${signInTrack.title}`}
          >
            <svg width={14} height={14} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
              <path d="M4 1h7v2H4zM4 3h1v5H4zM10 3h1v4h-1zM2 7h3v1H2zM1 8h4v2H1zM2 10h3v1H2zM8 6h3v1H8zM7 7h4v2H7zM8 9h3v1H8z" />
            </svg>
            <span>{signInTrack.title}</span>
          </span>
          <SoundToggleButton compact />
        </div>
      }
    >
      <OnboardingStyles />
      <img className="anc-ob-painting" src={picture("/assets/ui/hero-shrine.png")} alt="" width={960} height={540} />
      <div className="anc-ob-shade" aria-hidden="true" />
      <div className="anc-ob-stage anc-ob-signin">
        <div className="anc-ob-name">
          <p className="anc-ob-name__big">Ancestra</p>
          <p className="anc-ob-name__words">What you do in real life wakes ancient creatures.</p>
        </div>
        <section className="anc-pn anc-ob-sheet" aria-label={isNew ? "Create an account" : "Sign in"}>
          <div className="anc-tabs" role="group" aria-label="Do you have an account?">
            <button type="button" aria-pressed={!isNew} onClick={() => switchMode(false)}>
              Sign in
            </button>
            <button type="button" aria-pressed={isNew} onClick={() => switchMode(true)}>
              I am new here
            </button>
          </div>
          <form onSubmit={(event) => void submit(event)}>
            <RpgInput
              id="username"
              label="Username"
              autoComplete="username"
              autoCapitalize="none"
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
            <RpgInput
              id="password"
              label="Password"
              type="password"
              autoComplete={isNew ? "new-password" : "current-password"}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              hint={isNew ? "At least 10 characters. It cannot be reset by email yet, so keep it safe." : undefined}
            />
            <p role="alert" className="anc-ob-alert">
              {problem}
            </p>
            <Button type="submit" variant="primary" disabled={signingIn || signingUp}>
              {isNew ? "Create account" : "Sign in"}
            </Button>
          </form>
        </section>
        <ul className="anc-ob-six" aria-label="The six classes">
          {THE_SIX.map((classId) => (
            <li key={classId}>
              <ClassFigure classId={classId} name={CLASS_META[classId].name} />
              <b>{CLASS_META[classId].name}</b>
            </li>
          ))}
        </ul>
      </div>
    </PageFrame>
  );
}
