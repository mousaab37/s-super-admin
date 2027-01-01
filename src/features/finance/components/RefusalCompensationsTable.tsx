import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import { ConfirmDialog } from "../../../components/shared/ConfirmDialog";
import { DataTable } from "../../../components/shared/DataTable";
import { ErrorState } from "../../../components/shared/EmptyState";
import { ReasonDialog } from "../../../components/shared/ReasonDialog";
import { useCan } from "../../../lib/roles";
import { formatCurrency, formatDate } from "../../../lib/utils";
import { usePendingRefusals, useReviewRefusal } from "../hooks/useLedger";
import type { RefusalRow } from "../types";

/** بلاغات الكباتن عن رفض الزبون: لا يُضاف التعويض إلى رصيد الكابتن قبل الموافقة. */
export const RefusalCompensationsTable: React.FC = () => {
  const canManage = useCan("finance.manage");
  const { data, isLoading, isError, error, refetch } = usePendingRefusals();
  const review = useReviewRefusal();
  const [approving, setApproving] = useState<RefusalRow | null>(null);
  const [rejecting, setRejecting] = useState<RefusalRow | null>(null);

  const handleApprove = () => {
    if (!approving || review.isPending) return;
    review.mutate(
      { orderId: approving.id, approve: true },
      {
        onSuccess: () => toast.success("أُضيف التعويض إلى رصيد الكابتن"),
        onError: (err) => toast.error(err.message),
        onSettled: () => setApproving(null),
      }
    );
  };

  const columns = useMemo<ColumnDef<RefusalRow>[]>(
    () => [
      {
        accessorKey: "order_number",
        header: "رقم الطلب",
        cell: ({ row }) => (
          <span dir="ltr" className="font-medium tabular-nums">
            #{row.original.order_number}
          </span>
        ),
      },
      {
        accessorKey: "driver_name",
        header: "الكابتن",
        cell: ({ row }) => (
          <div>
            <p>{row.original.driver_name}</p>
            <p className="text-xs text-muted-foreground">
              <bdi dir="ltr">{row.original.driver_phone ?? "—"}</bdi>
            </p>
          </div>
        ),
      },
      {
        accessorKey: "amount",
        header: "التعويض",
        cell: ({ row }) => (
          <div>
            <p className="font-medium tabular-nums">{formatCurrency(row.original.amount)}</p>
            <p className="text-xs text-muted-foreground">
              دفع للمطعم {formatCurrency(row.original.pickup_payment)} + مستحقه {formatCurrency(row.original.driver_payout)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "reason",
        header: "سبب الرفض",
        enableSorting: false,
        cell: ({ row }) => row.original.reason ?? "—",
      },
      {
        accessorKey: "reported_at",
        header: "وقت البلاغ",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">{formatDate(row.original.reported_at)}</span>
        ),
      },
      {
        id: "actions",
        header: "الإجراء",
        enableSorting: false,
        cell: ({ row }) =>
          canManage && (
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" onClick={() => setApproving(row.original)}>
                موافقة
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setRejecting(row.original)}>
                رفض
              </Button>
            </div>
          ),
      },
    ],
    [canManage]
  );

  return (
    <>
      {isError ? (
        <ErrorState
          title="تعذّر تحميل تعويضات الرفض"
          description={error instanceof Error ? error.message : undefined}
          retryLabel="إعادة المحاولة"
          onRetry={() => refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={data ?? []}
          isLoading={isLoading}
          searchColumnKey="driver_name"
          searchPlaceholder="ابحث باسم الكابتن..."
          emptyTitle="لا توجد تعويضات بانتظار المراجعة"
        />
      )}

      <ConfirmDialog
        open={Boolean(approving)}
        onClose={() => setApproving(null)}
        variant="default"
        title="الموافقة على التعويض"
        description={
          approving
            ? `سيُضاف ${formatCurrency(approving.amount)} إلى رصيد ${approving.driver_name} عن الطلب ${approving.order_number}. لا يمكن التراجع.`
            : ""
        }
        confirmLabel="موافقة"
        cancelLabel="إلغاء"
        isLoading={review.isPending}
        onConfirm={handleApprove}
      />
      <ReasonDialog
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title="رفض التعويض"
        description={
          rejecting
            ? `لن يُضاف أي مبلغ إلى رصيد ${rejecting.driver_name} عن الطلب ${rejecting.order_number}. لا يمكن التراجع.`
            : ""
        }
        confirmLabel="رفض التعويض"
        isPending={review.isPending}
        onSubmit={async (reason) => {
          if (!rejecting) return null;
          try {
            await review.mutateAsync({ orderId: rejecting.id, approve: false, reason });
            toast.success("رُفض التعويض");
            setRejecting(null);
            return null;
          } catch (err) {
            return err instanceof Error ? err.message : "تعذّرت العملية، حاول مرة أخرى";
          }
        }}
      />
    </>
  );
};
