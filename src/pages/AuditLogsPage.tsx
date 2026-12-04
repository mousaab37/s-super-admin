import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { ErrorState } from "../components/shared/EmptyState";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { damascusDayStartIso, formatDate, toDamascusDateInput } from "../lib/utils";
import { useAuditFilters, useAuditLog } from "../features/audit/hooks/useAudit";
import { actionLabel, entityTypeLabel, roleLabel } from "../features/audit/actionLabels";
import type { AuditEntry } from "../features/audit/types";

const PAGE_SIZE = 50;
const DAY_MS = 24 * 60 * 60 * 1000;
const ALL = "all";

const PRESETS: { id: string; label: string; days: number | null }[] = [
  { id: "all", label: "الكل", days: null },
  { id: "today", label: "اليوم", days: 0 },
  { id: "7", label: "7 أيام", days: 7 },
  { id: "30", label: "30 يوماً", days: 30 },
];

const shiftDate = (dateOnly: string, days: number) =>
  toDamascusDateInput(new Date(new Date(damascusDayStartIso(dateOnly)).getTime() + days * DAY_MS));

const isDateOnly = (v: string | null): v is string => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));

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
              <DialogTitle>{actionLabel(entry.action)}</DialogTitle>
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
  const [selected, setSelected] = useState<AuditEntry | null>(null);

  const filtersQuery = useAuditFilters();
  const { data, isLoading, isError, error, refetch, isFetching } = useAuditLog({
    from: from ? damascusDayStartIso(from) : "",
    to: to ? damascusDayStartIso(shiftDate(to, 1)) : "",
    actor,
    action,
    page,
    pageSize: PAGE_SIZE,
  });

  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setPage(0);
    setSearchParams(next, { replace: true });
  };

  const today = toDamascusDateInput();
  const activePreset = PRESETS.find((p) => {
    if (p.days === null) return !from && !to;
    return to === today && from === shiftDate(today, -p.days);
  })?.id;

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
      cell: ({ row }) => <span className="text-sm">{actionLabel(row.original.action)}</span>,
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
        <PageHeader title="سجل الإدارة" subtitle="من فعل ماذا ومتى: إجراءات المدير والموظفين مع القيمة قبل وبعد" />

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <Button
                key={p.id}
                type="button"
                size="sm"
                variant={activePreset === p.id ? "default" : "outline"}
                onClick={() =>
                  update(
                    p.days === null
                      ? { from: "", to: "" }
                      : { from: shiftDate(today, -p.days), to: today },
                  )
                }
              >
                {p.label}
              </Button>
            ))}
          </div>
          <div className="space-y-1">
            <Label className="text-xs">من</Label>
            <Input type="date" className="w-40" value={from} max={to || undefined} onChange={(e) => update({ from: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">إلى</Label>
            <Input type="date" className="w-40" value={to} min={from || undefined} onChange={(e) => update({ to: e.target.value })} />
          </div>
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
              getRowLabel={(row) => `عرض تفاصيل: ${actionLabel(row.action)}`}
              emptyTitle="لا توجد سجلات"
              emptyDescription="لا نتائج مطابقة للفلاتر الحالية."
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {total} سجل · صفحة {page + 1} من {pageCount}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page === 0 || isFetching}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                  السابق
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page + 1 >= pageCount || isFetching}
                  onClick={() => setPage((p) => p + 1)}
                >
                  التالي
                  <ChevronLeft className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
      <DetailsDialog entry={selected} onClose={() => setSelected(null)} />
    </>
  );
};
