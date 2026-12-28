// Daylight Shrine & Stone (D-82) Traveler's Field Guide ("How to Play") modal (#526).
// Covers all 8 agreed Round #359 section 5 beginner tips in 3 zero-scroll tabs on laptop and phone.
import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Button } from "./Button";
import { CLASS_META, type RootClassId } from "./creatureRegistry";
import { cx } from "./cx";
import { PixelIcon, type PixelIconName } from "./PixelIcon";

export type GuideTabId = "daily" | "combat" | "team";

export interface GuideTip {
  id: string;
  heading: string;
  body: string;
  icon: PixelIconName;
  tag: string;
  emphasis?: "default" | "mystery" | "circle";
}

export interface GuideTab {
  id: GuideTabId;
  label: string;
  tips: readonly GuideTip[];
}

/** Four-step summary of the daily Ancestra play cycle shown at the top of the Daily Loop tab. */
export const DAILY_LOOP_STEPS: readonly string[] = [
  "Real Activity",
  "Tick Task",
  "XP & Energy",
  "Spend Daily",
];

/** Canonical class advantage circle from docs/decisions/2026-12-27-class-circle.md. */
export const CLASS_ADVANTAGE_CIRCLE: readonly RootClassId[] = [
  "thalune",
  "emberoth",
  "briaroth",
  "gravorn",
  "zephyrn",
  "noctharn",
];

/** All 8 Round #359 section 5 beginner tips organized into 3 scannable tabs. */
export const GUIDE_TABS: readonly GuideTab[] = [
  {
    id: "daily",
    label: "Daily Loop",
    tips: [
      {
        id: "real-tasks",
        heading: "Earn XP and Energy",
        body: "Do something real, then tick it to earn XP and Energy.",
        icon: "tasks",
        tag: "Real Life",
      },
      {
        id: "daily-reset",
        heading: "Spend Energy Before Reset",
        body: "Energy lets you walk and explore, and resets to zero every day, so spend it.",
        icon: "sparkle",
        tag: "Daily Reset",
      },
    ],
  },
  {
    id: "combat",
    label: "Exploring & Combat",
    tips: [
      {
        id: "steps-and-paths",
        heading: "Wild Growth vs. Safe Paths",
        body: "Almost any step can trigger a wild fight: wild growth starts more fights, and safe paths start none.",
        icon: "world",
        tag: "Exploration",
      },
      {
        id: "skills-and-cooldowns",
        heading: "Skills, Targets, and Cooldowns",
        body: "Pick a skill, then pick a target. Strong skills have turn cooldowns before you can use them again.",
        icon: "pvp",
        tag: "Combat",
      },
      {
        id: "mystery-cards",
        heading: "Undiscovered Skill Cards",
        body: "A ? card is a skill you have not discovered yet. It reveals once you see it used or own a creature with it.",
        icon: "mystery",
        tag: "Discovery",
        emphasis: "mystery",
      },
    ],
  },
  {
    id: "team",
    label: "Catching & Breeding",
    tips: [
      {
        id: "capture-rolls",
        heading: "Catching After a Win",
        body: "After a win, try to catch what you beat (one roll each; optional energy boosts raise your odds, though it can still escape).",
        icon: "sparkle",
        tag: "Capture",
      },
      {
        id: "team-classes",
        heading: "Build a Mixed Team of Three",
        body: "Bring up to three creatures and mix your classes around the class advantage circle.",
        icon: "team",
        tag: "3v3 Squad",
        emphasis: "circle",
      },
      {
        id: "breeding-parents",
        heading: "Breed Two Parents",
        body: "Pick two parents to breed: the baby inherits five skills from them.",
        icon: "crown",
        tag: "Breeding",
      },
    ],
  },
];

const GUIDE_TAB_ORDER: readonly GuideTabId[] = GUIDE_TABS.map((tab) => tab.id);

export function nextGuideTabId(current: GuideTabId): GuideTabId {
  const index = GUIDE_TAB_ORDER.indexOf(current);
  return GUIDE_TAB_ORDER[(index + 1) % GUIDE_TAB_ORDER.length];
}

export function prevGuideTabId(current: GuideTabId): GuideTabId {
  const index = GUIDE_TAB_ORDER.indexOf(current);
  return GUIDE_TAB_ORDER[(index - 1 + GUIDE_TAB_ORDER.length) % GUIDE_TAB_ORDER.length];
}

export interface GuideKeyEventLike {
  key: string;
  defaultPrevented?: boolean;
  preventDefault?: () => void;
}

export interface GuideKeydownHostLike {
  addEventListener: (type: "keydown", listener: (event: GuideKeyEventLike) => void) => void;
  removeEventListener: (type: "keydown", listener: (event: GuideKeyEventLike) => void) => void;
}

