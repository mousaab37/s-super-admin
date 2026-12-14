import React, { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Card,
  CardHeader,
  CardContent,
} from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { OrderStatusBadge, OrderLateBadge, isOrderLate } from "./OrderStatusBadge";
import { FilterBar } from "../../../components/shared/FilterBar";
import { useRealtimeOrders } from "../hooks/useRealtimeOrders";
import {
  useLiveOrders,
  useUpdateOrderStatus,
  useAssignDriver,
  useConfirmPayment,
} from "../hooks/useOrders";
import { OrderDetailsDialog } from "./OrderDetailsDialog";
import { useCan } from "../../../lib/roles";
import { OrderStatusTransitionModal } from "./OrderStatusTransitionModal";
import { AssignDriverModal } from "./AssignDriverModal";
import type { Order, OrderStatus } from "../types";
import { formatCurrency } from "../../../lib/utils";
import { Search, RefreshCw } from "lucide-react";

const ACTIVE_TABS: Array<{ id: OrderStatus | "all"; label: string; countColor: string }> = [
  { id: "all", label: "الكل", countColor: "bg-primary/10 text-primary" },
  { id: "pending", label: "بانتظار التأكيد", countColor: "bg-warning/10 text-warning-strong" },
  { id: "preparing", label: "قيد التحضير", countColor: "bg-info/10 text-info" },
  { id: "ready_for_pickup", label: "جاهزة", countColor: "bg-success/10 text-success-strong" },
  { id: "out_for_delivery", label: "في الطريق", countColor: "bg-success/10 text-success-strong" },
];

interface LiveOrdersBoardProps {
  initialSearch?: string;
}

