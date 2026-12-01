export type UserRole =
  | "super_admin"
  | "admin"
  | "support"
  | "support_staff"
  | "vendor"
  | "driver"
  | "restaurant_owner"
  | "customer";

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: "super_admin" | "support_staff" | "admin" | "support";
  avatarUrl?: string;
  lastLoginAt: string;
  phone?: string;
}

export type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready_for_pickup"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "rejected"
  | "no_driver_found";

export type AccountStatus =
  | "approved"
  | "pending_approval"
  | "rejected"
  | "suspended"
  | "active"
  | "inactive";

export type BadgeVariantType =
  | "default"
  | "secondary"
  | "destructive"
  | "outline"
  | "success"
  | "warning"
  | "info";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface NavChildItemConfig {
  id: string;
  titleKey: string;
  path: string;
  iconName?: string;
  badge?: string | number;
  roles?: Array<"super_admin" | "support_staff" | "admin" | "support">;
}

export interface NavItemConfig {
  id: string;
  titleKey: string;
  path?: string;
  iconName: string;
  badge?: string | number;
  roles?: Array<"super_admin" | "support_staff" | "admin" | "support">;
  children?: NavChildItemConfig[];
}

export interface SampleOrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  restaurantName: string;
  driverName?: string;
  totalAmount: number;
  status: OrderStatus;
  itemsCount: number;
  paymentMethod: "cash_on_delivery" | "sadad_wallet" | "card";
  createdAt: string;
}

export interface Category {
  id: string;
  categoryName: string;
  categoryDescription?: string;
  imageUrl?: string;
  restaurantCount: number;
  createdAt: string;
}

export interface RestaurantOpeningHour {
  id: string;
  restaurantId: string;
  dayOfWeek: number; // 0=Sunday ... 6=Saturday
  startTime: string;
  endTime: string;
  isClosed: boolean;
}

export interface Restaurant {
  id: string;
  ownerId?: string;
  ownerName?: string;
  restaurantName: string;
  restaurantDescription?: string;
  address: string;
  latitude: number;
  longitude: number;
  phone: string;
  categoryId?: string;
  categoryName?: string;
  categoryIds?: string[];
  categoryNames?: string[];
  logoUrl?: string;
  thumbnailUrl?: string;
  rating: number | null;
  totalReviews: number;
  commissionRate: number; // default 15.0%
  minimumOrder: number;
  preparationTimeMinutes: number;
  isOpen: boolean;
  isFeatured: boolean;
  isActive: boolean;
  isApproved: boolean;
  createdAt: string;
  openingHours?: RestaurantOpeningHour[];
}

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  displayOrder: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  menuCategoryId?: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  isAvailable: boolean;
}

export type CouponDiscountType = "percentage" | "fixed";
export type PromoVisibility = "PUBLIC" | "PRIVATE";
export type PromoDerivedStatus = "ACTIVE" | "SCHEDULED" | "PAUSED" | "EXPIRED" | "EXHAUSTED";

/** الجهة التي تتحمل كلفة العرض أو الكوبون */
export type PromoFunder = "restaurant" | "platform";

export interface Coupon {
  id: string;
  /** null = كوبون منصة صالح على كل المطاعم */
  restaurantId: string | null;
  restaurantName: string;
  funder: PromoFunder;
  code: string;
  title?: string;
  description?: string;
  imageUrl?: string;
  discountType: CouponDiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
  minOrderValue: number;
  isActive: boolean;
  visibility?: PromoVisibility;
  weekdays?: number[];
  dailyStart?: string;
  dailyEnd?: string;
  totalRedemptionLimit?: number;
  perCustomerLimit?: number;
  budgetAmount?: number;
  usedCount: number;
  spentAmount: number;
  startDate: string;
  endDate?: string;
  createdAt: string;
  updatedAt?: string;
}

export type ItemDiscountType = "percent" | "fixed_amount";

export interface ItemDiscount {
  id: string;
  menuItemId: string;
  menuItemName?: string;
  menuItemPrice?: number;
  restaurantId: string;
  restaurantName?: string;
  funder: PromoFunder;
  title: string;
  description?: string;
  discountType: ItemDiscountType;
  discountValue: number;
  isFreeDelivery: boolean;
  validFrom?: string;
  validUntil?: string;
  isActive: boolean;
  weekdays?: number[];
  dailyStart?: string;
  dailyEnd?: string;
  totalRedemptionLimit?: number;
  budgetAmount?: number;
  usedCount: number;
  spentAmount: number;
  createdAt: string;
  updatedAt?: string;
}

