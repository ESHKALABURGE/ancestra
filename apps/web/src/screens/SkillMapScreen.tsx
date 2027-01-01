import { useQuery } from "convex/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode, type TouchEvent } from "react";
import { api } from "../../../../convex/_generated/api";
import { breakpoints, Button, Chevron, Loading, PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { CorePixelIcon } from "./coreScreenStyles";
import { CoveredStone, type Region } from "./CoveredStone";
import { coveredPaths, isCovered } from "./coveredPaths";
import { placeholderPainting } from "./SkillPicture";
import { armOf, gapFor, GOAL_LEVEL, goalOf, linesOf, placesFor, type Lay, type MapArm, type MapNode, type Point } from "./skillMap";
import runes from "./skillMapArt/runes.webp";
import { Beside, Face, Faces, listOf, roadOf, type Person } from "./skillMapPeople";
import { SkillMapStyles } from "./skillMapStyles";
import { skillColor, skillGlyph, skillName } from "./skillNames";
import type { QuestItem, SkillItem, TaskItem, TaskListView } from "./tasksView";

/** The total level and what it opens, as the server sends it. */
export interface RoadView {
  total: number;
  unlocks: readonly { id: string; name: string; level: number; reached: boolean }[];
}

/** What is being read: a task, the goal of a skill, or something the total level opens. */
export type MapPick = { kind: "task" | "goal" | "unlock"; id: string };

const star = (outer: number, inner: number, points: number) =>
  `M${Array.from({ length: points * 2 }, (_, index) => {
    const turn = (Math.PI * index) / points - Math.PI / 2;
    const far = index % 2 ? inner : outer;
    return `${(Math.cos(turn) * far).toFixed(1)} ${(Math.sin(turn) * far).toFixed(1)}`;
  }).join("L")}Z`;
const SPIKES = star(35, 24, 4);
const SUN = star(64, 47, 8);
const GEM = star(33, 25, 4);
const TICKS = Array.from({ length: 60 }, (_, index) => {
  const turn = (index * Math.PI) / 30;
  const inner = index % 5 ? 88 : 82;
  return `M${(Math.cos(turn) * 93).toFixed(1)} ${(Math.sin(turn) * 93).toFixed(1)}L${(Math.cos(turn) * inner).toFixed(1)} ${(Math.sin(turn) * inner).toFixed(1)}`;
}).join("");
const RIVETS = Array.from({ length: 8 }, (_, index) => ((index + 0.5) * Math.PI) / 4).map((turn) => [Math.cos(turn) * 59, Math.sin(turn) * 59] as const);

const move = ([x, y]: Point, scale = 1) => `translate(${x.toFixed(1)} ${y.toFixed(1)})${scale === 1 ? "" : ` scale(${scale})`}`;

/** The rune circle, painted from Jasper's art. */
const Runes = ({ size, faint }: { size: number; faint?: boolean }) => (
  <image href={runes} x={-size} y={-size} width={size * 2} height={size * 2} opacity={faint ? 0.32 : 0.9} />
);

/** Something on the map to press, with the mouse, a finger or the keyboard. */
function Press({ label, className, at, scale, chosen, onPress, onPoint, children }: { label: string; className: string; at: Point; scale?: number; chosen?: boolean; onPress: () => void; onPoint?: (over: boolean) => void; children: ReactNode }) {
  return (
    <g
      className={cx("anc-map-press", className, chosen && "anc-map-press--chosen")}
      transform={move(at, scale)}
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={chosen}
      onClick={onPress}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onPress();
      }}
      onPointerEnter={onPoint && ((event) => event.pointerType === "mouse" && onPoint(true))}
      onPointerLeave={onPoint && ((event) => event.pointerType === "mouse" && onPoint(false))}
    >
      {children}
    </g>
  );
}

