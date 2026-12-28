// Paints the covered paths beside the page, so that nothing on it stands still meanwhile.
import { paintCovered } from "./coveredPaint";
import type { CoveredPath } from "./coveredPaths";

const page = self as unknown as { onmessage: (event: MessageEvent<{ paths: CoveredPath[]; scale: number }>) => void; postMessage: (message: unknown, move: Transferable[]) => void };
page.onmessage = ({ data: { paths, scale } }) => {
  for (const path of paths) {
    const painted = paintCovered(path, scale);
    page.postMessage(painted, [painted.data.buffer]);
  }
};
