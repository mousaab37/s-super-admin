import React from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { LogPager } from "../../features/audit/components/LogFilters";
import { useCustomersReport, type CustomersSort } from "../../features/reports/api/reportsApi";
import { ReportShell } from "../../features/reports/components/ReportShell";
import { SortableHeader } from "../../features/reports/components/SortableHeader";
import { useReportParams } from "../../features/reports/hooks/useReportParams";
import { formatCurrency, formatDamascusDate } from "../../lib/utils";

const SORTS = ["orders", "total", "avg", "last"] as const;

export const CustomersReportPage: React.FC = () => {
  const p = useReportParams<CustomersSort>(SORTS, "orders");
  const q = useCustomersReport(p.range, p.sort, p.search, p.page, p.complete);
  const rows = q.data?.rows ?? [];

  return (
    <ReportShell
      title="تقرير العملاء"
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
                <TableHead>الزبون</TableHead>
                <SortableHeader label="الطلبات المسلَّمة" sortKey="orders" current={p.sort} onSort={p.setSort} />
                <SortableHeader label="الإجمالي" sortKey="total" current={p.sort} onSort={p.setSort} />
                <SortableHeader label="متوسط الطلب" sortKey="avg" current={p.sort} onSort={p.setSort} />
                <SortableHeader label="آخر طلب" sortKey="last" current={p.sort} onSort={p.setSort} />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.customerId}>
                  <TableCell className="font-mono text-muted-foreground">{r.rank}</TableCell>
                  <TableCell>
                    <div className="font-medium">{r.fullName || "—"}</div>
                    <div dir="ltr" className="text-xs text-muted-foreground text-end">{r.phone}</div>
                  </TableCell>
                  <TableCell className="tabular-nums">{r.deliveredOrders}</TableCell>
                  <TableCell className="tabular-nums">{formatCurrency(r.totalSpent)}</TableCell>
                  <TableCell className="tabular-nums">{r.avgOrder === null ? "—" : formatCurrency(r.avgOrder)}</TableCell>
                  <TableCell className="text-xs">{r.lastOrderAt ? formatDamascusDate(r.lastOrderAt) : "—"}</TableCell>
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
