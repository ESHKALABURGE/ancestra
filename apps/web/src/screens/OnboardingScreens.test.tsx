import { useQuery } from "convex/react";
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

describe("Onboarding Daylight Shrine styles (#387)", () => {
  test("defines pixelated rendering, responsive shrine breakpoints, and reduced-motion rules", () => {
    expect(onboardingCss).toContain("image-rendering: pixelated");
    expect(onboardingCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(onboardingCss).toContain(".anc-ob-portal");
    expect(onboardingCss).toContain(".anc-ob-class-grid");
    expect(onboardingCss).toContain(".anc-ob-pedestal-stage");
  });
});

describe("SignInScreen (#387)", () => {
  test("renders Daylight Shrine hero portal, animated companion sprites, and accessible sign-in form", () => {
    const html = renderToStaticMarkup(<SignInScreen />);
    const words = textOf(html);

    // Hero shrine artwork & crest
    expect(html).toContain('src="/assets/ui/hero-shrine.png"');
    expect(html).toContain("data-ancestra-onboarding");
    expect(words).toContain("ANCESTRA");
    expect(words).toContain("Real-life habits awaken ancient creatures across one mystical island");

    // All 6 idle layered showcase CreatureSprites at integer scale 1
    expect(html.match(/anc-creature--anim-idle/g)).toHaveLength(6);
    expect(html.match(/class="anc-creature-sprite"[^>]*data-scale="1"/g)).toHaveLength(6);
    expect(html).toContain('data-class-id="emberoth"');
    expect(html).toContain('data-class-id="gravorn"');
    expect(html).toContain('data-class-id="thalune"');
    expect(html).toContain('data-class-id="zephyrn"');
    expect(html).toContain('data-class-id="noctharn"');
    expect(html).toContain('data-class-id="briaroth"');

    // Segmented toggle, preserved form labels/IDs, alert region, and submit button
    expect(html).toContain('for="username"');
    expect(html).toContain('id="username"');
    expect(html).toContain('for="password"');
    expect(html).toContain('id="password"');
    expect(html).toContain('role="alert"');
    expect(words).toContain("Username");
    expect(words).toContain("Password");
    expect(words).toContain("Sign in");
    expect(words).toContain("I am new here");
  });

  test("renders full-bleed island background without boxed hero monument, includes SoundToggleButton, horizon guardians, and zero em dashes (#493)", () => {
    const html = renderToStaticMarkup(<SignInScreen />);
    const words = textOf(html);

    // Full-bleed viewport background & unboxed floating hero
    expect(html).toContain('data-fullbleed-signin="true"');
    expect(html).toContain('data-full-bleed="true"');
    expect(html).toContain("anc-ob-backdrop");
    expect(html).toContain("anc-ob-backdrop__img");
    expect(html).toContain('alt="Sunlit 16-bit island shrine, coast, and volcano"');
    expect(html).not.toContain("anc-ob-hero-monument");

    // Floating translucent top bar with Daylight Shrine badge & SoundToggleButton
    expect(words).toContain("Daylight Shrine");
    expect(html).toContain("anc-sound-toggle");
    expect(html).toContain('aria-pressed="true"');

    // Cohesive frosted warm-parchment auth shrine portal
    expect(html).toContain("anc-ob-auth-shrine");
    expect(html).toContain("anc-ob-auth-card");

    // Bottom horizon ribbon with all 6 First Six guardians
    expect(html).toContain("anc-ob-horizon-ribbon");
    expect(html.match(/class="anc-ob-horizon-guardian"/g)).toHaveLength(6);
    for (const guardianName of ["Emberoth", "Gravorn", "Thalune", "Zephyrn", "Noctharn", "Briaroth"]) {
      expect(words).toContain(guardianName);
    }

    // Core feature pills & zero em dashes
    expect(words).toContain("SIX ANCIENT LINEAGES");
    expect(words).toContain("Real tasks earn Energy");
    expect(words).toContain("Explore a 9x9 island");
    expect(words).toContain("3v3 battles &amp; breeding");
    expect(words).not.toContain("\u2014");

    // Full-bleed & frosted glass styles present in onboardingCss
    expect(onboardingCss).toContain(".anc-ob-backdrop__img");
    expect(onboardingCss).toContain("object-fit: cover");
    expect(onboardingCss).toContain("rgba(253, 246, 227, 0.91)");
    expect(onboardingCss).toContain("backdrop-filter: blur(12px)");
    expect(onboardingCss).toContain(".anc-ob-ambient-mote");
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

    // Stage 1: identity & daily reset clock labels/IDs preserved
    expect(html).toContain('for="display-name"');
    expect(html).toContain('id="display-name"');
    expect(html).toContain('for="reset-time"');
    expect(html).toContain('id="reset-time"');
    expect(html).toContain('type="time"');
    expect(words).toContain("Make your player");
    expect(words).toContain("The name the others see");
    expect(words).toContain("Your day resets at");
    expect(words).toContain("You cannot change it later.");
    expect(words).toContain("You can only pick once.");

    // Stage 2: all 6 classes render live scale-2 idle CreatureSprites, ClassBadges, radio inputs, and lore themes
    expect(html.match(/type="radio"/g)).toHaveLength(6);
    expect(html.match(/class="anc-creature-sprite"[^>]*data-scale="2"/g)).toHaveLength(6);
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

  test("renders ceremonial scale-3 shrine pedestal, ClassBadge, 5 ornate skill cards with PixelIcons, and Start playing button", () => {
    const html = renderToStaticMarkup(<StarterScreen starter={SAMPLE_STARTER} onContinue={() => {}} />);
    const words = textOf(html);

    expect(words).toContain("Your first creature: Emberoth");
    expect(words).toContain("It is in your team already. These are its five skills:");
    expect(html).toContain('data-class-id="emberoth"');
    expect(html).toContain('data-scale="3"');
    expect(html).toContain("anc-creature--anim-idle");
    expect(html).toContain("anc-ob-pedestal-stage");
    expect(html).toContain("anc-ob-aura-sparkles");
    expect(html).toContain("anc-class-badge--emberoth");
    expect(html).toContain("/assets/creatures/emberoth/crown/ember-circlet.png");
    expect(html).toContain("/assets/creatures/emberoth/arms/ember-claws.png");

    // Five skill cards with body part names, skill names, descriptions, and pixel icons
    expect(html.match(/data-skill-part="/g)).toHaveLength(5);
    for (const label of ["Crown:", "Eyes:", "Arms:", "Mantle:", "Tail:"]) {
      expect(words).toContain(label);
    }
    for (const skill of SAMPLE_STARTER.skills) {
      expect(words).toContain(skill.name);
      expect(words).toContain(skill.description);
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
