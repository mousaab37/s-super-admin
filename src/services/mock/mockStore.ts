import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Category,
  Restaurant,
  RestaurantOpeningHour,
  MenuCategory,
  MenuItem,
  Coupon,
  UserProfile,
  ClientRecord,
  AuditLogItem,
  DriverWithStats,
  PlatformSettings,
} from "../../types";
import {
  INITIAL_CATEGORIES,
  INITIAL_RESTAURANTS,
  INITIAL_MENU_CATEGORIES,
  INITIAL_MENU_ITEMS,
  INITIAL_COUPONS,
  INITIAL_USERS,
  INITIAL_CLIENTS,
} from "./mockData";

export const DEFAULT_OPENING_HOURS: RestaurantOpeningHour[] = [
  { id: "oh_0", restaurantId: "", dayOfWeek: 0, startTime: "10:00", endTime: "23:30", isClosed: false },
  { id: "oh_1", restaurantId: "", dayOfWeek: 1, startTime: "10:00", endTime: "23:30", isClosed: false },
  { id: "oh_2", restaurantId: "", dayOfWeek: 2, startTime: "10:00", endTime: "23:30", isClosed: false },
  { id: "oh_3", restaurantId: "", dayOfWeek: 3, startTime: "10:00", endTime: "23:30", isClosed: false },
  { id: "oh_4", restaurantId: "", dayOfWeek: 4, startTime: "10:00", endTime: "23:30", isClosed: false },
  { id: "oh_5", restaurantId: "", dayOfWeek: 5, startTime: "14:00", endTime: "00:00", isClosed: false },
  { id: "oh_6", restaurantId: "", dayOfWeek: 6, startTime: "10:00", endTime: "23:30", isClosed: false },
];

export const INITIAL_DRIVERS: DriverWithStats[] = [
  {
    id: "drv_1",
    fullName: "أسامة الفيتوري",
    phone: "+218 91 223 3445",
    vehicleType: "دراجة نارية هوندا",
    vehiclePlate: "طرابلس 12-45890",
    city: "طرابلس",
    rating: 4.9,
    completedDeliveries: 142,
    cancelledDeliveries: 3,
    onTimeRate: 98,
    isActive: true,
    isOnline: true,
    currentStatus: "available",
    currentOrderId: null,
    currentOrderNumber: null,
    currentLocation: { latitude: 32.8872, longitude: 13.1913 },
    cashInHand: 420.0,
    maxCashLimit: 500.0,
    lastSettlementDate: "2026-10-23T11:15:00.000Z",
  },
  {
    id: "drv_2",
    fullName: "محمد بن عاشور",
    phone: "+218 92 554 6677",
    vehicleType: "سيارة هيونداي فيرنا",
    vehiclePlate: "طرابلس 5-11209",
    city: "طرابلس",
    rating: 4.8,
    completedDeliveries: 98,
    cancelledDeliveries: 2,
    onTimeRate: 95,
    isActive: true,
    isOnline: true,
    currentStatus: "on_delivery",
    currentOrderId: "ord_102",
    currentOrderNumber: "ORD-9921",
    currentLocation: { latitude: 32.8751, longitude: 13.1782 },
    cashInHand: 310.0,
    maxCashLimit: 500.0,
    lastSettlementDate: "2026-10-21T16:45:00.000Z",
  },
  {
    id: "drv_3",
    fullName: "عمر الترهوني",
    phone: "+218 91 887 9900",
    vehicleType: "سيارة تويوتا ياريس",
    vehiclePlate: "طرابلس 8-84721",
    city: "طرابلس",
    rating: 4.7,
    completedDeliveries: 67,
    cancelledDeliveries: 4,
    onTimeRate: 92,
    isActive: true,
    isOnline: false,
    currentStatus: "offline",
    currentOrderId: null,
    currentOrderNumber: null,
    currentLocation: { latitude: 32.8912, longitude: 13.2045 },
    cashInHand: 185.0,
    maxCashLimit: 500.0,
    lastSettlementDate: "2026-10-20T10:00:00.000Z",
  },
  {
    id: "drv_4",
    fullName: "سفيان الماجري",
    phone: "+218 92 331 4422",
    vehicleType: "دراجة سوزوكي",
    vehiclePlate: "طرابلس 3-99120",
    city: "طرابلس",
    rating: 5.0,
    completedDeliveries: 120,
    cancelledDeliveries: 1,
    onTimeRate: 99,
    isActive: true,
    isOnline: true,
    currentStatus: "available",
    currentOrderId: null,
    currentOrderNumber: null,
    currentLocation: { latitude: 32.882, longitude: 13.189 },
    cashInHand: 0.0,
    maxCashLimit: 500.0,
    lastSettlementDate: "2026-10-25T14:30:00.000Z",
  },
];

