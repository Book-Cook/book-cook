import * as React from "react";

import { ErrorScreen } from "./FallbackScreens/ErrorScreen";
import { reportError } from "../utils/errorReporting";

type ErrorBoundaryProps = {
  children?: React.ReactNode;
  /** Rendering is tried again when this changes, as when another page opens. */
  resetKey: string;
};

type ErrorBoundaryState = { failed: boolean; resetKey: string };

/** Shows a message instead of a blank page when something fails to render. */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    failed: false,
    resetKey: this.props.resetKey,
  };

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { failed: true };
  }

  static getDerivedStateFromProps(
    props: ErrorBoundaryProps,
    state: ErrorBoundaryState,
  ): ErrorBoundaryState | null {
    return props.resetKey === state.resetKey
      ? null
      : { failed: false, resetKey: props.resetKey };
  }

  componentDidCatch(error: Error): void {
    reportError(error);
  }

  render(): React.ReactNode {
    return this.state.failed ? (
      <ErrorScreen
        action={{ label: "Reload", onClick: () => window.location.reload() }}
      />
    ) : (
      this.props.children
    );
  }
}
