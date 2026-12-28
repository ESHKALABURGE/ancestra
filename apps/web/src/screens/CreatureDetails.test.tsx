import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type * as Kit from "../ui-kit";
import { called } from "./creature.testkit";
import { CreatureDetails } from "./CreatureDetails";
import { TOO_SOON } from "./useSettled";

const pressed = vi.hoisted(() => new Map<string, () => void>());
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn(() => vi.fn()) }));
vi.mock("../ui-kit", async (original) => {
  const kit = await original<typeof Kit>();
  return {
    ...kit,
    Button: (props: ComponentProps<typeof Kit.Button>) => {
      if (typeof props.children === "string") pressed.set(props.children, props.onClick as () => void);
      return kit.Button(props);
    },
  };
});

test("the second tap of a double tap does not take the next creature out of the team, or put this one back", () => {
  const onTeam = vi.fn();
  const clock = vi.spyOn(performance, "now").mockReturnValue(1000);
  for (const [creature, words] of [[called("Alder", 1), "Take out of team"], [called("Alder", null), "Add to team"]] as const) {
    onTeam.mockClear();
    clock.mockReturnValue(1000);
    renderToStaticMarkup(<CreatureDetails creature={creature} full={false} sending={false} message={null} onTeam={onTeam} onName={vi.fn()} onFamily={vi.fn()} onClose={vi.fn()} />);
    pressed.get(words)!();
    expect(onTeam).not.toHaveBeenCalled();
    clock.mockReturnValue(1000 + TOO_SOON);
    pressed.get(words)!();
    expect(onTeam).toHaveBeenCalledTimes(1);
  }
  clock.mockRestore();
});
