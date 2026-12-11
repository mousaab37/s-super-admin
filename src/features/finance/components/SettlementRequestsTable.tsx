import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { ConfirmDialog } from "../../../components/shared/ConfirmDialog";
import { DataTable } from "../../../components/shared/DataTable";
import { ErrorState } from "../../../components/shared/EmptyState";
import { Tabs, TabsList, TabsTrigger } from "../../../components/ui/tabs";
import { formatCurrency, formatDate } from "../../../lib/utils";
import { useReviewSettlement, useSettlements } from "../hooks/useLedger";
import {
  ACCOUNT_TYPE_LABELS_AR,
  SETTLEMENT_STATUS_LABELS_AR,
  SETTLEMENT_STATUS_VARIANT,
  settlementMethodLabel,
} from "../ledgerLabels";
import { RejectSettlementDialog } from "./RejectSettlementDialog";
import type { SettlementRow, SettlementStatus } from "../types";

type TabValue = "pending" | "all";

const approveMessage = (row: SettlementRow): string => {
  const amount = formatCurrency(row.amount);
  const base =
    row.direction === "to_platform"
      ? `سيُضاف ${amount} لرصيد ${row.account_name}`
      : `سيُخصم ${amount} من رصيد ${row.account_name}`;
  return `${base}. وإن بقي فرق أقل من 10 ل.س يُشطب ويصبح الرصيد صفراً.`;
};

export const SettlementRequestsTable: React.FC = () => {
  const [tab, setTab] = useState<TabValue>("pending");
  const filter = tab === "pending" ? { status: "pending" as SettlementStatus } : {};
  const { data, isLoading, isError, error, refetch } = useSettlements(filter);
  const review = useReviewSettlement();
  const [approving, setApproving] = useState<SettlementRow | null>(null);
  const [rejecting, setRejecting] = useState<SettlementRow | null>(null);

  const handleApprove = () => {
    if (!approving || review.isPending) return;
    review.mutate(
      { settlementId: approving.id, approve: true },
      {
        onSuccess: () => {
          toast.success("تم تأكيد التسوية");
          setApproving(null);
        },
        onError: (err) => {
          toast.error(err.message);
          setApproving(null);
        },
      }
    );
  };

  const columns = useMemo<ColumnDef<SettlementRow>[]>(
    () => [
      {
        accessorKey: "account_name",
        header: "الطرف",
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium text-foreground">{row.original.account_name}</span>
            <span className="text-xs text-muted-foreground">
              {ACCOUNT_TYPE_LABELS_AR[row.original.account_type]}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "amount",
        header: "المبلغ",
        cell: ({ row }) => (
          <span className="tabular-nums font-medium">{formatCurrency(row.original.amount)}</span>
        ),
      },
      {
        accessorKey: "method",
        header: "الطريقة",
        cell: ({ row }) => settlementMethodLabel(row.original.method),
      },
      {
        accessorKey: "reference",
        header: "رقم الحوالة",
        cell: ({ row }) => (
          <span dir="ltr" className="text-sm">
            {row.original.reference}
          </span>
        ),
      },
      {
        accessorKey: "note",
        header: "الملاحظة",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">{row.original.note ?? "—"}</span>
        ),
      },
      {
        accessorKey: "submitted_by_name",
        header: "أرسله",
        cell: ({ row }) => row.original.submitted_by_name ?? "—",
      },
      {
        accessorKey: "submitted_at",
        header: "التاريخ",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">{formatDate(row.original.submitted_at)}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "الحالة",
        cell: ({ row }) => (
          <Badge variant={SETTLEMENT_STATUS_VARIANT[row.original.status]}>
            {SETTLEMENT_STATUS_LABELS_AR[row.original.status]}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "الإجراء",
        enableSorting: false,
        cell: ({ row }) => {
          const s = row.original;
          if (s.status === "pending") {
            return (
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" onClick={() => setApproving(s)}>
                  تأكيد
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setRejecting(s)}>
                  رفض
                </Button>
              </div>
            );
          }
          return (
            <div className="flex flex-col text-xs text-muted-foreground">
              <span>
                {s.reviewed_by_name ?? "—"}
                {s.reviewed_at ? ` · ${formatDate(s.reviewed_at)}` : ""}
              </span>
              {s.status === "rejected" && s.review_reason && <span>السبب: {s.review_reason}</span>}
            </div>
          );
        },
      },
    ],
    []
  );

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(v) => setTab(v as TabValue)}>
        <TabsList>
          <TabsTrigger value="pending">بانتظار المراجعة</TabsTrigger>
          <TabsTrigger value="all">الكل</TabsTrigger>
        </TabsList>
      </Tabs>

      {isError ? (
        <ErrorState
          title="تعذّر تحميل طلبات التسوية"
          description={error instanceof Error ? error.message : undefined}
          retryLabel="إعادة المحاولة"
          onRetry={() => refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={data ?? []}
          isLoading={isLoading}
          searchColumnKey="account_name"
          searchPlaceholder="ابحث باسم الطرف..."
          emptyTitle={tab === "pending" ? "لا توجد طلبات بانتظار المراجعة" : "لا توجد تسويات"}
        />
      )}

      <ConfirmDialog
        open={Boolean(approving)}
        onClose={() => setApproving(null)}
        variant="default"
        title="تأكيد التسوية"
        description={approving ? approveMessage(approving) : ""}
        confirmLabel="تأكيد"
        cancelLabel="إلغاء"
        isLoading={review.isPending}
        onConfirm={handleApprove}
      />
      <RejectSettlementDialog settlement={rejecting} onClose={() => setRejecting(null)} />
    </div>
  );
};
