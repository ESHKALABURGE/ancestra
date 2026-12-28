import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Card, PixelIcon, StatBar } from "../ui-kit";
import { CorePixelIcon } from "./coreScreenStyles";

/** What total level opens, styled as a Daylight Shrine progression ladder (D-08, D-14). */
export function UnlocksCard() {
  const shown = useQuery(api.unlocks.list);
  if (!shown) return null;

  const sortedUnlocks = [...shown.unlocks].sort((a, b) => a.level - b.level);
  const reachedCount = sortedUnlocks.filter((unlock) => unlock.reached).length;
  const nextUnlock = sortedUnlocks.find((unlock) => !unlock.reached);

  return (
    <Card tone="stone" className="anc-core-unlocks" aria-label={`Shrine milestones, total level ${shown.total}`}>
      <div className="anc-core-unlocks__header">
        <div className="anc-core-unlocks__title-group">
          <span className="anc-core-unlocks__seal" aria-hidden="true">
            <CorePixelIcon name="trophy" scale={2} />
          </span>
          <div>
            <h2 className="anc-core-unlocks__heading">Total level {shown.total}</h2>
            <p className="anc-core-unlocks__sub">Shrine Progression Ladder</p>
          </div>
        </div>
        <div className="anc-core-unlocks__badges">
          <Badge tone={reachedCount === sortedUnlocks.length && sortedUnlocks.length > 0 ? "success" : "neutral"}>
            {reachedCount} / {sortedUnlocks.length} reached
          </Badge>
          <Badge tone="level">Total Lv {shown.total}</Badge>
        </div>
      </div>

      {nextUnlock ? (
        <div className="anc-core-unlocks__next">
          <div className="anc-core-unlocks__next-head">
            <span className="anc-core-unlocks__next-tag">NEXT MILESTONE</span>
            <span>
              {nextUnlock.name} &bull; {Math.max(0, nextUnlock.level - shown.total)} lv to go
            </span>
          </div>
          <StatBar
            label={`Progress toward ${nextUnlock.name}`}
            ariaLabel={`Progress toward ${nextUnlock.name}`}
            value={shown.total}
            max={nextUnlock.level}
            tone="energy"
          />
        </div>
      ) : (
        sortedUnlocks.length > 0 && (
          <div className="anc-core-unlocks__complete">
            <PixelIcon name="sparkle" scale={2} />
            <span>All total-level milestones reached!</span>
          </div>
        )
      )}

      <ol className="anc-core-ladder">
        {sortedUnlocks.map((unlock) => {
          const isNext = nextUnlock?.id === unlock.id;
          const remaining = Math.max(0, unlock.level - shown.total);
          const itemClass = [
            "anc-core-milestone",
            unlock.reached ? "anc-core-milestone--reached" : "anc-core-milestone--locked",
            isNext ? "anc-core-milestone--next" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <li key={unlock.id} className={itemClass}>
              <div className="anc-core-milestone__left">
                <span className="anc-core-milestone__plaque" aria-hidden="true">
                  <CorePixelIcon name={unlock.reached ? "unlock" : "lock"} scale={2} />
                </span>
                <div className="anc-core-milestone__body">
                  <h3 className="anc-core-milestone__name">{unlock.name}</h3>
                  <p className="anc-core-milestone__req">
                    Total level {unlock.level}
                    {!unlock.reached && remaining > 0 ? ` • ${remaining} lv left` : ""}
                  </p>
                </div>
              </div>
              <Badge tone={unlock.reached ? "success" : "locked"}>{unlock.reached ? "Reached" : "Locked"}</Badge>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