export const INITIAL_PLATFORM_SETTINGS: PlatformSettings = {
  defaultCommissionRate: 15.0,
  deliveryBaseFee: 5.0,
  perKmDeliveryRate: 1.5,
  driverAcceptTimeoutMinutes: 15,
  maxDriverCashLimit: 500.0,
  platformCurrency: "LYD",
  supportPhone: "+218 91 234 5678",
  autoDispatchEnabled: true,
  updatedAt: new Date().toISOString(),
  updatedBy: "أحمد المصراتي (الإدارة العليا)",
};

export interface MockCatalogState {
  categories: Category[];
  restaurants: Restaurant[];
  menuCategories: MenuCategory[];
  menuItems: MenuItem[];
  coupons: Coupon[];
  users: UserProfile[];
  clients: ClientRecord[];
  auditLogs: AuditLogItem[];
  drivers: DriverWithStats[];
  platformSettings: PlatformSettings;

  // Clients actions
  addClient: (
    clientData: Omit<ClientRecord, "id" | "registeredAt" | "totalOrders" | "totalSpent">,
    actorName?: string
  ) => void;
  updateClient: (
    id: string,
    updates: Partial<ClientRecord>,
    actorName?: string
  ) => void;
  deleteClient: (id: string, actorName?: string) => void;
  toggleClientActive: (id: string, actorName?: string) => void;

  // Support staff actions
  addSupportStaff: (
    staffData: Omit<UserProfile, "id" | "createdAt" | "isApproved">,
    actorName?: string
  ) => void;
  deleteSupportStaff: (userId: string, actorName?: string) => void;

  // Drivers actions
  addDriver: (
    driver: Omit<
      DriverWithStats,
      | "id"
      | "rating"
      | "completedDeliveries"
      | "cancelledDeliveries"
      | "onTimeRate"
      | "currentOrderId"
      | "currentOrderNumber"
      | "cashInHand"
      | "lastSettlementDate"
    >,
    actorName?: string
  ) => void;
  deleteDriver: (driverId: string, actorName?: string) => void;
  updateDriverLocation: (driverId: string, lat: number, lng: number) => void;
  toggleDriverActive: (driverId: string) => void;
  toggleDriverOnline: (driverId: string) => void;
  // Settings actions
  updateSettings: (
    newSettings: Partial<PlatformSettings>,
    reason: string,
    actorName?: string
  ) => void;

  // Approvals & Users
  reviewAccount: (
    userId: string,
    approved: boolean,
    reason: string,
    actorName?: string
  ) => void;
  changeUserRole: (
    userId: string,
    newRole: "admin" | "support" | "vendor" | "driver" | "customer",
    reason: string,
    actorName?: string
  ) => void;
  toggleUserActive: (
    userId: string,
    reason?: string,
    actorName?: string
  ) => void;
  addVendorUser: (vendorData: {
    fullName: string;
    username: string;
    password?: string;
    phone: string;
    email?: string;
    restaurantName?: string;
    city?: string;
  }) => UserProfile;

  // Restaurants CRUD
  setRestaurants: (restaurants: Restaurant[]) => void;
  addRestaurant: (
    restaurantData: Omit<
      Restaurant,
      "id" | "createdAt" | "rating" | "totalReviews" | "isApproved"
    > & { isApproved?: boolean }
  ) => Restaurant;
  updateRestaurant: (
    id: string,
    restaurantData: Partial<Restaurant>
  ) => void;
  deleteRestaurant: (id: string) => boolean;
  toggleRestaurantOpen: (restaurantId: string) => void;
  toggleRestaurantFeatured: (restaurantId: string) => void;
  toggleRestaurantActive: (restaurantId: string) => void;
  updateRestaurantCommission: (
    restaurantId: string,
    newRate: number,
    reason: string,
    actorName?: string
  ) => void;
  updateRestaurantOpeningHours: (
    restaurantId: string,
    openingHours: RestaurantOpeningHour[]
  ) => void;

