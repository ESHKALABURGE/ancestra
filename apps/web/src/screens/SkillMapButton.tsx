/** Opens the skill map: three jewels on two lines. */
export function MapButton({ onPress }: { onPress: () => void }) {
  return (
    <button type="button" className="anc-round anc-map-button" aria-label="Skill map" title="Skill map" onClick={onPress}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5.5 18.5 12 6 18.5 18.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
        {[
          [12, 5.5],
          [5.5, 18.5],
          [18.5, 18.5],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="4" fill="currentColor" />
        ))}
      </svg>
      <span aria-hidden="true">Skill map</span>
    </button>
  );
}
