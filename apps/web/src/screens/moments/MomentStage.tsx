import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CreatureSprite, PixelIcon, playMoment, Rarity } from "../../ui-kit";
import { cx } from "../../ui-kit/cx";
import { SkillMedal } from "../SkillPicture";
import { CLASS_LIGHT, GOLD_LIGHT, type LightKind, type Tint } from "./light";
import { MomentLight } from "./MomentLight";
import { LASTS, momentOver, SIZES, stageIsUp, SUSPENSE, useShowing, type Moment, type Showing, type SkillShown, type Star } from "./moments";
import { MomentStyles } from "./momentStyles";

type Of<Kind extends Moment["kind"]> = Extract<Moment, { kind: Kind }>;
interface Scene<Kind extends Moment["kind"]> {
  moment: Of<Kind>;
  /** How long it lasts, in milliseconds. */
  lasts: number;
  /** For who wants no motion: one still picture. */
  still: boolean;
  short: boolean;
}

/** A tap this soon was meant for what was there before. */
const TOO_SOON = 250;
/** The fanfare of a won fight comes first. It is in C and the moments are in D, so what follows it is played a tone lower. */
const AFTER_FANFARE = { ms: 650, pitch: 2 ** (-2 / 12) };

const wantsStill = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const tintOf = (classId: string): Tint => CLASS_LIGHT[classId] ?? GOLD_LIGHT;

/** What a screen reader hears of a moment. The rest of it is on the page. */
export function momentWords(moment: Moment): string {
  switch (moment.kind) {
    case "discovery":
      return `Discovered: ${moment.skills.map(({ name }) => name).join(", ")}.`;
    case "level":
      return `${moment.name} is now level ${moment.level}.`;
    case "win":
      return "Victory.";
    case "catch":
      return "";
    case "hatch":
      return `Your egg hatched: ${moment.creature.name}.`;
    case "ex":
      return `${moment.skill.name} is now EX.`;
    case "boss":
      return `${moment.boss.name} is beaten for the first time.`;
    case "opens":
      return `${moment.name} is open.`;
    case "match":
      return `You won against ${moment.against}.`;
    case "champion":
      return `${moment.name} is the champion.`;
  }
}

/** True once so many milliseconds are over. */
function useAfter(ms: number): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOver(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return over;
}
/** Plays a sound with the moment, and stops what of it was not heard yet when the moment is tapped away. */
function useSound(name: Parameters<typeof playMoment>[0] | null, ms = 0, pitch = 1) {
  useEffect(() => (name ? playMoment(name, ms, pitch) : undefined), [name, ms, pitch]);
}

const Figure = ({ star, className, still }: { star: Star; className?: string; still?: boolean }) => (
  <div className={cx("anc-fig", className)}>
    <CreatureSprite classId={star.classId} parts={[...star.parts]} facing="right" scale={4} animate={still ? "none" : "idle"} showShadow={false} label={star.name} />
  </div>
);
const Team = ({ team, still }: { team: readonly Star[]; still: boolean }) => (
  <div className="anc-mo__team" data-size={team.length}>
    {team.map((star, place) => (
      <Figure key={place} star={star} still={still} />
    ))}
  </div>
);
const Words = ({ title, children }: { title: ReactNode; children?: ReactNode }) => (
  <div className="anc-mo__words">
    <strong>{title}</strong>
    {children && <span>{children}</span>}
  </div>
);
const Crown = () => (
  <span className="anc-mo__crown">
    <PixelIcon name="crown" scale={3} />
  </span>
);
/** A skill's picture in its metal border. */
const SkillArt = ({ skill, ex, className }: { skill: SkillShown; ex?: boolean; className?: string }) => (
  <span className={cx("anc-square", ex && "anc-square--ex", className)}>
    <span className="anc-square__art">{skill.art && <img src={skill.art} alt="" draggable={false} />}</span>
    <Rarity level={skill.level} />
  </span>
);

/* ---------- small ones: at the top, over everything, in nobody's way ---------- */

