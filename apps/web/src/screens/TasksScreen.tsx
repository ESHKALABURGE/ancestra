import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import { Badge, Button, Card, StatBar } from "../ui-kit";
import { UnlocksCard } from "./UnlocksCard";
import { useAction } from "./useAction";

export const SKILL_NAMES: Record<LifeSkillId, string> = {
  running: "Running",
  tennis: "Tennis",
  golf: "Golf",
  survival: "Survival",
  cooking: "Cooking",
};

/** A plain list to tick from. The real tasks screen is Jasper's (#87). */
export function TasksScreen() {
  const list = useQuery(api.tasks.list);
  const tick = useMutation(api.tasks.tick);
  const { message, run } = useAction(list?.tasks.length);
  const [sending, setSending] = useState<string[]>([]);
  if (!list) return <Card>Loading…</Card>;

  const send = (taskId: string) => {
    setSending((ids) => [...ids, taskId]);
    void run(async () => {
      try {
        await tick({ taskId });
      } finally {
        setSending((ids) => ids.filter((id) => id !== taskId));
      }
    });
  };
  return (
    <>
      <p role="status">{message}</p>
      {list.lifeSkills.map((skill) => (
        <Card key={skill.id} title={`${SKILL_NAMES[skill.id]}, level ${skill.level}`}>
          <StatBar
            label="XP to next level"
            ariaLabel={`${SKILL_NAMES[skill.id]} XP`}
            value={skill.xpIntoLevel}
            max={skill.xpForNextLevel ?? skill.xpIntoLevel}
            tone="xp"
          />
          {list.tasks
            .filter((task) => task.lifeSkillId === skill.id)
            .map((task) => (
              <p key={task.id}>
                {task.label} <Badge tone="level">+{task.xp} XP</Badge> {task.energy > 0 && <Badge tone="energy">+{task.energy} energy</Badge>}{" "}
                <Button
                  variant="primary"
                  size="small"
                  disabled={task.done || sending.includes(task.id)}
                  aria-label={task.done ? `${task.label}, done` : `Tick ${task.label}`}
                  onClick={() => send(task.id)}
                >
                  {task.done ? "Done" : "Tick"}
                </Button>
              </p>
            ))}
        </Card>
      ))}
      <UnlocksCard />
    </>
  );
}
