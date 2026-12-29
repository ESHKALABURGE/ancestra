import { useQuery } from "convex/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { api } from "../../../../convex/_generated/api";
import type { BodyPart } from "../../../../packages/contracts/src/index.ts";
import { Button, Chevron, ClassEmblemIcon, isCreatureClassId, Loading } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { PART_NAMES } from "./CreatureDetails";
import { CreatureFace } from "./CreatureLook";
import { beyond, foldedBehind, layOut, limb, lineTo, openAtStart, type Limb, type Point } from "./familyLayout";
import {
  aboveName,
  drawn,
  endsOf,
  isFirst,
  keptAlong,
  memberLabel,
  nameOf,
  newParts,
  originWords,
  sharedWith,
  sizeWords,
  treeOf,
  type FamilyView,
  type Member,
  type MemberId,
  type Way,
} from "./familyWords";
import { PartPicture } from "./PartPicture";
import { TreeButton } from "./TreeButton";

/** How large everything is drawn, in pixels, on a narrow stage and on a wide one. */
const NARROW = { column: 96, row: 186, face: 64, main: 76, own: 100, bead: 23 };
const WIDE = { column: 126, row: 198, face: 76, main: 92, own: 132, bead: 28 };
const WIDE_FROM = 620;
/** A phone has room for this many next to each other, so that a tree only goes up and down there. */
const ON_PHONE = 4;
/** Room for a name under a face, for the larger one of the creature itself, and around the tree. */
const NAME = 40;
const OWN_NAME = 58;
const MARGIN = 24;
const SIDE = 10;
/** Free at the far end, so that the round button never hides the last names. */
const FAR_END = 40;
/** The list next to the tree never gets longer than this. The tree itself has everybody. */
const LONGEST_LIST = 60;

/** The mark of a creature a line starts with: a golden star for the starter, a young leaf for one from the wild. */
function FirstMark({ member }: { member: Member }) {
  if (!member.mine || member.origin === "bred") return null;
  const starter = member.origin === "starter";
  return (
    <svg className={cx("anc-kin-mark", starter && "anc-kin-mark--starter")} viewBox="-12 -12 24 24" aria-hidden="true">
      <circle className="anc-kin-mark__rim" r="11" />
      {starter ? (
        <path className="anc-kin-mark__sign" d="M0-7.4 2.1-2.6 7.2-2.1 3.3 1.3 4.5 6.4 0 3.7-4.5 6.4-3.3 1.3-7.2-2.1-2.1-2.6Z" />
      ) : (
        <path className="anc-kin-mark__sign" d="M-.8 7C-1 3.6-1.2 2-.6-.4-4.8 .2-7-2-7-6-3-6.2-.6-4.6 0-2 .8-5.2 3.2-6.8 7-6.6 7-2.2 4.6 0 .9 .2 .8 2.6 .9 4.6 1.2 7Z" />
      )}
    </svg>
  );
}

/** The face of a member in its frame. Somebody else's creature is only an empty frame. */
function Face({ view, member }: { view: FamilyView; member: Member }) {
  return (
    <span className={cx("anc-kin-face", member.mine && member.released && "anc-kin-face--gone")}>
      {member.mine ? <CreatureFace creature={drawn(view, member)} /> : <span className="anc-kin-face__unknown">?</span>}
      <FirstMark member={member} />
    </span>
  );
}

function Beads({ view, of, parts, isNew }: { view: FamilyView; of: Member; parts: readonly BodyPart[]; isNew?: boolean }) {
  if (!of.mine) return null;
  return parts.map((part) => <PartPicture key={part} part={part} skillId={of.skillIds[part]} look={view.skills[of.skillIds[part]]?.look} isNew={isNew} />);
}

const listed = (parts: readonly BodyPart[]) =>
  parts.map((part, index) => (index === 0 ? PART_NAMES[part] : PART_NAMES[part].toLowerCase())).join(", ").replace(/, ([^,]*)$/, " and $1");

interface DrawnBranch {
  key: string;
  row: number;
  limb: Limb;
  thin: number;
  lit: boolean;
  child: Member;
  parts: BodyPart[];
  /** The middle of the part of it that can be seen. */
  middle: Point;
}

