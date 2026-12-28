import { Component, type ReactNode } from "react";
import { ErrorPage, type ErrorPageAudience } from "../ui-kit";
import { ERROR_AUDIENCE, SITE_VERSION } from "./audience";
import { currentPage, isHarmless, onCrash } from "./crash";
import { describeError, type ErrorReport } from "./errorReport";

interface Props {
  children: ReactNode;
  audience?: ErrorPageAudience;
}
interface State {
  report: ErrorReport | null;
}

const report = (error: unknown) => describeError(error, { page: currentPage(), now: new Date(), version: SITE_VERSION });

/**
 * Stands around the whole game. When anything breaks, it takes the game away and shows the error page, which needs
 * nothing from the server or the menu. React can only catch a crash with a class.
 */
export class CrashGuard extends Component<Props, State> {
  state: State = { report: null };
  private stopListening?: () => void;

  static getDerivedStateFromError(error: unknown): State {
    return { report: report(error) };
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

  // The first error is the one to tell. Others are often only its echo.
  private show = (error: unknown) => this.setState((now) => (now.report ? null : { report: report(error) }));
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
