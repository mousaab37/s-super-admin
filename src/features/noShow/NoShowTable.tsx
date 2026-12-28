import React, { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { DataTable } from "../../components/shared/DataTable";
import { ErrorState } from "../../components/shared/EmptyState";
import { FilterBar } from "../../components/shared/FilterBar";
import { ReasonDialog } from "../../components/shared/ReasonDialog";
import { Button } from "../../components/ui/button";
import { DEFAULT_RPC_ERROR } from "../../lib/http/rpcErrorMap";
import { isSuperAdmin, useCan } from "../../lib/roles";
import { formatCurrency, formatDate } from "../../lib/utils";
import { useAuthStore } from "../../store/authStore";
import { customerKeys } from "../customers/queryKeys";
import { AdjustmentDialog } from "../finance/components/AdjustmentDialog";
import { ledgerApi } from "../finance/api/ledgerApi";
import { ledgerKeys } from "../finance/queryKeys";
import { ALREADY_CONFIRMED_MESSAGE } from "../orders/api/errors";
import { ordersApi } from "../orders/api/ordersApi";
import { ordersKeys } from "../orders/queryKeys";
import { failureReasonLabel } from "../orders/statusLabels";
import { refusalKeys } from "../users/queryKeys";
import { noShowApi, type NoShowFilter, type NoShowRow } from "./noShowApi";
import { confirmNoShowText, endsWithOrderNumber } from "./noShowText";

const PAGE_SIZE = 50;
const noShowKey = ["no-show"] as const;

const FILTERS: { id: NoShowFilter; label: string }[] = [
  { id: "pending", label: "بانتظار المراجعة" },
  { id: "confirmed", label: "مؤكَّدة" },
];

const RestaurantRate: React.FC<{ restaurantId: string }> = ({ restaurantId }) => {
  const { data } = useQuery({
    queryKey: [...noShowKey, "rate", restaurantId],
    queryFn: () => noShowApi.restaurantRate(restaurantId),
  });
  return (
    <p className="text-xs text-muted-foreground" title="عدم الحضور من طلبات الاستلام في آخر 30 يوماً">
      {data ? `${data.noShows} من ${data.total}` : "—"}
    </p>
  );
};

/** القيود اليدوية السابقة لهذا الطلب: الخادم لا يمنع قيداً ثانياً */
const PreviousAdjustments: React.FC<{ row: NoShowRow }> = ({ row }) => {
  const params = { accountType: "restaurant" as const, accountId: row.restaurant_id };
  const { data, isLoading, isError } = useQuery({
    queryKey: ledgerKeys.statement(params),
    queryFn: () => ledgerApi.getLedgerStatement(params),
    staleTime: 0,
  });
  if (isLoading) return <p className="text-xs text-muted-foreground">جارٍ فحص القيود السابقة...</p>;
  if (isError) {
    return <p role="alert" className="text-sm text-destructive">تعذّر فحص القيود السابقة. راجع كشف المطعم قبل الإضافة.</p>;
  }
  const previous = (data ?? []).filter((e) => e.kind === "adjustment" && endsWithOrderNumber(e.note, row.order_number));
  if (previous.length === 0) return null;
  return (
    <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm space-y-1">
      <p className="font-semibold text-destructive">توجد قيود يدوية سابقة لهذا الطلب:</p>
      {previous.map((e) => (
        <p key={e.row_key}>
          {formatCurrency(e.net_amount)} · {formatDate(e.occurred_at)} · {e.note}
        </p>
      ))}
    </div>
  );
};

type Action = { kind: "confirm" | "correct" | "compensate"; row: NoShowRow };

export const NoShowTable: React.FC = () => {
  const canConfirm = useCan("customers.toggle_active");
  const canCompensate = useCan("finance.manage");
  const canCorrect = useAuthStore((s) => isSuperAdmin(s.user));
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<NoShowFilter>("pending");
  const [page, setPage] = useState(0);
  const [action, setAction] = useState<Action | null>(null);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: [...noShowKey, "list", filter, page],
    queryFn: () => noShowApi.list(filter, page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
  const limitQuery = useQuery({
    queryKey: [...noShowKey, "limit"],
    queryFn: () => noShowApi.refusalLimit(),
    staleTime: 0,
  });

  const refresh = () => {
    for (const queryKey of [noShowKey, ordersKeys.all, ledgerKeys.all, customerKeys.all, refusalKeys.all]) {
      queryClient.invalidateQueries({ queryKey });
    }
  };

  const confirm = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => noShowApi.confirm(id, reason),
    onSettled: refresh,
  });
  const correct = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      ordersApi.updateOrderStatus({ order_id: id, next_status: "delivered", reason, is_force_override: true }),
    onSettled: refresh,
  });

  const submit = async (reason: string): Promise<string | null> => {
    if (!action) return null;
    const isConfirm = action.kind === "confirm";
    try {
      await (isConfirm ? confirm : correct).mutateAsync({ id: action.row.id, reason });
      toast.success(isConfirm ? "تم تأكيد عدم الحضور" : "سُجّل الطلب مسلَّماً");
      setAction(null);
      return null;
    } catch (err) {
      const message = err instanceof Error ? err.message : DEFAULT_RPC_ERROR;
      if (message === ALREADY_CONFIRMED_MESSAGE) {
        toast.info(message);
        setAction(null);
        return null;
      }
      return message;
    }
  };

  const columns: ColumnDef<NoShowRow>[] = [
    {
      id: "order",
      header: "رقم الطلب",
      enableSorting: false,
      cell: ({ row }) => (
        <span dir="ltr" className="font-medium tabular-nums">
          #{row.original.order_number}
        </span>
      ),
    },
    {
      id: "restaurant",
      header: "المطعم",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p>{row.original.restaurant_name}</p>
          <RestaurantRate restaurantId={row.original.restaurant_id} />
        </div>
      ),
    },
    {
      id: "customer",
      header: "الزبون",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p>{row.original.customer_name ?? "—"}</p>
          <p className="text-xs text-muted-foreground">
            <bdi dir="ltr">{row.original.customer_phone ?? "—"}</bdi>
          </p>
        </div>
      ),
    },
    {
      id: "amount",
      header: "المبلغ",
      enableSorting: false,
      cell: ({ row }) => <span className="whitespace-nowrap">{formatCurrency(row.original.total_amount)}</span>,
    },
    {
      id: "ready",
      header: "وقت الجاهزية",
      enableSorting: false,
      cell: ({ row }) => (row.original.ready_at ? formatDate(row.original.ready_at) : "—"),
    },
    {
      id: "cancelled",
      header: "وقت الإلغاء",
      enableSorting: false,
      cell: ({ row }) => (row.original.cancelled_at ? formatDate(row.original.cancelled_at) : "—"),
    },
    {
      id: "reason",
      header: "السبب",
      enableSorting: false,
      cell: ({ row }) => failureReasonLabel(row.original.failure_reason),
    },
    {
      id: "refusals",
      header: "مخالفات الزبون",
      enableSorting: false,
      cell: ({ row }) => <span className="tabular-nums">{row.original.refusals ?? "—"}</span>,
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div className="flex flex-col items-stretch gap-1.5">
            {r.no_show_confirmed_at ? (
              <span className="text-xs text-muted-foreground">أُكّدت {formatDate(r.no_show_confirmed_at)}</span>
            ) : (
              canConfirm && (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={limitQuery.isFetching}
                  onClick={() => {
                    // العدد والحد قد يكونان تغيّرا منذ تحميل الجدول
                    void refetch();
                    void limitQuery.refetch();
                    setAction({ kind: "confirm", row: r });
                  }}
                >
                  تأكيد عدم الحضور
                </Button>
              )
            )}
            {canCorrect && (
              <Button size="sm" variant="outline" onClick={() => setAction({ kind: "correct", row: r })}>
                الزبون استلم فعلاً
              </Button>
            )}
            {canCompensate && (
              <Button size="sm" variant="outline" onClick={() => setAction({ kind: "compensate", row: r })}>
                تعويض المطعم
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // تأكيد آخر صف في الصفحة الأخيرة ينقصها من القائمة
  if (data && !isFetching && page >= pageCount) setPage(pageCount - 1);
  const confirmed = !!action?.row.no_show_confirmed_at;
  const compensating = action?.kind === "compensate" ? action.row : null;

  return (
    <div className="space-y-4">
      <FilterBar
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setPage(0);
        }}
        ariaLabel="حالة المراجعة"
        options={FILTERS}
      />

      {isError ? (
        <ErrorState
          title="تعذّر تحميل الطلبات"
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
            emptyTitle="لا توجد حالات"
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {total} طلب · صفحة {page + 1} من {pageCount}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page === 0 || isFetching} onClick={() => setPage((p) => p - 1)}>
                السابق
              </Button>
              <Button size="sm" variant="outline" disabled={page + 1 >= pageCount || isFetching} onClick={() => setPage((p) => p + 1)}>
                التالي
              </Button>
            </div>
          </div>
        </>
      )}

      <ReasonDialog
        open={action?.kind === "confirm"}
        onClose={() => setAction(null)}
        title="تأكيد عدم الحضور"
        description={
          action
            ? confirmNoShowText(
                (data?.rows.find((r) => r.id === action.row.id) ?? action.row).refusals,
                limitQuery.data ?? null,
              )
            : ""
        }
        confirmLabel="تأكيد"
        isPending={confirm.isPending}
        onSubmit={submit}
      />
      <ReasonDialog
        open={action?.kind === "correct"}
        onClose={() => setAction(null)}
        title="الزبون استلم فعلاً"
        description={
          "سيُسجَّل الطلب مسلَّماً، وهذا التصحيح نهائي، وستُسجَّل العمولة على المطعم." +
          (confirmed
            ? " التصحيح لا يسحب المخالفة المؤكَّدة، ورفع المنع من «الممنوعون من الطلب» يصفّر كل مخالفات الزبون."
            : "")
        }
        confirmLabel="تسجيل التسليم"
        variant="default"
        isPending={correct.isPending}
        onSubmit={submit}
      />
      {compensating && (
        <AdjustmentDialog
          open
          onClose={() => setAction(null)}
          accountType="restaurant"
          accountId={compensating.restaurant_id}
          accountName={compensating.restaurant_name}
          initialAmount={compensating.total_amount}
          initialOrderNumber={compensating.order_number}
          notice={<PreviousAdjustments row={compensating} />}
        />
      )}
    </div>
  );
};