function Wood({ branch }: { branch: DrawnBranch }) {
  const { body, light, bark, twigs } = branch.limb;
  return (
    <g className="anc-kin-wood">
      <path className="anc-kin-wood__shade" d={body} />
      {twigs.map((twig) => (
        <path key={twig} className="anc-kin-wood__body" d={twig} />
      ))}
      <path className="anc-kin-wood__body" d={body} />
      <path className="anc-kin-wood__light" d={light} />
      {bark.map((line) => (
        <path key={line} className="anc-kin-wood__bark" d={line} />
      ))}
    </g>
  );
}

function Gold({ branch, name }: { branch: DrawnBranch; name: string }) {
  const { middle } = branch.limb;
  return (
    <g className="anc-kin-gold" key={name}>
      <path className="anc-kin-gold__far" d={middle} strokeWidth={branch.thin + 22} />
      <path className="anc-kin-gold__near" d={middle} strokeWidth={branch.thin + 9} />
      <path className="anc-kin-gold__leaf" d={middle} strokeWidth={Math.max(4.5, branch.thin * 0.62)} />
      <path className="anc-kin-gold__shine" d={middle} strokeWidth="1.6" />
    </g>
  );
}

export interface FamilyTreeViewProps {
  view: FamilyView;
  way: Way;
  onWay: (way: Way) => void;
  /** The one whose line is lit. Null for the one the tree opens on. */
  chosen: string | null;
  onChoose: (id: MemberId) => void;
  /** Opens the tree of somebody else in the family. */
  onOpen: (id: MemberId) => void;
  onBack: () => void;
  backLabel?: string;
  /** The room for the tree in pixels. It is measured, and only a test gives it. */
  room?: { width: number; height: number };
}

