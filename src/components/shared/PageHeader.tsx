import React from "react";
import type { BreadcrumbItem } from "../../types";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  badge,
  actions,
  className = "",
}) => {
  return (
    <div className={`flex flex-col gap-3 pb-2 sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <div className="flex min-w-0 flex-col gap-1 text-start">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold leading-tight text-foreground text-balance">{title}</h1>
          {badge}
        </div>
        {subtitle && (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
        )}
      </div>

      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
};
