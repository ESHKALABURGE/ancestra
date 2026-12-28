import { useQuery } from "convex/react";
import { getFunctionName } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { CreatePlayerScreen, type Starter } from "./CreatePlayerScreen";
import { SignInScreen } from "./SignInScreen";
import { resolveStarterClassId, resolveStarterParts, StarterScreen } from "./StarterScreen";
import { onboardingCss } from "./onboardingStyles";

vi.mock("@convex-dev/auth/methods/username-password/react", () => ({
  useSignInWithUsernamePassword: vi.fn(() => ({ signIn: vi.fn(), pending: false })),
  useSignUpWithUsernamePassword: vi.fn(() => ({ signUp: vi.fn(), pending: false })),
}));

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(() => vi.fn()),
}));

const textOf = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const SIX_CLASSES = [
  {
    id: "emberoth",
    name: "Emberoth",
    theme: "Fire. Descended from the traveler who kept a fire burning so nobody froze. It hits hard and burns its enemies.",
  },
  {
    id: "gravorn",
    name: "Gravorn",
    theme: "Stone. Descended from the traveler who stacked stones into shelter. It protects its friends by drawing attacks to itself.",
  },
  {
    id: "thalune",
    name: "Thalune",
    theme: "Water. Descended from the traveler who carried water to others. It heals its team.",
  },
  {
    id: "zephyrn",
    name: "Zephyrn",
    theme: "Wind. Descended from the traveler who ran messages between the others. It is very fast, with many quick hits.",
  },
  {
    id: "noctharn",
    name: "Noctharn",
    theme: "Night. Descended from the traveler who kept watch in the dark. It hides, poisons and lands lucky hits.",
  },
  {
    id: "briaroth",
    name: "Briaroth",
    theme: "Seed. Descended from the traveler who planted seeds. It traps enemies: it slows them or costs them a turn.",
  },
];

const SAMPLE_STARTER: Starter = {
  className: "Emberoth",
  skills: [
    { part: "crown", name: "Ember Circlet", description: "Scorches a target with a hot crown spark." },
    { part: "eyes", name: "Spark Glance", description: "Sharpens focus and rallies an ally." },
    { part: "arms", name: "Ember Claws", description: "Rakes an enemy with fiery claws." },
    { part: "mantle", name: "Smoke Cloak", description: "Wraps itself in cinders and shields against hits." },
    { part: "tail", name: "Spark Trail", description: "Whips a blazing arc to quicken its step." },
  ],
};

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
});

describe("Styles of the pages before the game (#387)", () => {
  test("keep each page on one screen of a phone, never wider than it, and stop moving when asked to", () => {
    expect(onboardingCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(onboardingCss).toContain(".anc-ob-stage { position: relative; display: grid; min-height: 100%; overflow: clip;");
    const phone = onboardingCss.slice(onboardingCss.indexOf("@media (max-width: 767.98px)"));
    expect(phone).toContain(".anc-ob-choices.anc-ob-choices { grid-template-columns: repeat(3, minmax(0, 1fr))");
    expect(phone).toContain(".anc-sr-hand { order: 1; grid-template-columns: repeat(5, minmax(0, 1fr))");
    expect(phone).toContain("env(safe-area-inset-bottom");
  });

  test("the six and the starter fill the painting: no picture of a place is drawn twice", () => {
    vi.mocked(useQuery).mockReturnValue(SIX_CLASSES);
    for (const html of [
      renderToStaticMarkup(<SignInScreen />),
      renderToStaticMarkup(<CreatePlayerScreen onMade={() => {}} />),
      renderToStaticMarkup(<StarterScreen starter={SAMPLE_STARTER} onContinue={() => {}} />),
    ]) {
      expect(html.match(/class="anc-ob-painting"/g)).toHaveLength(1);
      expect(html).toContain('data-full-bleed="true"');
      expect(html.match(/<button[^>]*class="[^"]*\banc-sound-toggle\b/g)).toHaveLength(1);
    }
  });
});

