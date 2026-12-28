import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { noticeCss } from "../ui-kit/noticeStyles";
import { ChallengeCall, waitingOffer } from "./ChallengeCall";
import { dismissedOffers } from "./keptIds";
import { buttonsIn, challenges, NOW, offer, read, SECOND } from "./pvpTestKit";
import type { Challenges } from "./pvpWords";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

const at = (screen: string, mine: Challenges | null | undefined, now = NOW) => {
  vi.mocked(useQuery).mockReturnValue(mine as never);
  vi.setSystemTime(now);
  return renderToStaticMarkup(<ChallengeCall screen={screen} onView={() => {}} />);
};
const CHALLENGED = challenges({ incoming: offer() });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => void storage.set(key, value) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the call that somebody challenges you", () => {
  test("stands on every page but PvP, where the offer itself is", () => {
    for (const screen of ["home", "tasks", "feed", "world", "team", "profile", "notifications"]) {
      const html = at(screen, CHALLENGED);
      expect(read(html), screen).toContain("Bea challenges you");
      expect(read(html), screen).toContain("3v3 · Wager 10 Energy");
      expect(buttonsIn(html).map(({ label, name }) => name ?? label), screen).toEqual(["View", "Dismiss challenge alert"]);
    }
    expect(at("pvp", CHALLENGED)).toBe("");
  });

  test("counts down to the server's deadline and is gone when the offer lapses, though the server sends nothing", () => {
    expect(at("tasks", CHALLENGED)).toContain('aria-label="Answer within 42s"');
    expect(at("tasks", CHALLENGED, NOW + 41 * SECOND)).toContain('aria-label="Answer within 1s"');
    expect(at("tasks", CHALLENGED, NOW + 42 * SECOND)).toBe("");
  });

  test("is gone when the offer is withdrawn, declined or accepted, and says nothing before the server answers", () => {
    expect(at("tasks", challenges())).toBe("");
    expect(at("tasks", challenges({ incoming: offer({ state: "accepted", yourTurn: false, answerBy: null, acceptedAt: NOW }) }))).toBe("");
    expect(at("tasks", undefined)).toBe("");
    expect(at("tasks", null)).toBe("");
  });

  test("a counter-offer calls the one who has to answer it, and nobody else", () => {
    expect(read(at("tasks", challenges({ outgoing: offer() })))).toContain("Bea wants another wager");
    expect(at("tasks", challenges({ outgoing: offer({ yourTurn: false }) }))).toBe("");
    expect(at("tasks", challenges({ incoming: offer({ yourTurn: false }) }))).toBe("");
  });

  test("a dismissed offer stays dismissed on every page, and a new offer calls again", () => {
    dismissedOffers.add(waitingOffer(CHALLENGED, NOW)!.id);
    expect(at("tasks", CHALLENGED)).toBe("");
    expect(at("home", CHALLENGED, NOW + 5 * SECOND)).toBe("");
    // The same challenge with another wager is a new offer, with a new deadline.
    expect(at("tasks", challenges({ incoming: offer({ wager: 5, answerBy: NOW + 60 * SECOND }) }))).toContain("anc-challenge-alert");
    expect(at("tasks", challenges({ incoming: offer({ id: "challenge-2" as never }) }))).toContain("anc-challenge-alert");
  });

  test("on a phone it stands above the buttons a page has at its bottom edge", () => {
    expect(noticeCss).toMatch(/\.anc-frame--full-bleed \.anc-challenge-alert \{ bottom: calc\(248px/);
    expect(noticeCss).toMatch(/:has\(\.anc-tk-skill\) \.anc-challenge-alert \{ bottom: calc\(172px/);
  });
});
