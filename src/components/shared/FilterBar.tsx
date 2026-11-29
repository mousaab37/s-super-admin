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
        "inline-flex items-center gap-1 p-1 rounded-xl border border-border/80 bg-muted/30 select-none shadow-2xs flex-wrap",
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
              "inline-flex items-center gap-1.5 rounded-lg font-medium transition-all cursor-pointer text-xs select-none",
              size === "sm" ? "px-2.5 py-1" : "px-3 py-1.5",
              isActive
                ? "bg-orange-500 text-white dark:bg-orange-600 font-semibold shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
            )}
          >
            {Icon && (
              <Icon
                className={cn(
                  "w-3.5 h-3.5 shrink-0 transition-colors",
                  isActive ? "text-primary-foreground" : "text-muted-foreground"
                )}
              />
            )}
            <span>{option.label}</span>
            {option.count !== undefined && (
              <span
                className={cn(
                  "text-[11px] px-1.5 py-0.2 rounded-full font-mono shrink-0 transition-colors",
                  isActive
                    ? "bg-white/20 text-white font-bold"
                    : "bg-muted text-muted-foreground font-medium"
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