function Discovery({ moment: { skills } }: Scene<"discovery">) {
  useSound("discovery");
  return (
    <>
      <span className="anc-mo__cards">
        {skills.slice(0, 3).map((skill) => (
          <SkillArt key={skill.name} skill={skill} />
        ))}
      </span>
      <span className="anc-mo__say">
        <small>Discovered</small>
        <b>{skills.length === 1 ? skills[0]!.name : `${skills.length} skills`}</b>
      </span>
    </>
  );
}
function Level({ moment }: Scene<"level">) {
  useSound("level");
  return (
    <>
      <SkillMedal id={moment.skill} />
      <span className="anc-mo__say">
        <small>Level up</small>
        <b>
          {moment.name} {moment.level}
        </b>
      </span>
    </>
  );
}

/* ---------- medium ---------- */

/** After the first times a win is only a breath of light over the result. */
function Win({ moment, lasts, still, short }: Scene<"win">) {
  return (
    <>
      <MomentLight kind="burst" tint={GOLD_LIGHT} lasts={lasts} still={still} high={short ? 0.3 : undefined} />
      {!short && (
        <>
          <Team team={moment.team} still={still} />
          <Words title="Victory" />
        </>
      )}
    </>
  );
}
function Match({ moment, lasts, still }: Scene<"match">) {
  useSound("match", AFTER_FANFARE.ms, AFTER_FANFARE.pitch);
  return (
    <>
      <MomentLight kind="burst" tint={GOLD_LIGHT} lasts={lasts} still={still} />
      <Crown />
      <Team team={moment.team} still={still} />
      <Words title="Victory">against {moment.against}</Words>
    </>
  );
}

/** The longest anybody is kept waiting for an answer, in milliseconds. After that the page says how it stands. */
const NO_ANSWER = 8000;
/** Nobody knows yet, and then they do. A tap makes the answer come at once, a second one ends it. */
function Catch({ moment, short, still, lasts, taps, onOver }: Scene<"catch"> & { taps: number; onOver: () => void }) {
  const [answer, setAnswer] = useState<boolean | null>();
  const waited = useAfter(SUSPENSE[short ? 1 : 0]);
  const told = answer !== undefined && (waited || taps > 0) ? answer : undefined;
  const { caught, onAnswer, creature } = moment;
  const over = useRef({ onAnswer, onOver });
  over.current = { onAnswer, onOver };
  useEffect(() => {
    let here = true;
    const timer = setTimeout(() => setAnswer((now) => now ?? null), NO_ANSWER);
    caught.then(
      (value) => here && setAnswer(value),
      () => here && setAnswer(null),
    );
    return () => {
      here = false;
      clearTimeout(timer);
    };
  }, [caught]);
  const tapsBefore = useRef(0);
  useEffect(() => {
    if (told === undefined) tapsBefore.current = taps;
    else if (taps > Math.max(1, tapsBefore.current)) over.current.onOver();
  }, [told, taps]);
  useEffect(() => {
    if (told === undefined) return playMoment(short ? "tensionShort" : "tensionLong");
    over.current.onAnswer();
    if (told === null) return over.current.onOver();
    const timer = setTimeout(() => over.current.onOver(), lasts);
    return () => clearTimeout(timer);
  }, [told, short, lasts]);
  const state = told === undefined ? "waiting" : told ? "caught" : "away";
  const light: LightKind = state === "waiting" ? "gather" : told ? "burst" : "drift";
  return (
    <>
      <MomentLight key={state} kind={light} tint={told ? GOLD_LIGHT : tintOf(creature.classId)} lasts={told === undefined ? SUSPENSE[short ? 1 : 0] : lasts} still={still} />
      <div className="anc-mo__catch" data-state={state}>
        <Figure star={creature} still={still || state !== "caught"} />
      </div>
      <div role="status">{told !== undefined && told !== null && <Words title={told ? "Caught!" : "It got away"}>{creature.name}</Words>}</div>
    </>
  );
}

