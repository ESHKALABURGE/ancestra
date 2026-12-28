// The test tools: plain on purpose. Rows of buttons under a heading, and under them what the last one did.
import { createElement } from "react";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

export const testToolsCss = `
.anc-tt { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; max-width: 760px; padding: 26px 32px 24px; line-height: 1.4; }
.anc-tt > header { display: grid; gap: 4px; }
.anc-tt h2 .anc-badge { margin-left: 6px; vertical-align: middle; }
.anc-tt section { display: grid; gap: 14px; }
.anc-tt__row { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; }
.anc-tt__row > select { flex: 1 1 200px; }
.anc-tt__row > .anc-button { min-height: var(--anc-tap); }
.anc-tt__levels > select { flex-basis: 260px; }
.anc-tt select { width: 100%; min-width: 0; min-height: var(--anc-tap); padding: 0 12px; }
.anc-tt__parts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 16px; }
.anc-tt__parts label { display: grid; gap: 4px; font-weight: 700; }
.anc-tt__said { padding: 10px 14px; border-radius: 14px; background: var(--anc-raised); box-shadow: inset 0 0 0 1.5px var(--anc-line); font-weight: 700; text-align: center; }
.anc-tt-ex { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.anc-tt-ex > p { flex-basis: 100%; }
@media (max-width: ${PHONE_MAX_WIDTH}) {
  .anc-tt { gap: 18px; padding: 18px 16px; }
  .anc-tt section { gap: 12px; }
  .anc-tt__row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .anc-tt__row > .anc-button { width: 100%; padding: 0 8px; }
  .anc-tt__row > b { grid-column: 1 / -1; }
  .anc-tt__levels { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .anc-tt__levels > select { grid-column: 1 / -1; }
  .anc-tt__parts { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 12px; }
}
`;

export function TestToolsStyles() {
  return createElement("style", { "data-test-tools": "", dangerouslySetInnerHTML: { __html: testToolsCss } });
}