  // Menu Categories & Items
  addMenuCategory: (restaurantId: string, name: string) => MenuCategory;
  updateMenuCategory: (id: string, name: string) => void;
  deleteMenuCategory: (id: string) => void;
  addMenuItem: (itemData: Omit<MenuItem, "id">) => MenuItem;
  updateMenuItem: (id: string, itemData: Partial<MenuItem>) => void;
  deleteMenuItem: (id: string) => void;
  toggleMenuItemAvailable: (id: string) => void;

  // Categories CRUD
  addCategory: (
    category: Omit<Category, "id" | "createdAt" | "restaurantCount">
  ) => void;
  updateCategory: (
    id: string,
    category: Partial<Omit<Category, "id" | "createdAt">>
  ) => void;
  deleteCategory: (id: string) => boolean;

  // Coupons CRUD
  addCoupon: (
    coupon: Omit<Coupon, "id" | "createdAt" | "usedCount" | "spentAmount"> & {
      spentAmount?: number;
    }
  ) => Coupon;
  updateCoupon: (
    id: string,
    coupon: Partial<Omit<Coupon, "id" | "createdAt">>
  ) => void;
  toggleCouponActive: (couponId: string) => void;
  deleteCoupon: (couponId: string) => void;

  // Reset to initial
  resetAllData: () => void;
}

