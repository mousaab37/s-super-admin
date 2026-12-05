import React from "react";
import { ArrowDown } from "lucide-react";
import { TableHead } from "../../../components/ui/table";

interface SortableHeaderProps<S extends string> {
  label: string;
  sortKey: S;
  current: S;
  onSort: (sort: S) => void;
}

/** رأس عمود يغيّر p_sort على الخادم (تنازلي دائماً). */
export function SortableHeader<S extends string>({ label, sortKey, current, onSort }: SortableHeaderProps<S>) {
  const active = sortKey === current;
  return (
    <TableHead aria-sort={active ? "descending" : "none"}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 hover:text-foreground ${active ? "text-foreground font-semibold" : ""}`}
      >
        {label}
        {active && <ArrowDown className="h-3.5 w-3.5" />}
      </button>
    </TableHead>
  );
}
