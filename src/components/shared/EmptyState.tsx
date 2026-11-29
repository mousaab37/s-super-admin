import React from "react";
import { useTranslation } from "react-i18next";
import { Inbox, RefreshCw } from "lucide-react";
import { Button } from "../ui/button";

interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon: Icon = Inbox,
  actionLabel,
  onAction,
  className = "",
}) => {
  const { t } = useTranslation();

  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-dashed border-border bg-card/50 ${className}`}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/80 text-muted-foreground mb-4">
        <Icon className="h-8 w-8 stroke-[1.5]" />
      </div>
      <h3 className="text-base sm:text-lg font-semibold text-foreground mb-1.5">
        {title || t("common.emptyTitle")}
      </h3>
      <p className="max-w-sm text-sm text-muted-foreground mb-6">
        {description || t("common.emptyDesc")}
      </p>
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="default" size="sm">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  description,
  onRetry,
  retryLabel,
  className = "",
}) => {
  const { t } = useTranslation();

  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-destructive/20 bg-destructive/5 ${className}`}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/15 text-destructive mb-4">
        <RefreshCw className="h-8 w-8 stroke-[1.5]" />
      </div>
      <h3 className="text-base sm:text-lg font-semibold text-foreground mb-1.5">
        {title || t("common.errorTitle")}
      </h3>
      <p className="max-w-sm text-sm text-muted-foreground mb-6">
        {description || t("common.errorDesc")}
      </p>
      {onRetry && (
        <Button onClick={onRetry} variant="destructive" size="sm" className="gap-2">
          <RefreshCw className="h-4 w-4" />
          <span>{retryLabel || t("common.retry")}</span>
        </Button>
      )}
    </div>
  );
};
