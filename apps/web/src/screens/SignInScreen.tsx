import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { useState, type FormEvent } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Card, PageFrame } from "../ui-kit";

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

export function SignInScreen() {
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth);
  const [isNew, setIsNew] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const result = await (isNew ? signUp : signIn)({ username, password });
    if (result.status === "error") {
      setProblem(PROBLEMS[result.userError.error] ?? "Something went wrong. Please try again.");
    }
  };

  return (
    <PageFrame title="Ancestra">
      <Card title={isNew ? "Create an account" : "Sign in"}>
        <form onSubmit={(event) => void submit(event)}>
          <p>
            <label htmlFor="username">Username</label>{" "}
            <input
              id="username"
              autoComplete="username"
              autoCapitalize="none"
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </p>
          <p>
            <label htmlFor="password">Password</label>{" "}
            <input
              id="password"
              type="password"
              autoComplete={isNew ? "new-password" : "current-password"}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </p>
          <p role="alert">{problem}</p>
          <Button type="submit" variant="primary" disabled={signingIn || signingUp}>
            {isNew ? "Create account" : "Sign in"}
          </Button>{" "}
          <Button
            variant="ghost"
            onClick={() => {
              setIsNew(!isNew);
              setProblem(null);
            }}
          >
            {isNew ? "I already have an account" : "I am new here"}
          </Button>
          {isNew && <p>Use at least 10 characters. A forgotten password cannot be reset by email yet, so keep it safe.</p>}
        </form>
      </Card>
    </PageFrame>
  );
}
