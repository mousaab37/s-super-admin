import { failureReasonLabel, ORDER_STATUS_LABELS_AR, PAYMENT_STATUS_LABELS_AR } from "../statusLabels";
import React, { useState, useMemo, useEffect, useRef } from "react";
import { toast } from "sonner";
import { ordersApi } from "../api/ordersApi";
import { fetchAllArchive } from "../fetchAllArchive";
import { toCsv } from "../../../lib/csv";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../../../components/shared/DataTable";
import { OrderStatusBadge, PickupBadge } from "./OrderStatusBadge";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import {
  useOrderArchive,
  useConfirmPayment,
  useUpdateOrderStatus,
  useAssignDriver,
} from "../hooks/useOrders";
import { formatCurrency, formatDate } from "../../../lib/utils";
import { isPaidAtPickup } from "../orderRules";
import { useDebouncedValue } from "../../../lib/useDebouncedValue";
import { OrderDetailsDialog } from "./OrderDetailsDialog";
import { OrderStatusTransitionModal } from "./OrderStatusTransitionModal";
import { AssignDriverModal } from "./AssignDriverModal";
import { restaurantsSupabaseApi } from "../../restaurants/api/restaurantsSupabaseApi";
import type { Restaurant } from "../../../types";
import type { Order, OrderStatus, PaymentStatus, OrderArchiveFilters } from "../types";
import {
  FileSpreadsheet,
  Loader2,
} from "lucide-react";

interface OrderArchiveTableProps {
  initialSearch?: string;
}

