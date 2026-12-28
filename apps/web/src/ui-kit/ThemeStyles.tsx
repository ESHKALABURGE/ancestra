import { howToPlayCss } from "./howToPlayStyles";
import { noticesProfilePhoneCss } from "./noticesProfilePhoneStyles";
import { kitCss } from "./styles";

/** Everything ThemeStyles injects, in order. Phone overrides come last. */
export const themeCss = `${kitCss}\n${howToPlayCss}\n${noticesProfilePhoneCss}`;

/**
 * Mount once near the top of the app. Injects the kit's stylesheet.
 * The CSS is a fixed string built from tokens.ts (no player input), so inserting it raw is safe.
 */
export function ThemeStyles() {
  return <style data-ancestra-ui-kit="" dangerouslySetInnerHTML={{ __html: themeCss }} />;
}
