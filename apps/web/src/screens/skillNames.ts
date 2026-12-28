// What a skill is called and which icon it has. Asked by id, so a skill the server adds later still gets a name.
import { LIFE_SKILL_GUILD_META, type CorePixelGlyphName } from "./coreScreenStyles";

const NAMES: Readonly<Record<string, string>> = {
  running: "Running",
  tennis: "Tennis",
  golf: "Golf",
  survival: "Survival",
  cooking: "Cooking",
  strength: "Strength",
};

/** The skill's name, or its id with a capital letter when it is not known here yet. */
export const skillName = (id: string): string => NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);

/** The skill's pixel icon, or the one for XP when it has none yet. */
export const skillGlyph = (id: string): CorePixelGlyphName =>
  (LIFE_SKILL_GUILD_META as Readonly<Record<string, { glyph: CorePixelGlyphName }>>)[id]?.glyph ?? "xp";

const COLORS: Readonly<Record<string, string>> = {
  running: "#2fa596",
  tennis: "#d07a2e",
  golf: "#7ba53f",
  survival: "#4390c6",
  cooking: "#c44a32",
  strength: "#8a66c2",
};

/** The colour of the skill's jewels on the skill map, or gold when it has none of its own yet. */
export const skillColor = (id: string): string => COLORS[id] ?? "#c0923e";
