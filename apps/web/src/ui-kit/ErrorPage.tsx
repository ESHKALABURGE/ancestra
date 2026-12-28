// Error page look (#510). Kristian's side catches the error and decides which audience sees it;
// this file is only how it looks. Two versions:
//   - "testing": short reason + "Copy details" button, for the four of us while we test.
//   - "player":  says something went wrong and that we'll get back to them. Never shows the reason.
import { useId, useState } from "react";
import { Button } from "./Button";
import { cx } from "./cx";
import { glyphPath } from "./PixelIcon";
import { ThemeStyles } from "./ThemeStyles";

export type ErrorPageAudience = "testing" | "player";
export type ErrorCopyState = "idle" | "copied" | "failed";

/** All words on the page in one place, so wording changes never touch layout. */
export const ERROR_PAGE_TEXT = {
  player: {
    tag: "Shrine closed",
    title: "Something went wrong",
    body: "It's not you. Something broke on our side. We'll look into it and get back to you.",
  },
  testing: {
    tag: "Testing build",
    title: "Something broke",
    reasonLabel: "What happened",
    noReason: "No reason was given.",
    copy: "Copy details",
    copied: "Copied",
    copiedStatus: "Details copied. Paste them into the card or chat.",
    failedStatus: "Couldn't copy. Select the details below and copy them by hand.",
    detailsLabel: "Error details",
  },
  reload: "Reload the game",
} as const;

/**
 * Cracked shrine tablet, 16×16 native pixels.
 * o = ink outline, s = stone, g = sunlight glint, c = crack, d = timber plinth.
 */
export const ERROR_GLYPH_ROWS = [
  "....oooooooo....",
  "...osssssssgo...",
  "..osssscsssggo..",
  ".osssssccssssso.",
  ".ossssscsssssso.",
  ".osssscssssssso.",
  ".osssscccssssso.",
  ".ossssssccsssso.",
  ".osssssssscssso.",
  ".osssssssccssso.",
  ".ossssssscsssso.",
  ".osssssscssssso.",
  ".oooooooooooooo.",
  "oddddddddddddddo",
  "oddddddddddddddo",
  "oooooooooooooooo",
] as const;

export const ERROR_GLYPH_GRID = 16;

const GLYPH_TONES = [
  ["o", "anc-error-glyph__ink"],
  ["s", "anc-error-glyph__stone"],
  ["g", "anc-error-glyph__glint"],
  ["c", "anc-error-glyph__crack"],
  ["d", "anc-error-glyph__timber"],
] as const;

/** Keeps only one tone's pixels as `#`, so the shared `glyphPath` can draw it. */
export function glyphRowsFor(rows: readonly string[], tone: string): string[] {
  return rows.map((row) => Array.from(row, (ch) => (ch === tone ? "#" : ".")).join(""));
}

