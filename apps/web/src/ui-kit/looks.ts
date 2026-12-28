// The two looks of the game, cream parchment and dark leather, as named roles. A stylesheet never says which colour a
// surface has, only what the surface is for: `var(--anc-text)`, `var(--anc-field)`. Each look gives the values.
// Jasper's tokens (tokens.ts) stay the same in both looks. They are for what does not change with the look: wood, gold,
// skill cards, fights and the round buttons in the top bar.
import { colors } from "./tokens";

export const LOOKS = ["dark", "cream"] as const;
export type Look = (typeof LOOKS)[number];

/** Each role: what it is for, then its value in the cream look and in the dark one. */
const roles = {
  /** A panel, a sheet, a pop-up: the lit middle, and the edge it fades into. */
  paper: [colors.parchmentLight, "#33231A"],
  "paper-edge": ["#EBD5A3", "#241710"],
  /** How the grain lies on a surface: its brown specks darken parchment, and lie on dark leather as lighter ones. */
  "grain-mix": ["multiply", "normal"],
  /** The veil over the painting of a place behind a page. */
  veil: ["linear-gradient(rgba(42, 24, 12, 0.33), rgba(42, 24, 12, 0.2))", "linear-gradient(rgba(20, 13, 10, 0.5), rgba(20, 13, 10, 0.5))"],

  /** Words on a panel or on anything that lies on it. */
  text: [colors.ink, colors.parchment],
  heading: [colors.timberDark, colors.goldBright],
  "heading-deep": ["#4A2A12", colors.goldBright],
  "heading-hover": ["#8A4B08", "#FFF3C4"],
  quiet: ["#6A5238", "#C4AF93"],
  hint: [colors.inkSoft, "#C4AF93"],
  /** Quiet words on something raised or chosen, where the surface is lighter. */
  "quiet-raised": ["#6A5238", "#DCC9AA"],
  /** Small words that are pressed to read more. */
  link: ["#7A4A12", "#F0C873"],
  /** Numbers and signs in gold: a win, what an EX skill gained. */
  win: ["#96600C", "#FFD35A"],
  award: ["#8A5512", "#FFD35A"],
  /** The energy bolt, and a cup. */
  bolt: ["#A8640F", colors.sunlight],
  cup: ["#B57A16", colors.sunlight],
  /** Better and worse. */
  good: ["#2B6B22", "#A6E08A"],
  added: ["#3B6A22", "#A6E08A"],
  bad: ["#A3241A", "#FF9F90"],
  refused: ["#A32B18", "#FF9F90"],
  said: ["#8A3518", "#FFB08F"],
  alarm: [colors.ember, "#FF9F90"],

  /** Lines between things and around fields, and a sign carved into an empty place. */
  line: ["#CFAE6E", "#7A5735"],
  "line-soft": ["rgba(122, 74, 26, 0.28)", "rgba(196, 146, 84, 0.3)"],
  mark: ["#CFAE6E", "#B58D58"],
  carved: ["rgba(134, 90, 42, 0.5)", "rgba(214, 170, 108, 0.72)"],
  "carved-line": ["rgba(160, 113, 58, 0.35)", "rgba(160, 113, 58, 0.5)"],
  /** The shadow inside an empty place, and the floor of one. */
  hollow: ["rgba(122, 78, 30, 0.15)", "rgba(0, 0, 0, 0.4)"],
  sunk: ["rgba(94, 60, 28, 0.13)", "rgba(0, 0, 0, 0.26)"],
  "sunk-soft": ["rgba(94, 60, 28, 0.1)", "rgba(0, 0, 0, 0.2)"],
  "sunk-ring": ["rgba(94, 60, 28, 0.16)", "rgba(0, 0, 0, 0.3)"],
  "sunk-tabs": ["rgba(74, 46, 26, 0.14)", "rgba(0, 0, 0, 0.28)"],
  "sunk-reason": ["rgba(90, 50, 16, 0.14)", "rgba(0, 0, 0, 0.28)"],

  /** A quiet field on a panel, the same with the pointer on it, and a field to type in. */
  field: ["rgba(255, 255, 255, 0.4)", "rgba(0, 0, 0, 0.2)"],
  "field-soft": ["rgba(255, 255, 255, 0.45)", "rgba(0, 0, 0, 0.2)"],
  "field-hover": ["rgba(255, 255, 255, 0.45)", "rgba(255, 214, 140, 0.1)"],
  "field-lit": ["rgba(255, 255, 255, 0.75)", "rgba(255, 214, 140, 0.12)"],
  input: ["rgba(255, 255, 255, 0.55)", "rgba(0, 0, 0, 0.32)"],
  "input-shade": ["rgba(74, 42, 18, 0.47)", "rgba(0, 0, 0, 0.75)"],
  "input-focus": [colors.white, "#1A110C"],

  /** A raised plate to press, chosen, and done. */
  plate: ["linear-gradient(#FFFAF0, #F0DCB0)", "linear-gradient(#533726, #3B281B)"],
  "plate-edge": [
    `inset 0 2px 0 ${colors.white}, 0 0 0 1.5px #B98A4C, 0 4px 0 #B98A4C, 0 8px 10px rgba(74, 42, 18, 0.27)`,
    "inset 0 1px 0 rgba(255, 226, 170, 0.2), 0 0 0 1.5px #8A5E34, 0 4px 0 #1D110A, 0 8px 10px rgba(0, 0, 0, 0.45)",
  ],
  chosen: ["linear-gradient(#FFF3C4, #FFE08A)", "linear-gradient(#604217, #473010)"],
  "chosen-soft": ["linear-gradient(#FFF3C4, #FFE8A6)", "linear-gradient(#563B16, #432E11)"],
  "chosen-edge": [
    `inset 0 2px 0 ${colors.white}, 0 0 0 3px #E0A02E, 0 5px 0 #A86F16, 0 9px 12px rgba(74, 42, 18, 0.33)`,
    "inset 0 1px 0 rgba(255, 226, 170, 0.28), 0 0 0 3px #E0A02E, 0 5px 0 #1D110A, 0 9px 12px rgba(0, 0, 0, 0.45)",
  ],
  done: ["linear-gradient(#DCEBB8, #C8DD9C)", "linear-gradient(#35491F, #2B3B1B)"],
  "done-text": ["#2F4720", "#D6EBB9"],
  "done-edge": ["#5C9440", "#6A9A45"],
  /** Something that lies on a panel and asks for attention. */
  raised: ["linear-gradient(#FFF6DC, #F0DDB0)", "linear-gradient(#4A3122, #38241A)"],
  unread: ["linear-gradient(90deg, rgba(255, 211, 90, 0.55), rgba(255, 244, 214, 0.7) 60%)", "linear-gradient(90deg, rgba(255, 190, 70, 0.22), rgba(255, 190, 70, 0.08) 60%)"],
  "unread-hover": ["linear-gradient(90deg, rgba(255, 211, 90, 0.8), rgba(255, 249, 232, 0.9) 60%)", "linear-gradient(90deg, rgba(255, 190, 70, 0.34), rgba(255, 190, 70, 0.14) 60%)"],
  caught: ["linear-gradient(rgba(255, 233, 160, 0.75), rgba(255, 211, 90, 0.35))", "linear-gradient(rgba(255, 190, 70, 0.26), rgba(255, 190, 70, 0.1))"],
  /** What somebody objected, and what was answered. */
  objected: ["#F3D3BC", "#54291B"],
  answered: ["#DCEBB8", "#34451F"],
  /** Under a button that is only words. */
  "ghost-hover": [colors.parchmentDeep, "rgba(255, 214, 140, 0.12)"],
  /** How solid a disabled round button is: leather shows through more than parchment. */
  off: ["0.6", "0.85"],
  /** A fine light rim for a small picture with a dark outline, which a dark surface would swallow. */
  "icon-rim": ["none", "drop-shadow(0 0 0.8px rgba(255, 226, 170, 0.85))"],
} satisfies Record<string, readonly [cream: string, dark: string]>;

export type LookRole = keyof typeof roles;

/** Every role of one look as a CSS custom property, for example `--anc-text`. */
export function lookVariables(look: Look): Record<string, string> {
  const at = look === "cream" ? 0 : 1;
  return Object.fromEntries(Object.entries(roles).map(([role, values]) => [`--anc-${role}`, values[at]]));
}

const block = (look: Look) =>
  Object.entries(lookVariables(look))
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");

/** Without a chosen look on the page (a test, a browser without scripts) it is the cream one. */
export const looksCss = `
:root {
${block("cream")}
}
:root[data-look="dark"] {
  color-scheme: dark;
${block("dark")}
}
`;
