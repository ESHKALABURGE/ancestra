import { useAuthActions } from "@convex-dev/auth/react";
import { Button, Card } from "../ui-kit";
import { SavedErrors } from "./SavedErrors";

/** Plain for now: the one place to sign out. Jasper decides what else a profile shows (D-48). */
export function ProfileScreen() {
  const { signOut } = useAuthActions();
  return (
    <>
      <Card title="Your account">
        <Button variant="ghost" onClick={() => void signOut()}>
          Sign out
        </Button>
      </Card>
      <SavedErrors />
    </>
  );
}
