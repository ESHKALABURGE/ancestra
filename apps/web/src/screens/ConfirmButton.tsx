import { useState, type ReactNode } from "react";
import { Button } from "../ui-kit";
import { useSettled } from "./useSettled";

/** What the button that calls it off says. */
export const GO_BACK = "No, go back";

/**
 * A button for something that cannot be undone (card #332). The first press only asks. It is done on the second
 * press, of the button that says exactly what will happen, and "No, go back" changes nothing. A double tap only asks.
 *
 * `question` is what is asked, and `yes` what the second button says. `onAsk` is told about the first press, for a
 * question that has to be looked up, `onGoBack` when they decide against it, and while `waiting` the second button cannot be pressed. `asking` starts it already asking, for
 * the tests.
 */
export function ConfirmButton({
  label,
  spokenName,
  question,
  yes,
  variant,
  size,
  disabled,
  waiting = false,
  onAsk,
  onConfirm,
  onGoBack,
  asking: startAsking = false,
}: {
  label: ReactNode;
  spokenName?: string;
  question: string;
  yes: string;
  variant?: "primary" | "danger";
  /** The size of the first button. */
  size?: "small";
  disabled: boolean;
  waiting?: boolean;
  onAsk?: () => void;
  onConfirm: () => void;
  onGoBack?: () => void;
  asking?: boolean;
}) {
  const [asking, setAsking] = useState(startAsking);
  const settled = useSettled(asking);
  if (!asking) {
    return (
      <Button
        variant={variant}
        size={size}
        disabled={disabled}
        aria-label={spokenName}
        onClick={() => {
          setAsking(true);
          onAsk?.();
        }}
      >
        {label}
      </Button>
    );
  }
  return (
    <span className="anc-ask">
      <strong role="alert">{question}</strong>{" "}
      <span className="anc-ask__answers">
        <Button
          variant={variant}
          disabled={disabled || waiting}
          onClick={() => {
            if (!settled()) return;
            setAsking(false);
            onConfirm();
          }}
        >
          {yes}
        </Button>{" "}
        <Button
          disabled={disabled}
          onClick={() => {
            if (!settled()) return;
            setAsking(false);
            onGoBack?.();
          }}
        >
          {GO_BACK}
        </Button>
      </span>
    </span>
  );
}
