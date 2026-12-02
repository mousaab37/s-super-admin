import { failureReasonLabel } from "../statusLabels";
import React, { useState, useMemo, useEffect } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../../../components/shared/DataTable";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { Card, CardHeader, CardTitle, CardContent } from "../../../components/ui/card";
import {
  useOrderArchive,
  useConfirmPayment,
  useUpdateOrderStatus,
  useAssignDriver,
} from "../hooks/useOrders";
import { formatCurrency, formatDate } from "../../../lib/utils";
import { OrderDetailsDialog } from "./OrderDetailsDialog";
import { OrderStatusTransitionModal } from "./OrderStatusTransitionModal";
import { AssignDriverModal } from "./AssignDriverModal";
import { restaurantsSupabaseApi } from "../../restaurants/api/restaurantsSupabaseApi";
import type { Restaurant } from "../../../types";
import type { Order, OrderStatus, PaymentStatus, OrderArchiveFilters } from "../types";
import {
  Archive,
  Download,
  Filter,
  Eye,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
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
    search: initialSearch,
    page: 1,
    pageSize: 10,
  });

  const { data, isLoading, isError, isPlaceholderData, refetch, isFetching } =
    useOrderArchive(filters);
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

  // Export to CSV helper
  const handleExportCSV = () => {
    if (!data?.data || data.data.length === 0) return;

    const headers = [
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
    ];

    const rows = data.data.map((o) => [
      o.order_number,
      o.restaurant?.restaurant_name || "",
      o.customer?.full_name || "",
      o.customer?.phone || "",
      o.status,
      o.payment_status,
      o.subtotal_amount,
      o.delivery_fee_amount,
      o.total_amount,
      formatDate(o.created_at),
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `sombs_orders_archive_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Define Table Columns
  const columns: ColumnDef<Order>[] = useMemo(
    () => [
      {
        accessorKey: "order_number",
        header: "رقم الطلب",
        cell: ({ row }) => (
          <span className="font-mono font-medium text-foreground" dir="ltr">
            #{row.original.order_number}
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
      {/* Archive Header Card */}
      <Card>
        <CardHeader className="p-4 pb-3 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Archive className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold">
                أرشيف الطلبات المنتهية والمغلقة
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                سجل الطلبات المسلّمة والملغاة والمرفوضة المستفيدة من فهرس قاعدة البيانات (idx_orders_archive).
              </p>
            </div>
          </div>

          <Button variant="outline" size="sm" onClick={handleExportCSV}>
            <FileSpreadsheet className="w-4 h-4 me-1.5 text-success" />
            <span>تصدير CSV</span>
          </Button>
        </CardHeader>

        {/* Filter Controls Bar */}
        <CardContent className="p-4 pt-2 border-t space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Search Input */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                بحث برقم الطلب:
              </label>
              <Input
                placeholder="رقم الطلب..."
                value={filters.search}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))
                }
                className="h-8 text-xs"
              />
            </div>

            {/* Restaurant Filter */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                تصفية حسب المطعم:
              </label>
              <Select
                value={filters.restaurantId || "all"}
                onValueChange={(val) =>
                  setFilters((prev) => ({ ...prev, restaurantId: val, page: 1 }))
                }
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="كافة المطاعم" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كافة المطاعم</SelectItem>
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
              <label className="text-xs font-medium text-muted-foreground">
                الحالة النهائية:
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
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="كافة الحالات" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كافة الحالات المنتهية</SelectItem>
                  <SelectItem value="delivered">تم التسليم بنجاح (Delivered)</SelectItem>
                  <SelectItem value="cancelled">ملغي (Cancelled)</SelectItem>
                  <SelectItem value="rejected">مرفوض (Rejected)</SelectItem>
                  <SelectItem value="no_driver_found">تعذر وجود سائق (No Driver)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Payment Status Filter */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                حالة تحصيل النقد:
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
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="الكل" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كافة حالات الدفع</SelectItem>
                  <SelectItem value="collected">تم التحصيل (Collected)</SelectItem>
                  <SelectItem value="pending">معلق لم يُحصّل (Pending)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* TanStack Table View */}
      {isError ? (
        <div className="p-12 text-center border rounded-lg bg-card space-y-3">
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
        <div className="flex items-center justify-between p-3 border rounded-lg bg-card text-xs">
          <div className="text-muted-foreground">
            عرض صفحة {data.page} من {data.totalPages} (إجمالي السجلات: {data.totalCount})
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
