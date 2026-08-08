// Milestone 6 — App-wide React error boundary with friendly UI.
import { Component, type ErrorInfo, type ReactNode } from "react";
import { logger } from "./logger";
import { friendlyMessage } from "./errors";
import { reportLovableError } from "@/lib/lovable-error-reporting";

type State = { error: unknown | null };

export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    logger.error("app", "react error boundary", {
      error: String(error),
      stack: info.componentStack ?? "",
    });
    reportLovableError(error, { boundary: "app_error_boundary" });
  }

  private reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold text-foreground">The app hit a snag</h1>
          <p className="mt-2 text-sm text-muted-foreground">{friendlyMessage(this.state.error)}</p>
          <div className="mt-6 flex justify-center gap-2">
            <button
              onClick={this.reset}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Try again
            </button>
            <a
              href="/"
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
            >
              Go home
            </a>
          </div>
        </div>
      </div>
    );
  }
}
