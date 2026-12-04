import React, { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { OrderStatusBadge } from "./OrderStatusBadge";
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
import {
  Flame,
  Search,
  PlusCircle,
  Clock,
  MapPin,
  UtensilsCrossed,
  Bike,
  Eye,
  ArrowRightLeft,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";
import { Badge } from "../../../components/ui/badge";

const ACTIVE_TABS: Array<{ id: OrderStatus | "all"; label: string; countColor: string }> = [
  { id: "all", label: "كافة الطلبات المباشرة", countColor: "bg-primary/10 text-primary" },
  { id: "pending", label: "بانتظار التأكيد", countColor: "bg-warning/10 text-warning" },
  { id: "preparing", label: "قيد التحضير", countColor: "bg-info/10 text-info" },
  { id: "ready_for_pickup", label: "جاهزة للاستلام", countColor: "bg-success/10 text-success" },
  { id: "out_for_delivery", label: "في الطريق للعميل", countColor: "bg-success/10 text-success" },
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

    return list;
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
      {/* Top Banner & Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border bg-card text-card-foreground">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-primary/10 text-primary">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <span>غرفة العمليات ومتابعة الطلبات المباشرة</span>
              <Badge variant="success">
                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                متصل بالوقت الفعلي
              </Badge>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              تحديث فوري مع تنبيهات صوتية للطلبات الواردة.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Manual Refresh */}
          <Button
            variant="ghost"
            size="iconSm"
            onClick={() => refetch()}
            disabled={isFetching}
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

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

        {/* Search Input */}
        <div className="relative w-full md:w-72 shrink-0">
          <Search className="absolute start-3 top-2.5 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="بحث برقم الطلب أو الهاتف أو المطعم..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="ps-9 h-9 text-xs border-border hover:border-primary/40 focus:border-primary focus:ring-1 focus:ring-primary/20 text-foreground transition-all"
          />
        </div>
      </div>

      {/* Orders Grid Display */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="animate-pulse overflow-hidden">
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
        <div className="p-12 text-center border rounded-lg bg-card space-y-3">
          <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mx-auto text-muted-foreground">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-base">لا توجد طلبات نشطة الآن</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {searchQuery
              ? "لم يتم العثور على طلبات تطابق معايير البحث. جرب تغيير كلمة البحث."
              : "ستظهر هنا الطلبات الجديدة فور وصولها."}
          </p>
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
                  isHighUrgency
                    ? "border-warning/60 ring-1 ring-warning/20"
                    : "border-border/80"
                }`}
              >
                {/* Header with Order Number & Time Elapsed */}
                <CardHeader className="p-4 pb-3 border-b border-border bg-card flex flex-row items-center justify-between space-y-0">
                  <div className="space-y-0.5">
                    <span dir="ltr" className="font-mono text-sm font-bold text-foreground">
                      #{order.order_number}
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>{getElapsedMinutes(order.created_at)}</span>
                    </div>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </CardHeader>

                {/* Card Body */}
                <CardContent className="p-4 space-y-3.5 text-xs">
                  {/* Restaurant Info */}
                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-lg border border-primary/20 text-primary flex items-center justify-center shrink-0 mt-0.5 bg-transparent">
                      <UtensilsCrossed className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-foreground text-xs truncate">
                        {order.restaurant?.restaurant_name}
                      </div>
                      <div className="text-muted-foreground text-xs truncate">
                        {order.restaurant?.address}
                      </div>
                    </div>
                  </div>

                  {/* Customer Info */}
                  <div className="flex items-start gap-2.5 pt-2.5 border-t border-border">
                    <div className="w-7 h-7 rounded-lg border border-border text-muted-foreground flex items-center justify-center shrink-0 mt-0.5 bg-transparent">
                      <MapPin className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-foreground text-xs">
                        {order.customer?.full_name || "زبون غير معروف"}
                      </div>
                      <div dir="ltr" className="text-muted-foreground text-xs text-start font-mono">
                        {order.customer?.phone || "—"}
                      </div>
                    </div>
                  </div>

                  {/* Items Preview */}
                  <div className="p-2.5 rounded-lg bg-card border border-border text-xs space-y-1">
                    <div className="flex items-center justify-between text-muted-foreground font-medium">
                      <span>الأصناف ({order.items?.length || 0}):</span>
                      <span className="font-mono font-bold text-foreground">
                        {formatCurrency(order.total_amount)} كاش
                      </span>
                    </div>
                    <div className="text-foreground/80 font-medium truncate">
                      {order.items?.map((it) => `${it.quantity}x ${it.item_name}`).join(" • ")}
                    </div>
                  </div>

                  {/* Captain status and assignment */}
                  <div className="flex items-center justify-between text-xs pt-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Bike className={`w-3.5 h-3.5 shrink-0 ${order.driver ? "text-success" : "text-warning"}`} />
                      {order.driver ? (
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="font-semibold text-foreground truncate">
                            {order.driver.full_name}
                          </span>
                          <Badge variant="success" className="shrink-0">
                            معيَّن
                          </Badge>
                        </div>
                      ) : (
                        <span className="text-warning font-medium truncate">
                          بانتظار كابتن (توزيع آلي)
                        </span>
                      )}
                    </div>

                    {canAssignDriver && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs px-2 text-primary font-medium hover:bg-primary/10 shrink-0"
                        onClick={() => setSelectedOrderForDriver(order)}
                      >
                        {order.driver ? "تغيير الكابتن" : "تعيين كابتن"}
                      </Button>
                    )}
                  </div>

                  {/* Card Action Buttons */}
                  <div className={`grid gap-2 pt-2.5 border-t border-border/60 ${canChangeStatus ? "grid-cols-2" : "grid-cols-1"}`}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full text-xs h-8 bg-background hover:bg-muted font-medium"
                      onClick={() => setSelectedOrderForDetails(order)}
                    >
                      <Eye className="w-3.5 h-3.5 me-1.5" />
                      التفاصيل
                    </Button>
                    {canChangeStatus && (
                      <Button
                        size="sm"
                        className="w-full text-xs h-8 font-medium"
                        onClick={() => setSelectedOrderForTransition(order)}
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5 me-1.5" />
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
