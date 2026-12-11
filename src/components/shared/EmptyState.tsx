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
      className={`flex flex-col items-center justify-center px-6 py-12 text-center ${className}`}
    >
      <div className="mb-3 flex items-center justify-center text-text-muted">
        <Icon className="h-7 w-7 stroke-[1.5]" />
      </div>
      <h3 className="mb-1 text-base font-semibold text-foreground">
        {title || t("common.emptyTitle")}
      </h3>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="default" size="sm" className="mt-5">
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
      className={`flex flex-col items-center justify-center px-6 py-12 text-center ${className}`}
    >
      <div className="mb-3 flex items-center justify-center text-destructive">
        <RefreshCw className="h-7 w-7 stroke-[1.5]" />
      </div>
      <h3 className="mb-1 text-base font-semibold text-foreground">
        {title || t("common.errorTitle")}
      </h3>
      <p className="mb-5 max-w-sm text-sm text-muted-foreground">
        {description || t("common.errorDesc")}
      </p>
      {onRetry && (
        <Button onClick={onRetry} variant="outline" size="sm" className="gap-2">
          <RefreshCw className="h-4 w-4" />
          <span>{retryLabel || t("common.retry")}</span>
        </Button>
      )}
    </div>
  );
};