export const LiveOrdersBoard: React.FC<LiveOrdersBoardProps> = ({ initialSearch = "" }) => {
  const { t } = useTranslation();

  // Initialize Supabase Realtime channel subscription
  useRealtimeOrders();

  // Queries & Mutations
  const { data: liveOrders = [], isLoading, isError, refetch, isFetching } = useLiveOrders();
  const updateStatusMutation = useUpdateOrderStatus();
  const assignDriverMutation = useAssignDriver();
  const canChangeStatus = useCan("orders.change_status");
  const canAssignDriver = useCan("orders.assign_driver");
  const confirmPaymentMutation = useConfirmPayment();

  // Local UI filters & dialog states
  const [activeTab, setActiveTab] = useState<OrderStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState(initialSearch);

  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<Order | null>(null);
  const [selectedOrderForTransition, setSelectedOrderForTransition] = useState<Order | null>(null);
  const [selectedOrderForDriver, setSelectedOrderForDriver] = useState<Order | null>(null);

  // Compute counts per status
  const counts = useMemo(() => {
    const res: Record<string, number> = { all: liveOrders.length };
    ACTIVE_TABS.forEach((tab) => {
      if (tab.id !== "all") {
        res[tab.id] = liveOrders.filter((o) => o.status === tab.id).length;
      }
    });
    return res;
  }, [liveOrders]);

  // Filtered orders list
  const filteredOrders = useMemo(() => {
    let list = liveOrders;

    if (activeTab !== "all") {
      list = list.filter((o) => o.status === activeTab);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (o) =>
          o.order_number.toLowerCase().includes(q) ||
          o.customer?.full_name?.toLowerCase().includes(q) ||
          o.customer?.phone?.includes(q) ||
          o.restaurant?.restaurant_name.toLowerCase().includes(q)
      );
    }

    // المتأخرة أولاً؛ sort مستقر فيبقى ترتيب الخادم داخل كل مجموعة
    return [...list].sort((a, b) => Number(isOrderLate(b)) - Number(isOrderLate(a)));
  }, [liveOrders, activeTab, searchQuery]);

  // Format relative minutes
  const getElapsedMinutes = (dateStr: string) => {
    const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
    if (diff < 1) return "الآن";
    if (diff === 1) return "منذ دقيقة";
    if (diff === 2) return "منذ دقيقتين";
    if (diff <= 10) return `منذ ${diff} دقائق`;
    return `منذ ${diff} دقيقة`;
  };

  return (
    <div className="space-y-4">
      {/* Tabs and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Status Filter Tabs - Reusable FilterBar */}
        <FilterBar
          value={activeTab}
          onChange={(val) => setActiveTab(val as OrderStatus | "all")}
          options={ACTIVE_TABS.map((tab) => ({
            id: tab.id,
            label: tab.label,
            count: counts[tab.id] ?? 0,
          }))}
        />

        <div className="flex w-full items-center gap-2 md:w-80 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute start-3 top-2.5 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="بحث برقم الطلب أو الهاتف أو المطعم..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="ps-9 h-9 text-sm"
          />
        </div>
          <Button
            variant="outline"
            size="iconSm"
            className="h-9 w-9 shrink-0"
            onClick={() => refetch()}
            disabled={isFetching}
            title="تحديث"
            aria-label="تحديث"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Orders Grid Display */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="animate-pulse motion-reduce:animate-none overflow-hidden">
              <CardHeader className="h-16 bg-muted/30" />
              <CardContent className="h-32 bg-muted/20" />
            </Card>
          ))}
        </div>
      ) : isError ? (
        <div className="p-12 text-center border rounded-lg bg-card space-y-3">
          <h3 className="font-semibold text-base">تعذّر تحميل الطلبات</h3>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`w-3.5 h-3.5 me-1.5 ${isFetching ? "animate-spin" : ""}`} />
            إعادة المحاولة
          </Button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-16 text-center space-y-3">
          <h3 className="font-semibold text-base">{searchQuery ? "لا نتائج" : "لا طلبات جارية الآن"}</h3>
          {searchQuery && (
            <Button variant="outline" size="sm" onClick={() => setSearchQuery("")}>
              مسح البحث
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredOrders.map((order) => {
            const isHighUrgency =
              order.status === "pending" ||
              (order.status === "preparing" && !order.driver_id);

            return (
              <Card
                key={order.id}
                dir="rtl"
                className={`overflow-hidden rounded-lg border text-start bg-card ${
                  isOrderLate(order)
                    ? "border-destructive"
                    : isHighUrgency
                      ? "border-warning"
                      : "border-border"
                }`}
              >
                {/* Header with Order Number & Time Elapsed */}
                <CardHeader className="p-4 pb-0 flex flex-row items-start justify-between space-y-0">
                  <div>
                    <span dir="ltr" className="text-base font-bold tabular-nums text-foreground">
                      #{order.order_number}
                    </span>
                    <p className="text-xs text-muted-foreground">{getElapsedMinutes(order.created_at)}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <OrderStatusBadge status={order.status} />
                    <OrderLateBadge order={order} />
                  </div>
                </CardHeader>

                <CardContent className="p-4 space-y-3 text-sm">
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground truncate">{order.restaurant?.restaurant_name}</p>
                    <p className="text-muted-foreground truncate">
                      {order.customer?.full_name || "زبون غير معروف"}
                    </p>
                  </div>

                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 truncate text-muted-foreground">
                      {order.items?.map((it) => `${it.quantity}× ${it.item_name}`).join("، ")}
                    </p>
                    <span className="shrink-0 font-semibold tabular-nums text-foreground">
                      {formatCurrency(order.total_amount)}
                    </span>
                  </div>

                  {/* Captain status and assignment */}
                  <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                    <div className="min-w-0 truncate">
                      {order.driver ? (
                        <span className="text-foreground">الكابتن: {order.driver.full_name}</span>
                      ) : (
                        <span className="font-medium text-warning-strong">بانتظار كابتن</span>
                      )}
                    </div>

                    {canAssignDriver && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-primary shrink-0"
                        onClick={() => setSelectedOrderForDriver(order)}
                      >
                        {order.driver ? "تغيير الكابتن" : "تعيين كابتن"}
                      </Button>
                    )}
                  </div>

                  {/* Card Action Buttons */}
                  <div className={`grid gap-2 ${canChangeStatus ? "grid-cols-2" : "grid-cols-1"}`}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => setSelectedOrderForDetails(order)}
                    >
                      التفاصيل
                    </Button>
                    {canChangeStatus && (
                      <Button
                        size="sm"
                        className="w-full"
                        onClick={() => setSelectedOrderForTransition(order)}
                      >
                        تحديث الحالة
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Order Details Dialog */}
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

      {/* Order Status Transition Modal */}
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
