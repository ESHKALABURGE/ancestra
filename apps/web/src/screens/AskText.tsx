import { useId, useState } from "react";
import { Button } from "../ui-kit";
import { GO_BACK } from "./ConfirmButton";

/**
 * A button that asks the player to write one line before anything is sent. "No, go back" sends nothing.
 *
 * What was written stays when the server refuses it, so it can be corrected. `asking` starts it already asking,
 * for the tests. Plain on purpose: how it looks is Jasper's to style.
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
      <Button size="small" disabled={disabled} aria-label={spokenName} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSend(text);
      }}
    >
      <label htmlFor={id}>{question}</label>{" "}
      <input id={id} required autoComplete="off" value={text} onChange={(event) => setText(event.target.value)} />{" "}
      <Button type="submit" size="small" variant="primary" disabled={disabled}>
        {yes}
      </Button>{" "}
      <Button size="small" disabled={disabled} onClick={() => setAsking(false)}>
        {GO_BACK}
      </Button>
    </form>
  );
}
