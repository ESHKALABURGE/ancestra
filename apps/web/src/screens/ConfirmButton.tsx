import { useState } from "react";
import { Button } from "../ui-kit";

/** What the button that calls it off says. */
export const GO_BACK = "No, go back";

/**
 * A button for something that cannot be undone (card #332). The first press only asks. It is done on the second
 * press, of the button that says exactly what will happen, and "No, go back" changes nothing.
 *
 * `question` is what is asked, and `yes` what the second button says. `asking` starts it already asking, for
 * the tests. Plain on purpose: how it looks is Jasper's to style.
 */
export function ConfirmButton({
  label,
  spokenName,
  question,
  yes,
  variant,
  disabled,
  onConfirm,
  asking: startAsking = false,
}: {
  label: string;
  spokenName?: string;
  question: string;
  yes: string;
  variant?: "primary" | "danger";
  disabled: boolean;
  onConfirm: () => void;
  asking?: boolean;
}) {
  const [asking, setAsking] = useState(startAsking);
  if (!asking) {
    return (
      <Button variant={variant} disabled={disabled} aria-label={spokenName} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }
  return (
    <>
      <strong role="alert">{question}</strong>{" "}
      <Button
        variant={variant}
        disabled={disabled}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {yes}
      </Button>{" "}
      <Button disabled={disabled} onClick={() => setAsking(false)}>
        {GO_BACK}
      </Button>
    </>
  );
}
