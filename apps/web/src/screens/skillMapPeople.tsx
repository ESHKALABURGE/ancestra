import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";
import { cx } from "../ui-kit/cx";
import type { RoadView } from "./SkillMapScreen";
import type { SkillItem, TaskListView } from "./tasksView";

/** One player's progress, as the server sends it. */
export type Person = NonNullable<FunctionReturnType<typeof api.skillMaps.everyone>>[number];

/** The skill map with somebody else's progress on it: their levels, and what those open. Nothing of the reader's own day. */
export function listOf(list: TaskListView, { lifeSkills, reached }: Person): TaskListView {
  const open = new Set(reached);
  return {
    lifeSkills,
    tasks: list.tasks.map((task) => ({ ...task, done: false, locked: !open.has(task.id), daysDone: undefined, usedThisWeek: undefined, tickedInstead: undefined, whyNot: undefined })),
    quests: (list.quests ?? []).map((quest) => ({ ...quest, done: false, locked: !open.has(quest.id), whyNot: undefined })),
  };
}

export const roadOf = (road: RoadView, { total, reached }: Person): RoadView => ({
  total,
  unlocks: road.unlocks.map((stop) => ({ ...stop, reached: reached.includes(stop.id) })),
});

/** A player as a round face with their first letter, as everywhere in the game. */
export const Face = ({ name, you }: { name: string; you?: boolean }) => (
  <span className={cx("anc-map-face", you && "anc-map-face--you")} aria-hidden="true">
    {name.trim().charAt(0).toUpperCase() || "?"}
  </span>
);

/** Everybody who plays. Pressing one shows the map with their progress. */
export function Faces({ people, shown, onShow }: { people: readonly Person[]; shown: string | null; onShow: (id: string | null) => void }) {
  return (
    <nav className="anc-map-faces" aria-label="Players">
      {people.map(({ playerId, displayName, you }) => {
        const chosen = shown === null ? you : playerId === shown;
        return (
          <button key={playerId} type="button" aria-pressed={chosen} aria-label={you ? "Your map" : `${displayName}'s map`} title={you ? "You" : displayName} onClick={() => onShow(you ? null : playerId)}>
            <Face name={displayName} you={you} />
            {chosen && <span aria-hidden="true">{you ? "You" : displayName}</span>}
          </button>
        );
      })}
    </nav>
  );
}

/** One skill of two players, theirs first and yours below it. */
export function Beside({ person, theirs, yours }: { person: Person; theirs: SkillItem; yours: SkillItem }) {
  return (
    <div className="anc-map-beside">
      {[
        { name: person.displayName, skill: theirs, you: false },
        { name: "You", skill: yours, you: true },
      ].map(({ name, skill, you }) => (
        <p key={String(you)}>
          <b>{name}</b>
          <span>
            <span className="anc-sr-only">level </span>
            {skill.level}
          </span>
          <span className="anc-map-beside__way" aria-hidden="true">
            <i style={{ width: `${skill.xpForNextLevel === null ? 100 : (skill.xpIntoLevel / skill.xpForNextLevel) * 100}%` }} />
          </span>
          <small>{skill.xpForNextLevel === null ? "Highest level" : `${skill.xpIntoLevel} / ${skill.xpForNextLevel} XP`}</small>
        </p>
      ))}
    </div>
  );
}
