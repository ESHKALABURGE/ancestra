// An echo: what is left of the awakened boss. It is the boss's own picture, seen through a glow.
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";
import type { BodyPart } from "../../../../packages/contracts/src/index.ts";
import { bossPictureSrc, picture } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { PART_NAMES } from "./CreatureDetails";
import { Dots, FaceFrame } from "./CreatureLook";
import { PartPicture } from "./PartPicture";

export type Echo = NonNullable<FunctionReturnType<typeof api.breeding.nests>>["echoes"][number];
/** The echo a player picked, and the part whose ultra skill they want, once they have chosen it. */
export interface EchoPick {
  id: Echo["id"];
  part?: BodyPart;
}

function EchoFigure({ echo, className }: { echo: Echo; className?: string }) {
  return (
    <div className={cx("anc-fig anc-echo", className)}>
      {echo.picture ? <img src={picture(bossPictureSrc(echo.picture))} alt="" draggable={false} /> : <span />}
    </div>
  );
}

export const EchoFace = ({ echo, mark }: { echo: Echo; mark?: string | null }) => (
  <FaceFrame classId="boss" mark={mark} className="anc-face--echo">
    <EchoFigure echo={echo} className="anc-face__fig" />
  </FaceFrame>
);

/** The echo in the place of the second parent, with its four ultra skills to choose from. */
export function EchoParent({ echo, part, onPart, onPress }: { echo: Echo; part?: BodyPart; onPart: (part: BodyPart) => void; onPress: () => void }) {
  return (
    <div className="anc-parentbox anc-parentbox--echo">
      <button type="button" className="anc-parent" aria-label="Take the echo out of the pair" onClick={onPress}>
        <EchoFigure echo={echo} />
        <b>Echo</b>
        <span className="anc-parent__bred">
          <Dots lit={echo.eggsLeft} of={echo.mostEggs} label={`${echo.eggsLeft} of ${echo.mostEggs} eggs left`} />
          <span aria-hidden="true">
            {echo.eggsLeft} / {echo.mostEggs}
          </span>
        </span>
      </button>
      <div className="anc-echo__ultras" role="group" aria-label="The ultra skill for the egg">
        {echo.ultras.map(({ part: on, skillId, skill }) => (
          <button key={on} type="button" aria-label={`${PART_NAMES[on]}: ${skill.name}`} aria-pressed={on === part} title={`${skill.name}: ${skill.description ?? ""}`} onClick={() => onPart(on)}>
            <PartPicture part={on} skillId={skillId} look={skill} />
            <small>{PART_NAMES[on]}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
