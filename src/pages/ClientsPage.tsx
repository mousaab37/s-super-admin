import React, { useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Ban, ChevronLeft, ChevronRight, MapPin, MoreVertical, Search, ShieldCheck } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { ErrorState } from "../components/shared/EmptyState";
import { ReasonDialog } from "../components/shared/ReasonDialog";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../components/ui/sheet";
import { FilterBar } from "../components/shared/FilterBar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { NoShowTable } from "../features/noShow/NoShowTable";
import { DEFAULT_RPC_ERROR } from "../lib/http/rpcErrorMap";
import { useCan } from "../lib/roles";
import { formatCurrency, formatDate } from "../lib/utils";
import { useCustomerDetail, useCustomers, useSetCustomerBlocked } from "../features/customers/hooks/useCustomers";
import type { CustomerDetail, CustomerFilter, CustomerRow } from "../features/customers/types";
import { ORDER_STATUS_LABELS_AR, failureReasonLabel } from "../features/orders/statusLabels";
import type { OrderStatus } from "../features/orders/types";

const PAGE_SIZE = 50;

const FILTERS: { value: CustomerFilter; label: string }[] = [
  { value: "all", label: "الكل" },
  { value: "blocked", label: "الممنوعون من الطلب" },
  { value: "refusals", label: "لهم رفض استلام" },
];

interface BlockInfo {
  ordering_blocked_at: string | null;
  ordering_block_reason: string | null;
  ordering_blocked_by: string | null;
  blocked_by_name: string | null;
}

const blockedByLabel = (c: BlockInfo) =>
  c.ordering_blocked_by ? (c.blocked_by_name ?? "إدارة") : "تلقائي: تكرار الرفض";

const BlockInfoView: React.FC<{ c: BlockInfo }> = ({ c }) => {
  if (!c.ordering_blocked_at) return <Badge variant="success">يطلب عادياً</Badge>;
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge variant="destructive">ممنوع من الطلب</Badge>
      {c.ordering_block_reason && <span className="text-xs text-muted-foreground">{c.ordering_block_reason}</span>}
      <span className="text-xs text-muted-foreground">
        {blockedByLabel(c)} · {formatDate(c.ordering_blocked_at)}
      </span>
    </div>
  );
};

const orderStatusLabel = (status: string) => ORDER_STATUS_LABELS_AR[status as OrderStatus] ?? status;

const mapsUrl = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