/** Metal, stone and jewels. Every skill brings the colour of its own jewel. */
function Paints({ skills }: { skills: readonly SkillItem[] }) {
  return (
    <defs>
      <linearGradient id="anc-map-met" x1="0" y1="0" x2=".6" y2="1">
        <stop stopColor="#f1d59a" />
        <stop offset=".3" stopColor="#a77b3e" />
        <stop offset=".62" stopColor="#4b2f16" />
        <stop offset="1" stopColor="#b98d4b" />
      </linearGradient>
      <linearGradient id="anc-map-iron" x1="0" y1="0" x2=".6" y2="1">
        <stop stopColor="#8d7d6c" />
        <stop offset=".35" stopColor="#4c4138" />
        <stop offset=".7" stopColor="#231c18" />
        <stop offset="1" stopColor="#5f5347" />
      </linearGradient>
      <linearGradient id="anc-map-gold" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#fff0b8" />
        <stop offset="1" stopColor="#d9962c" />
      </linearGradient>
      <radialGradient id="anc-map-stone" cx=".5" cy=".35">
        <stop stopColor="#2e2520" />
        <stop offset="1" stopColor="#0d0908" />
      </radialGradient>
      <radialGradient id="anc-map-deep">
        <stop offset=".62" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".8" />
      </radialGradient>
      <radialGradient id="anc-map-amber" cx=".4" cy=".3">
        <stop stopColor="#ffe9a8" />
        <stop offset=".5" stopColor="#c98d2c" />
        <stop offset="1" stopColor="#4b2a0a" />
      </radialGradient>
      {skills.map(({ id }) => (
        <g key={id} style={{ "--c": skillColor(id) } as CSSProperties}>
          <radialGradient id={`anc-map-jewel-${id}`} cx=".4" cy=".3">
            <stop style={{ stopColor: "color-mix(in srgb, var(--c) 55%, #fff)" }} />
            <stop offset=".5" style={{ stopColor: "var(--c)" }} />
            <stop offset="1" style={{ stopColor: "color-mix(in srgb, var(--c) 26%, #0a0606)" }} />
          </radialGradient>
          <radialGradient id={`anc-map-halo-${id}`}>
            <stop style={{ stopColor: "var(--c)" }} stopOpacity=".62" />
            <stop offset=".5" style={{ stopColor: "var(--c)" }} stopOpacity=".25" />
            <stop offset="1" style={{ stopColor: "var(--c)" }} stopOpacity="0" />
          </radialGradient>
        </g>
      ))}
    </defs>
  );
}

interface Reading {
  pick: MapPick | null;
  onPick: (pick: MapPick) => void;
  onPoint: (pick: MapPick | null) => void;
}

/** One task: a jewel in a metal setting, with the level it opens at. From level 20 the setting has spikes. */
function Node({ node, skillId, scale, pick, onPick, onPoint }: { node: MapNode; skillId: string; scale?: number } & Reading) {
  const own: MapPick = { kind: "task", id: node.task.id };
  return (
    <Press
      label={`${node.task.label}, level ${node.level}${node.open ? "" : ", not open yet"}`}
      className={cx("anc-map-node", node.open && "anc-map-open")}
      at={node.at}
      scale={scale}
      chosen={pick?.kind === "task" && pick.id === node.task.id}
      onPress={() => onPick(own)}
      onPoint={(over) => onPoint(over ? own : null)}
    >
      <circle className="anc-map-hit" r="31" />
      {node.open && <circle r="38" fill={`url(#anc-map-halo-${skillId})`} />}
      {node.level >= 20 && <path className="anc-map-met" d={SPIKES} />}
      <circle className="anc-map-met" r="25" />
      <circle className="anc-map-cut" r="20" />
      <circle r="17.5" fill={node.open ? `url(#anc-map-jewel-${skillId})` : "url(#anc-map-stone)"} />
      {node.open && <path className="anc-map-shine" d="M-12-7A14 14 0 0 1 7-12" />}
      <text y="6.5">{node.level}</text>
    </Press>
  );
}

/** A long name in two lines of about the same length. */
function inTwo(text: string): string[] {
  if (text.length <= 16) return [text];
  const spaces = [...text].flatMap((sign, index) => (sign === " " ? [index] : []));
  const [middle] = spaces.sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2));
  return middle === undefined ? [text] : [text.slice(0, middle), text.slice(middle + 1)];
}

/** The one goal of a skill: a sun of metal with a crown. Its name goes `inward` where the jewels beyond it need the room. */
function GoalSun({ goal, skillId, at, scale, name, inward, pick, onPick, onPoint }: { goal: QuestItem; skillId: string; at: Point; scale?: number; name?: boolean; inward?: boolean } & Reading) {
  const own: MapPick = { kind: "goal", id: goal.id };
  const open = goal.done || !goal.locked;
  const lines = inTwo(goal.label);
  const side = at[1] === 0 ? 0 : Math.sign(at[0]);
  return (
    <Press
      label={`Goal: ${goal.label}${goal.done ? ", done" : open ? "" : `, level ${goal.opensAtLevel}`}`}
      className={cx("anc-map-goal", open && "anc-map-open", goal.done && "anc-map-goal--done")}
      at={at}
      scale={scale}
      chosen={pick?.kind === "goal" && pick.id === goal.id}
      onPress={() => onPick(own)}
      onPoint={(over) => onPoint(over ? own : null)}
    >
      {open && <circle r="104" fill={`url(#anc-map-halo-${skillId})`} />}
      <Runes size={78} faint={!open} />
      <path className="anc-map-met" d={SUN} />
      <circle className="anc-map-cut" r="45" />
      <circle className="anc-map-met" r="41" />
      <circle r="35" fill={open ? `url(#anc-map-jewel-${skillId})` : "url(#anc-map-stone)"} />
      <path className="anc-map-crown" transform="translate(0 2) scale(.95)" d="M-20 12-24-12-11-2 0-19 11-2 24-12 20 12Z" />
      {name &&
        lines.map((line, index) => (
          <text
            key={line}
            x={side * (inward ? -45 : 64)}
            y={at[1] < 0 ? -84 - (lines.length - 1 - index) * 27 : 100 + index * 27}
            textAnchor={side === 0 ? "middle" : side < 0 ? "start" : "end"}
          >
            {line}
          </text>
        ))}
    </Press>
  );
}

