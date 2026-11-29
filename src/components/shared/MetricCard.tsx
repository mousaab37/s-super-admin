import React from "react";
import { type LucideIcon } from "lucide-react";
import { Card, CardContent } from "../ui/card";
import { cn } from "../../lib/utils";

export interface MetricCardProps {
  title: string;
  value: string | number;
  icon?: LucideIcon;
  trend?: {
    value: string;
    isPositive?: boolean;
    label?: string;
  };
  className?: string;
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  icon: Icon,
  trend,
  className,
  onClick,
}) => {
  return (
    <Card
      onClick={onClick}
      className={cn(
        "border border-border bg-card rounded-lg shadow-none",
        onClick && "cursor-pointer hover:border-primary/50",
        className
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground truncate">{title}</p>
          {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" />}
        </div>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
        {trend && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <span
              className={cn(
                "font-medium tabular-nums",
                trend.isPositive
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-rose-700 dark:text-rose-400"
              )}
            >
              {trend.value}
            </span>
            {trend.label && <span className="truncate">{trend.label}</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
