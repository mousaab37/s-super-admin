import React from "react";
import { ErrorState } from "./EmptyState";

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <ErrorState
        title="حدث خطأ في عرض هذه الصفحة."
        description="قد تكون نسخة جديدة نُشرت."
        retryLabel="تحديث الصفحة"
        onRetry={() => window.location.reload()}
      />
    );
  }
}