/** The level is a ring round the medallion: how much of it is full is the XP towards the next one. */
const RING = 2 * Math.PI * 69;

/** A skill as a medallion with its painting and its level. `yours` is your own level, beside somebody else's. */
function Hub({ skill, yours, at, scale, name, onOpen }: { skill: SkillItem; yours?: number; at: Point; scale?: number; name?: boolean; onOpen?: () => void }) {
  const painting = placeholderPainting(skill.id);
  const full = skill.xpForNextLevel === null ? 1 : skill.xpIntoLevel / skill.xpForNextLevel;
  const inside = (
    <>
      <circle r="112" fill={`url(#anc-map-halo-${skill.id})`} />
      <Runes size={96} />
      <circle className="anc-map-cut" r="72.5" />
      {full > 0 && <circle className="anc-map-xp" r="69" transform="rotate(-90)" strokeDasharray={`${(full * RING).toFixed(1)} ${RING.toFixed(1)}`} />}
      <circle className="anc-map-cut" r="66" />
      <circle className="anc-map-met" r="63" />
      <circle className="anc-map-cut" r="55" />
      {painting ? (
        <image href={painting} x="-52" y="-52" width="104" height="104" preserveAspectRatio="xMidYMid slice" style={{ clipPath: "circle(52px at 50% 50%)" }} />
      ) : (
        <>
          <circle r="52" fill="url(#anc-map-stone)" />
          <foreignObject x="-24" y="-24" width="48" height="48" className="anc-map-glyph">
            <CorePixelIcon name={skillGlyph(skill.id)} scale={3} />
          </foreignObject>
        </>
      )}
      <circle r="52" fill="url(#anc-map-deep)" />
      {RIVETS.map(([x, y], index) => (
        <circle key={index} className="anc-map-rivet" r="3" cx={x.toFixed(1)} cy={y.toFixed(1)} />
      ))}
      <g transform="translate(0 58)">
        <path className="anc-map-met" d="M-30 0-20-17H20L30 0 20 17H-20Z" />
        <path className="anc-map-cut" d="M-24 0-16-12.5H16L24 0 16 12.5H-16Z" />
        <text y="8">{skill.level}</text>
      </g>
      {name && (
        <text className="anc-map-name" y={at[1] < 0 ? -84 : 108}>
          {skillName(skill.id)}
        </text>
      )}
      {yours !== undefined && (
        <text className="anc-map-yours" y={at[1] < 0 || !name ? 101 : 132}>
          You {yours}
        </text>
      )}
    </>
  );
  return onOpen ? (
    <Press label={`${skillName(skill.id)}, level ${skill.level}${yours === undefined ? "" : `, yours ${yours}`}`} className="anc-map-hub" at={at} scale={scale} onPress={onOpen}>
      {inside}
    </Press>
  ) : (
    <g className="anc-map-hub" transform={move(at, scale)}>
      {inside}
    </g>
  );
}

/** The lines of one skill: a groove in the stone, a cord of bronze, and light as far as the player has come. */
function Lines({ arm, yours, lay, from }: { arm: MapArm; yours?: MapArm; lay: Lay; from?: Point }) {
  const stem = from ? `M${from.join(" ")}L${lay.hub.join(" ")}` : "";
  const all = stem + arm.lines.map((line) => line.path).join("");
  const lit = stem + arm.lines.map((line) => line.lit).join("");
  // Yours runs along beside theirs, a little to the side.
  const [dx, dy] = [lay.goal[0] - lay.hub[0], lay.goal[1] - lay.hub[1]];
  const aside = 8 / Math.hypot(dx, dy);
  return (
    <>
      <path className="anc-map-groove" d={all} />
      <path className="anc-map-cord" d={all} />
      <path className="anc-map-edge" d={all} />
      {arm.beyond.map((node) => (
        <path key={node.task.id} className="anc-map-cord anc-map-cord--far" d={`M${lay.goal.join(" ")}L${node.at.join(" ")}`} />
      ))}
      {lit && <path className="anc-map-glow" d={lit} />}
      {lit && <path className="anc-map-glow anc-map-glow--near" d={lit} />}
      {lit && <path className="anc-map-lit" d={lit} />}
      {yours && <path className="anc-map-mine" d={yours.lines.map((line) => line.lit).join("")} transform={move([-dy * aside, dx * aside])} />}
    </>
  );
}

