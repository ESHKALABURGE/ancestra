import { chooseLook, LOOKS, playUiClick, useLook, type Look } from "../ui-kit";

const NAMES: Record<Look, string> = { dark: "Dark", cream: "Cream" };

/** Dark or cream, for this device only. It changes at once. */
export function LookSwitch() {
  const look = useLook();
  return (
    <div className="anc-look" role="group" aria-labelledby="anc-look">
      <span id="anc-look">Look</span>
      <div className="anc-tabs">
        {LOOKS.map((each) => (
          <button
            key={each}
            type="button"
            aria-pressed={each === look}
            onClick={() => {
              playUiClick("tab");
              chooseLook(each);
            }}
          >
            {NAMES[each]}
          </button>
        ))}
      </div>
    </div>
  );
}
