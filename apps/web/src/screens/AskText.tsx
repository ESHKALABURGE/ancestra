import { useId, useState } from "react";
import { Button } from "../ui-kit";
import { GO_BACK } from "./ConfirmButton";

/**
 * A button that asks the player to write one line before anything is sent. "No, go back" sends nothing.
 *
 * What was written stays when the server refuses it, so it can be corrected. `asking` starts it already asking,
 * for the tests.
 */
export function AskText({
  label,
  spokenName,
  question,
  yes,
  disabled,
  onSend,
  asking: startAsking = false,
}: {
  label: string;
  spokenName?: string;
  question: string;
  yes: string;
  disabled: boolean;
  onSend: (text: string) => void;
  asking?: boolean;
}) {
  const [asking, setAsking] = useState(startAsking);
  const [text, setText] = useState("");
  const id = useId();
  if (!asking) {
    return (
      <Button disabled={disabled} aria-label={spokenName} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }
  return (
    <form
      className="anc-ask"
      onSubmit={(event) => {
        event.preventDefault();
        onSend(text);
      }}
    >
      <label htmlFor={id}>{question}</label>
      <input id={id} required autoComplete="off" value={text} onChange={(event) => setText(event.target.value)} />
      <span className="anc-ask__answers">
        <Button type="submit" variant="primary" disabled={disabled}>
          {yes}
        </Button>
        <Button disabled={disabled} onClick={() => setAsking(false)}>
          {GO_BACK}
        </Button>
      </span>
    </form>
  );
}