interface ArmProps extends Reading {
  list: TaskListView;
  /** Your own progress, while the map is somebody else's. */
  mine?: TaskListView;
  skill: SkillItem;
  lay: Lay;
  /** The middle of the map, which the skill hangs on. */
  from?: Point;
  scale?: number;
  /** Whether the names of the goal and the skill stand on the map. */
  named?: boolean;
  /** Whether every line says what it is. */
  signs?: boolean;
  onOpen?: () => void;
}

function Arm({ list, mine, skill, lay, from, scale = 1, named, signs, onOpen, ...reading }: ArmProps) {
  const goal = goalOf(list, skill.id);
  const arm = armOf(tasksOf(list, skill.id), lay, goal?.opensAtLevel);
  const yours = mine && armOf(tasksOf(mine, skill.id), lay, goal?.opensAtLevel);
  return (
    <g style={{ "--c": skillColor(skill.id) } as CSSProperties}>
      <Lines arm={arm} yours={yours} lay={lay} from={from} />
      {signs &&
        arm.lines.map(({ name, nodes: [first], side }) => {
          if (!first) return null;
          return (
            <text key={name} className="anc-map-sign" x={first.at[0] + (side ? -14 : 0)} y={first.at[1] + (side > 0 ? 50 : -38)} textAnchor={side ? "end" : "middle"}>
              {name}
            </text>
          );
        })}
      {goal ? (
        <GoalSun goal={goal} skillId={skill.id} at={lay.goal} scale={scale} name={named} inward={arm.beyond.length > 2} {...reading} />
      ) : (
        <circle className="anc-map-met" r={14 * scale} cx={lay.goal[0]} cy={lay.goal[1]} />
      )}
      {arm.nodes.map((node) => (
        <Node key={node.task.id} node={node} skillId={skill.id} scale={scale} {...reading} />
      ))}
      <Hub skill={skill} yours={levelIn(mine, skill.id)} at={lay.hub} scale={scale} name={named} onOpen={onOpen} />
    </g>
  );
}

/** The total level in the middle, with a gem for everything it opens. */
function Core({ road, whose, yours, scale, pick, onPick, onPoint }: { road: RoadView; whose?: string; yours?: number; scale?: number } & Reading) {
  const stops = [...road.unlocks].sort((a, b) => a.level - b.level);
  return (
    <g className="anc-map-core" transform={move([0, 0], scale)}>
      <Runes size={180} />
      <circle className="anc-map-cut" r="104" />
      <circle className="anc-map-met" r="99" />
      <circle r="93" fill="url(#anc-map-stone)" />
      <path className="anc-map-ticks" d={TICKS} />
      <circle className="anc-map-ring" r="78" />
      <text className="anc-map-total" y="16">
        {road.total}
      </text>
      <text className="anc-map-small" y="42">
        total level
      </text>
      {whose !== undefined && (
        <>
          <text className="anc-map-small anc-map-whose" y="-36">
            {whose.length > 13 ? `${whose.slice(0, 12)}…` : whose}
          </text>
          <text className="anc-map-small anc-map-yours" y="65">
            You {yours}
          </text>
        </>
      )}
      {stops.map((stop, index) => {
        const turn = -Math.PI / 2 + ((index - (stops.length - 1) / 2) * Math.min(62, 300 / stops.length) * Math.PI) / 180;
        const own: MapPick = { kind: "unlock", id: stop.id };
        return (
          <Press
            key={stop.id}
            label={`${stop.name}, total level ${stop.level}${stop.reached ? ", open" : ", not open yet"}`}
            className={cx("anc-map-node", stop.reached && "anc-map-open")}
            at={[Math.cos(turn) * 98, Math.sin(turn) * 98]}
            chosen={pick?.kind === "unlock" && pick.id === stop.id}
            onPress={() => onPick(own)}
            onPoint={(over) => onPoint(over ? own : null)}
          >
            <circle className="anc-map-hit" r="34" />
            <path className="anc-map-met" d={GEM} />
            <circle className="anc-map-cut" r="21" />
            <circle r="18" fill={stop.reached ? "url(#anc-map-amber)" : "url(#anc-map-stone)"} />
            <text y="6">{stop.level}</text>
          </Press>
        );
      })}
    </g>
  );
}

const levelIn = (list: TaskListView | undefined, skillId: string): number | undefined => list?.lifeSkills.find((skill) => skill.id === skillId)?.level;
const tasksOf = (list: TaskListView, skillId: string): TaskItem[] => list.tasks.filter((task) => task.lifeSkillId === skillId);

