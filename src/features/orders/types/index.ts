import { z } from "zod";
import {
  orderSchema,
  orderItemSchema,
  orderStatusHistorySchema,
  orderStatusSchema,
  orderOfferSchema,
  orderDiscountSchema,
  orderOfferResponseSchema,
  paymentStatusSchema,
  paymentMethodSchema,
  updateOrderStatusSchema,
  assignDriverSchema,
} from "../schemas/orderSchemas";

export type Order = z.infer<typeof orderSchema>;
export type OrderItem = z.infer<typeof orderItemSchema>;
export type OrderStatusHistory = z.infer<typeof orderStatusHistorySchema>;
export type OrderOffer = z.infer<typeof orderOfferSchema>;
export type OrderDiscount = z.infer<typeof orderDiscountSchema>;
export type OrderOfferResponse = z.infer<typeof orderOfferResponseSchema>;
export type OrderStatus = z.infer<typeof orderStatusSchema>;
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
export type UpdateOrderStatusPayload = z.infer<typeof updateOrderStatusSchema>;
export type AssignDriverPayload = z.infer<typeof assignDriverSchema>;

export interface OrderArchiveFilters {
  restaurantId?: string;
  orderType?: Order["order_type"] | "all";
  status?: OrderStatus | "all";
  paymentStatus?: PaymentStatus | "all";
  startDate?: string;
  endDate?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface PaginatedOrdersResponse {
  data: Order[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
