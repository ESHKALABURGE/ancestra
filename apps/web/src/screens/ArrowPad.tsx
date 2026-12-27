import type { Direction } from "../../../../packages/game-rules/src/walking.ts";
import { Button } from "../ui-kit";

/** Where each arrow sits in a 3 by 3 square with the player in the middle, and how far the drawing is turned. */
const ARROWS: { direction: Direction; label: string; row: number; column: number; turn: number }[] = [
  { direction: "up-left", label: "Up and left", row: 1, column: 1, turn: 315 },
  { direction: "up", label: "Up", row: 1, column: 2, turn: 0 },
  { direction: "up-right", label: "Up and right", row: 1, column: 3, turn: 45 },
  { direction: "left", label: "Left", row: 2, column: 1, turn: 270 },
  { direction: "right", label: "Right", row: 2, column: 3, turn: 90 },
  { direction: "down-left", label: "Down and left", row: 3, column: 1, turn: 225 },
  { direction: "down", label: "Down", row: 3, column: 2, turn: 180 },
  { direction: "down-right", label: "Down and right", row: 3, column: 3, turn: 135 },
];

interface ArrowPadProps {
  disabled: boolean;
  onMove: (direction: Direction) => void;
}

/** Eight arrow buttons around the player (D-69). Plain on purpose: Jasper styles it later (D-48). */
export function ArrowPad({ disabled, onMove }: ArrowPadProps) {
  return (
    <div
      role="group"
      aria-label="Walk"
      style={{ display: "inline-grid", gridTemplateColumns: "repeat(3, auto)", gap: 4, placeItems: "center", marginBottom: 16 }}
    >
      {ARROWS.map(({ direction, label, row, column, turn }) => (
        <span key={direction} style={{ gridRow: row, gridColumn: column }}>
          <Button aria-label={label} disabled={disabled} onClick={() => onMove(direction)}>
            <svg
              aria-hidden="true"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="currentColor"
              style={{ display: "block", transform: `rotate(${turn}deg)` }}
            >
              <path d="M12 2 22 13H16V22H8V13H2Z" />
            </svg>
          </Button>
        </span>
      ))}
      <span aria-hidden="true" style={{ gridRow: 2, gridColumn: 2 }}>
        ●
      </span>
    </div>
  );
}