const RINGS = [300, 560, 830];
// On a narrow screen the first six are in sight at once. A skill that comes later stands further out, where a covered
// path was, and the map is moved to see it.
const TALL_HUBS: readonly Point[] = [
  ...placesFor(6).map(({ hub: [x, y] }): Point => [Math.sign(x) * 200, Math.sign(y) * 245]),
  [0, -480],
  [0, 480],
  [-430, -265],
  [430, -265],
  [430, 265],
  [-430, 265],
];

// What is shown of the map. On a narrow screen the medallions fill it, and it can be moved to see what lies around them.
const WIDE_VIEW: Region = [-1130, -700, 2260, 1400];
const TALL_VIEW: Region = [-590, -760, 1180, 1520];
// The covered paths go on past the edge of a wide map, as far as the stone does.
const WIDE_STONE: Region = [-1356, -840, 2712, 1680];

/** The words below a narrow map take more room than those above it, so it opens this much higher than its middle. */
const LIFT = 37;
/** Where a map that is larger than its pane is moved to when it opens. */
const middleOf = (stage: Element) => ({ left: (stage.scrollWidth - stage.clientWidth) / 2, top: (stage.scrollHeight - stage.clientHeight) / 2 + LIFT });
/** Moved this far, in pixels, something of the map lies where the words are. */
const AWAY = 40;

/** All skills at once. A wide screen shows every line, a narrow one the medallions: their lines open one skill at a time. */
function WholeMap({ list, mine, person, road, total, tall, onOpen, onCovered, ...reading }: { list: TaskListView; mine?: TaskListView; person?: Person; road: RoadView; total: number; tall: boolean; onOpen: (id: string) => void; onCovered: () => void } & Reading) {
  const skills = list.lifeSkills;
  const places = placesFor(skills.length);
  const medals = tall && skills.length <= TALL_HUBS.length;
  const count = skills.length;
  const covered = useMemo(
    () => (medals ? coveredPaths(TALL_HUBS.slice(0, count).map((hub) => ({ hub, goal: hub })), [470, 610]) : coveredPaths(placesFor(count), [1060, 540])),
    [medals, count],
  );
  const view = medals ? TALL_VIEW : WIDE_VIEW;
  const box = useRef<HTMLDivElement>(null);
  // It opens on the middle, where the skills are.
  useLayoutEffect(() => {
    const stage = box.current?.parentElement;
    stage?.scrollTo?.(middleOf(stage));
  }, [medals]);
  const press = (event: MouseEvent) => {
    const map = box.current?.querySelector("svg");
    if (!map || (event.target as Element).closest(".anc-map-press")) return;
    const { left, top, width, height } = map.getBoundingClientRect();
    const size = Math.min(width / view[2], height / view[3]);
    if (isCovered(covered, [(event.clientX - left - width / 2) / size + view[0] + view[2] / 2, (event.clientY - top - height / 2) / size + view[1] + view[3] / 2])) onCovered();
  };
  return (
    <div ref={box} className={cx("anc-map__board", medals && "anc-map__board--tall")} onClick={press}>
      <CoveredStone paths={covered} region={medals ? TALL_VIEW : WIDE_STONE} />
      <svg className="anc-map__svg" viewBox={view.join(" ")} role="group" aria-label="All skills">
        <Paints skills={skills} />
        {medals ? (
          skills.map((skill, index) => (
            <g key={skill.id} style={{ "--c": skillColor(skill.id) } as CSSProperties}>
              <path className="anc-map-groove" d={`M0 0L${TALL_HUBS[index]!.join(" ")}`} />
              <path className="anc-map-glow" d={`M0 0L${TALL_HUBS[index]!.join(" ")}`} />
              <path className="anc-map-lit" d={`M0 0L${TALL_HUBS[index]!.join(" ")}`} />
              <Hub skill={skill} yours={levelIn(mine, skill.id)} at={TALL_HUBS[index]!} name onOpen={() => onOpen(skill.id)} />
            </g>
          ))
        ) : (
          <>
            {RINGS.map((ring) => (
              <ellipse key={ring} className="anc-map-orbit" rx={ring * 1.3} ry={ring * 0.82} />
            ))}
            {skills.map((skill, index) => (
              <Arm
                key={skill.id}
                list={list}
                mine={mine}
                skill={skill}
                lay={{ ...places[index]!, gap: gapFor(linesOf(tasksOf(list, skill.id)).length), start: 0.19, step: 0.09, end: 0.87 }}
                from={[0, 0]}
                named
                onOpen={() => onOpen(skill.id)}
                {...reading}
              />
            ))}
          </>
        )}
        <Core road={road} whose={person?.displayName} yours={total} scale={medals ? 0.95 : 1} {...reading} />
      </svg>
      <p className="anc-sr-only">Around the skills, covered paths run into the dark. Nobody knows yet where they lead.</p>
    </div>
  );
}

