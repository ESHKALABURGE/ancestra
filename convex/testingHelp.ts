// "Rush hatch" and the test tools: help to try everything out in minutes instead of weeks (convex/README.md). Every
// server asks here before it does anything, and tells the screens whether to show the buttons.
//
// Until Season 1 all four are only trying the game out, on the live site too, so the help is on everywhere and nobody has
// to set anything. It stops by itself in the world of a season, so it cannot be forgotten there.

/** SEASON 1: make this `false`, or take the help out. */
const TRYING_OUT = true;

/**
 * Whether the help for testing works on this server. The private setting TESTING_HELP can say "on" or "off" for one
 * server. Without it, or with anything else in it, `TRYING_OUT` decides, and never in the sealed world of a season.
 */
export function testingHelpOn(): boolean {
  const setting = process.env.TESTING_HELP;
  if (setting === "on" || setting === "off") return setting === "on";
  return TRYING_OUT && process.env.SEALED_WORLD !== "on";
}
