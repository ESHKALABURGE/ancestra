import { FaceOf, useFace } from "../ui-kit";

/** A player as a round face: their picture, or their first letter. `turn` is their place in the order they joined, and gives the colour. */
export function PlayerFace({ name, turn }: { name: string; turn: number }) {
  return (
    <span className="anc-who" data-turn={turn % 4} aria-hidden="true">
      <FaceOf name={name} />
    </span>
  );
}

/** The same where only the name is at hand, in the colour that player has everywhere. */
export const FaceByName = ({ name }: { name: string }) => <PlayerFace name={name} turn={useFace(name)?.turn ?? 0} />;
