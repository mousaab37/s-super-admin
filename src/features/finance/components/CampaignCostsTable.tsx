import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../../../components/shared/DataTable";
import { ErrorState } from "../../../components/shared/EmptyState";
import { Badge } from "../../../components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { Label } from "../../../components/ui/label";
import { Switch } from "../../../components/ui/switch";
import { formatCurrency, formatCurrencyExact } from "../../../lib/utils";
import { FunderBadge } from "../../promotions/components/FunderBadge";
import { FunderFilter, type FunderFilterValue } from "../../promotions/components/FunderFilter";
import { useCampaignCosts } from "../hooks/useLedger";
import type { CampaignCostRow, CampaignSource, ProfitRange } from "../types";

interface CampaignCostsTableProps {
  range: ProfitRange;
}

const SOURCE_LABELS_AR: Record<CampaignSource, string> = {
  COUPON: "كوبون",
  OFFER: "عرض صنف",
  PLATFORM_OFFER: "عرض منصة",
  DELIVERY_OFFER: "عرض توصيل",
};

const columns: ColumnDef<CampaignCostRow>[] = [
  {
    accessorKey: "title",
    header: "الحملة",
    cell: ({ row }) => (
      <div className="flex flex-col items-start gap-1">
        <span className="font-medium text-foreground">{row.original.title}</span>
        <Badge variant="outline">{SOURCE_LABELS_AR[row.original.source]}</Badge>
      </div>
    ),
  },
  {
    accessorKey: "funder",
    header: "الجهة",
    cell: ({ row }) => <FunderBadge funder={row.original.funder} />,
  },
  {
    accessorKey: "scope",
    header: "النطاق",
    enableSorting: false,
    cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.scope}</span>,
  },
  {
    accessorKey: "is_active",
    header: "الحالة",
    cell: ({ row }) =>
      row.original.is_active ? <Badge variant="success">فعّالة</Badge> : <Badge variant="secondary">موقوفة</Badge>,
  },
  {
    accessorKey: "orders_count",
    header: "الطلبات",
    cell: ({ row }) => <span className="tabular-nums">{row.original.orders_count}</span>,
  },
  {
    accessorKey: "discount_amount",
    header: "الخصم",
    cell: ({ row }) => <span className="tabular-nums">{formatCurrencyExact(row.original.discount_amount)}</span>,
  },
  {
    accessorKey: "free_delivery_cost",
    header: "التوصيل المجاني",
    cell: ({ row }) => (
      <span className="tabular-nums">{formatCurrencyExact(row.original.free_delivery_cost)}</span>
    ),
  },
  {
    accessorKey: "total_cost",
    header: "التكلفة الكلية",
    cell: ({ row }) => (
      <span className="font-semibold tabular-nums text-foreground">
        {formatCurrencyExact(row.original.total_cost)}
      </span>
    ),
  },
  {
    accessorKey: "budget_amount",
    header: "الميزانية",
    enableSorting: false,
    cell: ({ row }) =>
      row.original.budget_amount === null ? (
        <span className="text-muted-foreground">—</span>
      ) : (
        <span className="text-xs tabular-nums">
          {formatCurrency(row.original.spent_amount)} / {formatCurrency(row.original.budget_amount)}
        </span>
      ),
  },
];

export const CampaignCostsTable: React.FC<CampaignCostsTableProps> = ({ range }) => {
  const { data, isLoading, isError, error, refetch } = useCampaignCosts(range);
  const [funder, setFunder] = useState<FunderFilterValue>("platform");
  const [hideUnused, setHideUnused] = useState(false);

  const visible = useMemo(
    () =>
      (data ?? []).filter(
        (row) => (funder === "all" || row.funder === funder) && (!hideUnused || row.orders_count > 0),
      ),
    [data, funder, hideUnused],
  );

  return (
    <Card className="border bg-card">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle className="text-sm font-semibold">تكلفة الحملات</CardTitle>
        <p className="text-xs text-muted-foreground">
          تكلفة حملات المطاعم يتحمّلها المطعم لا المنصة، وتظهر هنا للاطلاع فقط.
        </p>
      </CardHeader>
      <CardContent className="p-4">
        {isError ? (
          <ErrorState
            title="تعذّر تحميل تكلفة الحملات"
            description={error instanceof Error ? error.message : undefined}
            retryLabel="إعادة المحاولة"
            onRetry={() => refetch()}
          />
        ) : (
          <DataTable
            columns={columns}
            data={visible}
            isLoading={isLoading}
            searchColumnKey="title"
            searchPlaceholder="ابحث باسم الحملة..."
            emptyTitle="لا حملات مطابقة"
            getRowLabel={(row) => row.title}
            toolbarExtra={
              <div className="flex flex-wrap items-center gap-3">
                <FunderFilter value={funder} onChange={setFunder} noun="حملات" />
                <div className="flex items-center gap-2">
                  <Switch id="hide-unused-campaigns" checked={hideUnused} onCheckedChange={setHideUnused} />
                  <Label htmlFor="hide-unused-campaigns" className="text-xs">
                    إخفاء الحملات بلا طلبات
                  </Label>
                </div>
              </div>
            }
          />
        )}
      </CardContent>
    </Card>
  );
};
