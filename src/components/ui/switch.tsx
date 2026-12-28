import * as React from "react";
import { cn } from "../../lib/utils";

export interface SwitchProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, checked = false, onCheckedChange, disabled, "aria-label": ariaLabel }, _ref) => {
    const handleClick = (e: React.MouseEvent) => {
      e.preventDefault();
      if (disabled) return;
      onCheckedChange?.(!checked);
    };

    return (
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={handleClick}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 select-none",
          checked
            ? "bg-primary justify-end"
            : "bg-slate-300 justify-start",
          disabled && "cursor-not-allowed opacity-50",
          className
        )}
      >
        <span
          className="pointer-events-none block h-5 w-5 rounded-full bg-white border border-border transition-all duration-200"
        />
      </button>
    );
  }
);

Switch.displayName = "Switch";
