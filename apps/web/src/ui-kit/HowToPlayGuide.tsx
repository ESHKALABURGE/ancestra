// How to play (#526): the beginner tips agreed in round #359, section 5, and the rules of PvP, on one sheet with tabs: a
// picture and a short sentence or two each. What needs explaining is explained here, and the pages themselves only show it.
import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { Button } from "./Button";
import { Aim, ManaCost, SkillFacts } from "../screens/MiniCard";
import { CLASS_META, type RootClassId } from "./creatureRegistry";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";
import { picture } from "./pictures";
import { SkillCard } from "./SkillCard";
import { SkillMetricIcon, type SkillMetricKind } from "./SkillCardIcons";

export type GuideTabId = "daily" | "combat" | "cards" | "team" | "pvp";

export interface GuideTip {
  id: string;
  words: string;
  picture: ReactNode;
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

const Pic = ({ of }: { of: string }) => <img src={picture(of)} alt="" draggable={false} />;
/** The marks of a card, drawn as they are on it. */
const Crystal = () => (
  <span className="anc-guide__mark anc-mana">
    <b>2</b>
  </span>
);
const Dots = () => (
  <span className="anc-guide__dots">
    {["oneEnemy", "allAllies"].map((target, row) => (
      <span key={target} className="anc-guide__mark anc-aim" data-aim={target}>
        <i />
        {row > 0 && <i />}
        {row > 0 && <i />}
      </span>
    ))}
  </span>
);
const Creature = ({ classId }: { classId: RootClassId }) => (
  <span className="anc-guide__creature">
    <Pic of={`/assets/creatures/${classId}/body.png`} />
  </span>
);

/** The tips, in their tabs. */
export const GUIDE_TABS: readonly GuideTab[] = [
  {
    id: "daily",
    label: "Day",
    tips: [
      { id: "real-tasks", words: "Do something real and tick it. You get XP and energy.", picture: <PixelIcon name="tasks" scale={2} /> },
      { id: "daily-reset", words: "Walking costs energy. It lasts until the end of the next day.", picture: <PixelIcon name="energy" scale={2} /> },
    ],
  },
  {
    id: "combat",
    label: "Fights",
    tips: [
      { id: "steps-and-paths", words: "Creatures hide in wild growth. Paths are safe.", picture: <Pic of="/assets/tiles/region-1/wild.png" /> },
      { id: "losing", words: "Lose, and you wake up at an entrance of the map.", picture: <PixelIcon name="world" scale={2} /> },
      { id: "sudden-death", words: "A fight that drags on ends in sudden death: everyone loses Health every round.", picture: <PixelIcon name="pvp" scale={2} /> },
    ],
  },
  {
    id: "cards",
    label: "Cards",
    tips: [
      { id: "skills-and-mana", words: "What it costs in mana. Rest to get more.", picture: <Crystal /> },
      { id: "dots", words: "Red hits enemies, green helps your side. One dot is one of them, three are all.", picture: <Dots /> },
      { id: "ex", words: "EX is the stronger version of a skill. Win against wild creatures to get there.", picture: <span className="anc-guide__ex">EX</span> },
      { id: "gems", words: "Gems show how rare it is: one is common, two uncommon, three rare.", picture: <span className="anc-guide__gems"><i /><i /><i /></span> },
      { id: "mystery-cards", words: "A ? is a skill you have not seen yet.", picture: <span className="anc-guide__q">?</span> },
    ],
  },
  {
    id: "team",
    label: "Creatures",
    tips: [
      { id: "capture-rolls", words: "Beat it, then try to catch it. A try costs energy, and you get one.", picture: <Creature classId="briaroth" /> },
      { id: "breeding-parents", words: "Two parents make an egg. The baby takes after them.", picture: <><Creature classId="emberoth" /><Creature classId="thalune" /></> },
      { id: "team-classes", words: "Take three of different classes. Each beats the next:", picture: <PixelIcon name="team" scale={2} /> },
    ],
  },
  {
    id: "pvp",
    label: "PvP",
    tips: [
      { id: "pvp-wager", words: "Both pay the wager, and the winner takes both. What you win ends with your day.", picture: <PixelIcon name="energy" scale={2} /> },
      { id: "pvp-clock", words: "Draft your team, then take turns. A missed pick is a loss, and so are too many missed turns in a row.", picture: <PixelIcon name="pvp" scale={2} /> },
      { id: "pvp-after", words: "Creatures are healed after a match. PvP gives no EX.", picture: <PixelIcon name="team" scale={2} /> },
      { id: "tournament", words: "In a tournament everyone meets once, without wagers. The top two play the final. Every match counts on your record.", picture: <PixelIcon name="crown" scale={2} /> },
      { id: "tournament-ties", words: "Level on points? The match between you decides, then knockouts minus losses, then a coin.", picture: <PixelIcon name="feed" scale={2} /> },
    ],
  },
];

/** Every symbol on a card, in the order of what it is for. */
export const CARD_SYMBOLS: readonly (readonly [SkillMetricKind, string])[] = [
  ["strike", "Hit"],
  ["flurry", "Several hits"],
  ["sweep", "Hits all"],
  ["burn", "Burn"],
  ["poison", "Poison"],
  ["dot", "Hurts over time"],
  ["expose", "Takes more damage"],
  ["speedDown", "Slower"],
  ["stun", "Loses a turn"],
  ["heal", "Heal"],
  ["recovery", "Heal over time"],
  ["shield", "Shield"],
  ["empower", "Hits harder"],
  ["speedUp", "Faster"],
  ["mana", "Gives mana"],
  ["provoke", "Must be attacked"],
  ["invisible", "Hidden"],
  ["cleanse", "Removes bad effects"],
];

/** The one card that no season changes. */
const CARD_ART = "/assets/skill-cards/common/plain-attack.png";

/** A whole card with all its marks, large enough to read. */
function WholeCard() {
  return (
    <div className="anc-guide__card" aria-hidden="true">
      <SkillCard
        name="Your skill"
        facts={<SkillFacts facts={[{ icon: "strike", number: "20", trend: null }, { icon: "burn", number: "14", trend: null }]} />}
        description="Hits an enemy and sets it on fire."
        artUrl={CARD_ART}
        rarity="uncommon"
        ex
        mode="lore"
        size="inspector"
        interactive={false}
      />
      <Aim target="oneEnemy" />
      <ManaCost cost={2} />
    </div>
  );
}

/** What the symbols on a card mean. */
function CardKey() {
  return (
    <div className="anc-guide__key">
      <ul aria-label="Symbols">
        {CARD_SYMBOLS.map(([kind, words]) => (
          <li key={kind} data-symbol={kind}>
            <SkillMetricIcon kind={kind} />
            {words}
          </li>
        ))}
      </ul>
    </div>
  );
}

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
 * The guide over the page. The button at the bottom leads through the tabs and closes it after the last one.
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
          {activeTab.id === "cards" && <WholeCard />}
          <ul className="anc-guide__tips">
            {activeTab.tips.map((tip) => (
              <li key={tip.id} data-guide-tip={tip.id}>
                <span className="anc-guide__crest" aria-hidden="true">
                  {tip.picture}
                </span>
                <p>{tip.words}</p>
              </li>
            ))}
          </ul>

          {activeTab.id === "cards" && <CardKey />}
          {activeTab.id === "team" && (
            <div className="anc-guide__circle">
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
