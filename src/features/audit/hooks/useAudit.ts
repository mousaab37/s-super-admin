import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { auditApi } from "../api/auditApi";
import { auditKeys } from "../queryKeys";
import type { AuditFiltersQuery, DriverLogQuery, RestaurantLogQuery } from "../types";

export function useAuditLog(query: AuditFiltersQuery) {
  return useQuery({
    queryKey: auditKeys.list(query),
    queryFn: () => auditApi.listAuditLog(query),
    placeholderData: keepPreviousData,
  });
}

export function useAuditFilters() {
  return useQuery({
    queryKey: auditKeys.filters(),
    queryFn: () => auditApi.getAuditFilters(),
    staleTime: 60_000,
  });
}

export function useOrderTimeline(orderNumber: string) {
  return useQuery({
    queryKey: auditKeys.timeline(orderNumber),
    queryFn: () => auditApi.getOrderTimeline(orderNumber),
    enabled: Boolean(orderNumber),
    retry: false,
  });
}

export function useDriverLog(query: DriverLogQuery) {
  return useQuery({
    queryKey: auditKeys.driverLog(query),
    queryFn: () => auditApi.listDriverLog(query),
    placeholderData: keepPreviousData,
  });
}

export function useRestaurantLog(query: RestaurantLogQuery) {
  return useQuery({
    queryKey: auditKeys.restaurantLog(query),
    queryFn: () => auditApi.listRestaurantLog(query),
    placeholderData: keepPreviousData,
  });
}
