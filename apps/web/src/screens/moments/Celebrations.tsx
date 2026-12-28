import { MomentStage } from "./MomentStage";
import { Champion, Openings } from "./Openings";

/** Everything that celebrates: what looks for something to celebrate, and the stage it is shown on. */
export const Celebrations = ({ player, onPvp }: { player: string; onPvp: boolean }) => (
  <>
    <Openings key={player} player={player} />
    {onPvp && <Champion player={player} />}
    <MomentStage />
  </>
);
