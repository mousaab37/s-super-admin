import type { AdminUser } from "../types";

export const isSuperAdmin = (user?: Pick<AdminUser, "role"> | null) =>
  user?.role === "super_admin" || user?.role === "admin";
