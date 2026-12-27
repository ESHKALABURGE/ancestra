import { useState } from "react";
import { AppShell, Card, DEFAULT_DESTINATION, ThemeStyles, destinationLabel, type AppStatus } from "./ui-kit";

export interface AppProps {
  /** Player numbers for the header. Left empty until accounts and saving are wired in; the header then shows "—". */
  status?: AppStatus;
  initialDestination?: string;
}

// The app frame (#86). Real screens go in ./screens and replace the placeholder card per destination.
export function App({ status, initialDestination = DEFAULT_DESTINATION }: AppProps) {
  const [destination, setDestination] = useState(initialDestination);
  return (
    <>
      <ThemeStyles />
      <AppShell activeId={destination} onNavigate={setDestination} status={status}>
        <Card tone="stone">{destinationLabel(destination) ?? destination}: this screen is not built yet.</Card>
      </AppShell>
    </>
  );
}