export const useMockStore = create<MockCatalogState>()(
  persist(
    (set, get) => ({
      categories: INITIAL_CATEGORIES,
      restaurants: [],
      menuCategories: INITIAL_MENU_CATEGORIES,
      menuItems: INITIAL_MENU_ITEMS,
      coupons: INITIAL_COUPONS,
      users: INITIAL_USERS,
      clients: INITIAL_CLIENTS,
      drivers: INITIAL_DRIVERS,
      platformSettings: INITIAL_PLATFORM_SETTINGS,
      auditLogs: [],

      // Driver actions
      addDriver: (driverData, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        const newId = `drv_${Date.now()}`;
        const newDriver: DriverWithStats = {
          ...driverData,
          id: newId,
          rating: 5.0,
          completedDeliveries: 0,
          cancelledDeliveries: 0,
          onTimeRate: 100,
          currentOrderId: null,
          currentOrderNumber: null,
          cashInHand: 0,
          lastSettlementDate: new Date().toISOString(),
          currentLocation: driverData.currentLocation || {
            latitude: 32.8872,
            longitude: 13.1913,
          },
        };

        set((state) => ({
          drivers: [newDriver, ...state.drivers],
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: "driver.created",
              entityType: "driver",
              entityId: newId,
              afterData: { fullName: newDriver.fullName, phone: newDriver.phone },
              reason: "إضافة كابتن توصيل جديد للأسطول",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      deleteDriver: (driverId, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        const target = get().drivers.find((d) => d.id === driverId);
        set((state) => ({
          drivers: state.drivers.filter((d) => d.id !== driverId),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: "driver.deleted",
              entityType: "driver",
              entityId: driverId,
              beforeData: target ? { fullName: target.fullName } : undefined,
              reason: "إزالة كابتن من أسطول التوصيل",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      updateDriverLocation: (driverId, lat, lng) => {
        set((state) => ({
          drivers: state.drivers.map((d) =>
            d.id === driverId
              ? { ...d, currentLocation: { latitude: lat, longitude: lng } }
              : d
          ),
        }));
      },

      toggleDriverActive: (driverId) => {
        set((state) => ({
          drivers: state.drivers.map((d) =>
            d.id === driverId ? { ...d, isActive: !d.isActive } : d
          ),
        }));
      },

      toggleDriverOnline: (driverId) => {
        set((state) => ({
          drivers: state.drivers.map((d) =>
            d.id === driverId
              ? {
                  ...d,
                  isOnline: !d.isOnline,
                  currentStatus: !d.isOnline ? "available" : "offline",
                }
              : d
          ),
        }));
      },

      // Settings actions
      updateSettings: (newSettings, reason, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        const prev = get().platformSettings;
        const updated = {
          ...prev,
          ...newSettings,
          updatedAt: new Date().toISOString(),
          updatedBy: actorName,
        };

        set((state) => ({
          platformSettings: updated,
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: "settings.updated",
              entityType: "system_settings",
              entityId: "app_settings",
              beforeData: prev as unknown as Record<string, unknown>,
              afterData: updated as unknown as Record<string, unknown>,
              reason,
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      // Approvals
      reviewAccount: (userId, approved, reason, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        const user = get().users.find((u) => u.id === userId);
        if (!user) return;

        set((state) => ({
          users: state.users.map((u) =>
            u.id === userId
              ? {
                  ...u,
                  isApproved: approved,
                  isActive: approved,
                }
              : u
          ),
          restaurants: state.restaurants.map((r) =>
            r.ownerId === userId
              ? {
                  ...r,
                  isApproved: approved,
                  isActive: approved,
                }
              : r
          ),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: approved ? "user.account_approved" : "user.account_rejected",
              entityType: "profile",
              entityId: userId,
              beforeData: { isApproved: user.isApproved, isActive: user.isActive },
              afterData: { isApproved: approved, isActive: approved },
              reason,
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      changeUserRole: (userId, newRole, reason, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        const user = get().users.find((u) => u.id === userId);
        if (!user) return;

        set((state) => ({
          users: state.users.map((u) =>
            u.id === userId ? { ...u, role: newRole } : u
          ),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: "user.role_changed",
              entityType: "profile",
              entityId: userId,
              beforeData: { role: user.role },
              afterData: { role: newRole },
              reason,
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      toggleUserActive: (userId, reason = "تبديل حالة التنشيط الإداري", actorName = "الإدارة العليا") => {
        const user = get().users.find((u) => u.id === userId);
        if (!user) return;

        const nextActive = !user.isActive;

        set((state) => ({
          users: state.users.map((u) =>
            u.id === userId ? { ...u, isActive: nextActive } : u
          ),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: nextActive ? "user.activated" : "user.suspended",
              entityType: "profile",
              entityId: userId,
              beforeData: { isActive: user.isActive },
              afterData: { isActive: nextActive },
              reason,
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      // Clients Management
      addClient: (clientData, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        const id = `cli_${Date.now()}`;
        const newClient: ClientRecord = {
          ...clientData,
          id,
          totalOrders: 0,
          totalSpent: 0,
          registeredAt: new Date().toISOString(),
        };

        set((state) => ({
          clients: [newClient, ...state.clients],
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: "client.created",
              entityType: "client",
              entityId: id,
              afterData: { fullName: newClient.fullName, phone: newClient.phone },
              reason: "إضافة وتسجيل عميل جديد في المنصة",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      updateClient: (id, updates, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        set((state) => ({
          clients: state.clients.map((c) => (c.id === id ? { ...c, ...updates } : c)),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: "client.updated",
              entityType: "client",
              entityId: id,
              afterData: updates,
              reason: "تحديث بيانات ملف العميل",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      deleteClient: (id, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        const client = get().clients.find((c) => c.id === id);
        set((state) => ({
          clients: state.clients.filter((c) => c.id !== id),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: "client.deleted",
              entityType: "client",
              entityId: id,
              beforeData: { fullName: client?.fullName },
              reason: "حذف حساب العميل من سجلات المنصة",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      toggleClientActive: (id, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        const client = get().clients.find((c) => c.id === id);
        if (!client) return;
        const nextState = !client.isActive;

        set((state) => ({
          clients: state.clients.map((c) =>
            c.id === id ? { ...c, isActive: nextState } : c
          ),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: nextState ? "client.unblocked" : "client.blocked",
              entityType: "client",
              entityId: id,
              beforeData: { isActive: client.isActive },
              afterData: { isActive: nextState },
              reason: nextState ? "إلغاء حظر العميل وإعادة تنشيط حسابه" : "حظر العميل إدارياً",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      // Support Staff Management
      addSupportStaff: (staffData, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        const id = `usr_sup_${Date.now()}`;
        const newStaff: UserProfile = {
          ...staffData,
          id,
          isApproved: true,
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          users: [newStaff, ...state.users],
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: "support_staff.created",
              entityType: "profile",
              entityId: id,
              afterData: { fullName: newStaff.fullName, role: newStaff.role },
              reason: "إضافة عضو جديد إلى فريق الدعم الفني",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      deleteSupportStaff: (userId, actorName = "أحمد المصراتي (الإدارة العليا)") => {
        const staff = get().users.find((u) => u.id === userId);
        set((state) => ({
          users: state.users.filter((u) => u.id !== userId),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: "support_staff.deleted",
              entityType: "profile",
              entityId: userId,
              beforeData: { fullName: staff?.fullName, role: staff?.role },
              reason: "إزالة الموظف من فريق الدعم الفني",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      addVendorUser: (vendorData) => {
        const id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `usr_vendor_${Date.now()}`;
        const newVendor: UserProfile = {
          id,
          username: vendorData.username.trim(),
          email: vendorData.email?.trim() || `${vendorData.username.trim()}@sombs.delivery`,
          fullName: vendorData.fullName.trim(),
          phone: vendorData.phone.trim(),
          role: "vendor",
          isActive: true,
          isApproved: true,
          createdAt: new Date().toISOString(),
          entityName: vendorData.restaurantName || "متجر مطعم شريك",
          city: vendorData.city || "دير الزور",
        };

        set((state) => ({
          users: [newVendor, ...state.users],
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName: "مشرف المنصة",
              action: "vendor_user.created",
              entityType: "profile",
              entityId: id,
              afterData: {
                username: newVendor.username,
                fullName: newVendor.fullName,
                role: "vendor",
              },
              reason: `إنشاء حساب تاجر لمطعم "${vendorData.restaurantName || newVendor.fullName}"`,
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));

        return newVendor;
      },

      // Restaurants CRUD
      setRestaurants: (restaurants) => {
        set({ restaurants });
      },

      addRestaurant: (restaurantData) => {
        const id = `rst_${Date.now()}`;
        const newRestaurant: Restaurant = {
          ...restaurantData,
          id,
          rating: 5.0,
          totalReviews: 0,
          isApproved: restaurantData.isApproved ?? true,
          createdAt: new Date().toISOString(),
          openingHours:
            restaurantData.openingHours ||
            DEFAULT_OPENING_HOURS.map((oh) => ({ ...oh, restaurantId: id })),
        };

        set((state) => ({
          restaurants: [newRestaurant, ...state.restaurants],
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName: "أحمد المصراتي (الإدارة العليا)",
              action: "restaurant.created",
              entityType: "restaurant",
              entityId: id,
              afterData: { name: newRestaurant.restaurantName, address: newRestaurant.address },
              reason: "إضافة مطعم جديد للمنصة",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));

        return newRestaurant;
      },

      updateRestaurant: (id, restaurantData) => {
        set((state) => ({
          restaurants: state.restaurants.map((r) =>
            r.id === id ? { ...r, ...restaurantData } : r
          ),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName: "أحمد المصراتي (الإدارة العليا)",
              action: "restaurant.updated",
              entityType: "restaurant",
              entityId: id,
              afterData: restaurantData,
              reason: "تحديث بيانات المطعم",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      deleteRestaurant: (id) => {
        set((state) => ({
          restaurants: state.restaurants.filter((r) => r.id !== id),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName: "أحمد المصراتي (الإدارة العليا)",
              action: "restaurant.deleted",
              entityType: "restaurant",
              entityId: id,
              reason: "حذف مطعم من النظام",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
        return true;
      },

      toggleRestaurantOpen: (restaurantId) => {
        set((state) => ({
          restaurants: state.restaurants.map((r) =>
            r.id === restaurantId ? { ...r, isOpen: !r.isOpen } : r
          ),
        }));
      },

      toggleRestaurantFeatured: (restaurantId) => {
        set((state) => ({
          restaurants: state.restaurants.map((r) =>
            r.id === restaurantId ? { ...r, isFeatured: !r.isFeatured } : r
          ),
        }));
      },

      toggleRestaurantActive: (restaurantId) => {
        set((state) => ({
          restaurants: state.restaurants.map((r) =>
            r.id === restaurantId ? { ...r, isActive: !r.isActive } : r
          ),
        }));
      },

      updateRestaurantCommission: (
        restaurantId,
        newRate,
        reason,
        actorName = "أحمد المصراتي (الإدارة العليا)"
      ) => {
        const rst = get().restaurants.find((r) => r.id === restaurantId);
        if (!rst) return;

        set((state) => ({
          restaurants: state.restaurants.map((r) =>
            r.id === restaurantId ? { ...r, commissionRate: newRate } : r
          ),
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName,
              action: "restaurant.commission_updated",
              entityType: "restaurant",
              entityId: restaurantId,
              beforeData: { commissionRate: rst.commissionRate },
              afterData: { commissionRate: newRate },
              reason,
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
      },

      updateRestaurantOpeningHours: (restaurantId, openingHours) => {
        set((state) => ({
          restaurants: state.restaurants.map((r) =>
            r.id === restaurantId ? { ...r, openingHours } : r
          ),
        }));
      },

      // Menu Categories & Items
      addMenuCategory: (restaurantId, name) => {
        const newCat: MenuCategory = {
          id: `mc_${Date.now()}`,
          restaurantId,
          name,
          displayOrder: get().menuCategories.filter((c) => c.restaurantId === restaurantId).length + 1,
        };
        set((state) => ({
          menuCategories: [...state.menuCategories, newCat],
        }));
        return newCat;
      },

      updateMenuCategory: (id, name) => {
        set((state) => ({
          menuCategories: state.menuCategories.map((c) =>
            c.id === id ? { ...c, name } : c
          ),
        }));
      },

      deleteMenuCategory: (id) => {
        set((state) => ({
          menuCategories: state.menuCategories.filter((c) => c.id !== id),
          menuItems: state.menuItems.map((item) =>
            item.menuCategoryId === id ? { ...item, menuCategoryId: undefined } : item
          ),
        }));
      },

      addMenuItem: (itemData) => {
        const newItem: MenuItem = {
          ...itemData,
          id: `mi_${Date.now()}`,
        };
        set((state) => ({
          menuItems: [newItem, ...state.menuItems],
        }));
        return newItem;
      },

      updateMenuItem: (id, itemData) => {
        set((state) => ({
          menuItems: state.menuItems.map((item) =>
            item.id === id ? { ...item, ...itemData } : item
          ),
        }));
      },

      deleteMenuItem: (id) => {
        set((state) => ({
          menuItems: state.menuItems.filter((item) => item.id !== id),
        }));
      },

      toggleMenuItemAvailable: (id) => {
        set((state) => ({
          menuItems: state.menuItems.map((item) =>
            item.id === id ? { ...item, isAvailable: !item.isAvailable } : item
          ),
        }));
      },

      // Categories
      addCategory: (categoryData) => {
        const newCat: Category = {
          ...categoryData,
          id: `cat_${Date.now()}`,
          restaurantCount: 0,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          categories: [newCat, ...state.categories],
        }));
      },

      updateCategory: (id, categoryData) => {
        set((state) => ({
          categories: state.categories.map((c) =>
            c.id === id ? { ...c, ...categoryData } : c
          ),
        }));
      },

      deleteCategory: (id) => {
        const rstCount = get().restaurants.filter((r) => r.categoryId === id).length;
        if (rstCount > 0) {
          return false;
        }
        set((state) => ({
          categories: state.categories.filter((c) => c.id !== id),
        }));
        return true;
      },

      // Coupons
      addCoupon: (couponData) => {
        const newCpn: Coupon = {
          ...couponData,
          id: `cpn_${Date.now()}`,
          usedCount: 0,
          spentAmount: couponData.spentAmount || 0,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          coupons: [newCpn, ...state.coupons],
          auditLogs: [
            {
              id: `log_${Date.now()}`,
              actorName: "أحمد المصراتي (الإدارة العليا)",
              action: "coupon.created",
              entityType: "coupon",
              entityId: newCpn.id,
              afterData: { code: newCpn.code, discountValue: newCpn.discountValue },
              reason: "إضافة كوبون ترويجي جديد",
              createdAt: new Date().toISOString(),
            },
            ...state.auditLogs,
          ],
        }));
        return newCpn;
      },

      updateCoupon: (id, couponData) => {
        set((state) => ({
          coupons: state.coupons.map((cp) =>
            cp.id === id ? { ...cp, ...couponData } : cp
          ),
        }));
      },

      toggleCouponActive: (couponId) => {
        set((state) => ({
          coupons: state.coupons.map((cp) =>
            cp.id === couponId ? { ...cp, isActive: !cp.isActive } : cp
          ),
        }));
      },

      deleteCoupon: (couponId) => {
        set((state) => ({
          coupons: state.coupons.filter((cp) => cp.id !== couponId),
        }));
      },

      resetAllData: () => {
        set({
          categories: INITIAL_CATEGORIES,
          restaurants: [],
          menuCategories: INITIAL_MENU_CATEGORIES,
          menuItems: INITIAL_MENU_ITEMS,
          coupons: INITIAL_COUPONS,
          users: INITIAL_USERS,
          drivers: INITIAL_DRIVERS,
          platformSettings: INITIAL_PLATFORM_SETTINGS,
        });
      },
    }),
    {
      name: "sombs_catalog_state_v_finance_v3",
      onRehydrateStorage: () => (state) => {
        if (state) {
          if (!state.drivers || state.drivers.length === 0) {
            state.drivers = INITIAL_DRIVERS;
          }
        }
      },
    }
  )
);
