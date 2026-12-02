import { Component } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default class ErrorBoundary extends Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("Unhandled UI error:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleBackHome = () => {
    window.location.assign("/");
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4 py-16">
          <div className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
              <AlertTriangle className="size-6 text-amber-600" />
            </div>
            <h1 className="mt-5 text-xl font-bold">Something went wrong</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              An unexpected error interrupted the page. Your data is safe — try
              reloading or go back to the store.
            </p>

            {this.state.error?.message && (
              <p className="mt-4 overflow-hidden rounded-md bg-muted px-3 py-2 text-left font-mono text-xs text-muted-foreground">
                {this.state.error.message}
              </p>
            )}

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button onClick={this.handleReload}>
                <RotateCcw /> Reload page
              </Button>
              <Button variant="outline" onClick={this.handleBackHome}>
                Back to store
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
