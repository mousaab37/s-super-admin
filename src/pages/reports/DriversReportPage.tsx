import React from "react";
import { Badge } from "../../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { LogPager } from "../../features/audit/components/LogFilters";
import { BalanceBadge } from "../../features/finance/components/BalanceBadge";
import { useDriversReport, type DriversSort } from "../../features/reports/api/reportsApi";
import { ReportShell } from "../../features/reports/components/ReportShell";
import { SortableHeader } from "../../features/reports/components/SortableHeader";
import { useReportParams } from "../../features/reports/hooks/useReportParams";
import { hasPermission } from "../../lib/roles";
import { formatCurrency } from "../../lib/utils";
import { useAuthStore } from "../../store/authStore";

const SORTS = ["orders", "earnings", "fees", "commission", "balance"] as const;

export const DriversReportPage: React.FC = () => {
  const { user } = useAuthStore();
  const canFinance = hasPermission(user, "finance.view");
  const p = useReportParams<DriversSort>(SORTS, "orders");
  const q = useDriversReport(p.range, p.sort, p.search, p.page, p.complete);
  const rows = q.data?.rows ?? [];

  return (
    <ReportShell
      title="تقرير الكباتن"
      selection={p.selection}
      onSelectionChange={p.setSelection}
      search={{ value: p.searchInput, onChange: p.setSearchInput, placeholder: "بحث بالاسم أو الهاتف..." }}
      complete={p.complete}
      isLoading={q.isLoading}
      isError={q.isError}
      error={q.error}
      isFetching={q.isFetching}
      isEmpty={rows.length === 0}
      onRefetch={() => q.refetch()}
    >
      <div className="space-y-3">
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>الكابتن</TableHead>
                <SortableHeader label="الطلبات الموصلة" sortKey="orders" current={p.sort} onSort={p.setSort} />
                <SortableHeader label="رسوم التوصيل" sortKey="fees" current={p.sort} onSort={p.setSort} />
                <SortableHeader label="أجر الكابتن" sortKey="earnings" current={p.sort} onSort={p.setSort} />
                {canFinance && (
                  <>
                    <SortableHeader label="حصة المنصة" sortKey="commission" current={p.sort} onSort={p.setSort} />
                    <SortableHeader label="صافي المستحقات (الآن)" sortKey="balance" current={p.sort} onSort={p.setSort} />
                  </>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.driverId}>
                  <TableCell className="font-mono text-muted-foreground">{r.rank}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{r.fullName || "—"}</span>
                      {!r.isActive && <Badge variant="secondary">موقوف</Badge>}
                    </div>
                    <div dir="ltr" className="text-xs text-muted-foreground text-end">{r.phone}</div>
                  </TableCell>
                  <TableCell className="tabular-nums">{r.deliveredOrders}</TableCell>
                  <TableCell className="tabular-nums">{formatCurrency(r.deliveryFees)}</TableCell>
                  <TableCell className="tabular-nums">{formatCurrency(r.driverEarnings)}</TableCell>
                  {canFinance && (
                    <>
                      <TableCell className="tabular-nums">
                        {r.platformCommission === null ? "—" : formatCurrency(r.platformCommission)}
                      </TableCell>
                      <TableCell>
                        {r.balance === null ? (
                          "—"
                        ) : (
                          <BalanceBadge amount={r.balance} formattedAbs={formatCurrency(Math.abs(r.balance))} />
                        )}
                      </TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <LogPager total={q.data?.total ?? 0} page={p.page} isFetching={q.isFetching} onPage={p.setPage} />
      </div>
    </ReportShell>
  );
};
