import { DEFAULT_RPC_ERROR } from "../../../lib/http/rpcErrorMap";
import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { DataTable } from "../../../components/shared/DataTable";
import { ErrorState } from "../../../components/shared/EmptyState";
import { ReasonDialog } from "../../../components/shared/ReasonDialog";
import { formatDate } from "../../../lib/utils";
import { useRefusalCustomers, useUnblockCustomer } from "../hooks/useRefusals";
import type { RefusalCustomer } from "../types";

export const RefusalCustomersTable: React.FC = () => {
  const { data, isLoading, isError, error, refetch } = useRefusalCustomers();
  const unblock = useUnblockCustomer();
  const [target, setTarget] = useState<RefusalCustomer | null>(null);

  const handleUnblock = async (reason: string): Promise<string | null> => {
    if (!target) return null;
    try {
      await unblock.mutateAsync({ userId: target.user_id, reason });
      toast.success("تم رفع المنع");
      setTarget(null);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : DEFAULT_RPC_ERROR;
    }
  };

  const columns = useMemo<ColumnDef<RefusalCustomer>[]>(
    () => [
      {
        accessorKey: "full_name",
        header: "الزبون",
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium text-foreground">{row.original.full_name ?? "—"}</span>
            <span dir="ltr" className="text-xs text-muted-foreground text-end">
              {row.original.phone ?? "—"}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "delivery_refusals",
        header: "عدد الرفضات",
        cell: ({ row }) => <span className="tabular-nums">{row.original.delivery_refusals}</span>,
      },
      {
        id: "status",
        header: "الحالة",
        enableSorting: false,
        cell: ({ row }) => {
          const c = row.original;
          if (!c.ordering_blocked_at) return <Badge variant="warning">تحذير</Badge>;
          return (
            <div className="flex flex-col items-start gap-1">
              <Badge variant="destructive">ممنوع</Badge>
              <span className="text-xs text-muted-foreground">{formatDate(c.ordering_blocked_at)}</span>
              {c.ordering_block_reason && (
                <span className="text-xs text-muted-foreground">{c.ordering_block_reason}</span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "last_refusal_at",
        header: "آخر رفض",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.last_refusal_at ? formatDate(row.original.last_refusal_at) : "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "الإجراء",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.ordering_blocked_at ? (
            <Button type="button" size="sm" variant="outline" onClick={() => setTarget(row.original)}>
              رفع المنع
            </Button>
          ) : null,
      },
    ],
    []
  );

  if (isError) {
    return (
      <ErrorState
        title="تعذّر تحميل الزبائن"
        description={error instanceof Error ? error.message : undefined}
        retryLabel="إعادة المحاولة"
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <>
      <DataTable
        columns={columns}
        data={data ?? []}
        isLoading={isLoading}
        searchColumnKey="full_name"
        searchPlaceholder="ابحث باسم الزبون..."
        emptyTitle="لا يوجد زبائن لهم رفضات"
        emptyDescription="يظهر هنا الزبون عند أول رفض للاستلام."
      />
      <ReasonDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title="رفع المنع عن الزبون"
        description={
          target
            ? `سيُصفَّر عدّاد رفضات ${target.full_name ?? "الزبون"} ويستطيع الطلب من جديد.`
            : ""
        }
        confirmLabel="رفع المنع"
        variant="default"
        isPending={unblock.isPending}
        onSubmit={handleUnblock}
      />
    </>
  );
};
