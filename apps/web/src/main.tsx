import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { CrashGuard } from "./errors/CrashGuard";
import { watchForNewVersion } from "./loading/newVersion";
import { loadOriginalsWhenGone, startLook } from "./ui-kit";

startLook();
loadOriginalsWhenGone(window);
watchForNewVersion();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CrashGuard>
      <App />
    </CrashGuard>
  </StrictMode>,
);