/* ---------- big ---------- */

/** When the shell breaks, as a share of the whole. The styles of the egg count on it. */
const BREAKS = 0.45;
const SHELL = "M50 4C72 4 90 38 90 66C90 92 72 108 50 108C28 108 10 92 10 66C10 38 28 4 50 4Z";
/** Where it breaks in two. */
const EDGE = "L78 58L66 68L56 54L44 67L33 55L22 66L8 57";
/** An egg of warm stone with the golden signs of the eggs in the nests. */
function Shell({ half }: { half: "top" | "bottom" }) {
  const id = `anc-mo-${half}`;
  return (
    <svg className={`anc-mo__shell anc-mo__shell--${half}`} viewBox="0 0 100 112" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d={half === "top" ? `M0 0H100V60H92${EDGE}H0Z` : `M0 112H100V60H92${EDGE}H0Z`} />
        </clipPath>
        <radialGradient id={`${id}-skin`} cx="0.36" cy="0.28" r="0.85">
          <stop offset="0" stopColor="var(--anc-color-parchment-light)" />
          <stop offset="0.45" stopColor="var(--anc-color-parchment-deep)" />
          <stop offset="0.8" stopColor="var(--anc-color-timber-light)" />
          <stop offset="1" stopColor="var(--anc-color-timber-dark)" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${id})`}>
        <path d={SHELL} fill={`url(#${id}-skin)`} />
        <g fill="none" stroke="var(--anc-color-sunlight-deep)" strokeWidth="2.4" strokeLinecap="round" opacity="0.8">
          <path d="M14 78C30 88 70 88 86 78M20 40C36 47 64 47 80 40" />
          <path d="M50 18L57 27L50 36L43 27ZM32 94L37 88M50 98V91M68 94L63 88" />
        </g>
      </g>
    </svg>
  );
}
const CRACKS = ["M92 60L78 58L66 68L56 54", "M56 54L44 67L33 55L22 66L8 57", "M56 54L60 38L52 28M44 67L48 82L40 92M66 68L74 82"];

function Hatch({ moment: { creature }, lasts, still }: Scene<"hatch">) {
  const open = useAfter(lasts * BREAKS) || still;
  useSound("crack", lasts * 0.12);
  useSound("crackMore", lasts * 0.28);
  useSound("hatch", lasts * BREAKS);
  return (
    <>
      <MomentLight key={String(open)} kind={open ? "burst" : "gather"} tint={open ? tintOf(creature.classId) : GOLD_LIGHT} lasts={lasts * (open && !still ? 1 - BREAKS : BREAKS)} still={still} />
      <div className="anc-mo__nest">
        <Figure star={creature} still={still} />
        <div className="anc-mo__egg">
          <Shell half="bottom" />
          <Shell half="top" />
          <svg className="anc-mo__cracks" viewBox="0 0 100 112" aria-hidden="true">
            {CRACKS.map((crack) => (
              <path key={crack} d={crack} />
            ))}
          </svg>
        </div>
      </div>
      <Words title={creature.name} />
    </>
  );
}

function TurnsEx({ moment: { skill, creature }, lasts, still }: Scene<"ex">) {
  useSound("ex", lasts * 0.12);
  return (
    <>
      <MomentLight kind="burst" tint={GOLD_LIGHT} lasts={lasts} still={still} />
      <div className="anc-mo__card">
        <SkillArt skill={skill} />
        <SkillArt skill={skill} ex className="anc-mo__gold" />
      </div>
      <Words title={`${skill.name} EX`}>{creature}</Words>
    </>
  );
}

function BossFalls({ moment: { boss }, lasts, still }: Scene<"boss">) {
  useSound("boss", AFTER_FANFARE.ms, AFTER_FANFARE.pitch);
  return (
    <>
      <MomentLight kind="embers" tint={tintOf(boss.classId)} lasts={lasts} still={still} />
      <Crown />
      <div className="anc-mo__boss">
        <Figure star={boss} still />
        <Figure star={boss} still className="anc-mo__dark" />
      </div>
      <Words title={boss.name}>Beaten for the first time</Words>
    </>
  );
}

