import { Button, Card, PageFrame } from "../ui-kit";
import type { Starter } from "./CreatePlayerScreen";

const PART_NAMES: Record<Starter["skills"][number]["part"], string> = {
  crown: "Crown",
  eyes: "Eyes",
  arms: "Arms",
  mantle: "Mantle",
  tail: "Tail",
};

/** Shown once, right after a player is made: the creature they were given. */
export function StarterScreen({ starter, onContinue }: { starter: Starter; onContinue: () => void }) {
  return (
    <PageFrame title="Ancestra">
      <Card title={`Your first creature: ${starter.className}`}>
        <p>It is in your team already. These are its five skills:</p>
        <ul>
          {starter.skills.map(({ part, name, description }) => (
            <li key={part}>
              {PART_NAMES[part]}: <strong>{name}</strong>
              {description && `. ${description}`}
            </li>
          ))}
        </ul>
        <Button variant="primary" onClick={onContinue}>
          Start playing
        </Button>
      </Card>
    </PageFrame>
  );
}
