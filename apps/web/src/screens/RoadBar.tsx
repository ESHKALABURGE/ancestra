import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { MapButton } from "./SkillMapButton";

/** The total level and the road it is on: every stop is a total level that opens something (D-08, D-14). */
export function RoadBar({ onMap }: { onMap?: () => void } = {}) {
  const road = useQuery(api.unlocks.list);
  if (!road) return null;
  const stops = [...road.unlocks].sort((a, b) => a.level - b.level);
  const next = stops.find((stop) => !stop.reached);
  const along = (level: number, to: number) => `${to > 0 ? Math.min(100, Math.round((level / to) * 100)) : 100}%`;
  // The stops stand equally far apart, so two levels close together keep room for their names. Between two stops the
  // line fills with the levels between them.
  const before = stops.filter((stop) => stop.reached).length;
  const from = stops[before - 1]?.level ?? 0;
  const filled = next ? before + (road.total - from) / (next.level - from) : stops.length;
  return (
    <section className="anc-pn anc-road" aria-label="Total level">
      <p className="anc-road__total">
        <span>Total level</span> <b>{road.total}</b>
      </p>
      {/* A wide screen has room for the whole road, a phone for the way to the next stop. */}
      <div className="anc-road__line">
        <span className="anc-meter" aria-hidden="true">
          <i style={{ width: along(filled, stops.length) }} />
        </span>
        <ol>
          {stops.map((stop, index) => (
            <li key={stop.id} style={{ left: along(index + 1, stops.length) }} data-reached={stop.reached || undefined} data-next={stop === next || undefined}>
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
