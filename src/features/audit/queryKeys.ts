import type { AuditFiltersQuery } from "./types";

export const auditKeys = {
  all: ["audit"] as const,
  list: (query: AuditFiltersQuery) => [...auditKeys.all, "list", query] as const,
  filters: () => [...auditKeys.all, "filters"] as const,
  timeline: (orderNumber: string) => [...auditKeys.all, "timeline", orderNumber] as const,
};