export function isGuideEscapeKey(event: GuideKeyEventLike): boolean {
  return !event.defaultPrevented && event.key === "Escape";
}

export function attachGuideEscape(host: GuideKeydownHostLike, onClose: () => void): () => void {
  const handleKeyDown = (event: GuideKeyEventLike) => {
    if (!isGuideEscapeKey(event)) return;
    event.preventDefault?.();
    onClose();
  };
  host.addEventListener("keydown", handleKeyDown);
  return () => host.removeEventListener("keydown", handleKeyDown);
}

const GUIDE_PLAQUE_FILL_ROWS = [
  "................",
  "................",
  "..############..",
  "..############..",
  "..############..",
  "..############..",
  "..############..",
  "..############..",
  "..############..",
  "..############..",
  "..############..",
  "..############..",
  "..############..",
  "..############..",
  "................",
  "................",
] as const;

const GUIDE_PLAQUE_INK_ROWS = [
  "................",
  "..############..",
  ".#............#.",
  ".#...######...#.",
  ".#..########..#.",
  ".#..##....##..#.",
  ".#........##..#.",
  ".#......###...#.",
  ".#.....###....#.",
  ".#.....##.....#.",
  ".#............#.",
  ".#.....##.....#.",
  ".#.....##.....#.",
  ".#............#.",
  "..############..",
  "................",
] as const;

