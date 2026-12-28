import { howToPlayCss } from "./howToPlayStyles";
import { creatureLookCss } from "./creatureLook";
import { noticeCss } from "./noticeStyles";
import { softLookCss } from "./softLook";
import { puppetCss } from "./puppet/puppetStyles";
import { kitCss } from "./styles";

/**
 * Mount once near the top of the app. Injects the kit's stylesheet.
 * The CSS is a fixed string built from tokens.ts (no player input), so inserting it raw is safe.
 */
export function ThemeStyles() {
  return <style data-ancestra-ui-kit="" dangerouslySetInnerHTML={{ __html: `${kitCss}\n${howToPlayCss}\n${softLookCss}\n${creatureLookCss}\n${puppetCss}\n${noticeCss}` }} />;
}
