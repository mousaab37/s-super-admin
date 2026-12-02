import React from "react";
import { cn } from "../../../lib/utils";

interface AmountRowProps {
  label: string;
  /** The value as already formatted (amounts come formatted from the caller; no arithmetic here). */
  children: React.ReactNode;
  strong?: boolean;
  className?: string;
}

/** One "label … value" row used by the finance cards. */
export const AmountRow: React.FC<AmountRowProps> = ({ label, children, strong, className }) => (
  <div className={cn("flex items-center justify-between gap-3 py-1.5 text-sm", className)}>
    <span className={cn(strong ? "font-semibold text-foreground" : "text-muted-foreground")}>{label}</span>
    <span className={cn("tabular-nums text-foreground", strong ? "font-semibold" : "font-medium")}>{children}</span>
  </div>
);