const CustomerDetailBody: React.FC<{ detail: CustomerDetail }> = ({ detail }) => (
  <div className="space-y-6 mt-4">
    <section className="space-y-2 text-sm">
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">الهاتف</span>
        <span dir="ltr">{detail.phone ?? "—"}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">واتساب</span>
        <span dir="ltr">{detail.whatsapp_number ?? "—"}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">تاريخ التسجيل</span>
        <span>{formatDate(detail.created_at)}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">رفض الاستلام (الحالي)</span>
        <span className="tabular-nums">{detail.delivery_refusals}</span>
      </div>
      <div className="flex justify-between gap-4 items-start">
        <span className="text-muted-foreground">الحالة</span>
        <BlockInfoView c={detail} />
      </div>
    </section>

    <section className="space-y-2">
      <h3 className="text-sm font-semibold">العناوين</h3>
      {detail.addresses.length === 0 ? (
        <p className="text-xs text-muted-foreground">لا توجد عناوين محفوظة.</p>
      ) : (
        <ul className="space-y-2">
          {detail.addresses.map((a) => (
            <li key={a.id} className="rounded-md border border-border p-3 text-sm space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-medium">{a.label ?? "عنوان"}</span>
                {a.is_default && <Badge variant="info">افتراضي</Badge>}
              </div>
              <p className="text-muted-foreground">{[a.address, a.city].filter(Boolean).join("، ") || "—"}</p>
              {a.latitude !== null && a.longitude !== null && (
                <a
                  href={mapsUrl(a.latitude, a.longitude)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  عرض على الخريطة
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>

    <section className="space-y-2">
      <h3 className="text-sm font-semibold">آخر الطلبات</h3>
      {detail.orders.length === 0 ? (
        <p className="text-xs text-muted-foreground">لا توجد طلبات.</p>
      ) : (
        <div className="rounded-md border border-border overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th className="p-2 text-start font-medium">الرقم</th>
                <th className="p-2 text-start font-medium">التاريخ</th>
                <th className="p-2 text-start font-medium">المطعم</th>
                <th className="p-2 text-start font-medium">المبلغ</th>
                <th className="p-2 text-start font-medium">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {detail.orders.map((o) => (
                <tr key={o.id} className="border-t border-border">
                  <td className="p-2 tabular-nums">{o.order_number ?? "—"}</td>
                  <td className="p-2 whitespace-nowrap">{formatDate(o.created_at)}</td>
                  <td className="p-2">{o.restaurant_name ?? "—"}</td>
                  <td className="p-2 whitespace-nowrap">{formatCurrency(o.amount)}</td>
                  <td className="p-2">
                    <div className="flex flex-col">
                      <span>{orderStatusLabel(o.status)}</span>
                      {o.failure_reason && (
                        <span className="text-destructive">
                          {o.failure_reason === "customer_refused"
                            ? "رفض الاستلام"
                            : failureReasonLabel(o.failure_reason)}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  </div>
);

interface BlockTarget {
  id: string;
  name: string | null;
  refusals: number;
  block: boolean;
}

export const ClientsPage: React.FC = () => {
  const canToggle = useCan("customers.toggle_active");
  const canViewOrders = useCan("orders.view");
  const [searchParams, setSearchParams] = useSearchParams();
  const filterParam = searchParams.get("filter");
  const filter: CustomerFilter = filterParam === "blocked" || filterParam === "refusals" ? filterParam : "all";

  const tab = canViewOrders && searchParams.get("tab") === "no-show" ? "no-show" : "customers";

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const selectedId = searchParams.get("customer");
  const setSelectedId = (id: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (id) next.set("customer", id);
    else next.delete("customer");
    setSearchParams(next, { replace: true });
  };
  const [target, setTarget] = useState<BlockTarget | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch, isFetching } = useCustomers({
    search,
    filter,
    page,
    pageSize: PAGE_SIZE,
  });
  const detailQuery = useCustomerDetail(selectedId);
  const setBlocked = useSetCustomerBlocked();

  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const changeFilter = (value: CustomerFilter) => {
    setPage(0);
    setSearchParams(value === "all" ? {} : { filter: value }, { replace: true });
  };

  const handleSubmit = async (reason: string): Promise<string | null> => {
    if (!target) return null;
    try {
      await setBlocked.mutateAsync({ id: target.id, reason, block: target.block });
      toast.success(target.block ? "تم منع الزبون من الطلب" : "تم رفع المنع");
      setTarget(null);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : DEFAULT_RPC_ERROR;
    }
  };

  const columns = useMemo<ColumnDef<CustomerRow>[]>(
    () => [
      {
        accessorKey: "full_name",
        header: "الزبون",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">{row.original.full_name ?? "—"}</p>
            <p className="text-xs text-muted-foreground">
              <bdi dir="ltr">{row.original.phone ?? "—"}</bdi>
            </p>
          </div>
        ),
      },
      {
        id: "orders",
        header: "طلبات مسلَّمة",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="tabular-nums" title={`${row.original.delivered_count} مسلَّم من ${row.original.orders_count} طلب`}>
            {row.original.delivered_count}
          </span>
        ),
      },
      {
        accessorKey: "delivered_total",
        header: "مجموع المسلَّم",
        cell: ({ row }) => <span className="whitespace-nowrap">{formatCurrency(row.original.delivered_total)}</span>,
      },
      {
        id: "status",
        header: "الحالة",
        enableSorting: false,
        cell: ({ row }) => <BlockInfoView c={row.original} />,
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          if (!canToggle) return null;
          const c = row.original;
          const blocked = Boolean(c.ordering_blocked_at);
          return (
            <div onClick={(e) => e.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" aria-label="إجراءات">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() =>
                      setTarget({ id: c.id, name: c.full_name, refusals: c.delivery_refusals, block: !blocked })
                    }
                  >
                    {blocked ? "رفع المنع" : "منع من الطلب"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [canToggle]
  );

  const detail = detailQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader title="العملاء" />

      <Tabs value={tab} onValueChange={(v) => setSearchParams(v === "no-show" ? { tab: v } : {}, { replace: true })}>
        {canViewOrders && (
          <TabsList>
            <TabsTrigger value="customers">الزبائن</TabsTrigger>
            <TabsTrigger value="no-show">عدم الحضور</TabsTrigger>
          </TabsList>
        )}
        <TabsContent value="customers" className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="ابحث بالاسم أو الهاتف..."
                className="ps-9 pe-3 h-9"
              />
            </div>
            <FilterBar
              value={filter}
              onChange={changeFilter}
              ariaLabel="تصفية الزبائن"
              options={FILTERS.map((f) => ({ id: f.value, label: f.label }))}
            />
          </div>

          {isError ? (
            <ErrorState
              title="تعذّر تحميل الزبائن"
              description={error instanceof Error ? error.message : undefined}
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
                onRowClick={(row) => setSelectedId(row.id)}
                getRowLabel={(row) => row.full_name ?? row.phone ?? ""}
                emptyTitle="لا يوجد زبائن"
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {total} زبون · صفحة {page + 1} من {pageCount}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page === 0 || isFetching}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                    السابق
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page + 1 >= pageCount || isFetching}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    التالي
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </TabsContent>
        <TabsContent value="no-show">
          <NoShowTable />
        </TabsContent>
      </Tabs>

      <Sheet open={Boolean(selectedId)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent side="end" className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{detail?.full_name ?? "تفاصيل الزبون"}</SheetTitle>
          </SheetHeader>
          {detailQuery.isLoading && <p className="mt-6 text-sm text-muted-foreground">جارٍ التحميل...</p>}
          {detailQuery.isError && (
            <div className="mt-6">
              <ErrorState
                title="تعذّر تحميل التفاصيل"
                description={detailQuery.error instanceof Error ? detailQuery.error.message : undefined}
                retryLabel="إعادة المحاولة"
                onRetry={() => detailQuery.refetch()}
              />
            </div>
          )}
          {detail && (
            <>
              <CustomerDetailBody detail={detail} />
              {canToggle && (
                <div className="mt-6">
                  {detail.ordering_blocked_at ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setTarget({ id: detail.id, name: detail.full_name, refusals: detail.delivery_refusals, block: false })
                      }
                    >
                      <ShieldCheck className="h-4 w-4" />
                      رفع المنع
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() =>
                        setTarget({ id: detail.id, name: detail.full_name, refusals: detail.delivery_refusals, block: true })
                      }
                    >
                      <Ban className="h-4 w-4" />
                      منع من الطلب
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>

      <ReasonDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={target?.block ? "منع الزبون من الطلب" : "رفع المنع عن الزبون"}
        description={
          target
            ? target.block
              ? `لن يستطيع ${target.name ?? "الزبون"} إنشاء طلبات جديدة، ويبقى قادراً على التصفح.`
              : `سيُصفَّر عدّاد رفض الاستلام (حالياً ${target.refusals}) ويستطيع ${target.name ?? "الزبون"} الطلب من جديد.`
            : ""
        }
        confirmLabel={target?.block ? "منع من الطلب" : "رفع المنع"}
        variant={target?.block ? "destructive" : "default"}
        isPending={setBlocked.isPending}
        onSubmit={handleSubmit}
      />
    </div>
  );
};
