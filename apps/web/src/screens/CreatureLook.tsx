// A creature at any size, its face in a circle, and the few facts every page shows of it the same way.
import type { FunctionReturnType } from "convex/server";
import type { CSSProperties, ReactNode } from "react";
import type { api } from "../../../../convex/_generated/api";
import { ClassEmblemIcon, creatureReach, CreatureSprite, getClassMeta, isCreatureClassId, SkillMetricIcon, type SkillMetricKind } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { resolveCollectionCreatureParts, type CollectionVisualPart } from "./battleScreenStyles";
import { creatureName, type Called } from "./creatureName";

export type OwnCreature = NonNullable<FunctionReturnType<typeof api.creatures.list>>[number];
export type OwnPart = OwnCreature["parts"][number];

/** What is needed to draw a creature: its class if that is known, and its parts. */
export interface Drawn extends Called {
  classId?: string | null;
  parts: readonly CollectionVisualPart[];
}

export const classOf = (creature: Drawn): string => (creature.classId && isCreatureClassId(creature.classId) ? creature.classId : "wanderyn");
/** The name to put above a creature: its own, or its class while it has none. The class is said next to it. */
export const shortName = ({ name, className }: Called): string => name ?? className ?? "Creature";

/** A standing creature. Its size comes from the page's own styles, as `--anc-fig` in pixels without a unit. */
export function CreatureFigure({ creature, facing = "right", still, className }: { creature: Drawn; facing?: "right" | "left"; still?: boolean; className?: string }) {
  const classId = classOf(creature);
  const parts = resolveCollectionCreatureParts(classId, creature.parts);
  return (
    <div className={cx("anc-fig", className)} style={{ "--anc-reach": creatureReach(classId, parts) } as CSSProperties}>
      <CreatureSprite
        classId={classId}
        parts={parts}
        facing={facing}
        scale={4}
        animate={still ? "none" : "idle"}
        showShadow={false}
        label={creatureName(creature)}
      />
    </div>
  );
}

/** Where the face is on the drawing of each class, as a share of its width and height. */
const FACES: Record<string, readonly [number, number]> = {
  emberoth: [0.6, 0.27],
  zephyrn: [0.535, 0.33],
  noctharn: [0.52, 0.2],
  gravorn: [0.52, 0.17],
  thalune: [0.52, 0.28],
  briaroth: [0.52, 0.25],
  wanderyn: [0.52, 0.42],
  // A boss in one picture: its head is big and up in front.
  boss: [0.62, 0.36],
};

/** The circle a face stands in. What is drawn in it is an `anc-face__fig`, looking to the right. */
export function FaceFrame({ classId, mark, className, children }: { classId: string; mark?: string | number | null; className?: string; children: ReactNode }) {
  const [x, y] = FACES[classId] ?? [0.52, 0.27];
  return (
    <span className={cx("anc-face", className)} style={{ "--anc-face-x": x, "--anc-face-y": y } as CSSProperties}>
      {children}
      {mark != null && <b>{mark}</b>}
    </span>
  );
}

/** A creature's face in a circle, or an empty place. Its size comes from the page, as `--anc-face`. */
export function CreatureFace({ creature, mark, className }: { creature?: Drawn; mark?: string | number | null; className?: string }) {
  if (!creature) return <span className={cx("anc-face anc-face--none", className)} aria-hidden="true" />;
  return (
    <FaceFrame classId={classOf(creature)} mark={mark} className={className}>
      <CreatureFigure creature={creature} still className="anc-face__fig" />
    </FaceFrame>
  );
}

/** A row of dots, five unless it says otherwise, some of them lit. What they count is said for screen readers in `label`. */
export function Dots({ lit, label, of = 5 }: { lit: number; label: string; of?: number }) {
  return (
    <span className="anc-dots" role="img" aria-label={label}>
      {Array.from({ length: of }, (_, place) => place + 1).map((dot) => (
        <i key={dot} data-lit={dot <= lit || undefined} />
      ))}
    </span>
  );
}

/** A creature's class with its emblem, and how many of its four parts come from it. */
export function ClassLine({ creature }: { creature: OwnCreature }) {
  if (!creature.readable) return null;
  return (
    <span className="anc-classline">
      {isCreatureClassId(creature.classId) && <ClassEmblemIcon classId={creature.classId} size={28} />}
      <span>{creature.className}</span>
      <Dots lit={creature.matchingParts} label={`${creature.matchingParts} of ${creature.parts.length} parts`} />
    </span>
  );
}

/** What a class is good at, in a few words, or null for a class this page does not know. */
export const classWords = (classId: string): string | null => {
  if (!isCreatureClassId(classId)) return null;
  const { element, role } = getClassMeta(classId);
  return `${element}. ${role}.`;
};

/** A stat as a whole number, for showing only. */
const whole = (stat: number) => String(Math.round(stat));

/** The five stats in one row. Every number is the server's. */
export function CreatureStats({ creature }: { creature: OwnCreature }) {
  return creature.readable ? <StatRow stats={creature.stats} /> : null;
}

/** The same row for any creature whose stats the server sent, as in a draft. */
export function StatRow({ stats: { health, attack, defense, speed, luck } }: { stats: Extract<OwnCreature, { readable: true }>["stats"] }) {
  const rows: readonly (readonly [SkillMetricKind, string, string])[] = [
    ["heal", whole(health), "Health"],
    ["strike", whole(attack), "Attack"],
    ["shield", whole(defense), "Defense"],
    ["speedUp", whole(speed), "Speed"],
    ["empower", `${Math.round(luck * 100)}%`, "Luck"],
  ];
  return (
    <dl className="anc-stats">
      {rows.map(([icon, value, label]) => (
        <div key={label}>
          <SkillMetricIcon kind={icon} size={28} />
          <dd data-long={value.length > 3 || undefined}>{value}</dd>
          <dt>{label}</dt>
        </div>
      ))}
    </dl>
  );
}
