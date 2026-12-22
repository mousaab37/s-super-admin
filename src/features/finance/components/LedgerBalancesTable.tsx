import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "../../../components/ui/button";
import { DataTable } from "../../../components/shared/DataTable";
import { ErrorState } from "../../../components/shared/EmptyState";
import { FilterBar } from "../../../components/shared/FilterBar";
import { formatCurrency, formatDate } from "../../../lib/utils";
import { useLedgerBalances } from "../hooks/useLedger";
import { BalanceBadge } from "./BalanceBadge";
import { LedgerAccountActions } from "./LedgerAccountActions";
import { LedgerStatementSheet } from "./LedgerStatementSheet";
import type { LedgerAccountType, LedgerBalanceRow } from "../types";

type BalanceSide = "owed_to_party" | "owed_by_party" | "balanced";

const SIDE_LABELS: Record<BalanceSide, string> = {
  owed_to_party: "إله علينا",
  owed_by_party: "إلنا عليه",
  balanced: "متوازن",
};

const SIDES = Object.keys(SIDE_LABELS) as BalanceSide[];

const balanceSide = ({ balance_rounded }: LedgerBalanceRow): BalanceSide =>
  balance_rounded > 0 ? "owed_to_party" : balance_rounded < 0 ? "owed_by_party" : "balanced";

interface LedgerBalancesTableProps {
  accountType: LedgerAccountType;
}

const COPY: Record<LedgerAccountType, { account: string; search: string; empty: string }> = {
  restaurant: {
    account: "المطعم",
    search: "ابحث باسم المطعم...",
    empty: "لا توجد مطاعم مطابقة",
  },
  driver: {
    account: "الكابتن",
    search: "ابحث باسم الكابتن...",
    empty: "لا يوجد كباتن مطابقون",
  },
};

export const LedgerBalancesTable: React.FC<LedgerBalancesTableProps> = ({ accountType }) => {
  const copy = COPY[accountType];
  const { data, isLoading, isError, error, refetch } = useLedgerBalances(accountType);
  const [side, setSide] = useState<BalanceSide>("owed_to_party");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const visible = useMemo(
    () =>
      (data ?? [])
        .filter((row) => balanceSide(row) === side)
        .sort((a, b) => Math.abs(b.balance_rounded) - Math.abs(a.balance_rounded)),
    [data, side]
  );
  const total = visible.reduce((sum, row) => sum + Math.abs(row.balance_rounded), 0);
  // نبحث عن الصف في البيانات الحالية ليتحدث رصيد الرأس بعد كل عملية.
  const selected = data?.find((row) => row.account_id === selectedId) ?? null;

  const columns = useMemo<ColumnDef<LedgerBalanceRow>[]>(
    () => [
      {
        accessorKey: "account_name",
        header: copy.account,
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium text-foreground">{row.original.account_name}</span>
            {row.original.phone && (
              <span dir="ltr" className="text-xs text-muted-foreground text-end">
                {row.original.phone}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "balance_rounded",
        header: "الرصيد",
        cell: ({ row }) => (
          <BalanceBadge
            amount={row.original.balance_rounded}
            formattedAbs={formatCurrency(Math.abs(row.original.balance_rounded))}
          />
        ),
      },
      {
        accessorKey: "entries_count",
        header: "عدد القيود",
      },
      {
        accessorKey: "last_entry_at",
        header: "آخر قيد",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.last_entry_at ? formatDate(row.original.last_entry_at) : "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "الإجراء",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedId(row.original.account_id)}
            >
              كشف الحساب
            </Button>
            {/* الجدول يعيد استعمال الصف بترتيبه، والمفتاح يمنع انتقال نافذة مفتوحة إلى طرف آخر. */}
            <LedgerAccountActions
              key={row.original.account_id}
              accountType={accountType}
              account={row.original}
            />
          </div>
        ),
      },
    ],
    [copy.account, accountType]
  );

  if (isError) {
    return (
      <ErrorState
        title="تعذّر تحميل الأرصدة"
        description={error instanceof Error ? error.message : undefined}
        retryLabel="إعادة المحاولة"
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterBar<BalanceSide>
          ariaLabel="اتجاه الرصيد"
          value={side}
          onChange={setSide}
          options={SIDES.map((id) => ({
            id,
            label: SIDE_LABELS[id],
            count: data?.filter((row) => balanceSide(row) === id).length,
          }))}
        />
        {data && side !== "balanced" && (
          <p className="text-sm text-muted-foreground">
            المجموع:{" "}
            <span className="font-semibold tabular-nums text-foreground">{formatCurrency(total)}</span>
          </p>
        )}
      </div>
      <DataTable
        columns={columns}
        data={visible}
        isLoading={isLoading}
        searchColumnKey="account_name"
        searchPlaceholder={copy.search}
        emptyTitle={visible.length ? copy.empty : "لا أحد في هذا القسم حالياً"}
      />
      <LedgerStatementSheet
        accountType={accountType}
        account={selected}
        onClose={() => setSelectedId(null)}
      />
    </>
  );
};
