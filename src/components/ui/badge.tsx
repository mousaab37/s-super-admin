import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 select-none",
  {
    variants: {
      variant: {
        default:
          "border-primary text-primary bg-transparent",
        secondary:
          "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-transparent",
        destructive:
          "border-rose-500 text-rose-600 dark:text-rose-400 bg-transparent",
        outline: "text-foreground border-border bg-transparent",
        success:
          "border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-transparent",
        warning:
          "border-amber-500 text-amber-600 dark:text-amber-400 bg-transparent",
        info:
          "border-sky-500 text-sky-600 dark:text-sky-400 bg-transparent",
        purple:
          "border-purple-500 text-purple-600 dark:text-purple-400 bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
