import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Card, initialOf, PixelIcon } from "../ui-kit";
import { CorePixelIcon, LIFE_SKILL_GUILD_META } from "./coreScreenStyles";
import { SKILL_NAMES } from "./TasksScreen";

const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Deterministic avatar crest colour slot (0..5) spread cleanly across similar names (e.g. Jasper/Justin/Jason). */
function crestToneIndex(name: string): number {
  let hash = 2166136261;
  for (let i = 0; i < name.length; i += 1) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 6;
}

/** Town Noticeboard / Guild Chronicle showing everyone's real-life deeds (D-11, #90). */
export function FeedScreen() {
  const feed = useQuery(api.feed.latest);

  if (!feed) {
    return (
      <div className="anc-core-stack">
        <Card className="anc-core-loading-card">
          <span className="anc-core-loading-card__crest" aria-hidden="true">
            <PixelIcon name="feed" scale={2} />
          </span>
          <p className="anc-core-loading-card__text" role="status">
            Loading…
          </p>
        </Card>
      </div>
    );
  }

  const travelerCount = new Set(feed.map((entry) => entry.who)).size;

  return (
    <div className="anc-core-stack">
      <Card tone="parchment" className="anc-core-chronicle" aria-label="Adventure Chronicle">
        <header className="anc-core-chronicle__header">
          <div>
            <span className="anc-core-chronicle__eyebrow">
              <PixelIcon name="feed" scale={1} />
              <span>GUILD CHRONICLE &bull; TOWN NOTICEBOARD</span>
            </span>
            <h2 className="anc-core-chronicle__title">Adventure Chronicle</h2>
            <p className="anc-core-chronicle__subtitle">What everyone did across the five real-life guilds</p>
          </div>
          <div className="anc-core-chronicle__stats">
            <Badge tone="energy">
              {feed.length} {feed.length === 1 ? "deed" : "deeds"}
            </Badge>
            <Badge tone="neutral">
              {travelerCount} {travelerCount === 1 ? "traveler" : "travelers"}
            </Badge>
          </div>
        </header>

        <div className="anc-core-chronicle__body">
          {feed.length === 0 ? (
            <div className="anc-core-chronicle__empty">
              <span className="anc-core-chronicle__empty-crest" aria-hidden="true">
                <CorePixelIcon name="scroll" scale={2} />
              </span>
              <h3 className="anc-core-chronicle__empty-title">The Chronicle Awaits Its First Deed</h3>
              <p className="anc-core-chronicle__empty-copy">Nobody has ticked anything yet.</p>
              <p className="anc-core-chronicle__empty-hint">
                Complete a real-life quest on the Tasks board to seal the first entry on the town noticeboard.
              </p>
            </div>
          ) : (
            <ol className="anc-core-timeline">
              {feed.map((entry) => {
                const guildMeta = LIFE_SKILL_GUILD_META[entry.lifeSkillId];
                const toneIdx = crestToneIndex(entry.who);
                const isoTime = Number.isFinite(entry.loggedAt) ? new Date(entry.loggedAt).toISOString() : undefined;

                return (
                  <li key={entry.id} className={`anc-core-entry anc-core-entry--${entry.lifeSkillId}`}>
                    <span
                      className={`anc-core-avatar-crest anc-core-avatar-crest--${toneIdx}`}
                      aria-hidden="true"
                      title={entry.who}
                    >
                      {initialOf(entry.who)}
                    </span>
                    <article className="anc-core-entry__card">
                      <div className="anc-core-entry__top">
                        <div className="anc-core-entry__who-group">
                          <strong className="anc-core-entry__who">{entry.who}</strong>
                          <span className="anc-core-skill-pill">
                            <CorePixelIcon name={guildMeta.glyph} scale={1} />
                            <span>{SKILL_NAMES[entry.lifeSkillId]}</span>
                          </span>
                        </div>
                        <time className="anc-core-entry__time" dateTime={isoTime}>
                          {when.format(entry.loggedAt)}
                        </time>
                      </div>
                      <div className="anc-core-entry__body">
                        <p className="anc-core-entry__task">{entry.task}</p>
                        <Badge tone="level" className="anc-core-xp-ribbon">
                          <CorePixelIcon name="xp" scale={1} />
                          <span>+{entry.xp} XP</span>
                        </Badge>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </Card>
    </div>
  );
}