function pixelRowsToPath(rows: readonly string[]): string {
  const segments: string[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== "#") {
        x += 1;
        continue;
      }
      let end = x;
      while (end < row.length && row[end] === "#") end += 1;
      segments.push(`M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });
  return segments.join("");
}

const GUIDE_PLAQUE_FILL_PATH = pixelRowsToPath(GUIDE_PLAQUE_FILL_ROWS);
const GUIDE_PLAQUE_INK_PATH = pixelRowsToPath(GUIDE_PLAQUE_INK_ROWS);

/** Crisp 16x16 Daylight Shrine question-plaque icon for the StatusBar Guide trigger button. */
export function GuideTriggerIcon() {
  return (
    <svg
      className="anc-guide-btn__icon"
      width={16}
      height={16}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <path fill="var(--anc-color-parchment-light, #FBF3DE)" d={GUIDE_PLAQUE_FILL_PATH} />
      <path fill="currentColor" d={GUIDE_PLAQUE_INK_PATH} />
    </svg>
  );
}

function renderTipBody(tip: GuideTip) {
  if (tip.emphasis !== "mystery") return tip.body;
  const parts = tip.body.split("?");
  if (parts.length !== 2) return tip.body;
  return (
    <>
      {parts[0]}
      <span className="anc-guide-q-chip">?</span>
      {parts[1]}
    </>
  );
}

export interface HowToPlayGuideProps {
  /** Whether the guide dialog is open. Renders nothing when false. */
  open: boolean;
  /** Called when the player dismisses the guide via close button, Got it button, Escape key, or backdrop click. */
  onClose?: () => void;
  /** Initial tab when uncontrolled (defaults to "daily"). */
  defaultTab?: GuideTabId;
  /** Controlled active tab id. */
  activeTab?: GuideTabId;
  /** Called whenever the active tab changes. */
  onTabChange?: (tab: GuideTabId) => void;
  /** Allow closing when clicking the backdrop behind the dialog. Defaults to true. */
  closeOnBackdrop?: boolean;
  className?: string;
}

/**
 * Compact, zero-scroll Daylight Shrine "Traveler's Field Guide" modal (#526).
 * Presents all 8 Round #359 beginner tips across 3 scannable tabs with accessible ARIA dialog & tab semantics.
 */
export function HowToPlayGuide({
  open,
  onClose,
  defaultTab = "daily",
  activeTab: controlledTab,
  onTabChange,
  closeOnBackdrop = true,
  className,
}: HowToPlayGuideProps) {
  const [uncontrolledTab, setUncontrolledTab] = useState<GuideTabId>(defaultTab);
  const currentTabId = controlledTab ?? uncontrolledTab;

  const selectTab = (next: GuideTabId) => {
    if (controlledTab === undefined) {
      setUncontrolledTab(next);
    }
    onTabChange?.(next);
  };

  useEffect(() => {
    if (!open || !onClose || typeof window === "undefined") return;
    return attachGuideEscape(window, onClose);
  }, [open, onClose]);

  if (!open) return null;

  const activeIndex = Math.max(
    0,
    GUIDE_TABS.findIndex((tab) => tab.id === currentTabId),
  );
  const activeTab = GUIDE_TABS[activeIndex];
  const isFirstTab = activeIndex === 0;
  const isLastTab = activeIndex === GUIDE_TABS.length - 1;

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      selectTab(nextGuideTabId(activeTab.id));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectTab(prevGuideTabId(activeTab.id));
    } else if (event.key === "Home") {
      event.preventDefault();
      selectTab(GUIDE_TAB_ORDER[0]);
    } else if (event.key === "End") {
      event.preventDefault();
      selectTab(GUIDE_TAB_ORDER[GUIDE_TAB_ORDER.length - 1]);
    }
  };

  return (
    <div
      className="anc-guide-backdrop"
      role="presentation"
      data-guide-backdrop="true"
      onClick={
        closeOnBackdrop && onClose
          ? (event) => {
              if (event.target === event.currentTarget) onClose();
            }
          : undefined
      }
    >
      <div
        className={cx("anc-guide", className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="anc-guide-title"
        aria-describedby="anc-guide-subtitle"
        data-active-tab={activeTab.id}
      >
        <header className="anc-guide__header">
          <div className="anc-guide__heading-group">
            <span className="anc-guide__crest" aria-hidden="true">
              <PixelIcon name="region" scale={2} />
            </span>
            <div>
              <h2 id="anc-guide-title" className="anc-guide__title">
                Traveler&apos;s Field Guide
              </h2>
              <p id="anc-guide-subtitle" className="anc-guide__subtitle">
                How to Play Ancestra
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              className="anc-guide__close"
              aria-label="Close How to Play guide"
              onClick={onClose}
            >
              <PixelIcon name="close" scale={1} />
            </button>
          )}
        </header>

        <div className="anc-guide__tabs" role="tablist" aria-label="How to Play sections">
          {GUIDE_TABS.map((tab, index) => {
            const selected = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`anc-guide-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`anc-guide-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className="anc-guide__tab"
                data-guide-tab={tab.id}
                onClick={() => selectTab(tab.id)}
                onKeyDown={handleTabKeyDown}
              >
                <span className="anc-guide__tab-num" aria-hidden="true">
                  {index + 1}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div
          className="anc-guide__panel"
          role="tabpanel"
          id={`anc-guide-panel-${activeTab.id}`}
          aria-labelledby={`anc-guide-tab-${activeTab.id}`}
        >
          {activeTab.id === "daily" && (
            <div className="anc-guide__loop" aria-label="Daily loop overview">
              {DAILY_LOOP_STEPS.map((step, index) => (
                <div key={step} className="anc-guide__loop-step">
                  <span className="anc-guide__loop-num" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </div>
              ))}
            </div>
          )}

          <ul className="anc-guide__tips">
            {activeTab.tips.map((tip) => (
              <li
                key={tip.id}
                className={cx("anc-guide__tip", tip.emphasis === "mystery" && "anc-guide__tip--mystery")}
                data-guide-tip={tip.id}
              >
                <span className="anc-guide__tip-icon" aria-hidden="true">
                  <PixelIcon name={tip.icon} scale={2} />
                </span>
                <div className="anc-guide__tip-content">
                  <div className="anc-guide__tip-head">
                    <h3 className="anc-guide__tip-title">{tip.heading}</h3>
                    <span className="anc-guide__tip-tag">{tip.tag}</span>
                  </div>
                  <p className="anc-guide__tip-body">{renderTipBody(tip)}</p>
                </div>
              </li>
            ))}
          </ul>

          {activeTab.id === "team" && (
            <div className="anc-guide__circle" aria-label="Class advantage circle">
              <div className="anc-guide__circle-head">
                <h3 className="anc-guide__circle-title">Class Advantage Circle</h3>
                <span className="anc-guide__circle-note">Beats next, loops to Thalune (Wanderyn is neutral)</span>
              </div>
              <div className="anc-guide__circle-chain">
                {CLASS_ADVANTAGE_CIRCLE.map((classId, index) => {
                  const meta = CLASS_META[classId];
                  return (
                    <span key={classId} className="anc-guide__circle-item">
                      <span className={cx("anc-guide__circle-pill", `anc-guide__circle-pill--${classId}`)}>
                        <PixelIcon name={meta.icon} scale={1} />
                        <span>{meta.name}</span>
                      </span>
                      <span className="anc-guide__circle-arrow" aria-hidden="true">
                        {index === CLASS_ADVANTAGE_CIRCLE.length - 1 ? "\u21BA" : ">"}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <footer className="anc-guide__footer">
          <span className="anc-guide__progress">
            Page {activeIndex + 1} of {GUIDE_TABS.length}
          </span>
          <div className="anc-guide__actions">
            {!isFirstTab && (
              <Button variant="secondary" size="small" onClick={() => selectTab(prevGuideTabId(activeTab.id))}>
                Back
              </Button>
            )}
            {!isLastTab && (
              <Button variant="secondary" size="small" onClick={() => selectTab(nextGuideTabId(activeTab.id))}>
                Next
              </Button>
            )}
            {onClose && (
              <Button variant="primary" size="small" onClick={onClose}>
                Got it
              </Button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