function ErrorGlyph() {
  const size = ERROR_GLYPH_GRID * 4;
  return (
    <svg
      className="anc-error-glyph"
      width={size}
      height={size}
      viewBox={`0 0 ${ERROR_GLYPH_GRID} ${ERROR_GLYPH_GRID}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {GLYPH_TONES.map(([tone, className]) => (
        <path key={tone} className={className} d={glyphPath(glyphRowsFor(ERROR_GLYPH_ROWS, tone))} />
      ))}
    </svg>
  );
}

export interface ClipboardLike {
  writeText(text: string): Promise<void>;
}

function browserClipboard(): ClipboardLike | undefined {
  return typeof navigator === "undefined" ? undefined : navigator.clipboard;
}

/** Copies the details. Never throws: a missing or refusing clipboard comes back as "failed". */
export async function copyErrorDetails(
  text: string,
  clipboard: ClipboardLike | undefined = browserClipboard(),
): Promise<Exclude<ErrorCopyState, "idle">> {
  if (!clipboard || typeof clipboard.writeText !== "function") return "failed";
  try {
    await clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

export interface ErrorPageViewProps {
  audience: ErrorPageAudience;
  /** Testing only: one short line saying what went wrong. Ignored for players. */
  reason?: string;
  /** Testing only: the full text "Copy details" puts on the clipboard. Falls back to `reason`. Ignored for players. */
  details?: string;
  /** Shows a "Reload the game" button when given. What reloading does is Kristian's side. */
  onReload?: () => void;
  /** Mount the kit stylesheet too, for when the error is caught above `<ThemeStyles />`. */
  includeThemeStyles?: boolean;
  className?: string;
  copyState?: ErrorCopyState;
  onCopy?: () => void;
}

/** Text that "Copy details" puts on the clipboard. */
export function errorDetailsText(reason: string | undefined, details: string | undefined): string {
  const full = details?.trim();
  if (full) return full;
  const short = reason?.trim();
  return short || ERROR_PAGE_TEXT.testing.noReason;
}

/** Stateless view: every state can be drawn and tested without a browser. Screens use `ErrorPage`. */
export function ErrorPageView({
  audience,
  reason,
  details,
  onReload,
  includeThemeStyles = false,
  className,
  copyState = "idle",
  onCopy,
}: ErrorPageViewProps) {
  const titleId = useId();
  const isTesting = audience === "testing";
  const words = isTesting ? ERROR_PAGE_TEXT.testing : ERROR_PAGE_TEXT.player;
  const shortReason = reason?.trim() || ERROR_PAGE_TEXT.testing.noReason;

  return (
    <main
      className={cx("anc-error-page", `anc-error-page--${audience}`, className)}
      data-audience={audience}
      aria-labelledby={titleId}
    >
      {includeThemeStyles && <ThemeStyles />}
      <div className="anc-error-panel">
        <div className="anc-error-panel__art">
          <ErrorGlyph />
        </div>
        <span className="anc-error-panel__tag">{words.tag}</span>
        <h1 id={titleId} className="anc-error-panel__title">
          {words.title}
        </h1>

        {isTesting ? (
          <>
            <p className="anc-error-panel__label">{ERROR_PAGE_TEXT.testing.reasonLabel}</p>
            <p className="anc-error-panel__reason">{shortReason}</p>
          </>
        ) : (
          <p className="anc-error-panel__body">{ERROR_PAGE_TEXT.player.body}</p>
        )}

        {(isTesting || onReload) && (
          <div className="anc-error-panel__actions">
            {isTesting && (
              <Button variant="primary" onClick={onCopy} data-copy-state={copyState}>
                {copyState === "copied" ? ERROR_PAGE_TEXT.testing.copied : ERROR_PAGE_TEXT.testing.copy}
              </Button>
            )}
            {onReload && (
              <Button variant={isTesting ? "secondary" : "primary"} onClick={onReload}>
                {ERROR_PAGE_TEXT.reload}
              </Button>
            )}
          </div>
        )}

        {isTesting && (
          <p className="anc-error-panel__status" role="status">
            {copyState === "copied" && ERROR_PAGE_TEXT.testing.copiedStatus}
            {copyState === "failed" && ERROR_PAGE_TEXT.testing.failedStatus}
          </p>
        )}

        {isTesting && copyState === "failed" && (
          <textarea
            className="anc-error-panel__details"
            aria-label={ERROR_PAGE_TEXT.testing.detailsLabel}
            readOnly
            rows={6}
            value={errorDetailsText(reason, details)}
          />
        )}
      </div>
    </main>
  );
}

export interface ErrorPageProps extends Omit<ErrorPageViewProps, "copyState" | "onCopy"> {
  /** Swap the clipboard (tests, or a host without `navigator.clipboard`). */
  clipboard?: ClipboardLike;
}

/** Full-screen error page. Pass `audience="testing"` for testers, `audience="player"` for players. */
export function ErrorPage({ clipboard, ...props }: ErrorPageProps) {
  const [copyState, setCopyState] = useState<ErrorCopyState>("idle");
  const onCopy = () => {
    void copyErrorDetails(errorDetailsText(props.reason, props.details), clipboard ?? browserClipboard()).then(
      setCopyState,
    );
  };
  return <ErrorPageView {...props} copyState={copyState} onCopy={onCopy} />;
}