function Opens({ moment, lasts, still }: Scene<"opens">) {
  useSound("opens");
  return (
    <>
      <MomentLight kind="burst" tint={GOLD_LIGHT} lasts={lasts} still={still} />
      <div className={cx("anc-mo__gate", !moment.painting && "anc-mo__gate--sign")}>{moment.painting ? <img src={moment.painting} alt="" draggable={false} /> : <PixelIcon name={moment.id === "breeding" ? "team" : "sparkle"} scale={3} />}</div>
      <Words title={moment.name}>is open</Words>
    </>
  );
}

function Champion({ moment, lasts, still }: Scene<"champion">) {
  useSound("champion");
  return (
    <>
      <MomentLight kind="burst" tint={GOLD_LIGHT} lasts={lasts} still={still} />
      <Crown />
      <Words title={moment.name}>Champion of the tournament</Words>
    </>
  );
}

function sceneOf(scene: Omit<Scene<"win">, "moment"> & { moment: Moment }, taps: number, onOver: () => void): ReactNode {
  const { moment, ...rest } = scene;
  switch (moment.kind) {
    case "discovery":
      return <Discovery moment={moment} {...rest} />;
    case "level":
      return <Level moment={moment} {...rest} />;
    case "win":
      return <Win moment={moment} {...rest} />;
    case "catch":
      return <Catch moment={moment} {...rest} taps={taps} onOver={onOver} />;
    case "hatch":
      return <Hatch moment={moment} {...rest} />;
    case "ex":
      return <TurnsEx moment={moment} {...rest} />;
    case "boss":
      return <BossFalls moment={moment} {...rest} />;
    case "opens":
      return <Opens moment={moment} {...rest} />;
    case "match":
      return <Match moment={moment} {...rest} />;
    case "champion":
      return <Champion moment={moment} {...rest} />;
  }
}

function OneMoment({ showing: { key, moment, short } }: { showing: Showing }) {
  const [still] = useState(wantsStill);
  const [taps, setTaps] = useState(0);
  const [began] = useState(() => performance.now());
  const size = SIZES[moment.kind];
  const lasts = LASTS[moment.kind][short ? 1 : 0];
  /** It lies over the page and takes the tap. A small one does not, and neither does a win somebody knows by now. */
  const covers = size !== "small" && !(moment.kind === "win" && short);
  const waits = moment.kind === "catch";
  useEffect(() => {
    // A try ends by itself, when its answer has been seen.
    if (waits) return;
    const timer = setTimeout(() => momentOver(key), lasts);
    return () => clearTimeout(timer);
  }, [key, lasts, waits]);

  const tap = useRef(() => {});
  tap.current = () => {
    if (performance.now() - began < TOO_SOON) return;
    if (!waits) momentOver(key);
    setTaps((many) => many + 1);
  };
  useEffect(() => {
    if (!covers) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.key !== "Enter" && event.key !== " ") return;
      // It is meant for the moment, not for the page behind it.
      event.preventDefault();
      event.stopImmediatePropagation();
      tap.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [covers]);

  return (
    <div
      className={cx("anc-mo", `anc-mo--${size}`)}
      data-moment={moment.kind}
      data-covers={covers || undefined}
      style={{ "--anc-lasts": `${lasts}ms` } as CSSProperties}
      onClick={covers ? () => tap.current() : undefined}
    >
      {sceneOf({ moment, lasts, still, short }, taps, () => momentOver(key))}
    </div>
  );
}

/** Where the moments are shown, over every page. There is one of it in the game (Game.tsx). */
export function MomentStage() {
  const showing = useShowing();
  useEffect(stageIsUp, []);
  return (
    <>
      <MomentStyles />
      <p className="anc-sr-only" role="status">
        {showing && momentWords(showing.moment)}
      </p>
      {showing && <OneMoment key={showing.key} showing={showing} />}
    </>
  );
}