export type PlatformOfferScope = "category" | "restaurant" | "all";

export interface PlatformOffer {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  scope: PlatformOfferScope;
  categoryId: string | null;
  categoryName?: string;
  restaurantId: string | null;
  restaurantName?: string;
  discountType: ItemDiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
  isFreeDelivery: boolean;
  validFrom?: string;
  validUntil?: string;
  isActive: boolean;
  weekdays?: number[];
  dailyStart?: string;
  dailyEnd?: string;
  totalRedemptionLimit?: number;
  budgetAmount?: number;
  usedCount: number;
  spentAmount: number;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderDiscountRecord {
  id: string;
  orderId: string;
  orderNumber?: string;
  source: "COUPON" | "OFFER" | "PLATFORM_OFFER";
  couponId?: string;
  itemDiscountId?: string;
  platformOfferId?: string;
  discountType: string;
  discountAmount: number;
  reversedAt?: string | null;
  createdAt: string;
  customerName?: string;
  restaurantName?: string;
  itemName?: string;
}

export interface PromoSettings {
  promoMaxDiscountPercent: number;
  promoMaxDiscountAmount: number | null;
  promoMaxFreeDeliveryAmount: number | null;
  promoCodeAttemptLimitPerHour: number;
  promoCommissionBasis: "pre_discount" | "post_discount";
  promoTimezone: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  fullName: string;
  phone: string;
  whatsappNumber?: string;
  role: "admin" | "support" | "vendor" | "driver" | "customer";
  avatarUrl?: string;
  isActive: boolean;
  isApproved: boolean;
  createdAt: string;
  entityName?: string; // Department, shift, or role title
  city?: string;
}

export interface ClientRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  avatarUrl?: string;
  totalOrders: number;
  totalSpent: number;
  isActive: boolean;
  isVip?: boolean;
  notes?: string;
  registeredAt: string;
  lastOrderAt?: string;
}

export interface AuditLogItem {
  id: string;
  actorId?: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: Record<string, unknown>;
  afterData?: Record<string, unknown>;
  reason?: string;
  createdAt: string;
}

export type DriverStatus = "available" | "on_delivery" | "offline";

export interface DriverWithStats {
  id: string;
  fullName: string;
  phone: string;
  vehicleType: string;
  vehiclePlate: string;
  city: string;
  rating: number;
  completedDeliveries: number;
  cancelledDeliveries: number;
  onTimeRate: number;
  isActive: boolean;
  isOnline: boolean;
  currentStatus: DriverStatus;
  currentOrderId: string | null;
  currentOrderNumber: string | null;
  currentLocation: {
    latitude: number;
    longitude: number;
  };
  cashInHand: number;
  maxCashLimit: number;
  lastSettlementDate: string;
}

export interface DriverCashLedgerEntry {
  id: string;
  driverId: string;
  driverName: string;
  orderId: string | null;
  orderNumber: string | null;
  amount: number;
  type: "collected" | "settled";
  status: "collected" | "settled";
  notes: string;
  createdAt: string;
  receiptNumber?: string;
  settledBy?: string;
}

export interface RestaurantSettlement {
  id: string;
  restaurantId: string;
  restaurantName: string;
  totalGmv: number;
  commissionRate: number;
  platformCommission: number;
  netVendorPayout: number;
  ordersCount: number;
  settlementStatus: "pending" | "settled";
  lastPayoutDate: string;
  settlementReceiptNumber?: string;
  settledBy?: string;
  bankReference?: string;
  notes?: string;
}

export interface PlatformSettings {
  defaultCommissionRate: number;
  baseDeliveryFee: number;
  perKmDeliveryRate: number;
  driverAcceptTimeoutMinutes: number;
  maxDriverCashLimit: number;
  platformCurrency: string;
  supportPhone: string;
  autoDispatchEnabled: boolean;
  updatedAt: string;
  updatedBy: string;
}

export type TargetApp = "all" | "client" | "restaurant" | "delivery";

export interface PushNotificationRecord {
  id: string;
  title: string;
  description: string;
  targetApp: TargetApp;
  createdAt: string;
  status: "sent" | "delivered" | "failed";
  recipientsCount?: number;
}

export interface ClientOffer {
  id: string;
  title: string;
  description?: string;
  imageUrl: string;
  badgeText?: string;
  restaurantId?: string;
  restaurantName?: string;
  targetType: "restaurant" | "category" | "general";
  categoryId?: string;
  categoryName?: string;
  isActive: boolean;
  startDate?: string;
  endDate?: string;
  displayOrder: number;
  createdAt: string;
}

