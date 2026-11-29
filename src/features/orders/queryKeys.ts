import type { OrderArchiveFilters, OrderStatus } from "./types";

export const ordersKeys = {
  all: ["orders"] as const,
  lists: () => [...ordersKeys.all, "list"] as const,
  live: (status?: OrderStatus | "all") => [...ordersKeys.all, "live", status ?? "all"] as const,
  archive: (filters: OrderArchiveFilters) => [...ordersKeys.all, "archive", filters] as const,
  details: () => [...ordersKeys.all, "detail"] as const,
  detail: (id: string) => [...ordersKeys.details(), id] as const,
};
