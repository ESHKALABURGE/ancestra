import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { MapButton } from "./SkillMapButton";

/** The total level and the road it is on: every stop is a total level that opens something (D-08, D-14). */
export function RoadBar({ onMap }: { onMap?: () => void } = {}) {
  const road = useQuery(api.unlocks.list);
  if (!road) return null;
  const stops = [...road.unlocks].sort((a, b) => a.level - b.level);
  const next = stops.find((stop) => !stop.reached);
  const end = stops.at(-1)?.level ?? road.total;
  const along = (level: number, to: number) => `${to > 0 ? Math.min(100, Math.round((level / to) * 100)) : 100}%`;
  return (
    <section className="anc-pn anc-road" aria-label="Total level">
      <p className="anc-road__total">
        <span>Total level</span> <b>{road.total}</b>
      </p>
      {/* A wide screen has room for the whole road, a phone for the way to the next stop. */}
      <div className="anc-road__line">
        <span className="anc-meter" aria-hidden="true">
          <i style={{ width: along(road.total, end) }} />
        </span>
        <ol>
          {stops.map((stop) => (
            <li key={stop.id} style={{ left: along(stop.level, end) }} data-reached={stop.reached || undefined}>
              <b>{stop.level}</b>
              <span>{stop.name}</span>
              <span className="anc-sr-only">{stop.reached ? ", open" : ", not open yet"}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="anc-road__next" aria-hidden="true">
        <span className="anc-meter">
          <i style={{ width: along(road.total, next?.level ?? 0) }} />
        </span>
        <span>{next ? next.name : "All open"}</span>
        {next && <b>{next.level}</b>}
      </div>
      {onMap && <MapButton onPress={onMap} />}
    </section>
  );
}
