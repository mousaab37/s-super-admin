import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ordersApi } from "../api/ordersApi";
import { ordersKeys } from "../queryKeys";
import { ledgerKeys } from "../../finance/queryKeys";
import { refusalKeys } from "../../users/queryKeys";
import type {
  OrderArchiveFilters,
  UpdateOrderStatusPayload,
  AssignDriverPayload,
} from "../types";
import { ORDER_STATUS_LABELS_AR } from "../statusLabels";

/**
 * Hook to fetch active live orders
 */
export function useLiveOrders() {
  return useQuery({
    queryKey: ordersKeys.live(),
    queryFn: () => ordersApi.getLiveOrders(),
    refetchInterval: 15000, // Background poll fallback alongside Realtime
  });
}

/**
 * Hook to fetch completed/terminated orders archive
 */
export function useOrderArchive(filters: OrderArchiveFilters) {
  return useQuery({
    queryKey: ordersKeys.archive(filters),
    queryFn: () => ordersApi.getOrderArchive(filters),
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Hook to fetch single order details by ID
 */
export function useOrderDetails(id: string | null) {
  return useQuery({
    queryKey: id ? ordersKeys.detail(id) : ["orders", "none"],
    queryFn: () => (id ? ordersApi.getOrderById(id) : Promise.reject("No order ID")),
    enabled: !!id,
  });
}

/**
 * Hook to fetch couriers available for assignment (enabled only while the modal is open)
 */
export function useAvailableDrivers(enabled: boolean) {
  return useQuery({
    queryKey: [...ordersKeys.all, "available-drivers"],
    queryFn: () => ordersApi.getAvailableDrivers(),
    enabled,
  });
}

/**
 * Hook to update order status
 */
export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateOrderStatusPayload) =>
      ordersApi.updateOrderStatus(payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ordersKeys.all });
      queryClient.invalidateQueries({ queryKey: ledgerKeys.all });
      toast.success(
        `تم تحديث حالة الطلب #${data.order_number} بنجاح إلى "${ORDER_STATUS_LABELS_AR[data.status] ?? data.status}".`
      );
    },
    onError: (error: Error) => {
      toast.error(error.message || "فشل تحديث حالة الطلب.");
    },
  });
}

/**
 * Hook to assign or reassign courier/driver
 */
export function useAssignDriver() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AssignDriverPayload) => ordersApi.assignDriver(payload),
    onSuccess: (data, { driver_id }) => {
      queryClient.invalidateQueries({ queryKey: ordersKeys.all });
      toast.success(
        driver_id === "release" || driver_id === "broadcast"
          ? `أُلغي تعيين الكابتن للطلب #${data.order_number}، وسيُعرض على التالي.`
          : `تم تعيين الكابتن للطلب #${data.order_number}.`
      );
    },
    onError: (error: Error) => {
      toast.error(error.message || "فشل تعيين الكابتن للطلب.");
    },
  });
}

/**
 * Hook to confirm cash collection (Admin only)
 */
export function useConfirmPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderId: string) => ordersApi.confirmPaymentCollection(orderId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ordersKeys.all });
      queryClient.invalidateQueries({ queryKey: ledgerKeys.all });
      toast.success(`تم تأكيد تحصيل القيمة النقدية للطلب #${data.order_number}.`);
    },
    onError: (error: Error) => {
      toast.error(error.message || "فشل تأكيد تحصيل المبلغ.");
    },
  });
}

/**
 * Hook to record a customer's refusal of delivery (compensates the courier on the server)
 */
export function useMarkCustomerRefusal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason: string }) =>
      ordersApi.markCustomerRefusal(orderId, reason),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ordersKeys.all });
      queryClient.invalidateQueries({ queryKey: ledgerKeys.all });
      queryClient.invalidateQueries({ queryKey: refusalKeys.all });
      toast.success(`تم تسجيل رفض الزبون للطلب #${data.order_number}.`);
    },
  });
}

/**
 * Hook to charge the restaurant for the courier's fee after a cancellation
 */
export function useApplyRestaurantCancelCharge() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason: string }) =>
      ordersApi.applyRestaurantCancelCharge(orderId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ordersKeys.all });
      queryClient.invalidateQueries({ queryKey: ledgerKeys.all });
      toast.success("تم تحميل المطعم أجرة الكابتن.");
    },
  });
}
