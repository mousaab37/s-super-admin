import { useAuthStore } from "../store/authStore";
import type { AdminUser } from "../types";

type Crud = "view" | "create" | "edit" | "delete";

export type Permission =
  | "dashboard.view"
  | "orders.view"
  | "orders.change_status"
  | "orders.assign_driver"
  | "restaurants.view"
  | "restaurants.create"
  | "restaurants.edit"
  | "restaurants.delete"
  | `menu.${Crud}`
  | `categories.${Crud}`
  | "commissions.view"
  | "commissions.edit"
  | "drivers.view"
  | "drivers.create"
  | "drivers.edit"
  | "drivers.toggle_active"
  | "drivers.reset_password"
  | "drivers.track"
  | "customers.view"
  | "customers.toggle_active"
  | `banners.${Crud}`
  | `coupons.${Crud}`
  | `restaurant_offers.${Crud}`
  | `platform_offers.${Crud}`
  | "notifications.view"
  | "notifications.send"
  | "ratings.view"
  | "complaints.view"
  | "complaints.manage"
  | "finance.view"
  | "finance.manage"
  | "settings.view"
  | "settings.edit"
  | "audit.view"
  | "staff.manage";

export const ROLE_LABELS: Record<AdminUser["role"], string> = {
  admin: "مدير النظام",
  support: "دعم فني",
  accountant: "محاسب",
};

type UserWithPermissions = Pick<AdminUser, "permissions"> | null | undefined;

export const hasPermission = (user: UserWithPermissions, key: Permission) =>
  !!user?.permissions?.includes(key);

/** Reads the current user's permissions from the auth store. */
export const useCan = (key: Permission) =>
  useAuthStore((state) => hasPermission(state.user, key));

/** Only for the "force" order-status option, which the server reserves for admins. */
export const isSuperAdmin = (user?: Pick<AdminUser, "role"> | null) =>
  user?.role === "admin";