describe("SignInScreen (#387)", () => {
  test("shows the island, the name of the game, the six moving classes, and one sheet to sign in with", () => {
    const html = renderToStaticMarkup(<SignInScreen />);
    const words = textOf(html);

    expect(html).toContain('src="/assets/ui/hero-shrine.png"');
    expect(html).toContain("data-ancestra-onboarding");
    expect(words).toContain("Ancestra");
    expect(words).toContain("What you do in real life wakes ancient creatures.");

    expect(html.match(/anc-creature--anim-idle/g)).toHaveLength(6);
    for (const name of ["Emberoth", "Gravorn", "Thalune", "Zephyrn", "Noctharn", "Briaroth"]) {
      expect(html).toContain(`data-class-id="${name.toLowerCase()}"`);
      expect(words).toContain(name);
    }

    expect(html).toContain('for="username"');
    expect(html).toContain('id="username"');
    expect(html).toContain('for="password"');
    expect(html).toContain('id="password"');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-pressed="true">Sign in</button>');
    expect(html).toContain('aria-pressed="false">I am new here</button>');
    expect(html.match(/class="anc-pn /g)).toHaveLength(1);
    expect(words).not.toContain("\u2014");
  });
});

describe("CreatePlayerScreen (#387)", () => {
  test("shows Loading while starterChoices query is pending", () => {
    vi.mocked(useQuery).mockReturnValue(undefined);
    const html = renderToStaticMarkup(<CreatePlayerScreen onMade={() => {}} />);
    expect(textOf(html)).toContain("Loading…");
  });

  test("renders traveler identity, reset shrine clock, and all 6 live First-Six ancestor cards", () => {
    vi.mocked(useQuery).mockReturnValue(SIX_CLASSES);
    const html = renderToStaticMarkup(<CreatePlayerScreen onMade={() => {}} />);
    const words = textOf(html);

    expect(html).toContain('for="display-name"');
    expect(html).toContain('id="display-name"');
    expect(html).toContain('for="reset-time"');
    expect(html).toContain('id="reset-time"');
    expect(html).toContain('type="time"');
    expect(html).toContain('aria-label="Make your player"');
    expect(words).toContain("Your name");
    expect(words).toContain("Your day starts at");
    expect(words).toContain("You can only pick once.");

    // Each of the six can be picked with the keyboard, moves, and is described to who cannot see it
    expect(html.match(/type="radio"/g)).toHaveLength(6);
    expect(html.match(/anc-creature--anim-idle/g)).toHaveLength(6);
    for (const c of SIX_CLASSES) {
      expect(html).toContain(`data-class-choice="${c.id}"`);
      expect(html).toContain(`value="${c.id}"`);
      expect(words).toContain(c.name);
      expect(words).toContain(c.theme);
    }

    // Preserved alert & submit button
    expect(html).toContain('role="alert"');
    expect(words).toContain("Make my player");
    // Nobody is asked "for good?" before something is picked
    expect(words).not.toContain("for good?");
    expect(html).not.toContain('role="dialog"');
  });

  test("asks for the invite code only when one is needed, and says so when nobody can join", () => {
    const renderWith = (joining: string) => {
      vi.mocked(useQuery).mockImplementation(((question: Parameters<typeof getFunctionName>[0]) =>
        getFunctionName(question) === "players:joining" ? joining : SIX_CLASSES) as never);
      return renderToStaticMarkup(<CreatePlayerScreen onMade={() => {}} />);
    };
    expect(renderWith("code")).toContain('id="invite-code"');
    expect(renderWith("open")).not.toContain('id="invite-code"');
    expect(textOf(renderWith("closed"))).toContain("New players cannot join right now.");
  });
});

describe("StarterScreen (#387)", () => {
  test("resolves rolled starter skills to exact layered sprite assets and falls back cleanly for unknown names", () => {
    expect(resolveStarterClassId("Emberoth")).toBe("emberoth");
    expect(resolveStarterClassId("Thalune")).toBe("thalune");

    const resolved = resolveStarterParts(SAMPLE_STARTER);
    expect(resolved).toHaveLength(5);
    expect(resolved.map((p) => p.skillId)).toEqual([
      "ember-circlet",
      "spark-glance",
      "ember-claws",
      "smoke-cloak",
      "spark-trail",
    ]);

    const fallback = resolveStarterParts({
      className: "Thalune",
      skills: [{ part: "crown", name: "Made-Up Crown", description: "Test fallback" }],
    });
    expect(fallback).toEqual([{ skillId: "dew-drops", classId: "thalune", part: "crown" }]);
  });

  test("shows the creature with its own parts, its class, its five skills and one button", () => {
    const html = renderToStaticMarkup(<StarterScreen starter={SAMPLE_STARTER} onContinue={() => {}} />);
    const words = textOf(html);

    expect(html).toContain('aria-label="Your first creature: Emberoth"');
    expect(words).toContain("It is in your team already.");
    expect(html).toContain('data-starter-class="emberoth"');
    expect(html).toContain("anc-creature--anim-idle");
    expect(html).toContain("/assets/creatures/emberoth/crown/ember-circlet.png");
    expect(html).toContain("/assets/creatures/emberoth/arms/ember-claws.png");

    expect(html.match(/data-skill-part="/g)).toHaveLength(5);
    for (const [skill, label] of SAMPLE_STARTER.skills.map((skill, i) => [skill, ["Crown", "Eyes", "Arms", "Mantle", "Tail"][i]] as const)) {
      expect(html).toContain(`aria-label="${label}: ${skill.name}. ${skill.description}"`);
      expect(words).toContain(skill.name);
    }
    expect(words).toContain("Start playing");
  });

  test("contains zero em dashes across all three onboarding screens", () => {
    vi.mocked(useQuery).mockReturnValue(SIX_CLASSES);
    const rendered = [
      renderToStaticMarkup(<SignInScreen />),
      renderToStaticMarkup(<CreatePlayerScreen onMade={() => {}} />),
      renderToStaticMarkup(<StarterScreen starter={SAMPLE_STARTER} onContinue={() => {}} />),
    ];
    for (const html of rendered) {
      expect(textOf(html)).not.toContain("\u2014");
    }
  });
});
