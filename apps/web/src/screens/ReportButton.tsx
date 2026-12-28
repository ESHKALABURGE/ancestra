import { useEffect, useRef, useState } from "react";
import { SITE_VERSION } from "../errors/audience";
import { currentPage, currentPlayer } from "../errors/crash";
import { problemText } from "../errors/problemText";
import { currentTrail } from "../errors/steps";
import { Button, copyErrorDetails, currentLook } from "../ui-kit";
import { NEWS } from "./patchNotes";

export const REPORT_WORDS = {
  button: "Something's wrong",
  copied: "Copied. Paste it in the family chat and say what went wrong.",
  byHand: "Your browser did not let us copy it. Copy this text and paste it in the family chat.",
};

/** The newest release, and which version of the website this is. */
const version = [NEWS.releases[0]?.version, SITE_VERSION && `(${SITE_VERSION})`].filter(Boolean).join(" ");

export const textNow = () =>
  problemText(currentTrail(), {
    page: currentPage(),
    now: new Date(),
    playerName: currentPlayer(),
    version,
    look: currentLook(),
    screen: { width: window.innerWidth, height: window.innerHeight },
    agent: navigator.userAgent,
    asApp: window.matchMedia?.("(display-mode: standalone)").matches,
  });

/** The text to copy by hand, all of it chosen already. */
export function ByHand({ text }: { text: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => box.current?.select(), [text]);
  return <textarea ref={box} className="anc-report__text" readOnly rows={8} aria-label="Text about what went wrong" value={text} />;
}

/**
 * One press copies a short text about what the player was doing, ready for the family chat. Nothing is sent anywhere,
 * and the page, or the fight, stays as it is.
 */
export function ReportButton() {
  const [state, setState] = useState<{ copied: boolean; text: string } | null>(null);
  const said = useRef<HTMLParagraphElement>(null);
  // On a phone it would appear under the bar at the bottom.
  useEffect(() => {
    if (state) said.current?.scrollIntoView({ block: "center" });
  }, [state]);
  const copy = () => {
    const text = textNow();
    void copyErrorDetails(text).then((how) => setState({ copied: how === "copied", text }));
  };
  return (
    <>
      <Button size="small" onClick={copy}>
        {REPORT_WORDS.button}
      </Button>
      <p ref={said} className="anc-report__said" role="status">
        {state && (state.copied ? REPORT_WORDS.copied : REPORT_WORDS.byHand)}
      </p>
      {state && !state.copied && <ByHand text={state.text} />}
    </>
  );
}
