import { Component, ErrorInfo, ReactNode } from 'react';

interface SafeBoundaryProps {
  name: string;        // Module label for console logs (e.g. "PublicBackdrop", "MafiaBoard")
  fallback: ReactNode; // Stable backup UI rendered automatically if children crash
  children: ReactNode;
}

interface SafeBoundaryState {
  hasError: boolean;
}

export class SafeBoundary extends Component<SafeBoundaryProps, SafeBoundaryState> {
  state: SafeBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SafeBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Log clearly so you can debug, while keeping the user's session alive on fallback UI
    console.error(`[SafeBoundary:${this.props.name}] Auto-reverted to fallback:`, error, info.componentStack);
  }

  componentDidUpdate(prevProps: SafeBoundaryProps): void {
    // If the user switches plugin/props, give the new module a fresh try automatically
    if (this.state.hasError && prevProps.children !== this.props.children) {
      this.setState({ hasError: false });
    }
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}