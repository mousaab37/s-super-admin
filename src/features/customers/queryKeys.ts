import type { CustomersQuery } from "./types";

export const customerKeys = {
  all: ["customers"] as const,
  list: (query: CustomersQuery) => [...customerKeys.all, "list", query] as const,
  detail: (id: string) => [...customerKeys.all, "detail", id] as const,
};