export const OrderArchiveTable: React.FC<OrderArchiveTableProps> = ({ initialSearch = "" }) => {
  // Filter state
  const [filters, setFilters] = useState<OrderArchiveFilters>({
    status: "all",
    paymentStatus: "all",
    restaurantId: "all",
    orderType: "all",
    search: initialSearch,
    page: 1,
    pageSize: 10,
  });

  const debouncedSearch = useDebouncedValue(filters.search);
  const { data, isLoading, isError, isPlaceholderData, refetch, isFetching } =
    useOrderArchive({ ...filters, search: debouncedSearch });
  const confirmPaymentMutation = useConfirmPayment();
  const updateStatusMutation = useUpdateOrderStatus();
  const assignDriverMutation = useAssignDriver();

  // Real restaurants list
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  useEffect(() => {
    restaurantsSupabaseApi.getRestaurants().then(({ data }) => {
      if (data) setRestaurants(data);
    });
  }, []);

  // Dialog states
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<Order | null>(null);
  const [selectedOrderForTransition, setSelectedOrderForTransition] = useState<Order | null>(null);
  const [selectedOrderForDriver, setSelectedOrderForDriver] = useState<Order | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const isUnmounted = useRef(false);
  useEffect(() => {
    isUnmounted.current = false;
    return () => {
      isUnmounted.current = true;
    };
  }, []);

  // Export every order matching the filters as they are at click time
  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const orders = await fetchAllArchive(
        (page, pageSize) => ordersApi.getOrderArchive({ ...filters, page, pageSize }),
        () => isUnmounted.current
      );
      if (!orders) return;
      if (orders.length === 0) {
        toast.info("لا توجد طلبات لتصديرها.");
        return;
      }

      const csv = toCsv(
        [
          "رقم الطلب",
          "المطعم",
          "الزبون",
          "هاتف الزبون",
          "الحالة",
          "حالة الدفع",
          "قيمة الوجبات",
          "رسوم التوصيل",
          "الإجمالي",
          "التاريخ",
        ],
        orders.map((o) => [
          o.order_number,
          o.restaurant?.restaurant_name || "",
          o.customer?.full_name || "",
          o.customer?.phone || "",
          ORDER_STATUS_LABELS_AR[o.status] ?? o.status,
          isPaidAtPickup(o) ? "—" : PAYMENT_STATUS_LABELS_AR[o.payment_status] ?? o.payment_status,
          o.subtotal_amount,
          o.delivery_fee_amount,
          o.total_amount,
          formatDate(o.created_at),
        ])
      );

      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `sombs_orders_archive_${Date.now()}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Archive export failed:", error);
      if (!isUnmounted.current) toast.error("تعذّر تصدير الأرشيف. أعد المحاولة.");
    } finally {
      if (!isUnmounted.current) setIsExporting(false);
    }
  };

  // Define Table Columns
  const columns: ColumnDef<Order>[] = useMemo(
    () => [
      {
        accessorKey: "order_number",
        header: "رقم الطلب",
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-2">
            <span className="font-medium tabular-nums text-foreground" dir="ltr">
              #{row.original.order_number}
            </span>
            <PickupBadge order={row.original} />
          </span>
        ),
      },
      {
        id: "restaurant",
        header: "المطعم",
        accessorFn: (o) => o.restaurant?.restaurant_name ?? "",
      },
      {
        id: "customer",
        header: "الزبون",
        meta: { hideOnMobile: true },
        accessorFn: (o) => o.customer?.full_name || "زبون غير معروف",
      },
      {
        accessorKey: "status",
        header: "الحالة",
        cell: ({ row }) => {
          const reason = failureReasonLabel(row.original.failure_reason);
          return (
            <div className="flex flex-col items-start gap-1">
              <OrderStatusBadge status={row.original.status} />
              {reason && <span className="text-xs text-muted-foreground">{reason}</span>}
            </div>
          );
        },
      },
      {
        accessorKey: "total_amount",
        header: "الإجمالي",
        meta: { align: "end" },
        cell: ({ row }) => formatCurrency(row.original.total_amount),
      },
      {
        accessorKey: "created_at",
        header: "التاريخ",
        meta: { hideOnMobile: true },
        cell: ({ row }) => (
          <span className="text-muted-foreground">{formatDate(row.original.created_at)}</span>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {/* Search Input */}
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">
                بحث
              </label>
              <Input
                placeholder="رقم الطلب أو اسم الزبون أو هاتفه..."
                aria-label="بحث في الأرشيف"
                value={filters.search}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))
                }
                className="h-9"
              />
            </div>

            {/* Order Type Filter */}
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">
                نوع الطلب
              </label>
              <Select
                value={filters.orderType || "all"}
                onValueChange={(val) =>
                  setFilters((prev) => ({
                    ...prev,
                    orderType: val as OrderArchiveFilters["orderType"],
                    page: 1,
                  }))
                }
              >
                <SelectTrigger className="h-9" aria-label="نوع الطلب">
                  <SelectValue placeholder="الكل" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">الكل</SelectItem>
                  <SelectItem value="delivery">توصيل</SelectItem>
                  <SelectItem value="pickup">استلام</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Restaurant Filter */}
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">
                المطعم
              </label>
              <Select
                value={filters.restaurantId || "all"}
                onValueChange={(val) =>
                  setFilters((prev) => ({ ...prev, restaurantId: val, page: 1 }))
                }
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="كل المطاعم" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل المطاعم</SelectItem>
                  {restaurants.map((rst) => (
                    <SelectItem key={rst.id} value={rst.id}>
                      {rst.restaurantName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status Filter */}
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">
                الحالة
              </label>
              <Select
                value={filters.status || "all"}
                onValueChange={(val) =>
                  setFilters((prev) => ({
                    ...prev,
                    status: val as OrderStatus | "all",
                    page: 1,
                  }))
                }
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="كافة الحالات" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الحالات</SelectItem>
                  <SelectItem value="delivered">تم التسليم</SelectItem>
                  <SelectItem value="cancelled">ملغي</SelectItem>
                  <SelectItem value="rejected">مرفوض</SelectItem>
                  <SelectItem value="no_driver_found">لم يُعثر على كابتن</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Payment Status Filter */}
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">
                تحصيل النقد
              </label>
              <Select
                value={filters.paymentStatus || "all"}
                onValueChange={(val) =>
                  setFilters((prev) => ({
                    ...prev,
                    paymentStatus: val as PaymentStatus | "all",
                    page: 1,
                  }))
                }
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="الكل" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">الكل</SelectItem>
                  <SelectItem value="collected">{PAYMENT_STATUS_LABELS_AR.collected}</SelectItem>
                  <SelectItem value="pending">{PAYMENT_STATUS_LABELS_AR.pending}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            onClick={handleExportCSV}
            disabled={isExporting}
            aria-busy={isExporting}
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            <span>تصدير CSV</span>
          </Button>
      </div>

      {/* TanStack Table View */}
      {isError ? (
        <div className="py-16 text-center space-y-3">
          <h3 className="font-semibold text-base">تعذّر تحميل الطلبات</h3>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            إعادة المحاولة
          </Button>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={data?.data || []}
          isLoading={isLoading || isPlaceholderData}
          hidePagination
          enableGlobalFilter={false}
          emptyTitle="لا توجد طلبات في الأرشيف"
          onRowClick={setSelectedOrderForDetails}
          getRowLabel={(o) => `عرض تفاصيل الطلب ${o.order_number}`}
        />
      )}

      {/* Pagination Bar */}
      {!isError && data && data.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <div className="text-muted-foreground">
            صفحة {data.page} من {data.totalPages} · {data.totalCount} طلب
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={data.page <= 1}
              onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
              className="h-7 text-xs"
            >
              السابق
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={data.page >= data.totalPages}
              onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
              className="h-7 text-xs"
            >
              التالي
            </Button>
          </div>
        </div>
      )}

      {/* Details Dialog */}
      <OrderDetailsDialog
        order={selectedOrderForDetails}
        isOpen={!!selectedOrderForDetails}
        onClose={() => setSelectedOrderForDetails(null)}
        onOpenTransition={(ord) => {
          setSelectedOrderForDetails(null);
          setSelectedOrderForTransition(ord);
        }}
        onOpenAssignDriver={(ord) => {
          setSelectedOrderForDetails(null);
          setSelectedOrderForDriver(ord);
        }}
        onConfirmPayment={async (orderId) => {
          await confirmPaymentMutation.mutateAsync(orderId);
          setSelectedOrderForDetails(null);
        }}
        isConfirmingPayment={confirmPaymentMutation.isPending}
      />

      {/* Status Transition Modal */}
      <OrderStatusTransitionModal
        order={selectedOrderForTransition}
        isOpen={!!selectedOrderForTransition}
        onClose={() => setSelectedOrderForTransition(null)}
        onConfirm={async (params) => {
          await updateStatusMutation.mutateAsync(params);
        }}
        isLoading={updateStatusMutation.isPending}
      />

      {/* Assign Driver Modal */}
      <AssignDriverModal
        order={selectedOrderForDriver}
        isOpen={!!selectedOrderForDriver}
        onClose={() => setSelectedOrderForDriver(null)}
        onAssign={async (params) => {
          await assignDriverMutation.mutateAsync(params);
        }}
        isLoading={assignDriverMutation.isPending}
      />
    </div>
  );
};
