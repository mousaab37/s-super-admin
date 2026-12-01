import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "../../../components/ui/button";
import { DataTable } from "../../../components/shared/DataTable";
import { ErrorState } from "../../../components/shared/EmptyState";
import { formatCurrency, formatDate } from "../../../lib/utils";
import { useLedgerBalances } from "../hooks/useLedger";
import { BalanceBadge } from "./BalanceBadge";
import { LedgerAccountActions } from "./LedgerAccountActions";
import { LedgerStatementSheet } from "./LedgerStatementSheet";
import type { LedgerAccountType, LedgerBalanceRow } from "../types";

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
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
            <LedgerAccountActions accountType={accountType} account={row.original} />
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
      <DataTable
        columns={columns}
        data={data ?? []}
        isLoading={isLoading}
        searchColumnKey="account_name"
        searchPlaceholder={copy.search}
        emptyTitle={copy.empty}
      />
      <LedgerStatementSheet
        accountType={accountType}
        account={selected}
        onClose={() => setSelectedId(null)}
      />
    </>
  );
};
