/** A player as a round face with their first letter. `turn` is their place in the order they joined, and gives the colour. */
export function PlayerFace({ name, turn }: { name: string; turn: number }) {
  return (
    <span className="anc-who" data-turn={turn % 4} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
