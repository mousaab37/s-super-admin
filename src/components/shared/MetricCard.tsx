import React from "react";
import { cn } from "../../lib/utils";

export interface MetricCardProps {
  title: string;
  value?: string | number;
  /** يلوّن القيمة الرئيسية (مثلاً text-success-strong). */
  valueClassName?: string;
  /** محتوى إضافي أسفل القيمة (سطور فرعية). */
  children?: React.ReactNode;
  className?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  valueClassName,
  children,
  className,
}) => (
  <div className={cn("rounded-lg border border-border bg-card p-4 text-start", className)}>
    <p className="truncate text-sm text-muted-foreground">{title}</p>
    {value !== undefined && (
      <p className={cn("mt-1 text-2xl font-bold leading-tight tabular-nums text-foreground", valueClassName)}>
        {value}
      </p>
    )}
    {children}
  </div>
);