/** One skill over the whole pane: along a wide screen, or up a narrow one. */
function OneMap({ list, mine, skill, tall, ...reading }: { list: TaskListView; mine?: TaskListView; skill: SkillItem; tall: boolean } & Reading) {
  const tasks = tasksOf(list, skill.id);
  const between = Math.max(1, linesOf(tasks).length - 1);
  // Room above the goal only when something lies beyond it.
  const top = tasks.some((task) => task.rhythm === "daily" && (task.opensAtLevel ?? 1) > (goalOf(list, skill.id)?.opensAtLevel ?? GOAL_LEVEL)) ? 600 : 540;
  const lay: Lay = tall
    ? { hub: [0, 0], goal: [0, -470], gap: Math.min(125, 350 / between), start: 0.16, step: 0.09, end: 0.85 }
    : { hub: [0, 0], goal: [1160, 0], gap: Math.min(190, 480 / between), start: 0.17, step: 0.075, end: 0.89 };
  return (
    <svg className={cx("anc-map__svg", "anc-map__svg--one", tall && "anc-map__svg--tall")} viewBox={tall ? `-235 ${-top} 470 ${top + 82}` : "-150 -340 1470 700"} role="group" aria-label={skillName(skill.id)}>
      <Paints skills={[skill]} />
      <Arm list={list} mine={mine} skill={skill} lay={lay} scale={tall ? 0.76 : 1} signs={!tall} {...reading} />
    </svg>
  );
}

const often = (task: TaskItem) => (task.perWeek === undefined ? null : task.perWeek === 1 ? "Once a week" : `${task.perWeek} times a week`);

/** The same on somebody else's map: what the pressed jewel is, and who of the two has come that far. */
function ReaderOfTwo({ person, mine, road, pick }: { person: Person; mine: TaskListView; road: RoadView; pick: MapPick }) {
  const task = pick.kind === "unlock" ? undefined : [...mine.tasks, ...(mine.quests ?? [])].find((one) => one.id === pick.id);
  const stop = pick.kind === "unlock" ? road.unlocks.find((one) => one.id === pick.id) : undefined;
  const level = stop ? `Total level ${stop.level}` : `Level ${task?.opensAtLevel ?? 1}`;
  const says = (open: boolean) => (open ? "Open" : level);
  if (!task && !stop) return null;
  return (
    <>
      <b>{task?.label ?? stop?.name}</b>
      <span className="anc-map-facts">
        <span>
          {person.displayName}: {says(person.reached.includes(pick.id))}
        </span>
        <span>You: {says(task ? !task.locked : stop!.reached)}</span>
      </span>
    </>
  );
}

/** What the pressed jewel is, what it pays and when it opens. */
function Reader({ list, road, pick }: { list: TaskListView; road: RoadView; pick: MapPick | null }) {
  if (pick?.kind === "unlock") {
    const stop = road.unlocks.find((one) => one.id === pick.id);
    if (stop) {
      return (
        <>
          <b>{stop.name}</b>
          <span>{stop.reached ? "Open" : `Opens at total level ${stop.level}`}</span>
        </>
      );
    }
  }
  if (pick?.kind === "goal") {
    const goal: QuestItem | undefined = (list.quests ?? []).find((one) => one.id === pick.id);
    if (goal) {
      return (
        <>
          <b>{goal.label}</b>
          <span className="anc-map-facts">
            <span>{goal.done ? "Done" : goal.locked ? `Level ${goal.opensAtLevel}` : "Open"}</span>
            <span>+{goal.xp} XP, once</span>
          </span>
          <small>{goal.whatCounts}</small>
        </>
      );
    }
  }
  if (pick?.kind === "task") {
    const task: TaskItem | undefined = list.tasks.find((one) => one.id === pick.id);
    if (task) {
      return (
        <>
          <b>{task.label}</b>
          <span className="anc-map-facts">
            <span>{task.locked ? `Level ${task.opensAtLevel}` : "Open"}</span>
            <span>+{task.xp} XP</span>
            {task.energy > 0 && (
              <span className="anc-map-energy">
                <PixelIcon name="energy" scale={1} />
                <span className="anc-sr-only">Energy </span>
                {task.energy}
              </span>
            )}
          </span>
          <small>{[`${[task.activity, task.branch].filter(Boolean).join(": ")}`, often(task)].filter(Boolean).join(", ")}</small>
        </>
      );
    }
  }
  return null;
}

