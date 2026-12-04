import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { ErrorState } from "../components/shared/EmptyState";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { formatDate } from "../lib/utils";
import { restaurantsSupabaseApi } from "../features/restaurants/api/restaurantsSupabaseApi";
import { useRestaurantLog } from "../features/audit/hooks/useAudit";
import {
  restaurantEntityLabel,
  restaurantEventLabel,
  restaurantEventReason,
  roleLabel,
} from "../features/audit/actionLabels";
import type { RestaurantLogEntry } from "../features/audit/types";
import {
  DateRangeFilter,
  EntityPicker,
  LOG_PAGE_SIZE,
  LogPager,
  isDateOnly,
  toIsoRange,
} from "../features/audit/components/LogFilters";

const HIDDEN_KEYS = new Set(["id", "restaurant_id", "created_at", "_label"]);

const isDiff = (v: unknown): v is { old?: unknown; new?: unknown } =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v) && ("old" in (v as object) || "new" in (v as object));

function formatValue(key: string, value: unknown): React.ReactNode {
  if (value === null || value === undefined) return <span className="text-muted-foreground">—</span>;
  if (value === "<long value>" || (key.endsWith("image_url") && typeof value === "string" && value)) return "صورة";
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  if (typeof value === "object") {
    return (
      <pre dir="ltr" className="text-xs whitespace-pre-wrap break-all text-start">
        {JSON.stringify(value, null, 1)}
      </pre>
    );
  }
  return String(value);
}

interface DetailRow {
  key: string;
  before: unknown;
  after: unknown;
  hasBefore: boolean;
}

function detailRows(event: string, details: Record<string, unknown>): DetailRow[] {
  const entries = Object.entries(details).filter(([k]) => !HIDDEN_KEYS.has(k));
  const isOrderEvent = event.startsWith("order_");
  if (isOrderEvent) return [];
  const diffMode = entries.length > 0 && entries.every(([, v]) => isDiff(v));
  if (diffMode) {
    return entries.map(([key, v]) => {
      const d = v as { old?: unknown; new?: unknown };
      return { key, before: d.old, after: d.new, hasBefore: true };
    });
  }
  // insert / delete: the whole row
  const removed = event.endsWith(".delete");
  return entries.map(([key, v]) => ({
    key,
    before: removed ? v : null,
    after: removed ? null : v,
    hasBefore: removed || !event.endsWith(".insert"),
  }));
}

const DetailsDialog: React.FC<{ entry: RestaurantLogEntry | null; onClose: () => void }> = ({ entry, onClose }) => {
  const rows = useMemo(() => (entry ? detailRows(entry.event, entry.details) : []), [entry]);
  const reason = entry ? restaurantEventReason(entry.event, entry.details) : null;
  const entity = entry ? restaurantEntityLabel(entry.event, entry.entity_label) : null;

  return (
    <Dialog open={Boolean(entry)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        {entry && (
          <>
            <DialogHeader>
              <DialogTitle>{restaurantEventLabel(entry.event)}</DialogTitle>
              <DialogDescription>
                {entry.restaurant_name ?? "—"} · {formatDate(entry.at)}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1 text-sm">
              <p>
                <span className="text-muted-foreground">الفاعل: </span>
                {entry.actor_name ?? "النظام"}
                {roleLabel(entry.actor_role) ? ` (${roleLabel(entry.actor_role)})` : ""}
              </p>
              {entity && (
                <p>
                  <span className="text-muted-foreground">العنصر: </span>
                  {entity}
                </p>
              )}
              {entry.order_number && (
                <p>
                  <span className="text-muted-foreground">الطلب: </span>
                  <Link
                    to={`/logs/order?order=${encodeURIComponent(entry.order_number)}`}
                    className="font-mono text-primary hover:underline"
                    dir="ltr"
                  >
                    #{entry.order_number}
                  </Link>
                </p>
              )}
              {reason && (
                <p>
                  <span className="text-muted-foreground">التفاصيل: </span>
                  {reason}
                </p>
              )}
            </div>
            {rows.length > 0 && (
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
                    {rows.map((r) => (
                      <tr key={r.key} className="border-t border-border align-top">
                        <td className="p-2 font-mono text-xs" dir="ltr">
                          {r.key}
                        </td>
                        <td className="p-2">{r.hasBefore ? formatValue(r.key, r.before) : "—"}</td>
                        <td className="p-2">{formatValue(r.key, r.after)}</td>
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

export const RestaurantLogPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  const from = isDateOnly(fromParam) ? fromParam : "";
  const to = isDateOnly(toParam) ? toParam : "";
  const restaurant = searchParams.get("restaurant") ?? "";
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<RestaurantLogEntry | null>(null);

  const restaurantsQuery = useQuery({
    queryKey: ["audit", "restaurant-options"],
    queryFn: async () => {
      const { data, error } = await restaurantsSupabaseApi.getRestaurants();
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
  });

  const { data, isLoading, isError, error, refetch, isFetching } = useRestaurantLog({
    restaurant,
    ...toIsoRange(from, to),
    page,
    pageSize: LOG_PAGE_SIZE,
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

  const columns: ColumnDef<RestaurantLogEntry>[] = [
    {
      id: "time",
      header: "الوقت",
      enableSorting: false,
      cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.at)}</span>,
    },
    {
      id: "restaurant",
      header: "المطعم",
      enableSorting: false,
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.restaurant_name ?? "—"}</span>,
    },
    {
      id: "actor",
      header: "الفاعل",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span>{row.original.actor_name ?? "النظام"}</span>
          {roleLabel(row.original.actor_role) && (
            <span className="text-xs text-muted-foreground">{roleLabel(row.original.actor_role)}</span>
          )}
        </div>
      ),
    },
    {
      id: "event",
      header: "الحدث",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{restaurantEventLabel(row.original.event)}</span>,
    },
    {
      id: "entity",
      header: "العنصر",
      enableSorting: false,
      meta: { hideOnMobile: true },
      cell: ({ row }) => (
        <span className="text-sm">{restaurantEntityLabel(row.original.event, row.original.entity_label) ?? "—"}</span>
      ),
    },
    {
      id: "order",
      header: "الطلب",
      enableSorting: false,
      cell: ({ row }) =>
        row.original.order_number ? (
          <Link
            to={`/logs/order?order=${encodeURIComponent(row.original.order_number)}`}
            className="font-mono text-primary hover:underline"
            dir="ltr"
            onClick={(e) => e.stopPropagation()}
          >
            #{row.original.order_number}
          </Link>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "details",
      header: "التفاصيل",
      enableSorting: false,
      meta: { hideOnMobile: true },
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {restaurantEventReason(row.original.event, row.original.details) ?? "—"}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          title="سجل المطاعم"
          subtitle="قرارات المطاعم في الطلبات وتعديلاتها على المنيو والأسعار وساعات العمل والبيانات"
        />

        <div className="flex flex-wrap items-end gap-3">
          <DateRangeFilter from={from} to={to} onChange={update} />
          <EntityPicker
            label="المطعم"
            allLabel="كل المطاعم"
            searchPlaceholder="بحث عن مطعم"
            value={restaurant}
            options={(restaurantsQuery.data ?? []).map((r) => ({ id: r.id, name: r.restaurantName }))}
            onChange={(id) => update({ restaurant: id || "" })}
          />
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
              initialPageSize={LOG_PAGE_SIZE}
              onRowClick={setSelected}
              getRowLabel={(row) => `عرض تفاصيل: ${restaurantEventLabel(row.event)}`}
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
