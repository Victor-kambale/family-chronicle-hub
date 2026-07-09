import { Component, ErrorInfo, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: ReactNode;
  /** Optional label shown in the fallback (e.g. "Dashboard", "Admin"). */
  scope?: string;
}

interface State {
  error: Error | null;
}

/**
 * ErrorBoundary — wraps a subtree so one broken component never white-screens
 * the whole app. Renders a friendly fallback with a "Try again" reset button.
 * See README-ARCHITECTURE.md → "Error handling".
 */
class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error(`[ErrorBoundary${this.props.scope ? `:${this.props.scope}` : ""}]`, error, info);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="max-w-md w-full text-center space-y-4 rounded-2xl border border-border bg-card/80 backdrop-blur p-8">
            <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="font-display text-2xl font-bold">Something went wrong</h2>
            <p className="text-sm text-muted-foreground">
              {this.props.scope ? `The ${this.props.scope} view` : "This section"} hit an unexpected error. Your data is safe.
            </p>
            <p className="text-xs text-muted-foreground font-mono break-all opacity-70">
              {this.state.error.message}
            </p>
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => window.location.assign("/")}>Home</Button>
              <Button onClick={this.reset}>Try again</Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
