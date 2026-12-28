import { Component, type ReactNode } from "react";
import { ErrorPage, type ErrorPageAudience } from "../ui-kit";
import { ERROR_AUDIENCE, SITE_VERSION } from "./audience";
import { currentPage, isHarmless, onCrash, saveError } from "./crash";
import { describeError, type ErrorReport } from "./errorReport";
import { noteProblem } from "./steps";

interface Props {
  children: ReactNode;
  audience?: ErrorPageAudience;
}
interface State {
  report: ErrorReport | null;
}

const report = (error: unknown) => describeError(error, { page: currentPage(), now: new Date(), version: SITE_VERSION });

/** Saves an error for us, and keeps it for the text a player can copy after the game was loaded again. */
function tell(found: ErrorReport) {
  noteProblem(found, ERROR_AUDIENCE === "testing");
  saveError(found.toSave);
}

/**
 * Stands around the whole game. When anything breaks, it takes the game away and shows the error page, which needs
 * nothing from the server or the menu. React can only catch a crash with a class.
 */
export class CrashGuard extends Component<Props, State> {
  state: State = { report: null };
  private stopListening?: () => void;
  /** The first error is the one to tell and to save. Others are often only its echo. */
  private told = false;

  static getDerivedStateFromError(error: unknown): State {
    return { report: report(error) };
  }

  // React calls this before it signs the broken game out, so the server still knows whose error it is.
  componentDidCatch() {
    if (this.told || !this.state.report) return;
    this.told = true;
    tell(this.state.report);
  }

  componentDidMount() {
    const stop = onCrash(this.show);
    window.addEventListener("error", this.onWindowError);
    window.addEventListener("unhandledrejection", this.onRejection);
    this.stopListening = () => {
      stop();
      window.removeEventListener("error", this.onWindowError);
      window.removeEventListener("unhandledrejection", this.onRejection);
    };
  }

  componentWillUnmount() {
    this.stopListening?.();
  }

  private show = (error: unknown) => {
    if (this.told) return;
    this.told = true;
    const next = report(error);
    tell(next);
    this.setState({ report: next });
  };
  private onWindowError = (event: ErrorEvent) => {
    if (!isHarmless(event.error, event.message)) this.show(event.error);
  };
  private onRejection = (event: PromiseRejectionEvent) => {
    if (!isHarmless(event.reason)) this.show(event.reason);
  };

  render() {
    if (!this.state.report) return this.props.children;
    const { reason, details } = this.state.report;
    return (
      <ErrorPage
        audience={this.props.audience ?? ERROR_AUDIENCE}
        reason={reason}
        details={details}
        // Loading again starts on the first page, so a page that keeps breaking is no trap.
        onReload={() => window.location.reload()}
        includeThemeStyles
      />
    );
  }
}
