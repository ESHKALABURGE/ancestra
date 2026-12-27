import type { Direction } from "../../../../packages/game-rules/src/walking.ts";
import { Button } from "../ui-kit";

interface ArrowSpec {
  direction: Direction;
  label: string;
  row: number;
  column: number;
  turn: number;
  cardinal: boolean;
}

/** Where each direction sits on the 3 by 3 compass rose around the traveler jewel, and how far its arrow turns. */
const ARROWS: ArrowSpec[] = [
  { direction: "up-left", label: "Up and left", row: 1, column: 1, turn: 315, cardinal: false },
  { direction: "up", label: "Up", row: 1, column: 2, turn: 0, cardinal: true },
  { direction: "up-right", label: "Up and right", row: 1, column: 3, turn: 45, cardinal: false },
  { direction: "left", label: "Left", row: 2, column: 1, turn: 270, cardinal: true },
  { direction: "right", label: "Right", row: 2, column: 3, turn: 90, cardinal: true },
  { direction: "down-left", label: "Down and left", row: 3, column: 1, turn: 225, cardinal: false },
  { direction: "down", label: "Down", row: 3, column: 2, turn: 180, cardinal: true },
  { direction: "down-right", label: "Down and right", row: 3, column: 3, turn: 135, cardinal: false },
];

export interface ArrowPadProps {
  disabled: boolean;
  onMove: (direction: Direction) => void;
  /** When true, docks as a sleek semi-translucent floating control cluster inside the overworld viewport. */
  floating?: boolean;
}

/** Carved-stone & gilded 8-way Compass Rose D-Pad around the central traveler jewel (D-69, #294). */
export function ArrowPad({ disabled, onMove, floating = false }: ArrowPadProps) {
  const compassClassName = [
    "anc-compass",
    floating ? "anc-compass--floating" : "",
    disabled ? "anc-compass--disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div role="group" aria-label="Walk" className={compassClassName}>
      {ARROWS.map(({ direction, label, row, column, turn, cardinal }) => (
        <span key={direction} className="anc-compass__slot" style={{ gridRow: row, gridColumn: column }}>
          <Button
            className={
              cardinal
                ? "anc-compass__btn anc-compass__btn--cardinal"
                : "anc-compass__btn anc-compass__btn--diagonal"
            }
            aria-label={label}
            disabled={disabled}
            onClick={() => onMove(direction)}
          >
            <svg
              aria-hidden="true"
              width={cardinal ? "20" : "16"}
              height={cardinal ? "20" : "16"}
              viewBox="0 0 24 24"
              fill="currentColor"
              style={{ display: "block", transform: `rotate(${turn}deg)` }}
            >
              {cardinal ? (
                <path d="M12 2L21 12H16V21H8V12H3L12 2Z" />
              ) : (
                <path d="M12 4L20 13H15V20H9V13H4L12 4Z" />
              )}
            </svg>
          </Button>
        </span>
      ))}
      <span aria-hidden="true" className="anc-compass__jewel" style={{ gridRow: 2, gridColumn: 2 }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ display: "block" }}>
          <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" fill="currentColor" />
          <circle cx="12" cy="12" r="3" fill="#1E172E" />
          <circle cx="12" cy="12" r="1.5" fill="#FFE17D" />
        </svg>
      </span>
    </div>
  );
}