export function FamilyTreeView({ view, way, onWay, chosen, onChoose, onOpen, onBack, backLabel = "Back", room }: FamilyTreeViewProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState(room ?? null);
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const [whole, setWhole] = useState(false);
  useLayoutEffect(() => {
    const box = stage.current;
    if (!box) return;
    const look = () => setMeasured({ width: box.clientWidth, height: box.clientHeight });
    look();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(look);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);

  const members = useMemo(() => new Map<string, Member>(view.members.map((one) => [one.id, one])), [view]);
  const tree = useMemo(() => treeOf(view, way), [view, way]);
  const ends = useMemo(() => endsOf(view, way), [view, way]);
  const root = view.id as string;
  const own = members.get(root)!;
  const target = (chosen !== null && tree.has(chosen) && chosen !== root ? members.get(chosen) : undefined) ?? ends[0];
  const line = useMemo(() => (target ? lineTo(tree, root, target.id) : [root]), [tree, root, target]);
  const main = useMemo(() => (ends[0] ? lineTo(tree, root, ends[0].id) : [root]), [tree, root, ends]);

  const across = (measured?.width ?? 0) - SIDE;
  const size = useMemo(
    () => (across >= WIDE_FROM ? WIDE : { ...NARROW, column: Math.max(82, Math.min(NARROW.column, Math.floor(across / ON_PHONE))) }),
    [across],
  );
  const columns = Math.floor(across / size.column);
  const start = useMemo(() => (measured ? openAtStart(tree, root, main, columns) : new Set<string>()), [tree, root, main, columns, measured !== null]);
  // A line that is lit is always unfolded, and stays so.
  const open = useMemo(() => new Set([...start, ...unfolded, ...line]), [start, unfolded, line]);
  const layout = useMemo(() => layOut(tree, root, open, main), [tree, root, open, main]);

  const lit = new Set(line);
  const onMain = new Set(main);
  const faceOf = (id: string) => (id === root ? size.own : onMain.has(id) || id === target?.id ? size.main : size.face);
  // A small tree stands in the middle of the whole frame, so that the light around it is not cut off.
  const width = Math.max(layout.columns * size.column + SIDE, size.own + 100 + SIDE, measured?.width ?? 0);
  const tall = MARGIN * 2 + size.own + OWN_NAME + (layout.rows.length - 1) * size.row + (layout.rows.length > 2 ? FAR_END : 0);
  const height = Math.max(tall, measured?.height ?? 0);
  const above = (height - tall) / 2;
  const at = (id: string): Point => {
    const spot = layout.spots.get(id)!;
    const x = (width - (layout.columns - 1) * size.column) / 2 + spot.x * size.column;
    const down = above + MARGIN + size.own / 2 + (spot.row === 0 ? 0 : spot.row * size.row + 14);
    // Roots grow down and branches grow up: seen from the creature, both lead away from it.
    return [x, way === "back" ? down : height - OWN_NAME - down];
  };

  const branches = layout.branches.map(({ near, far }): DrawnBranch => {
    const [from, to] = [at(near), at(far)];
    const thin = Math.min(15, 5 + 1.7 * Math.sqrt(beyond(tree, far).size));
    const [child, parent] = way === "back" ? [members.get(near)!, members.get(far)!] : [members.get(far)!, members.get(near)!];
    const shape = limb(from, to, Math.min(26, thin * 1.55 + 3), thin, `${near} ${far}`);
    // What can be seen of it runs from under the one name to the next face, or from a face up to the next name.
    const [nearEnd, farEnd] = way === "back" ? [faceOf(near) / 2 + (near === root ? OWN_NAME : NAME) - 10, faceOf(far) / 2] : [faceOf(near) / 2, faceOf(far) / 2 + NAME - 10];
    const long = Math.abs(to[1] - from[1]) || 1;
    return {
      key: `${near} ${far}`,
      row: layout.spots.get(far)!.row,
      limb: shape,
      thin,
      lit: lit.has(near) && lit.has(far) && line.indexOf(far) === line.indexOf(near) + 1,
      child,
      parts: sharedWith(child, parent),
      middle: shape.point((nearEnd + (long - nearEnd - farEnd) * 0.5) / long),
    };
  });
  const rows = layout.rows.map((_, row) => row).slice(1).reverse();

  const least = measured ? Math.min(1, measured.width / width, measured.height / height) : 1;
  const scale = whole ? least : 1;
  // The tree opens at the creature itself. After that it only moves to somebody who was chosen and is out of sight.
  const shownWay = useRef<string | null>(null);
  const targetId = target?.id;
  useLayoutEffect(() => {
    const box = stage.current;
    if (!box || !measured || whole) return;
    const opened = `${root} ${way}`;
    const first = shownWay.current !== opened;
    const goal = first || !targetId ? root : targetId;
    const [x, y] = at(goal);
    if (first) {
      box.scrollLeft = x - box.clientWidth / 2;
      box.scrollTop = way === "back" ? 0 : box.scrollHeight;
      shownWay.current = opened;
      return;
    }
    const calm = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const [left, top] = [x - box.scrollLeft, y - box.scrollTop];
    const [sideways, up] = [size.column / 2, size.row / 2];
    if (left < sideways || left > box.clientWidth - sideways || top < up || top > box.clientHeight - up) {
      box.scrollTo?.({ left: x - box.clientWidth / 2, top: y - box.clientHeight / 2, behavior: calm ? "auto" : "smooth" });
    }
    // Only when somebody else is chosen, or the tree is another one: not whenever it is drawn again.
  }, [root, way, targetId, whole, measured === null]);

  const place = target ? ends.findIndex(({ id }) => id === target.id) : -1;
  const choose = (id: MemberId) => {
    // Its line was perhaps folded away. Once unfolded it stays, so the tree does not jump at the next choice.
    setUnfolded(new Set([...unfolded, ...lineTo(tree, root, id).filter((one) => !start.has(one))]));
    onChoose(id);
  };
  const step = (by: number) => ends.length > 0 && choose(ends[(place + by + ends.length) % ends.length]!.id);
  const kept = keptAlong(view, line, way);
  const left = way === "back" ? view.ancestors : view.descendants;
  const missing = left - (tree.size - 1);
  const both = view.ancestors > 0 && view.descendants > 0;
  const extra = [...unfolded].some((id) => !start.has(id) && (tree.get(id)?.next.length ?? 0) > 0);

  return (
    <section className="anc-kin" data-way={way} aria-labelledby="anc-kin-title">
      <header className="anc-kin__head">
        <button type="button" className="anc-round" aria-label={backLabel} onClick={onBack}>
          <Chevron to="left" />
        </button>
        <div>
          <h2 id="anc-kin-title">{nameOf(own)}</h2>
          <p>{sizeWords(view, way) || "Family tree"}</p>
        </div>
        {both && (
          <div className="anc-tabs anc-kin__ways" role="group" aria-label="Which way to look">
            <button type="button" aria-pressed={way === "back"} onClick={() => onWay("back")}>
              Ancestors
            </button>
            <button type="button" aria-pressed={way === "on"} onClick={() => onWay("on")}>
              Children
            </button>
          </div>
        )}
      </header>

      <div className="anc-kin__frame">
        <div ref={stage} className="anc-kin__stage" data-whole={whole || undefined}>
          <div className="anc-kin__room" style={{ width: width * scale, height: height * scale }}>
            {measured && (
              <div key={`${root} ${way}`} className="anc-kin__tree" style={{ width, height, transform: `scale(${scale})`, "--x": `${at(root)[0]}px`, "--y": `${at(root)[1]}px` } as CSSProperties}>
                {rows.map((row) => {
                  const inRow = branches.filter((branch) => branch.row === row);
                  return (
                    <div key={`${row} ${layout.spots.size}`} className="anc-kin__band" style={{ "--row": row } as CSSProperties} aria-hidden="true">
                      <svg width="1" height="1">
                        {inRow.map((branch) => (
                          <Wood key={branch.key} branch={branch} />
                        ))}
                      </svg>
                      <svg key={target?.id} className="anc-kin__lit" width="1" height="1">
                        {inRow.filter((branch) => branch.lit).map((branch) => (
                          <Gold key={branch.key} branch={branch} name={branch.key} />
                        ))}
                      </svg>
                      {inRow.map(
                        (branch) =>
                          branch.parts.length > 0 && (
                            <span
                              key={branch.key}
                              className={cx("anc-kin__beads", branch.lit && "anc-kin__beads--lit")}
                              data-many={branch.parts.length > 1 || undefined}
                              style={{ "--anc-bead": size.bead, transform: `translate(${branch.middle[0]}px, ${branch.middle[1]}px) translate(-50%, -50%)` } as CSSProperties}
                            >
                              <Beads view={view} of={branch.child} parts={branch.parts} />
                            </span>
                          ),
                      )}
                    </div>
                  );
                })}
                {[...layout.spots.values()]
                  .sort((a, b) => a.row - b.row || a.x - b.x)
                  .map(({ id, row }) => {
                    const member = members.get(id)!;
                    const [x, y] = at(id);
                    const face = faceOf(id);
                    const folded = id === root || open.has(id) ? 0 : foldedBehind(tree, layout, id);
                    const fresh = newParts(member);
                    return (
                      <div
                        key={id}
                        className={cx("anc-kin-node", id === root && "anc-kin-node--own", lit.has(id) && "anc-kin-node--lit", !member.mine && "anc-kin-node--unknown")}
                        style={{ "--row": row, "--anc-face": face, "--anc-bead": size.bead, width: id === root ? size.own + 96 : size.column - 2, transform: `translate(${x}px, ${y - face / 2}px) translateX(-50%)` } as CSSProperties}
                      >
                        <button type="button" aria-label={memberLabel(member, way)} aria-pressed={id === target?.id} disabled={id === root} onClick={() => choose(member.id)}>
                          <Face view={view} member={member} />
                          <span className="anc-kin-node__name" data-long={nameOf(member).split(" ").some((word) => word.length > 9) || undefined}>{nameOf(member)}</span>
                        </button>
                        {fresh.length > 0 && (
                          <span className="anc-kin-node__new" role="img" aria-label={`From neither parent: ${listed(fresh).toLowerCase()}`}>
                            <Beads view={view} of={member} parts={fresh} isNew />
                          </span>
                        )}
                        {folded > 0 && (
                          <button
                            type="button"
                            className="anc-kin-node__more"
                            aria-label={`Show who is behind ${nameOf(member)}: ${folded} more`}
                            onClick={() => setUnfolded(new Set([...unfolded, id]))}
                          >
                            +{folded}
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
        <div className="anc-kin__tools">
          {least < 0.98 && (
            <button type="button" className="anc-round" aria-label="Whole tree" title="Whole tree" aria-pressed={whole} onClick={() => setWhole(!whole)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={whole ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} />
              </svg>
            </button>
          )}
          {extra && (
            <Button
              size="small"
              onClick={() => {
                setUnfolded(new Set());
                if (ends[0]) onChoose(ends[0].id);
              }}
            >
              Fold
            </Button>
          )}
        </div>
      </div>

      <aside className="anc-kin__side">
        <div className="anc-kin__read" role="status">
          {target ? (
            <Reading view={view} way={way} member={target} kept={kept} onOpen={() => onOpen(target.id)} />
          ) : (
            <Alone member={own} />
          )}
        </div>
        {ends.length > 1 && (
          <>
            <button type="button" className="anc-round anc-kin__prev" aria-label={way === "back" ? "Previous first creature" : "Previous descendant"} onClick={() => step(-1)}>
              <Chevron to="left" />
            </button>
            <button type="button" className="anc-round anc-kin__next" aria-label={way === "back" ? "Next first creature" : "Next descendant"} onClick={() => step(1)}>
              <Chevron to="right" />
            </button>
            <div className="anc-kin__list">
              <h3 className="anc-orn">{way === "back" ? "First creatures" : "Descendants"}</h3>
              <ul>
                {ends.slice(0, LONGEST_LIST).map((member) => (
                  <li key={member.id}>
                    <button type="button" aria-pressed={member.id === target?.id} aria-label={memberLabel(member, way)} onClick={() => choose(member.id)}>
                      <Face view={view} member={member} />
                      <span>{nameOf(member)}</span>
                      <b>{member.most}</b>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
        {missing > 0 && <p className="anc-kin__missing">{missing} more, too far away to draw.</p>}
      </aside>
    </section>
  );
}

/** Who the lit line leads to, how far that is, and what came down it. */
function Reading({ view, way, member, kept, onOpen }: { view: FamilyView; way: Way; member: Member; kept: BodyPart[]; onOpen: () => void }) {
  const several = member.fewest < member.most;
  // Along one step it is what this parent shares with its child, further away what is the same on everybody between.
  return (
    <>
      <span className="anc-kin__far">{aboveName(member, way)}</span>
      <span className="anc-kin__who">
        <strong className="anc-kin__name" data-long={nameOf(member).length > 14 || undefined}>{nameOf(member)}</strong>
        {member.mine && <TreeButton of={nameOf(member)} onPress={onOpen} />}
      </span>
      <span className="anc-kin__facts">
        {member.mine && member.className && isCreatureClassId(member.classId ?? "") && <ClassEmblemIcon classId={member.classId as never} size={20} />}
        <span>
          {[member.mine && member.name ? `${member.className ?? "Creature"}.` : null, isFirst(member) ? originWords(member) : null, member.mine && member.released ? "Released." : null].filter(Boolean).join(" ")}
        </span>
      </span>
      {several && <span className="anc-kin__also">Also {member.fewest} by a shorter line.</span>}
      {kept.length > 0 && (
        <span className="anc-kin__kept">
          <Beads view={view} of={member} parts={kept} />
          <span>{member.most === 1 ? `Same ${listed(kept).toLowerCase()}` : `${listed(kept)}, the same all the way`}</span>
        </span>
      )}
    </>
  );
}

/** A creature nobody comes from yet, and that comes from nobody. */
function Alone({ member }: { member: Member }) {
  return (
    <>
      <span className="anc-kin__far">{member.mine && member.origin === "starter" ? "Your starter" : "Caught in the wild"}</span>
      <strong className="anc-kin__name">{nameOf(member)}</strong>
      <span className="anc-kin__facts">A family can start here. Breed it, and its children grow from it.</span>
    </>
  );
}

/** The family tree of a creature, in place of the page it was opened from. */
export function FamilyTree({ creatureId, onLeave }: { creatureId: MemberId; onLeave: () => void }) {
  /** The creatures whose trees were opened, one from the other. The last one is shown. */
  const [trail, setTrail] = useState<readonly MemberId[]>([creatureId]);
  const [way, setWay] = useState<Way | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const id = trail.at(-1)!;
  const view = useQuery(api.family.tree, { creatureId: id });
  const go = (next: readonly MemberId[]) => {
    setTrail(next);
    setWay(null);
    setChosen(null);
  };
  const back = () => (trail.length > 1 ? go(trail.slice(0, -1)) : onLeave());
  const leave = useRef(back);
  leave.current = back;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && leave.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (view === undefined) return <Loading />;
  if (view === null) {
    return (
      <div className="anc-pn anc-note">
        <p>This family tree cannot be shown.</p>
        <Button variant="primary" onClick={onLeave}>
          Back
        </Button>
      </div>
    );
  }
  return (
    <FamilyTreeView
      key={id}
      view={view}
      way={way ?? (view.ancestors > 0 || view.descendants === 0 ? "back" : "on")}
      onWay={(next) => {
        setWay(next);
        setChosen(null);
      }}
      chosen={chosen}
      onChoose={setChosen}
      onOpen={(next) => go([...trail, next])}
      onBack={back}
      backLabel={trail.length > 1 ? "Back to the tree before" : "Back"}
    />
  );
}
