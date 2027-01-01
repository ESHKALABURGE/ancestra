import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import type { api } from "../../../../convex/_generated/api";
import { LIFE_SKILL_IDS, type LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import { PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { CorePixelIcon } from "./coreScreenStyles";
import { PlayerFace } from "./PlayerFace";
import { skillName } from "./skillNames";
import { SkillMedal, SkillPicture } from "./SkillPicture";

export type Person = NonNullable<FunctionReturnType<typeof api.feed.people>>[number];

/** Which entries of the Feed to show. Nothing chosen is everything, newest first. */
export interface FeedChoice {
  playerId?: Person["id"];
  lifeSkillId?: LifeSkillId;
  withPhoto?: boolean;
  oldestFirst?: boolean;
}

/** True when something is left out. The order leaves nothing out. */
export const leavesOut = ({ playerId, lifeSkillId, withPhoto }: FeedChoice) => Boolean(playerId || lifeSkillId || withPhoto);

/** The last choice, for as long as the game is open. */
let kept: FeedChoice = {};
export function useFeedChoice() {
  const [choice, setChoice] = useState(kept);
  const choose = (next: FeedChoice) => {
    kept = next;
    setChoice(next);
  };
  return [choice, choose] as const;
}

/**
 * One shelf of round buttons: the players, the real-life skills, only with a photo, and the order. Pressing what is
 * chosen lets it go again. On a phone the skills are behind one button, and take the shelf until one is chosen.
 */
export function FeedFilter({ people, choice, onChoose, onProgress }: { people: readonly Person[]; choice: FeedChoice; onChoose: (choice: FeedChoice) => void; onProgress?: () => void }) {
  const [skillsOpen, setSkillsOpen] = useState(false);
  const { playerId, lifeSkillId, withPhoto = false, oldestFirst = false } = choice;
  return (
    <div className={cx("anc-fd-bar", skillsOpen && "anc-fd-bar--skills")} role="toolbar" aria-label="Choose what to see">
      <div className="anc-fd-bar__group" data-chosen={playerId || undefined}>
        {people.map(({ id, name, you }, turn) => (
          <button key={id} type="button" className="anc-pick" aria-pressed={id === playerId} aria-label={you ? "Only you" : `Only ${name}`} title={name} onClick={() => onChoose({ ...choice, playerId: id === playerId ? undefined : id })}>
            <PlayerFace name={name} turn={turn} />
          </button>
        ))}
      </div>
      <i aria-hidden="true" />
      <button type="button" className="anc-pick anc-pick--skill" data-set={lifeSkillId} aria-expanded={skillsOpen} aria-label={lifeSkillId ? `Only ${skillName(lifeSkillId)}, choose another skill` : "Choose a skill"} onClick={() => setSkillsOpen(true)}>
        {lifeSkillId ? (
          <SkillMedal id={lifeSkillId} />
        ) : (
          <span className="anc-pick__sign anc-pick__all" aria-hidden="true">
            {LIFE_SKILL_IDS.slice(0, 4).map((id) => (
              <SkillPicture key={id} id={id} />
            ))}
          </span>
        )}
      </button>
      <div className="anc-fd-bar__group anc-fd-bar__group--skills" data-chosen={lifeSkillId}>
        {LIFE_SKILL_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className="anc-pick"
            aria-pressed={id === lifeSkillId}
            aria-label={`Only ${skillName(id)}`}
            title={skillName(id)}
            onClick={() => {
              onChoose({ ...choice, lifeSkillId: id === lifeSkillId ? undefined : id });
              setSkillsOpen(false);
            }}
          >
            <SkillMedal id={id} />
          </button>
        ))}
        <button type="button" className="anc-pick anc-pick--back" aria-label="Back" onClick={() => setSkillsOpen(false)}>
          <span className="anc-pick__sign">
            <PixelIcon name="close" scale={1} />
          </span>
        </button>
      </div>
      <i aria-hidden="true" />
      <button type="button" className="anc-pick" aria-pressed={withPhoto} aria-label="Only with a photo" title="Only with a photo" onClick={() => onChoose({ ...choice, withPhoto: !withPhoto })}>
        <span className="anc-pick__sign">
          <CorePixelIcon name="camera" scale={2} />
        </span>
      </button>
      <button type="button" className="anc-pick" data-turned={oldestFirst || undefined} aria-label={oldestFirst ? "Oldest first, change to newest first" : "Newest first, change to oldest first"} title={oldestFirst ? "Oldest first" : "Newest first"} onClick={() => onChoose({ ...choice, oldestFirst: !oldestFirst })}>
        <span className="anc-pick__sign">
          <CorePixelIcon name="order" scale={2} />
        </span>
      </button>
      {onProgress && (
        <button type="button" className="anc-round" aria-label="Family progress" title="Family progress" onClick={onProgress}>
          <CorePixelIcon name="trophy" scale={2} />
        </button>
      )}
    </div>
  );
}
