import { z } from "zod";

export const orderStatusSchema = z.enum([
  "pending",
  "accepted",
  "preparing",
  "ready_for_pickup",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "rejected",
  "no_driver_found",
]);

export const paymentMethodSchema = z.enum(["cash_on_delivery"]);

export const paymentStatusSchema = z.enum(["pending", "collected"]);

export const orderItemSchema = z.object({
  id: z.string(),
  order_id: z.string(),
  menu_item_id: z.string().nullable().optional(),
  item_name: z.string(),
  item_image_url: z.string().nullable().optional(),
  quantity: z.number().int().positive(),
  unit_price: z.number().min(0),
  total_price: z.number().min(0),
  commission_base: z.number().nullable().optional(),
  tax_amount: z.number().nullable().optional(),
  created_at: z.string().optional(),
});

export const orderStatusHistorySchema = z.object({
  id: z.string(),
  order_id: z.string(),
  status: orderStatusSchema,
  changed_by: z.string().nullable().optional(),
  changed_by_name: z.string().optional(),
  changed_at: z.string(),
});

export const orderAddressSchema = z.object({
  id: z.string(),
  label: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
});

export const orderCustomerSchema = z.object({
  id: z.string(),
  full_name: z.string().nullable(),
  phone: z.string().nullable(),
  username: z.string().nullable(),
});

export const orderRestaurantSchema = z.object({
  id: z.string(),
  restaurant_name: z.string(),
  phone: z.string().optional(),
  address: z.string().optional(),
  logo_url: z.string().nullable().optional(),
  logoUrl: z.string().nullable().optional(),
});

export const orderDriverSchema = z.object({
  id: z.string(),
  full_name: z.string(),
  phone: z.string(),
  avatar_url: z.string().nullable().optional(),
});

export const orderOfferResponseSchema = z.enum([
  "pending",
  "accepted",
  "declined",
  "expired",
  "withdrawn",
]);

export const orderOfferSchema = z.object({
  id: z.string(),
  driver_id: z.string(),
  offered_at: z.string(),
  expires_at: z.string(),
  response: orderOfferResponseSchema,
  responded_at: z.string().nullable(),
  assigned_by: z.string().nullable(),
  distance_km: z.coerce.number().nullable(),
  ring: z.number().int().nullable(),
  driver: z.object({ full_name: z.string() }).nullable(),
});

// لقطة النظام المالي المحفوظة على الطلب. null للطلبات القديمة.
export const orderMoneySchema = z.object({
  commission_base_amount: z.number().nullable(),
  commission_rate: z.number().nullable(),
  commission_amount: z.number().nullable(),
  tax_rate: z.number().nullable(),
  tax_amount: z.number().nullable(),
  restaurant_discount_amount: z.number().nullable(),
  platform_discount_amount: z.number().nullable(),
  delivery_min_fee: z.number().nullable(),
  delivery_distance_factor: z.number().nullable(),
  is_free_delivery: z.boolean(),
  delivery_discount_amount: z.number(),
  driver_commission_rate: z.number().nullable(),
  driver_commission_amount: z.number().nullable(),
  driver_payout_amount: z.number().nullable(),
  pickup_payment_amount: z.number().nullable(),
  customer_payment_amount: z.number().nullable(),
  rounding_unit: z.number().nullable(),
});

// خصم مطبَّق على الطلب (order_discounts) مع جهته الممولة؛ funder null إن حُذف العرض الأصلي
export const orderDiscountSourceSchema = z.enum(["COUPON", "OFFER", "PLATFORM_OFFER", "DELIVERY_OFFER"]);
export const orderDiscountTypeSchema = z.enum(["item", "coupon", "free_delivery", "delivery"]);
export const promoFunderSchema = z.enum(["restaurant", "platform"]);

export const orderDiscountSchema = z.object({
  id: z.string(),
  source: orderDiscountSourceSchema,
  discount_type: orderDiscountTypeSchema,
  discount_amount: z.number(),
  reversed_at: z.string().nullable(),
  funder: promoFunderSchema.nullable(),
  coupon_code: z.string().nullable(),
  title: z.string().nullable(),
});

export const orderSchema = z.object({
  id: z.string(),
  order_number: z.string(),
  user_id: z.string(),
  restaurant_id: z.string(),
  driver_id: z.string().nullable().optional(),
  address_id: z.string().nullable(),
  order_type: z.enum(["delivery", "pickup"]).default("delivery"),
  no_show_confirmed_at: z.string().nullable().optional(),
  stage_deadline_at: z.string().nullable().optional(),
  coupon_id: z.string().nullable().optional(),

  subtotal_amount: z.number(),
  platform_commission_amount: z.number(),
  delivery_base_fee: z.number(),
  delivery_distance_km: z.number().nullable().optional(),
  delivery_rate_per_km: z.number(),
  delivery_fee_amount: z.number(),
  discount_amount: z.number().default(0),
  total_amount: z.number(),
  money: orderMoneySchema.nullable().default(null),

  payment_method: paymentMethodSchema.default("cash_on_delivery"),
  payment_status: paymentStatusSchema.default("pending"),
  status: orderStatusSchema.default("pending"),

  note: z.string().nullable().optional(),
  restaurant_note: z.string().nullable().optional(),
  driver_note: z.string().nullable().optional(),
  driver_accept_deadline: z.string().nullable().optional(),
  estimated_prep_time_minutes: z.number().nullable().optional(),
  failure_reason: z.string().nullable().optional(),
  reject_reason: z.string().nullable().optional(),
  cancel_reason: z.string().nullable().optional(),
  restaurant_accepted_at: z.string().nullable().optional(),
  driver_arrived_at: z.string().nullable().optional(),
  /** الخطوة التي تجاوزت مهلتها؛ الطلب متأخر فقط إذا ساوت status */
  late_status: orderStatusSchema.nullable().optional(),
  late_at: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),

  // Expanded relationships
  customer: orderCustomerSchema.optional(),
  restaurant: orderRestaurantSchema.optional(),
  driver: orderDriverSchema.nullable().optional(),
  address: orderAddressSchema.optional(),
  items: z.array(orderItemSchema).optional(),
  history: z.array(orderStatusHistorySchema).optional(),
  offers: z.array(orderOfferSchema).optional(),
  discounts: z.array(orderDiscountSchema).optional(),
});

export const updateOrderStatusSchema = z
  .object({
    order_id: z.string().min(1, "معرّف الطلب مطلوب"),
    next_status: orderStatusSchema,
    reason: z.string().optional(),
    is_force_override: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (
        (data.next_status === "cancelled" ||
          data.next_status === "rejected" ||
          data.is_force_override) &&
        (!data.reason || data.reason.trim().length < 3)
      ) {
        return false;
      }
      return true;
    },
    {
      message: "يجب كتابة سبب واضح (3 أحرف على الأقل) عند الإلغاء أو الرفض أو التجاوز القسري.",
      path: ["reason"],
    }
  );

export const assignDriverSchema = z.object({
  order_id: z.string().min(1, "معرّف الطلب مطلوب"),
  driver_id: z.string().min(1, "يجب تحديد السائق"),
});
