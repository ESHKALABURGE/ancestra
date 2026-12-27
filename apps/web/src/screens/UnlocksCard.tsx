import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Card } from "../ui-kit";

/** What total level opens, and the level each thing needs (D-09). */
export function UnlocksCard() {
  const shown = useQuery(api.unlocks.list);
  if (!shown) return null;
  return (
    <Card title={`Total level ${shown.total}`}>
      <ul>
        {shown.unlocks.map((unlock) => (
          <li key={unlock.id}>
            {unlock.name}: total level {unlock.level}{" "}
            <Badge tone={unlock.reached ? "success" : "locked"}>{unlock.reached ? "Reached" : "Locked"}</Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}
