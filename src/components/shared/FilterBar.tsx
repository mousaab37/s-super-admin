import React from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "../../lib/utils";

export interface FilterOption<T extends string = string> {
  id: T;
  label: string;
  count?: number | string;
  icon?: LucideIcon;
}

export interface FilterBarProps<T extends string = string> {
  options: FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "default";
  ariaLabel?: string;
}

export function FilterBar<T extends string = string>({
  options,
  value,
  onChange,
  className,
  size = "default",
  ariaLabel = "Filter options",
}: FilterBarProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1 select-none",
        className
      )}
    >
      {options.map((option) => {
        const isActive = option.id === value;
        const Icon = option.icon;

        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(option.id)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md border text-sm font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              size === "sm" ? "px-2.5 py-0.5 text-xs" : "px-3 py-1",
              isActive
                ? "border-border bg-card font-semibold text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {Icon && (
              <Icon
                className={cn(
                  "w-3.5 h-3.5 shrink-0 transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              />
            )}
            <span>{option.label}</span>
            {option.count !== undefined && (
              <span
                className={cn(
                  "shrink-0 text-xs tabular-nums",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
