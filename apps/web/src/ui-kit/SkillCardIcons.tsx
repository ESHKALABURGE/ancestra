// Crisp multi-tone 14x14 16-bit pixel-art SVG emblems and battle metric icons for SkillCard (#467).
// Zero external images, zero emojis: integer-grid pixel paths with shapeRendering="crispEdges".
import type { CreatureClassId } from "./creatureRegistry";
import { cx } from "./cx";

export const SKILL_CARD_ICON_GRID = 14;

export const SKILL_METRIC_KINDS = [
  "strike",
  "sweep",
  "flurry",
  "heal",
  "shield",
  "recovery",
  "burn",
  "poison",
  "dot",
  "stun",
  "provoke",
  "speedUp",
  "speedDown",
  "invisible",
  "cleanse",
  "empower",
  "expose",
  "mana",
  "target",
] as const;

export type SkillMetricKind = (typeof SKILL_METRIC_KINDS)[number];

interface PixelSpriteSpec {
  readonly rows: readonly string[];
  readonly palette: Readonly<Record<string, string>>;
}

interface ColorRunPath {
  readonly color: string;
  readonly d: string;
}

/** Merges contiguous horizontal pixel runs per palette colour into crisp SVG paths. */
function compileSpritePaths(spec: PixelSpriteSpec): readonly ColorRunPath[] {
  const byKey = new Map<string, string[]>();
  spec.rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === "." || !spec.palette[ch]) {
        x += 1;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === ch) end += 1;
      let runs = byKey.get(ch);
      if (!runs) {
        runs = [];
        byKey.set(ch, runs);
      }
      runs.push(`M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });

  const compiled: ColorRunPath[] = [];
  for (const [ch, runs] of byKey.entries()) {
    compiled.push({ color: spec.palette[ch], d: runs.join("") });
  }
  return compiled;
}

const INK = "#1E172E";

/** 7 crisp 14x14 multi-tone root-class emblem crests for the top-right SkillCard medallion. */
const CLASS_EMBLEM_SPECS: Readonly<Record<CreatureClassId, PixelSpriteSpec>> = {
  // Blazing Flame crest
  emberoth: {
    palette: { o: INK, a: "#E85D2A", b: "#F7B93E", c: "#FFF7CC" },
    rows: [
      "......oo......",
      ".....oao......",
      "....oabo..o...",
      "...oabbo.oao..",
      "..oabcbboabo..",
      "..oabccbabo...",
      ".oabcccbabbo..",
      ".oabccccbbbo..",
      ".oabccbccbao..",
      "..oabbbbbbo...",
      "..oaabbbbao...",
      "...oaaaaao....",
      "....ooooo.....",
      "..............",
    ],
  },
  // Carved Mountain / Crag Shield crest
  gravorn: {
    palette: { o: INK, a: "#9B8A72", b: "#D5C7B0", c: "#FFF6E5", d: "#6B5D4D" },
    rows: [
      "......oo......",
      ".....occo.....",
      "....occcbo....",
      "...occcbbao...",
      "..ocbbbaaaao..",
      "..obbaaaddao..",
      ".oabaa..daao..",
      ".oaaad.ddaaao.",
      ".oaddddddaaao.",
      ".ooddddddddoo.",
      "..ooddddddoo..",
      "...oooooooo...",
      "..............",
      "..............",
    ],
  },
  // Curling Ocean Wave / Droplet crest
  thalune: {
    palette: { o: INK, a: "#2B8EB5", b: "#6CE0F2", c: "#F0FEFF" },
    rows: [
      "......oo......",
      ".....obbo.....",
      "....occboo....",
      "...occbbbo....",
      "..occbabbbo...",
      "..ocbbaaabo...",
      "..obbaaaabo...",
      "...oaaaaao....",
      ".ooo.ooo.ooo..",
      "occbo...occbo.",
      "obbbbo.obbbbo.",
      ".oaaabbbbaao..",
      "..ooooooooo...",
      "..............",
    ],
  },
  // Sweeping Winged Gust / Cyclone crest
  zephyrn: {
    palette: { o: INK, a: "#32A89B", b: "#8CF2DE", c: "#F4FFFC" },
    rows: [
      ".....ooooo....",
      "...ooccccbo...",
      "..oocbbbaabo..",
      "....oooo..obo.",
      ".oooooooo..oo.",
      "occccccbbbo...",
      "oaaaaaabbbbo..",
      ".ooooooo..obo.",
      "...oooooo.obo.",
      "..occcbbbboo..",
      "...ooaaaaao...",
      ".....ooooo....",
      "..............",
      "..............",
    ],
  },
  // Glowing Crescent Moon & Star crest
  noctharn: {
    palette: { o: INK, a: "#8E5CE6", b: "#D8B8FF", c: "#FFF7CC" },
    rows: [
      "....ooooo.....",
      "..oobbbbao....",
      ".oobbccao.o...",
      ".obbcbao.oco..",
      ".obbbao.occbo.",
      ".obbbo...oco..",
      ".obbbao...o...",
      ".obbcbao......",
      ".oobbccaoo....",
      "..oobbbbcbo...",
      "...ooaabbo....",
      ".....ooooo....",
      "..............",
      "..............",
    ],
  },
  // Sprouting Woodland Leaf / Seed crest
  briaroth: {
    palette: { o: INK, a: "#3A7A2C", b: "#74D14C", c: "#E4FF9E", d: "#C99A3B" },
    rows: [
      "......oooooo..",
      "....oobccbbbo.",
      "...obbcbbabbo.",
      "..obbcbaabbo..",
      "..obcbaaaao...",
      "..oabaaao.....",
      "...ooaao.oo...",
      ".....oaoobbo..",
      "....oaaobcbo..",
      "...oaaaoaao...",
      "....ooodo.....",
      ".....ooo......",
      "..............",
      "..............",
    ],
  },
  // Compass Star crest
  wanderyn: {
    palette: { o: INK, a: "#C98A1B", b: "#F7C548", c: "#FFF9DC" },
    rows: [
      "......oo......",
      ".....occo.....",
      ".....obbo.....",
      "...ooobbooo...",
      "..oabccbbbao..",
      ".ooabcccbbaoo.",
      "occbccccccbcco",
      "obbbccccccbbbo",
      ".ooabcccbbaoo.",
      "..oabbbbbaao..",
      "...oooabooo...",
      ".....oaao.....",
      ".....oooo.....",
      "..............",
    ],
  },
};

/** 18 crisp 14x14 multi-tone pixel-art battle metric icons. */
const SKILL_METRIC_SPECS: Readonly<Record<SkillMetricKind, PixelSpriteSpec>> = {
  // Single forged sword (Attack damage)
  strike: {
    palette: { o: INK, a: "#CBD5E1", b: "#F8FAFC", c: "#F7C548", d: "#D95338" },
    rows: [
      "..........ooo.",
      ".........obbo.",
      "........obbao.",
      ".......obbao..",
      "......obbao...",
      ".....obbao....",
      "..ooobbao.....",
      "..occbao......",
      "...occco......",
      "..odccco......",
      ".oddo.oo......",
      ".ooo..........",
      "..............",
      "..............",
    ],
  },
  // Wide crescent slash (AoE sweep damage)
  sweep: {
    palette: { o: INK, a: "#E85D2A", b: "#FFA63B", c: "#FFF7D6" },
    rows: [
      "....oooooo....",
      "..oocccccbo...",
      ".occbbbaaaao..",
      "ocbbaooooaao..",
      "ocbo.....ooo..",
      "obo...........",
      "obo.......oo..",
      "ocbo....oocbo.",
      "ocbbo..occbbo.",
      ".ocbbbbcbbbo..",
      "..oocbbbbbo...",
      "....oooooo....",
      "..............",
      "..............",
    ],
  },
  // Triple rapid slashes (Multi-hit flurry)
  flurry: {
    palette: { o: INK, a: "#F2713D", b: "#FFD057", c: "#FFF8DB" },
    rows: [
      "....oo....oo..",
      "...oco...oco..",
      "..ocbo..ocbo..",
      ".ocbao.ocbao..",
      "ocbao.ocbao.o.",
      "obao.ocbao.oco",
      "ooo..obao.ocbo",
      "....ocbo.ocbao",
      "...ocbao.obao.",
      "..ocbao..ooo..",
      "..obao........",
      "..ooo.........",
      "..............",
      "..............",
    ],
  },
  // Vibrant emerald healing heart / cross
  heal: {
    palette: { o: INK, a: "#239B56", b: "#4CE07F", c: "#DCFFE6" },
    rows: [
      "..............",
      "..oooo..oooo..",
      ".obbbboobbbbo.",
      "obccbbbbbcbbo.",
      "obcbbbbbbbbbo.",
      "obbbbcbbbbbbo.",
      ".obbbccbbbbo..",
      "..obbbbbbbo...",
      "...obaaaao....",
      "....oaaao.....",
      ".....oao......",
      "......o.......",
      "..............",
      "..............",
    ],
  },
  // Azure-gold kite shield
  shield: {
    palette: { o: INK, a: "#2D8EC4", b: "#7BE0F7", c: "#F7C548", d: "#FFF8DC" },
    rows: [
      "..oooooooooo..",
      ".occcccccccco.",
      ".ocddbbbbbbco.",
      ".ocdbbaaaaaco.",
      ".ocbbbaaaaaco.",
      ".ocbbaaaaaaco.",
      "..ocbaaaaaco..",
      "..ocaaaaaco...",
      "...ocaaaco....",
      "....occco.....",
      ".....ooo......",
      "..............",
      "..............",
      "..............",
    ],
  },
  // Glowing regen leaf-heart
  recovery: {
    palette: { o: INK, a: "#329648", b: "#6CE87A", c: "#E4FFAA", d: "#FFFBE0" },
    rows: [
      ".........oo...",
      "....oooo.odo..",
      "..oobbbbooo...",
      ".obccbbbbbbo..",
      ".obcbbbbbbbo..",
      ".obbbccbbbbo..",
      "..obbccbbbo...",
      "...obaaabo....",
      "....oaao..oo..",
      "....oaaobcco..",
      ".....ooobbo...",
      ".......ooo....",
      "..............",
      "..............",
    ],
  },
  // Orange-gold flame (Burn DoT)
  burn: {
    palette: { o: INK, a: "#E85525", b: "#FFAE33", c: "#FFF7C2" },
    rows: [
      "......oo......",
      ".....oao......",
      "....oabo......",
      "...oabbo..o...",
      "..oabcbbo.ao..",
      "..oabccbbabo..",
      ".oabccccbbbo..",
      ".oabccbccbao..",
      "..oabbbbbbo...",
      "..oaabbbbao...",
      "...oaaaaao....",
      "....ooooo.....",
      "..............",
      "..............",
    ],
  },
  // Neon-emerald toxic droplet / vial (Poison DoT)
  poison: {
    palette: { o: INK, a: "#2AB859", b: "#6BFF7F", c: "#DEFFAB", d: "#B26EFF" },
    rows: [
      "......oo......",
      ".....obbo.....",
      "....obcbo.....",
      "...obccbbbo...",
      "..obccbbbbbo..",
      "..obcbbbbabo..",
      ".obbbbbddabo..",
      ".obbbbaadabo..",
      ".oabbbbaaabo..",
      "..oaaaaaaao...",
      "...ooooooo....",
      "..............",
      "..............",
      "..............",
    ],
  },
  // Amber-violet arcane spark drop (Generic DoT)
  dot: {
    palette: { o: INK, a: "#9A5BE6", b: "#FFB84D", c: "#FFF2D6" },
    rows: [
      "......oo......",
      ".....obbo.....",
      "....obcbo.....",
      "...obccbo.....",
      "..oabccbbo....",
      "..oabbbbbo....",
      ".oaaabbbbao...",
      ".oaaabbbbao...",
      "..oaaaaaaao...",
      "...ooooooo....",
      "..oo......oo..",
      "..o........o..",
      "..............",
      "..............",
    ],
  },
  // Electric golden dizzy star / bolt (Stun)
  stun: {
    palette: { o: INK, a: "#E59819", b: "#FFE047", c: "#FFFBE0" },
    rows: [
      "......oooo....",
      ".....ocbbo....",
      "....ocbbo.....",
      "...ocbbo......",
      "..ocbbboooo...",
      ".occccbbbbbo..",
      ".oooobbbbao...",
      "....ocbbao....",
      "...ocbbao.....",
      "..ocbbao......",
      "..oaaao.......",
      "..oooo........",
      "..............",
      "..............",
    ],
  },
  // Brass battle horn / taunt crest (Provoke)
  provoke: {
    palette: { o: INK, a: "#C97E18", b: "#F7C548", c: "#FFF5CC", d: "#E85D2A" },
    rows: [
      ".........ooo..",
      "........occbo.",
      ".......occbbbo",
      "....ooocbbbbbo",
      "..oocccbbbbdbo",
      ".occcbbbbdddbo",
      ".oaaabbbbddbo.",
      "..oooaaabbbo..",
      ".....oaaao....",
      "....oabao.....",
      "....oooo......",
      "..............",
      "..............",
      "..............",
    ],
  },
  // Cyan winged up-chevron (Speed Up)
  speedUp: {
    palette: { o: INK, a: "#29A8B8", b: "#6CECF5", c: "#F0FFFF" },
    rows: [
      "......oo......",
      ".....occo.....",
      "....ocbbco....",
      "...ocbabbco...",
      "..ocbaooabco..",
      ".ocboo..oobco.",
      ".ooo..oo..ooo.",
      ".....occo.....",
      "....ocbbco....",
      "...ocbabbco...",
      "..ocbaooabco..",
      "..oooo..oooo..",
      "..............",
      "..............",
    ],
  },
  // Slate down-chevron (Speed Down)
  speedDown: {
    palette: { o: INK, a: "#64748B", b: "#CBD5E1", c: "#F1F5F9" },
    rows: [
      "..............",
      "..oooo..oooo..",
      "..ocbaooabco..",
      "...ocbabbco...",
      "....ocbbco....",
      ".....occo.....",
      ".ooo..oo..ooo.",
      ".ocboo..oobco.",
      "..ocbaooabco..",
      "...ocbabbco...",
      "....ocbbco....",
      ".....occo.....",
      "......oo......",
      "..............",
    ],
  },
  // Amethyst phantom eye (Invisible / Stealth)
  invisible: {
    palette: { o: INK, a: "#6F44B8", b: "#B98CFF", c: "#F3E8FF" },
    rows: [
      "..............",
      "....oooooo....",
      "..oobbbbbboo..",
      ".obbbccccbbbo.",
      "obbcbaooabcbbo",
      "obcbbo..obbcbo",
      "obbcbaooabcbbo",
      ".obbbccccbbbo.",
      "..oaaabbbaao..",
      "....oooooo....",
      "..............",
      "..............",
      "..............",
      "..............",
    ],
  },
  // Pearl purify sparkle (Cleanse)
  cleanse: {
    palette: { o: INK, a: "#7BE0F7", b: "#FFFFFF", c: "#FFE885" },
    rows: [
      "......oo......",
      ".....obbo.....",
      "..oo.obbo.....",
      ".ocooabbo.oo..",
      "..ooabbbboao..",
      "oooaabbbbaoo..",
      "obbbbbbbbbbo..",
      "oooaabbbbaoo..",
      "....oabbo.oo..",
      "....oabbo.oco.",
      ".....obbo..oo.",
      "......oo......",
      "..............",
      "..............",
    ],
  },
  // Blue mana crystal (Mana)
  mana: {
    palette: { o: INK, a: "#1F5FC4", b: "#4FA8F5", c: "#D6F1FF" },
    rows: [
      "......oo......",
      ".....occo.....",
      "....occbbo....",
      "...occbbbao...",
      "...ocbbbbao...",
      "...ocbbbbao...",
      "...ocbbbbao...",
      "...ocbbbbao...",
      "...obbbbaao...",
      "....obbaao....",
      ".....obao.....",
      "......oo......",
      "..............",
      "..............",
    ],
  },
  // Gold up-sword (Empower)
  empower: {
    palette: { o: INK, a: "#D98A1B", b: "#FFD84D", c: "#FFFBE0" },
    rows: [
      "......oo......",
      ".....occo.....",
      "....ocbbco....",
      "...ocbccbco...",
      "..oo.occo.oo..",
      ".....ocbo.....",
      ".....ocbo.....",
      ".....ocbo.....",
      "...ooocbooo...",
      "...oabbbbao...",
      "....ooaaoo....",
      ".....oaao.....",
      ".....oooo.....",
      "..............",
    ],
  },
  // Crimson cracked shield (Expose)
  expose: {
    palette: { o: INK, a: "#C93832", b: "#FF7B73", c: "#FFE17D" },
    rows: [
      "..oooooooooo..",
      ".obbbboobbbbo.",
      ".obbboocbbbbo.",
      ".obboocbaaaao.",
      ".obboocaaaaao.",
      ".oaaaoocaaaao.",
      "..oaaaoocaaao.",
      "..oaaaooaaao..",
      "...oaaaoaao...",
      "....oaaaoo....",
      ".....ooo......",
      "..............",
      "..............",
      "..............",
    ],
  },
  // Crisp crosshair reticle (Target)
  target: {
    palette: { o: INK, a: "#CBD5E1", b: "#FFE17D", c: "#FFFBE0" },
    rows: [
      "......oo......",
      "....ooaaoo....",
      "...oaabbbao...",
      "..oabooooabo..",
      ".oabo....oabo.",
      ".oao..oo..oao.",
      "oaao.occo.oaao",
      "oaao.occo.oaao",
      ".oao..oo..oao.",
      ".oabo....oabo.",
      "..oabooooabo..",
      "...oaabbbao...",
      "....ooaaoo....",
      "......oo......",
    ],
  },
};

const COMPILED_CLASS_EMBLEMS: Readonly<Record<CreatureClassId, readonly ColorRunPath[]>> = {
  emberoth: compileSpritePaths(CLASS_EMBLEM_SPECS.emberoth),
  gravorn: compileSpritePaths(CLASS_EMBLEM_SPECS.gravorn),
  thalune: compileSpritePaths(CLASS_EMBLEM_SPECS.thalune),
  zephyrn: compileSpritePaths(CLASS_EMBLEM_SPECS.zephyrn),
  noctharn: compileSpritePaths(CLASS_EMBLEM_SPECS.noctharn),
  briaroth: compileSpritePaths(CLASS_EMBLEM_SPECS.briaroth),
  wanderyn: compileSpritePaths(CLASS_EMBLEM_SPECS.wanderyn),
};

const COMPILED_METRIC_ICONS: Readonly<Record<SkillMetricKind, readonly ColorRunPath[]>> = {
  strike: compileSpritePaths(SKILL_METRIC_SPECS.strike),
  sweep: compileSpritePaths(SKILL_METRIC_SPECS.sweep),
  flurry: compileSpritePaths(SKILL_METRIC_SPECS.flurry),
  heal: compileSpritePaths(SKILL_METRIC_SPECS.heal),
  shield: compileSpritePaths(SKILL_METRIC_SPECS.shield),
  recovery: compileSpritePaths(SKILL_METRIC_SPECS.recovery),
  burn: compileSpritePaths(SKILL_METRIC_SPECS.burn),
  poison: compileSpritePaths(SKILL_METRIC_SPECS.poison),
  dot: compileSpritePaths(SKILL_METRIC_SPECS.dot),
  stun: compileSpritePaths(SKILL_METRIC_SPECS.stun),
  provoke: compileSpritePaths(SKILL_METRIC_SPECS.provoke),
  speedUp: compileSpritePaths(SKILL_METRIC_SPECS.speedUp),
  speedDown: compileSpritePaths(SKILL_METRIC_SPECS.speedDown),
  invisible: compileSpritePaths(SKILL_METRIC_SPECS.invisible),
  cleanse: compileSpritePaths(SKILL_METRIC_SPECS.cleanse),
  mana: compileSpritePaths(SKILL_METRIC_SPECS.mana),
  empower: compileSpritePaths(SKILL_METRIC_SPECS.empower),
  expose: compileSpritePaths(SKILL_METRIC_SPECS.expose),
  target: compileSpritePaths(SKILL_METRIC_SPECS.target),
};

export interface ClassEmblemIconProps {
  classId: CreatureClassId;
  size?: number;
  className?: string;
}

/** Crisp 16-bit pixel-art root-class emblem crest for SkillCard headers and badges. */
export function ClassEmblemIcon({ classId, size = SKILL_CARD_ICON_GRID, className }: ClassEmblemIconProps) {
  const paths = COMPILED_CLASS_EMBLEMS[classId] ?? COMPILED_CLASS_EMBLEMS.wanderyn;
  return (
    <svg
      className={cx("anc-icon", "anc-class-emblem-icon", className)}
      width={size}
      height={size}
      viewBox={`0 0 ${SKILL_CARD_ICON_GRID} ${SKILL_CARD_ICON_GRID}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      data-class-emblem={classId}
    >
      {paths.map((layer) => (
        <path key={layer.color} fill={layer.color} d={layer.d} />
      ))}
    </svg>
  );
}

export interface SkillMetricIconProps {
  kind: SkillMetricKind;
  size?: number;
  className?: string;
}

/** Crisp 16-bit pixel-art battle metric icon (attack, heal, shield, DoT, buff, debuff, target). */
export function SkillMetricIcon({ kind, size = SKILL_CARD_ICON_GRID, className }: SkillMetricIconProps) {
  const paths = COMPILED_METRIC_ICONS[kind];
  return (
    <svg
      className={cx("anc-icon", "anc-metric-icon", className)}
      width={size}
      height={size}
      viewBox={`0 0 ${SKILL_CARD_ICON_GRID} ${SKILL_CARD_ICON_GRID}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      data-metric-icon={kind}
    >
      {paths.map((layer) => (
        <path key={layer.color} fill={layer.color} d={layer.d} />
      ))}
    </svg>
  );
}
