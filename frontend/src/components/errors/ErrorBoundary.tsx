import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { Link } from "react-router";

import "./ErrorBoundary.css";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(
    error: Error,
    info: ErrorInfo,
  ) {
    // Avoid displaying internal details to users.
    // Production monitoring can be added later.
    if (import.meta.env.DEV) {
      console.error(
        "React rendering error:",
        error,
        info.componentStack,
      );
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <main
          className="error-boundary"
          role="alert"
        >
          <div className="error-boundary-card">
            <div
              className="error-boundary-icon"
              aria-hidden="true"
            >
              !
            </div>

            <h1>Something went wrong</h1>

            <p>
              An unexpected problem occurred while
              displaying this page.
            </p>

            <p>
              You can try again or return to your
              dashboard.
            </p>

            <div className="error-boundary-actions">
              <button
                type="button"
                onClick={this.handleRetry}
              >
                Try Again
              </button>

              <Link to="/dashboard">
                Back to Dashboard
              </Link>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
