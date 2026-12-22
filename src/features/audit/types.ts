export interface AuditFiltersQuery {
  from: string;
  to: string;
  actor: string;
  action: string;
  search: string;
  page: number;
  pageSize: number;
}

export interface AuditEntry {
  id: string;
  created_at: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  entity_label: string | null;
  reason: string | null;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
}

export interface AuditPage {
  rows: AuditEntry[];
  total: number;
}

export interface AuditActorOption {
  id: string;
  name: string;
  role: string | null;
}

export interface AuditActionOption {
  action: string;
  count: number;
}

export interface AuditFilterOptions {
  actors: AuditActorOption[];
  actions: AuditActionOption[];
}

export interface TimelineEvent {
  at: string;
  kind: string;
  event: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: string | null;
  details: Record<string, unknown>;
}

export interface LogRangeQuery {
  /** ISO، من شامل */
  from: string;
  /** ISO، إلى غير شامل */
  to: string;
  page: number;
  pageSize: number;
}

export interface DriverLogQuery extends LogRangeQuery {
  driver: string;
}

export interface RestaurantLogQuery extends LogRangeQuery {
  restaurant: string;
}

export interface DriverLogEntry {
  at: string;
  driver_id: string;
  driver_name: string | null;
  event: string;
  order_id: string | null;
  order_number: string | null;
  details: Record<string, unknown>;
}

export interface RestaurantLogEntry {
  at: string;
  restaurant_id: string;
  restaurant_name: string | null;
  event: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: string | null;
  order_id: string | null;
  order_number: string | null;
  entity_label: string | null;
  details: Record<string, unknown>;
}

export interface LogPage<T> {
  rows: T[];
  total: number;
}
