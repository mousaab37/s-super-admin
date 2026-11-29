import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "../../../lib/supabase/client";
import { ordersKeys } from "../queryKeys";
import { useNotificationsStore } from "../../../store/notificationsStore";
import type { Order } from "../types";

export function useRealtimeOrders() {
  const queryClient = useQueryClient();
  const playAlertChime = useNotificationsStore((state) => state.playOrderAlertChime);

  useEffect(() => {
    // Channel name for orders table realtime postgres_changes
    const channel = supabase
      .channel("orders-realtime-channel")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
        },
        (payload) => {
          // Invalidate orders queries so UI updates instantly
          queryClient.invalidateQueries({ queryKey: ordersKeys.all });

          const newRecord = payload.new as Partial<Order> | undefined;

          // If new order arrived or status is pending, trigger audio & visual alert
          if (payload.eventType === "INSERT") {
            playAlertChime();
            const orderNum = newRecord?.order_number || "طلب جديد";
            toast.info(`طلب جديد وارد إلى المنصة (${orderNum})`, {
              description: "تم تحديث لوحة الطلبات المباشرة تلقائياً.",
              duration: 5000,
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          console.debug("Supabase Realtime channel connected for orders.");
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, playAlertChime]);
}
