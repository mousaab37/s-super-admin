import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { SearchInput } from "../components/shared/SearchInput";
import { ErrorState } from "../components/shared/EmptyState";
import { Label } from "../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { formatDate } from "../lib/utils";
import { useDebouncedValue } from "../lib/useDebouncedValue";
import {
  ALL,
  DateRangeFilter,
  LOG_PAGE_SIZE,
  LogPager,
  isDateOnly,
  toIsoRange,
} from "../features/audit/components/LogFilters";
import { useAuditFilters, useAuditLog } from "../features/audit/hooks/useAudit";
import { actionLabel, auditEntryLabel, entityTypeLabel, roleLabel } from "../features/audit/actionLabels";
import type { AuditEntry } from "../features/audit/types";

const PAGE_SIZE = LOG_PAGE_SIZE;
function formatValue(value: unknown): React.ReactNode {
  if (value === null || value === undefined) return <span className="text-muted-foreground">—</span>;
  if (typeof value === "object") {
    return (
      <pre dir="ltr" className="text-xs whitespace-pre-wrap break-all text-start">
        {JSON.stringify(value, null, 1)}
      </pre>
    );
  }
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  return String(value);
}

const visibleKeys = (data: Record<string, unknown> | null) =>
  data ? Object.keys(data).filter((k) => k !== "_label") : [];

const DetailsDialog: React.FC<{ entry: AuditEntry | null; onClose: () => void }> = ({ entry, onClose }) => {
  const keys = useMemo(() => {
    if (!entry) return [];
    return [...new Set([...visibleKeys(entry.before_data), ...visibleKeys(entry.after_data)])];
  }, [entry]);

  return (
    <Dialog open={Boolean(entry)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        {entry && (
          <>
            <DialogHeader>
              <DialogTitle>{auditEntryLabel(entry)}</DialogTitle>
              <DialogDescription>
                {entry.actor_name ?? "النظام"}
                {roleLabel(entry.actor_role) ? ` (${roleLabel(entry.actor_role)})` : ""} · {formatDate(entry.created_at)}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1 text-sm">
              <p>
                <span className="text-muted-foreground">الهدف: </span>
                {entry.entity_label ?? entry.entity_id ?? "—"}
                {entityTypeLabel(entry.entity_type) ? ` (${entityTypeLabel(entry.entity_type)})` : ""}
              </p>
              {entry.reason && (
                <p>
                  <span className="text-muted-foreground">السبب: </span>
                  {entry.reason}
                </p>
              )}
            </div>
            {keys.length === 0 ? (
              <p className="text-sm text-muted-foreground">لا توجد تفاصيل للقيم.</p>
            ) : (
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="p-2 text-start font-medium">الحقل</th>
                      <th className="p-2 text-start font-medium">قبل</th>
                      <th className="p-2 text-start font-medium">بعد</th>
                    </tr>
                  </thead>
                  <tbody>
                    {keys.map((k) => (
                      <tr key={k} className="border-t border-border align-top">
                        <td className="p-2 font-mono text-xs" dir="ltr">
                          {k}
                        </td>
                        <td className="p-2">{entry.before_data ? formatValue(entry.before_data[k]) : "—"}</td>
                        <td className="p-2">{entry.after_data ? formatValue(entry.after_data[k]) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export const AuditLogsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  const from = isDateOnly(fromParam) ? fromParam : "";
  const to = isDateOnly(toParam) ? toParam : "";
  const actor = searchParams.get("actor") ?? "";
  const action = searchParams.get("action") ?? "";

  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  const [selected, setSelected] = useState<AuditEntry | null>(null);

  const filtersQuery = useAuditFilters();
  const { data, isLoading, isError, error, refetch, isFetching } = useAuditLog({
    ...toIsoRange(from, to),
    actor,
    action,
    search,
    page,
    pageSize: PAGE_SIZE,
  });

  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else if (v !== undefined) next.delete(k);
    }
    setPage(0);
    setSearchParams(next, { replace: true });
  };

  const columns: ColumnDef<AuditEntry>[] = [
    {
      id: "time",
      header: "الوقت",
      enableSorting: false,
      cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.created_at)}</span>,
    },
    {
      id: "actor",
      header: "المنفّذ",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium text-foreground">{row.original.actor_name ?? "النظام"}</span>
          {roleLabel(row.original.actor_role) && (
            <span className="text-xs text-muted-foreground">{roleLabel(row.original.actor_role)}</span>
          )}
        </div>
      ),
    },
    {
      id: "action",
      header: "الإجراء",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{auditEntryLabel(row.original)}</span>,
    },
    {
      id: "entity",
      header: "الهدف",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span>{row.original.entity_label ?? row.original.entity_id ?? "—"}</span>
          {entityTypeLabel(row.original.entity_type) && (
            <span className="text-xs text-muted-foreground">{entityTypeLabel(row.original.entity_type)}</span>
          )}
        </div>
      ),
    },
    {
      id: "reason",
      header: "السبب",
      enableSorting: false,
      meta: { hideOnMobile: true },
      cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.reason ?? "—"}</span>,
    },
  ];

  return (
    <>
      <div className="space-y-6">
        <PageHeader title="سجل الإدارة" />

        <SearchInput
          value={searchInput}
          onChange={(v) => {
            setSearchInput(v);
            setPage(0);
          }}
          placeholder="بحث بالهدف أو السبب أو المنفّذ..."
        />
        <div className="flex flex-wrap items-end gap-3">
          <DateRangeFilter from={from} to={to} onChange={update} />
          <div className="space-y-1">
            <Label className="text-xs">المنفّذ</Label>
            <Select value={actor || ALL} onValueChange={(v) => update({ actor: v === ALL ? "" : v })}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>كل المنفّذين</SelectItem>
                {(filtersQuery.data?.actors ?? []).map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                    {roleLabel(a.role) ? ` (${roleLabel(a.role)})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">نوع الإجراء</Label>
            <Select value={action || ALL} onValueChange={(v) => update({ action: v === ALL ? "" : v })}>
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>كل الإجراءات</SelectItem>
                {(filtersQuery.data?.actions ?? []).map((a) => (
                  <SelectItem key={a.action} value={a.action}>
                    {actionLabel(a.action)} ({a.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isError ? (
          <ErrorState
            title="تعذّر تحميل السجل"
            description={error instanceof Error ? error.message : undefined}
            retryLabel="إعادة المحاولة"
            onRetry={() => refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={data?.rows ?? []}
              isLoading={isLoading}
              enableGlobalFilter={false}
              hidePagination
              initialPageSize={PAGE_SIZE}
              onRowClick={setSelected}
              getRowLabel={(row) => `عرض تفاصيل: ${auditEntryLabel(row)}`}
              emptyTitle="لا توجد سجلات"
              emptyDescription="لا نتائج مطابقة للفلاتر الحالية."
            />
            <LogPager total={data?.total ?? 0} page={page} isFetching={isFetching} onPage={setPage} />
          </>
        )}
      </div>
      <DetailsDialog entry={selected} onClose={() => setSelected(null)} />
    </>
  );
};
