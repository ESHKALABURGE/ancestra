// How to play (#526): the 8 beginner tips agreed in round #359, section 5, on one sheet with three tabs.
import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { STARTING_BATTLE_SETTINGS } from "../../../../packages/game-rules/src/battle/settings.ts";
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
  emphasis?: "default" | "mystery" | "circle";
}

export interface GuideTab {
  id: GuideTabId;
  label: string;
  tips: readonly GuideTip[];
}

/** Canonical class advantage circle from docs/decisions/2026-12-27-class-circle.md. */
export const CLASS_ADVANTAGE_CIRCLE: readonly RootClassId[] = [
  "thalune",
  "emberoth",
  "briaroth",
  "gravorn",
  "zephyrn",
  "noctharn",
];

const MANA = STARTING_BATTLE_SETTINGS.mana;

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
      },
      {
        id: "daily-reset",
        heading: "Spend Energy Before Reset",
        body: "Energy lets you walk and explore, and resets to zero every day, so spend it.",
        icon: "sparkle",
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
      },
      {
        id: "skills-and-mana",
        heading: "Skills Cost Mana",
        body: `Press a skill, then who it is for. The number in the blue crystal is what it costs. A creature gains ${MANA.eachTurn} mana each turn, and ${MANA.rest} more when it rests.`,
        icon: "pvp",
      },
      {
        id: "mystery-cards",
        heading: "Undiscovered Skill Cards",
        body: "A ? card is a skill you have not discovered yet. It reveals once you see it used or own a creature with it.",
        icon: "mystery",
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
      },
      {
        id: "team-classes",
        heading: "Build a Mixed Team of Three",
        body: "Bring up to three creatures and mix your classes around the class advantage circle.",
        icon: "team",
        emphasis: "circle",
      },
      {
        id: "breeding-parents",
        heading: "Breed Two Parents",
        body: "Pick two parents to breed: the baby inherits five skills from them.",
        icon: "crown",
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
 * The guide over the page. The button at the bottom leads through the three tabs and closes it after the last one.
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
      className="anc-over anc-guide-backdrop"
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
        className={cx("anc-pn anc-over__box anc-guide", className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="anc-guide-title"
        data-active-tab={activeTab.id}
      >
        {onClose && (
          <button type="button" className="anc-round anc-over__close" aria-label="Close How to Play guide" onClick={onClose}>
            <PixelIcon name="close" scale={1} />
          </button>
        )}
        <h2 id="anc-guide-title">How to play</h2>

        <div className="anc-tabs anc-guide__tabs" role="tablist" aria-label="How to Play sections">
          {GUIDE_TABS.map((tab) => {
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
                data-guide-tab={tab.id}
                onClick={() => selectTab(tab.id)}
                onKeyDown={handleTabKeyDown}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="anc-guide__panel" role="tabpanel" id={`anc-guide-panel-${activeTab.id}`} aria-labelledby={`anc-guide-tab-${activeTab.id}`}>
          <ul className="anc-guide__tips">
            {activeTab.tips.map((tip) => (
              <li key={tip.id} data-guide-tip={tip.id}>
                <span className="anc-guide__crest" aria-hidden="true">
                  <PixelIcon name={tip.icon} scale={2} />
                </span>
                <div>
                  <h3>{tip.heading}</h3>
                  <p>{renderTipBody(tip)}</p>
                </div>
              </li>
            ))}
          </ul>

          {activeTab.id === "team" && (
            <div className="anc-guide__circle">
              <p>Each class beats the next one, and {CLASS_META[CLASS_ADVANTAGE_CIRCLE[CLASS_ADVANTAGE_CIRCLE.length - 1]].name} beats {CLASS_META[CLASS_ADVANTAGE_CIRCLE[0]].name}.</p>
              <ol>
                {CLASS_ADVANTAGE_CIRCLE.map((classId) => (
                  <li key={classId} data-class={classId}>
                    <span className="anc-guide__stone" aria-hidden="true">
                      <PixelIcon name={CLASS_META[classId].icon} scale={2} />
                    </span>
                    {CLASS_META[classId].name}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <div className="anc-guide__go">
          {isLastTab ? (
            onClose && (
              <Button variant="primary" onClick={onClose}>
                Got it
              </Button>
            )
          ) : (
            <Button variant="primary" onClick={() => selectTab(nextGuideTabId(activeTab.id))}>
              Next
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