/** What to read before anything is pressed: the goal of the skill, or else the task that opens next. */
export function firstRead(list: TaskListView, skillId: string): MapPick | null {
  const goal = goalOf(list, skillId);
  if (goal) return { kind: "goal", id: goal.id };
  const tasks = linesOf(tasksOf(list, skillId)).flatMap((line) => line.tasks);
  const next = tasks.filter((task) => task.locked).sort((a, b) => (a.opensAtLevel ?? 1) - (b.opensAtLevel ?? 1))[0] ?? tasks.at(-1);
  return next ? { kind: "task", id: next.id } : null;
}

export interface SkillMapViewProps {
  list: TaskListView;
  road: RoadView;
  /** The skill the map is zoomed in on, or null for the whole map. */
  open: string | null;
  pick: MapPick | null;
  /** Whether the map stands upright, as on a phone. */
  tall: boolean;
  /** The skill the player came from, so that the way back leads there. */
  from: string | null;
  onOpen: (id: string | null) => void;
  onPick: (pick: MapPick) => void;
  onPoint: (pick: MapPick | null) => void;
  /** Leaves the map, for one skill or for all tasks. */
  onLeave: (skill: string | null) => void;
  /** Everybody who plays, with their progress. Empty until the server has sent it. */
  people?: readonly Person[];
  /** Whose progress the map shows, by player id, or null for your own. */
  whose?: string | null;
  onWhose?: (id: string | null) => void;
  /** The map was opened to look at somebody: the way back leads out of it, and there are no tasks behind it. */
  visit?: boolean;
}

/** How far a finger has to go sideways before the next skill comes. */
const SWIPE = 50;

/** How long "Not yet known." stays. */
const HUSH = 2200;

export function SkillMapView({ list: own, road: ownRoad, open, pick, tall, from, onOpen, onPick, onPoint, onLeave, people = [], whose = null, onWhose = () => {}, visit = false }: SkillMapViewProps) {
  const person = people.find((one) => one.playerId === whose && !one.you);
  const list = useMemo(() => (person ? listOf(own, person) : own), [own, person]);
  const mine = person && own;
  const road = person ? roadOf(ownRoad, person) : ownRoad;
  const skills = list.lifeSkills;
  const place = skills.findIndex((one) => one.id === open);
  const skill = skills[place];
  const next = (by: number) => onOpen(skills[(place + by + skills.length) % skills.length]!.id);
  const [hush, setHush] = useState(0);
  useEffect(() => {
    if (!hush) return;
    const timer = setTimeout(() => setHush(0), HUSH);
    return () => clearTimeout(timer);
  }, [hush]);
  // A narrow map lies under its words. When it is moved a skill can be there, and the words go until it is back.
  const [moved, setMoved] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swipe = {
    onTouchStart: ({ touches }: TouchEvent) => {
      const touch = touches[0];
      start.current = touch && touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
    },
    onTouchEnd: ({ changedTouches }: TouchEvent) => {
      const touch = changedTouches[0];
      if (!start.current || !touch || !skill) return;
      const [x, y] = [touch.clientX - start.current.x, touch.clientY - start.current.y];
      start.current = null;
      if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(y) * 1.5) next(x < 0 ? 1 : -1);
    },
  };
  const home = skill && from === skill.id;
  const reading = { pick, onPick, onPoint };
  // Out of one skill to the whole map, from somebody else's map to your own, and from there out.
  const back = skill
    ? home
      ? { says: `Back to ${skillName(skill.id)}`, go: () => onLeave(skill.id) }
      : { says: "Whole map", go: () => onOpen(null) }
    : person && !visit
      ? { says: "Your map", go: () => onWhose(null) }
      : { says: visit ? "Back" : "Tasks", go: () => onLeave(null) };
  const yours = skill && mine?.lifeSkills.find((one) => one.id === skill.id);
  return (
    <section className={cx("anc-map", skill ? "anc-map--one" : "anc-map--whole", skills.length > 6 && "anc-map--many")} aria-labelledby="anc-map-title">
      <SkillMapStyles />
      <header className="anc-map__head">
        <button type="button" className="anc-round" aria-label={back.says} onClick={back.go}>
          <Chevron to="left" />
        </button>
        {/* A narrow screen has no room for all the faces beside a skill, so it says whose it is and how to get back. */}
        {skill && person && tall && <Face name={person.displayName} turn={people.indexOf(person)} />}
        <h2 id="anc-map-title">
          {person && <span className={cx(skill && "anc-map__owner")}>{person.displayName}</span>}
          {skill ? skillName(skill.id) : <span className={cx(person && "anc-sr-only")}> Skill map</span>}
        </h2>
        {people.length > 1 && !(skill && tall) && <Faces people={people} shown={person ? person.playerId : null} onShow={onWhose} />}
        {skill && person && tall && (
          <Button variant="secondary" onClick={() => onWhose(null)}>
            Your map
          </Button>
        )}
        {skill && !person && (home || !visit) && (
          <Button variant="secondary" onClick={() => (home ? onOpen(null) : onLeave(skill.id))}>
            {home ? "Whole map" : "Open tasks"}
          </Button>
        )}
      </header>
      <div
        className="anc-map__stage"
        onScroll={({ currentTarget: stage }) => {
          const { left, top } = middleOf(stage);
          setMoved(Math.hypot(stage.scrollLeft - left, stage.scrollTop - top) > AWAY);
        }}
        {...swipe}
      >
        {skill ? (
          <OneMap key={skill.id} list={list} mine={mine} skill={skill} tall={tall} {...reading} />
        ) : (
          <WholeMap key="all" list={list} mine={mine} person={person} road={road} total={ownRoad.total} tall={tall} onOpen={onOpen} onCovered={() => setHush((was) => was + 1)} {...reading} />
        )}
      </div>
      <footer className={cx("anc-map__foot", moved && !skill && hush === 0 && "anc-map__foot--away")}>
        {skill && skills.length > 1 && (
          <button type="button" className="anc-round" aria-label="Previous skill" onClick={() => next(-1)}>
            <Chevron to="left" />
          </button>
        )}
        <div className="anc-map__read" role="status">
          {hush > 0 && !skill ? (
            <span key={hush} className="anc-map__hush">
              Not yet known.
            </span>
          ) : person && mine ? (
            pick ? (
              <ReaderOfTwo person={person} mine={mine} road={ownRoad} pick={pick} />
            ) : skill && yours ? (
              <Beside person={person} theirs={skill} yours={yours} />
            ) : (
              <>
                <b>{person.displayName}</b>
                <span>{tall ? "The small numbers are your levels." : "The pale line is how far you are."}</span>
              </>
            )
          ) : pick ? (
            <Reader list={list} road={road} pick={pick} />
          ) : (
            <span>Press a skill to see its way.</span>
          )}
        </div>
        {skill && skills.length > 1 && (
          <button type="button" className="anc-round" aria-label="Next skill" onClick={() => next(1)}>
            <Chevron to="right" />
          </button>
        )}
      </footer>
    </section>
  );
}

