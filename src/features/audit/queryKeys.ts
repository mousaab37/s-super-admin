import type { AuditFiltersQuery, DriverLogQuery, RestaurantLogQuery } from "./types";

export const auditKeys = {
  all: ["audit"] as const,
  list: (query: AuditFiltersQuery) => [...auditKeys.all, "list", query] as const,
  filters: () => [...auditKeys.all, "filters"] as const,
  driverLog: (query: DriverLogQuery) => [...auditKeys.all, "driver-log", query] as const,
  restaurantLog: (query: RestaurantLogQuery) => [...auditKeys.all, "restaurant-log", query] as const,
  timeline: (orderNumber: string) => [...auditKeys.all, "timeline", orderNumber] as const,
};
