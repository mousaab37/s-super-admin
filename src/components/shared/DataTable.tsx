import * as React from "react";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  type SortingState,
  type ColumnFiltersState,
  type Row,
  useReactTable,
} from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import { Button } from "../ui/button";
import { matchesSearch } from "../../lib/utils";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { EmptyState } from "./EmptyState";
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchPlaceholder?: string;
  searchColumnKey?: string;
  enableGlobalFilter?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbarExtra?: React.ReactNode;
  initialPageSize?: number;
  isLoading?: boolean;
  hidePagination?: boolean;
  onRowClick?: (row: TData) => void;
  getRowLabel?: (row: TData) => string;
  isError?: boolean;
  errorMessage?: string;
  /** Seeds the global search box; re-syncs when it changes. */
  initialSearch?: string;
}

export type DataTableColumnMeta = {
  align?: "start" | "center" | "end";
  hideOnMobile?: boolean;
};

const ALIGN_CLASS: Record<string, string> = {
  start: "text-start",
  center: "text-center",
  end: "text-end tabular-nums",
};

function getColumnMeta(columnDef: unknown): DataTableColumnMeta {
  return ((columnDef as { meta?: DataTableColumnMeta }).meta ?? {}) as DataTableColumnMeta;
}

function cellClass(meta: DataTableColumnMeta): string {
  return [ALIGN_CLASS[meta.align ?? "start"], meta.hideOnMobile ? "hidden md:table-cell" : ""]
    .filter(Boolean)
    .join(" ");
}

const searchFilter = (row: Row<any>, columnId: string, query: string) =>
  matchesSearch(query, row.getValue(columnId));

export function DataTable<TData, TValue>({
  columns,
  data,
  searchPlaceholder,
  searchColumnKey,
  enableGlobalFilter = true,
  emptyTitle,
  emptyDescription,
  toolbarExtra,
  initialPageSize = 10,
  isLoading = false,
  hidePagination = false,
  onRowClick,
  getRowLabel,
  isError = false,
  errorMessage,
  initialSearch,
}: DataTableProps<TData, TValue>) {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = React.useState<string>(initialSearch ?? "");
  React.useEffect(() => {
    if (initialSearch !== undefined) setGlobalFilter(initialSearch);
  }, [initialSearch]);

  const table = useReactTable({
    data,
    columns,
    defaultColumn: { filterFn: searchFilter },
    globalFilterFn: searchFilter,
    state: {
      sorting,
      columnFilters,
      globalFilter,
    },
    initialState: {
      pagination: {
        pageSize: initialPageSize,
      },
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: hidePagination ? undefined : getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const currentPage = table.getState().pagination.pageIndex + 1;
  const pageCount = table.getPageCount() || 1;
  const totalRows = table.getFilteredRowModel().rows.length;
  const pageSize = table.getState().pagination.pageSize;
  const startRow = totalRows === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRow = Math.min(currentPage * pageSize, totalRows);

  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;
  const FirstIcon = isRtl ? ChevronsRight : ChevronsLeft;
  const LastIcon = isRtl ? ChevronsLeft : ChevronsRight;

  return (
    <div className="flex flex-col gap-3.5 w-full">
      {/* Table Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {enableGlobalFilter && (
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder={searchPlaceholder || t("common.searchPlaceholder")}
              value={
                searchColumnKey
                  ? ((table.getColumn(searchColumnKey)?.getFilterValue() as string) ?? "")
                  : globalFilter
              }
              onChange={(e) => {
                if (searchColumnKey) {
                  table.getColumn(searchColumnKey)?.setFilterValue(e.target.value);
                } else {
                  setGlobalFilter(e.target.value);
                }
              }}
              className="ps-9 pe-3 h-9 text-sm rounded-lg border-border"
            />
          </div>
        )}

        {toolbarExtra && (
          <div className="flex items-center gap-2 flex-wrap ms-auto">
            {toolbarExtra}
          </div>
        )}
      </div>

      {/* Table Container */}
      <div className="rounded-lg border border-border bg-card overflow-x-auto">
        <Table className="text-sm">
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const isSorted = header.column.getIsSorted();

                  return (
                    <TableHead
                      key={header.id}
                      className={`select-none ${cellClass(getColumnMeta(header.column.columnDef))}`}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors group cursor-pointer focus-visible:outline-none focus-visible:text-foreground"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          <span>
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                          </span>
                          {isSorted === "asc" ? (
                            <ArrowUp className="h-3.5 w-3.5 text-primary shrink-0" />
                          ) : isSorted === "desc" ? (
                            <ArrowDown className="h-3.5 w-3.5 text-primary shrink-0" />
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60 transition-opacity shrink-0" />
                          )}
                        </button>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isError ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-32 text-center text-sm text-muted-foreground">
                  {errorMessage || "تعذّر تحميل البيانات."}
                </TableCell>
              </TableRow>
            ) : isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <TableRow key={`skeleton_${idx}`} className="animate-pulse motion-reduce:animate-none">
                  {columns.map((_, colIdx) => (
                    <TableCell key={`cell_${colIdx}`} className="py-4">
                      <div className="h-4 bg-muted rounded w-4/5" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className={
                    onRowClick
                      ? "cursor-pointer focus-visible:outline-none focus-visible:bg-muted/60"
                      : undefined
                  }
                  {...(onRowClick
                    ? {
                        tabIndex: 0,
                        "aria-label": getRowLabel?.(row.original),
                        onClick: () => onRowClick(row.original),
                        onKeyDown: (e: React.KeyboardEvent<HTMLTableRowElement>) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onRowClick(row.original);
                          }
                        },
                      }
                    : {})}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cellClass(getColumnMeta(cell.column.columnDef))}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-48 text-center p-0"
                >
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    className="border-none rounded-none bg-transparent"
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Footer only when there is something to page through (smallest page size is 5). */}
      {!hidePagination && totalRows > 5 && (
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground pt-1 px-1">
        <div className="text-start">
          {t("common.showingCount", {
            from: startRow,
            to: endRow,
            total: totalRows,
          })}
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          {/* shadcn Select for Rows Per Page */}
          <div className="flex items-center gap-2">
            <span>{t("common.rowsPerPage")}</span>
            <Select
              value={String(table.getState().pagination.pageSize)}
              onValueChange={(value) => {
                table.setPageSize(Number(value));
              }}
            >
              <SelectTrigger className="h-8 w-[72px] text-xs">
                <SelectValue placeholder={table.getState().pagination.pageSize} />
              </SelectTrigger>
              <SelectContent side="top">
                {[5, 10, 20, 30, 50].map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Page Counter */}
          <div className="font-medium tabular-nums">
            {t("common.pageOf", { current: currentPage, total: pageCount })}
          </div>

          {/* Nav Buttons */}
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="iconSm"
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage()}
              title={t("common.first")}
            >
              <FirstIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="outline"
              size="iconSm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              title={t("common.previous")}
            >
              <PrevIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="outline"
              size="iconSm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              title={t("common.next")}
            >
              <NextIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="outline"
              size="iconSm"
              onClick={() => table.setPageIndex(table.getPageCount() - 1)}
              disabled={!table.getCanNextPage()}
              title={t("common.last")}
            >
              <LastIcon className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
