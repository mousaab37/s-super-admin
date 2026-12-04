import React, { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { ErrorState } from "../components/shared/EmptyState";
import { formatDate } from "../lib/utils";
import { driversApi } from "../features/drivers/api/driversApi";
import { useDriverLog } from "../features/audit/hooks/useAudit";
import { driverEventLabel, driverEventReason } from "../features/audit/actionLabels";
import type { DriverLogEntry } from "../features/audit/types";
import {
  DateRangeFilter,
  EntityPicker,
  LOG_PAGE_SIZE,
  LogPager,
  isDateOnly,
  toIsoRange,
} from "../features/audit/components/LogFilters";

export const DriverLogPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  const from = isDateOnly(fromParam) ? fromParam : "";
  const to = isDateOnly(toParam) ? toParam : "";
  const driver = searchParams.get("driver") ?? "";
  const [page, setPage] = useState(0);

  const driversQuery = useQuery({
    queryKey: ["audit", "driver-options"],
    queryFn: () => driversApi.getDrivers(),
    staleTime: 60_000,
  });

  const { data, isLoading, isError, error, refetch, isFetching } = useDriverLog({
    driver,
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

  const columns: ColumnDef<DriverLogEntry>[] = [
    {
      id: "time",
      header: "الوقت",
      enableSorting: false,
      cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.at)}</span>,
    },
    {
      id: "driver",
      header: "الكابتن",
      enableSorting: false,
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.driver_name ?? "—"}</span>,
    },
    {
      id: "event",
      header: "الحدث",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{driverEventLabel(row.original.event, row.original.details)}</span>,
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
        <span className="text-sm text-muted-foreground">{driverEventReason(row.original.details) ?? "—"}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="سجل الكباتن" subtitle="كل ما فعله الكباتن أو حدث لهم مع الطلبات" />

      <div className="flex flex-wrap items-end gap-3">
        <DateRangeFilter from={from} to={to} onChange={update} />
        <EntityPicker
          label="الكابتن"
          allLabel="كل الكباتن"
          searchPlaceholder="بحث عن كابتن"
          value={driver}
          options={(driversQuery.data ?? []).map((d) => ({ id: d.id, name: d.fullName }))}
          onChange={(id) => update({ driver: id || "" })}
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
            emptyTitle="لا توجد سجلات"
            emptyDescription="لا نتائج مطابقة للفلاتر الحالية."
          />
          <LogPager total={data?.total ?? 0} page={page} isFetching={isFetching} onPage={setPage} />
        </>
      )}
    </div>
  );
};
