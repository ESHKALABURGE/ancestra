import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Button, Loading, PixelIcon } from "../ui-kit";
import { CreatureFigure, shortName, type OwnCreature } from "./CreatureLook";
import { HomeScreenStyles } from "./homeScreenStyles";
import { skillName } from "./skillNames";
import { SkillMedal } from "./SkillPicture";
import { skillView } from "./tasksView";
import { ALL_LOCKED, EMPTY_TEAM, teamIn } from "./teamChoice";

/** A real-life skill, and whether something of it was logged today. */
export interface HomeSkill {
  id: string;
  label: string;
  done: boolean;
}

export interface HomeViewProps {
  team: readonly OwnCreature[];
  /** Said where the team would stand while there is none. */
  empty?: string;
  skills: readonly HomeSkill[];
  /** Too little energy for one step: then the one big button leads to where energy comes from. */
  tired?: boolean;
  onOpen: (id: "team" | "tasks" | "world") => void;
}

const today = (skills: readonly HomeSkill[]) => {
  const done = skills.filter((skill) => skill.done).map(({ label }) => label);
  return `Tasks. Done today: ${done.length > 0 ? done.join(", ") : "nothing yet"}.`;
};

/** What the one big button says when there is nothing left to walk with. */
export const EarnEnergy = () => (
  <>
    <PixelIcon name="energy" scale={2} /> Earn energy
  </>
);

/** Your team where you are in the world, what you did today, and one button. */
export function HomeView({ team, empty = EMPTY_TEAM, skills, tired = false, onOpen }: HomeViewProps) {
  return (
    <div className="anc-home">
      <HomeScreenStyles />
      {team.length > 0 ? (
        <div className="anc-home__team" data-size={team.length}>
          {team.map((creature, place) => (
            <button key={creature.id} type="button" className="anc-home__one" data-place={place} aria-label={`${shortName(creature)}, open your team`} onClick={() => onOpen("team")}>
              <CreatureFigure creature={creature} facing={place === 2 ? "left" : "right"} />
            </button>
          ))}
        </div>
      ) : (
        <div className="anc-pn anc-note">
          <p>{empty}</p>
          <Button variant="secondary" onClick={() => onOpen("team")}>
            Team
          </Button>
        </div>
      )}
      <div className="anc-home__bar">
        <button type="button" className="anc-home__today" aria-label={today(skills)} onClick={() => onOpen("tasks")}>
          {skills.map(({ id, done }) => (
            <SkillMedal key={id} id={id} done={done} off={!done} />
          ))}
        </button>
        <Button variant="primary" onClick={() => onOpen(tired ? "tasks" : "world")}>
          {tired ? <EarnEnergy /> : "Explore"}
        </Button>
      </div>
    </div>
  );
}

export function HomeScreen({ onOpen }: Pick<HomeViewProps, "onOpen">) {
  const creatures = useQuery(api.creatures.list);
  const list = useQuery(api.tasks.list);
  const me = useQuery(api.players.me);
  const here = useQuery(api.walk.here);
  // A fight, a match and a creature that can still be caught wait in the world, and cost no step.
  const short = Boolean(me && here && !here.fight && !here.contest && me.energy < here.stepEnergy);
  const deciding = useQuery(api.capture.waiting, short ? {} : "skip");
  if (!creatures || !list) return <Loading />;
  return (
    <HomeView
      team={teamIn(creatures)}
      empty={creatures.length > 0 && creatures.every(({ locked }) => locked !== null) ? ALL_LOCKED : EMPTY_TEAM}
      skills={list.lifeSkills.map((skill) => ({ id: skill.id, label: skillName(skill.id), done: skillView(list, skill).done.length > 0 }))}
      tired={short && !deciding}
      onOpen={onOpen}
    />
  );
}