const TALL = `(max-width: ${breakpoints.laptop - 0.02}px)`;

function useTall(): boolean {
  const [tall, setTall] = useState(() => typeof window !== "undefined" && window.matchMedia?.(TALL).matches === true);
  useEffect(() => {
    const query = window.matchMedia?.(TALL);
    if (!query) return;
    const look = () => setTall(query.matches);
    query.addEventListener("change", look);
    return () => query.removeEventListener("change", look);
  }, []);
  return tall;
}

export interface SkillMapScreenProps {
  list: TaskListView;
  from: string | null;
  onLeave: (skill: string | null) => void;
  /** Opens on this player's progress, by player id. */
  visit?: string;
}

/** The skill map: what every skill leads to and how far the player has come. Opened from Tasks or from one skill. */
export function SkillMapScreen({ list, from, onLeave, visit }: SkillMapScreenProps) {
  const road = useQuery(api.unlocks.list);
  const people = useQuery(api.skillMaps.everyone);
  const tall = useTall();
  const [open, setOpen] = useState(from);
  const [whose, setWhose] = useState<string | null>(visit ?? null);
  const [pick, setPick] = useState<MapPick | null>(null);
  const [pointed, setPointed] = useState<MapPick | null>(null);
  const total = list.lifeSkills.reduce((sum, skill) => sum + skill.level, 0);
  const go = (id: string | null) => {
    setOpen(id);
    setPick(null);
    setPointed(null);
  };
  const show = (id: string | null) => {
    setWhose(id);
    setPick(null);
    setPointed(null);
  };
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && open) go(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <SkillMapView
      list={list}
      road={road ?? { total, unlocks: [] }}
      open={open}
      pick={pointed ?? pick ?? (open && !whose ? firstRead(list, open) : null)}
      tall={tall}
      from={from}
      onOpen={go}
      onPick={setPick}
      onPoint={setPointed}
      onLeave={onLeave}
      people={people ?? undefined}
      whose={whose}
      onWhose={show}
      visit={visit !== undefined}
    />
  );
}

/** Somebody's skill map, opened from where they are shown, such as the Feed. Without a player it is your own. */
export function VisitMap({ playerId, onLeave }: { playerId?: string; onLeave: () => void }) {
  const list = useQuery(api.tasks.list);
  return list ? <SkillMapScreen list={list} from={null} visit={playerId} onLeave={onLeave} /> : <Loading />;
}
