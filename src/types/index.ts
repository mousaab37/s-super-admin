import type { Permission } from "../lib/roles";

export type UserRole =
  | "admin"
  | "support"
  | "accountant"
  | "vendor"
  | "driver"
  | "restaurant_owner"
  | "customer";

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: "admin" | "support" | "accountant";
  permissions: string[];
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
  permission?: Permission;
}

export interface NavItemConfig {
  id: string;
  titleKey: string;
  path?: string;
  iconName: string;
  badge?: string | number;
  permission?: Permission;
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
  isFamiliarBrand: boolean;
  priceMatches: boolean; // admin-set: menu prices match real prices
  isActive: boolean;
  pickupEnabled: boolean;
  isApproved: boolean;
  createdAt: string;
  openingHours?: RestaurantOpeningHour[];
  /** Service area containing the restaurant; null = outside all areas. Only meaningful when areaKnown. */
  areaId?: string | null;
  areaName?: string | null;
  /** false when admin_restaurant_areas failed to load (UI shows "—"). */
  areaKnown?: boolean;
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
  /** order = خصم على الطلب، delivery = خصم على رسوم التوصيل (منصة فقط) */
  appliesTo: "order" | "delivery";
  categoryId?: string | null;
  restaurantIds?: string[] | null;
  areaIds?: string[] | null;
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

export type PlatformOfferScope = "all" | "category" | "restaurants" | "areas";

export interface PlatformOffer {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  scope: PlatformOfferScope;
  categoryId: string | null;
  categoryName?: string;
  restaurantIds: string[] | null;
  areaIds: string[] | null;
  discountType: ItemDiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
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

export type DeliveryOfferScope = PlatformOfferScope;

/** عرض تلقائي على رسوم التوصيل (جدول delivery_offers): تموّله المنصة دائماً */
export interface DeliveryOffer {
  id: string;
  title: string;
  scope: DeliveryOfferScope;
  categoryId: string | null;
  restaurantIds: string[];
  areaIds: string[];
  discountType: ItemDiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
  minOrderValue: number;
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

export interface OrderDiscountRecord {
  id: string;
  orderId: string;
  orderNumber?: string;
  source: "COUPON" | "OFFER" | "PLATFORM_OFFER" | "DELIVERY_OFFER";
  couponId?: string;
  itemDiscountId?: string;
  platformOfferId?: string;
  discountType: string;
  discountAmount: number;
  reversedAt?: string | null;
  createdAt: string;
  customerName?: string;
  customerPhone?: string;
  restaurantName?: string;
  itemName?: string;
}

export interface PromoSettings {
  promoMaxDiscountPercent: number;
  promoMaxDiscountAmount: number | null;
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

export interface PlatformSettings {
  defaultCommissionRate: number;
  deliveryBaseFee: number;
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
  imageUrl: string;
  restaurantId?: string;
  restaurantName?: string;
  targetType: "general" | "restaurant" | "category" | "coupon" | "platform_offer";
  categoryId?: string;
  categoryName?: string;
  couponId?: string;
  platformOfferId?: string;
  isActive: boolean;
  startDate?: string;
  endDate?: string;
  displayOrder: number;
  createdAt: string;
}

