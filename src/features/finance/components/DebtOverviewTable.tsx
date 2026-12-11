import { DebtBlockedBadge } from "./DebtBlockedBadge";
import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { DataTable } from "../../../components/shared/DataTable";
import { ErrorState } from "../../../components/shared/EmptyState";
import { FilterBar } from "../../../components/shared/FilterBar";
import { formatCurrency, formatDate } from "../../../lib/utils";
import { useDebtOverview } from "../hooks/useLedger";
import { ACCOUNT_TYPE_LABELS_AR } from "../ledgerLabels";
import { BalanceBadge } from "./BalanceBadge";
import { LedgerStatementSheet } from "./LedgerStatementSheet";
import { RecordSettlementDialog } from "./RecordSettlementDialog";
import type { DebtLevel, DebtOverviewRow, LedgerAccountType } from "../types";

type TypeFilter = "all" | LedgerAccountType;

const LEVEL_LABELS: Record<DebtLevel, string> = {
  over: "تجاوز السقف",
  warning: "تحذير",
};

const LEVEL_BADGE: Record<DebtLevel, "destructive" | "warning"> = {
  over: "destructive",
  warning: "warning",
};

const LEVEL_BAR: Record<DebtLevel, string> = {
  over: "bg-destructive",
  warning: "bg-warning",
};

const accountKey = (row: Pick<DebtOverviewRow, "account_type" | "account_id">) =>
  `${row.account_type}:${row.account_id}`;

/** العرض البصري فقط مقصوص عند 100%، والنص يعرض قيمة السيرفر كما هي. */
const UsageBar: React.FC<{ row: DebtOverviewRow }> = ({ row }) => (
  <div className="flex min-w-32 flex-col gap-1">
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={`h-full rounded-full ${LEVEL_BAR[row.level]}`}
        style={{ width: `${Math.min(row.usage_percent, 100)}%` }}
      />
    </div>
    <span className="text-xs tabular-nums text-muted-foreground">{row.usage_percent}%</span>
  </div>
);

export const DebtOverviewTable: React.FC = () => {
  const { data, isLoading, isError, error, refetch } = useDebtOverview();
  const [level, setLevel] = useState<DebtLevel>("over");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [statementKey, setStatementKey] = useState<string | null>(null);
  const [settleKey, setSettleKey] = useState<string | null>(null);

  const rows = useMemo(() => data ?? [], [data]);
  const byType = useMemo(
    () => rows.filter((row) => typeFilter === "all" || row.account_type === typeFilter),
    [rows, typeFilter],
  );
  const visible = useMemo(() => byType.filter((row) => row.level === level), [byType, level]);
  const statementRow = rows.find((row) => accountKey(row) === statementKey) ?? null;
  const settleRow = rows.find((row) => accountKey(row) === settleKey) ?? null;

  const columns = useMemo<ColumnDef<DebtOverviewRow>[]>(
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
        accessorKey: "debt_limit",
        header: "السقف",
        cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.debt_limit)}</span>,
      },
      {
        accessorKey: "usage_percent",
        header: "الاستهلاك",
        cell: ({ row }) => <UsageBar row={row.original} />,
      },
      {
        accessorKey: "level",
        header: "المستوى",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={LEVEL_BADGE[row.original.level]}>{LEVEL_LABELS[row.original.level]}</Badge>
            {row.original.dispatch_blocked && <DebtBlockedBadge />}
          </div>
        ),
      },
      {
        accessorKey: "level_since",
        header: "منذ",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.level_since ? formatDate(row.original.level_since) : "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "الإجراء",
        enableSorting: false,
        cell: ({ row }) => {
          const balance = row.original.balance_rounded;
          return (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStatementKey(accountKey(row.original))}
              >
                كشف الحساب
              </Button>
              <span
                title={
                  balance === 0
                    ? "الرصيد متوازن"
                    : balance < 0
                      ? "سداد الدين يُرسله المطعم أو الكابتن من تطبيقه، ويظهر في طلبات التسوية"
                      : undefined
                }
                className="inline-flex"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={balance <= 0}
                  onClick={() => setSettleKey(accountKey(row.original))}
                >
                  دفع للطرف
                </Button>
              </span>
            </div>
          );
        },
      },
    ],
    [],
  );

  if (isError) {
    return (
      <ErrorState
        title="تعذّر تحميل المتأخرين"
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
        data={visible}
        isLoading={isLoading}
        searchColumnKey="account_name"
        searchPlaceholder="ابحث باسم الطرف..."
        emptyTitle="لا أحد قرب السقف"
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <FilterBar<DebtLevel>
              ariaLabel="مستوى الدين"
              value={level}
              onChange={setLevel}
              options={[
                {
                  id: "over",
                  label: LEVEL_LABELS.over,
                  count: byType.filter((row) => row.level === "over").length,
                },
                {
                  id: "warning",
                  label: LEVEL_LABELS.warning,
                  count: byType.filter((row) => row.level === "warning").length,
                },
              ]}
            />
            <FilterBar<TypeFilter>
              ariaLabel="نوع الطرف"
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { id: "all", label: "الكل" },
                { id: "restaurant", label: "المطاعم" },
                { id: "driver", label: "الكباتن" },
              ]}
            />
          </div>
        }
      />
      {statementRow && (
        <LedgerStatementSheet
          accountType={statementRow.account_type}
          account={statementRow}
          onClose={() => setStatementKey(null)}
        />
      )}
      {settleRow && (
        <RecordSettlementDialog
          open
          onClose={() => setSettleKey(null)}
          accountType={settleRow.account_type}
          accountId={settleRow.account_id}
          accountName={settleRow.account_name}
          balanceRounded={settleRow.balance_rounded}
        />
      )}
    </>
  );
};
